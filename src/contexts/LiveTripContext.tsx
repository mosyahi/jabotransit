"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import LiveTripFloatingPill from "@/components/LiveTripFloatingPill";
import {
  buildTripNotificationContent,
  closeLiveTripNotification,
  computeLegProgress,
  getLegTarget,
  LegTarget,
  playWayfindingChime,
  renderTripNotificationCardDataUrl,
  sendLiveTripNotification,
} from "@/lib/liveTripNotification";
import { haversineKm } from "@/lib/routing";
import { SITE_HOST } from "@/lib/siteConfig";
import { RouteLeg, RouteOption } from "@/lib/types";

export type AlertRadiusOption = 500 | 800 | 1200;

interface StartTripOptions {
  autoAlarm?: boolean;
}

interface LiveTripContextValue {
  tripRoute: RouteOption | null;
  departureDate: Date | null;
  isExpanded: boolean;
  stepIdx: number;
  safeIdx: number;
  totalSteps: number;
  currentLeg: RouteLeg | null;
  target: LegTarget | null;
  progressPct: number;
  alarmEnabled: boolean;
  alertRadiusM: AlertRadiusOption;
  distanceM: number | null;
  baselineDistanceM: number | null;
  alarmTriggered: boolean;
  gpsStatus: string | null;
  notifEnabled: boolean;
  notifHint: string | null;
  liveClockMs: number;
  startTrip: (
    route: RouteOption,
    departureTime: Date | null,
    options?: StartTripOptions
  ) => void;
  minimizeTrip: () => void;
  expandTrip: () => void;
  stopTrip: () => void;
  setStepIdx: (idx: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  dismissAlarmAndAdvance: () => void;
  toggleAlarm: () => Promise<void>;
  setAlertRadiusM: (rad: AlertRadiusOption) => void;
  togglePhoneNotif: () => Promise<void>;
  testAlarmSound: () => void;
}

type WakeLockSentinelLike = {
  released?: boolean;
  release: () => Promise<void>;
};

const LiveTripContext = createContext<LiveTripContextValue | null>(null);

export function LiveTripProvider({ children }: { children: React.ReactNode }) {
  const [tripRoute, setTripRoute] = useState<RouteOption | null>(null);
  const [departureTimeMs, setDepartureTimeMs] = useState<number | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [stepIdx, setStepIdxState] = useState(0);
  const [alarmEnabled, setAlarmEnabled] = useState(false);
  const [alertRadiusM, setAlertRadiusM] = useState<AlertRadiusOption>(800);
  const [distanceM, setDistanceM] = useState<number | null>(null);
  const [baselineDistanceM, setBaselineDistanceM] = useState<number | null>(
    null
  );
  const [alarmTriggered, setAlarmTriggered] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [notifHint, setNotifHint] = useState<string | null>(null);
  const [liveClockMs, setLiveClockMs] = useState<number>(() => Date.now());

  const watchIdRef = useRef<number | null>(null);
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);
  const triggeredForStepRef = useRef<number | null>(null);
  const baselineDistanceRef = useRef<number | null>(null);
  const lastNotifDistRef = useRef<number | null>(null);
  const lastNotifTsRef = useRef<number>(0);

  // Refs for fresh state inside long-lived listeners / GPS callbacks
  const tripRouteRef = useRef<RouteOption | null>(null);
  const safeIdxRef = useRef<number>(0);
  const notifEnabledRef = useRef<boolean>(false);
  const alarmEnabledRef = useRef<boolean>(false);
  const alertRadiusMRef = useRef<AlertRadiusOption>(800);

  const totalSteps = tripRoute?.legs.length ?? 0;
  const safeIdx =
    totalSteps > 0 ? Math.min(Math.max(0, stepIdx), totalSteps - 1) : 0;
  const currentLeg = tripRoute?.legs[safeIdx] ?? null;

  const target = useMemo(
    () => (currentLeg ? getLegTarget(currentLeg) : null),
    [currentLeg]
  );

  const progressPct = useMemo(
    () =>
      currentLeg
        ? computeLegProgress(
            currentLeg,
            distanceM,
            baselineDistanceM,
            alarmTriggered
          )
        : 0,
    [currentLeg, distanceM, baselineDistanceM, alarmTriggered]
  );

  const departureDate = useMemo(
    () => (departureTimeMs !== null ? new Date(departureTimeMs) : null),
    [departureTimeMs]
  );

  useEffect(() => {
    tripRouteRef.current = tripRoute;
  }, [tripRoute]);
  useEffect(() => {
    safeIdxRef.current = safeIdx;
  }, [safeIdx]);
  useEffect(() => {
    notifEnabledRef.current = notifEnabled;
  }, [notifEnabled]);
  useEffect(() => {
    alarmEnabledRef.current = alarmEnabled;
  }, [alarmEnabled]);
  useEffect(() => {
    alertRadiusMRef.current = alertRadiusM;
  }, [alertRadiusM]);
  useEffect(() => {
    baselineDistanceRef.current = baselineDistanceM;
  }, [baselineDistanceM]);

  // Run lightweight 30s clock tick ONLY while a trip is active
  useEffect(() => {
    if (!tripRoute) return;
    setLiveClockMs(Date.now());
    const id = window.setInterval(() => setLiveClockMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [tripRoute]);

  const releaseWakeLock = useCallback(() => {
    const lock = wakeLockRef.current;
    wakeLockRef.current = null;
    if (lock && !lock.released) {
      lock.release().catch(() => {});
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    try {
      const navWithLock = navigator as Navigator & {
        wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
      };
      if (!navWithLock.wakeLock) return;
      if (wakeLockRef.current && !wakeLockRef.current.released) return;
      wakeLockRef.current = await navWithLock.wakeLock.request("screen");
    } catch {
      // ignore unsupported/battery-saver restrictions
    }
  }, []);

  // Re-acquire Screen Wake Lock when returning to tab during active trip
  useEffect(() => {
    if (!tripRoute) {
      releaseWakeLock();
      return;
    }
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && tripRouteRef.current) {
        acquireWakeLock();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [tripRoute, acquireWakeLock, releaseWakeLock]);

  const clearGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== "undefined") {
      navigator.geolocation?.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const resetStepTracking = useCallback(() => {
    setAlarmTriggered(false);
    setDistanceM(null);
    setBaselineDistanceM(null);
    baselineDistanceRef.current = null;
    triggeredForStepRef.current = null;
    lastNotifDistRef.current = null;
    lastNotifTsRef.current = 0;
  }, []);

  const dispatchTripNotification = useCallback(
    (params: {
      leg: RouteLeg;
      stepIdxVal: number;
      totalStepsVal: number;
      distanceVal: number | null;
      baselineVal: number | null;
      alarmEnabledVal: boolean;
      alertRadiusVal: number;
      urgent: boolean;
    }) => {
      const notifParams = {
        leg: params.leg,
        stepNum: params.stepIdxVal + 1,
        totalSteps: params.totalStepsVal,
        distanceM: params.distanceVal,
        baselineDistanceM: params.baselineVal,
        alarmEnabled: params.alarmEnabledVal,
        alertRadiusM: params.alertRadiusVal,
        alarmTriggered: params.urgent,
      };
      const { title, body } = buildTripNotificationContent(notifParams);
      const imageDataUrl = renderTripNotificationCardDataUrl(notifParams);
      lastNotifDistRef.current = params.distanceVal;
      lastNotifTsRef.current = Date.now();
      return sendLiveTripNotification({
        title,
        body,
        urgent: params.urgent,
        imageDataUrl,
        isLastStep: params.stepIdxVal >= params.totalStepsVal - 1,
      });
    },
    []
  );

  const startTrip = useCallback(
    (
      route: RouteOption,
      departureTime: Date | null,
      options?: StartTripOptions
    ) => {
      const autoAlarm = options?.autoAlarm ?? true;
      setTripRoute(route);
      setDepartureTimeMs(departureTime ? departureTime.getTime() : null);
      setIsExpanded(true);
      setStepIdxState(0);
      setAlarmEnabled(autoAlarm);
      setGpsStatus(null);
      setNotifHint(null);
      resetStepTracking();

      // Auto-enable phone notifications ONLY if already granted (avoid double permission prompt)
      const alreadyGranted =
        typeof Notification !== "undefined" &&
        Notification.permission === "granted";
      setNotifEnabled(alreadyGranted);

      acquireWakeLock();
    },
    [resetStepTracking, acquireWakeLock]
  );

  const minimizeTrip = useCallback(() => {
    setIsExpanded(false);
  }, []);

  const expandTrip = useCallback(() => {
    setIsExpanded(true);
  }, []);

  const stopTrip = useCallback(() => {
    clearGpsWatch();
    releaseWakeLock();
    closeLiveTripNotification();
    setTripRoute(null);
    setDepartureTimeMs(null);
    setIsExpanded(false);
    setStepIdxState(0);
    setAlarmEnabled(false);
    setGpsStatus(null);
    setNotifEnabled(false);
    setNotifHint(null);
    resetStepTracking();
  }, [clearGpsWatch, releaseWakeLock, resetStepTracking]);

  const setStepIdx = useCallback(
    (idx: number) => {
      const route = tripRouteRef.current;
      if (!route || route.legs.length === 0) return;
      const clamped = Math.min(Math.max(0, idx), route.legs.length - 1);
      setStepIdxState(clamped);
      resetStepTracking();
    },
    [resetStepTracking]
  );

  const nextStep = useCallback(() => {
    const route = tripRouteRef.current;
    if (!route || route.legs.length === 0) return;
    const next = Math.min(route.legs.length - 1, safeIdxRef.current + 1);
    if (next !== safeIdxRef.current) {
      setStepIdxState(next);
      resetStepTracking();
    }
  }, [resetStepTracking]);

  const prevStep = useCallback(() => {
    const next = Math.max(0, safeIdxRef.current - 1);
    if (next !== safeIdxRef.current) {
      setStepIdxState(next);
      resetStepTracking();
    }
  }, [resetStepTracking]);

  const dismissAlarmAndAdvance = useCallback(() => {
    setAlarmTriggered(false);
    const route = tripRouteRef.current;
    if (route && safeIdxRef.current < route.legs.length - 1) {
      setStepIdxState(safeIdxRef.current + 1);
      resetStepTracking();
    }
  }, [resetStepTracking]);

  // Sync rich notification whenever notifEnabled turns on, step changes, or radius changes
  useEffect(() => {
    if (!tripRoute || !notifEnabled || !currentLeg) return;
    dispatchTripNotification({
      leg: currentLeg,
      stepIdxVal: safeIdx,
      totalStepsVal: totalSteps,
      distanceVal: distanceM,
      baselineVal: baselineDistanceRef.current,
      alarmEnabledVal: alarmEnabled,
      alertRadiusVal: alertRadiusM,
      urgent: alarmTriggered,
    });
    // Intentionally exclude live distanceM/alarmTriggered so GPS ticks use throttled updates below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripRoute, notifEnabled, safeIdx, totalSteps, alertRadiusM, alarmEnabled, currentLeg, dispatchTripNotification]);

  // Persistent GPS watchPosition while trip & alarm are active
  useEffect(() => {
    if (!tripRoute || !alarmEnabled || !target || !currentLeg) {
      clearGpsWatch();
      if (!alarmEnabled) setGpsStatus(null);
      return;
    }

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsStatus("Browser tidak mendukung GPS untuk alarm otomatis.");
      setAlarmEnabled(false);
      return;
    }

    setGpsStatus("Memantau posisi GPS secara real-time...");
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const km = haversineKm(
          pos.coords.latitude,
          pos.coords.longitude,
          target.lat,
          target.lng
        );
        const meters = Math.round(km * 1000);
        const nextBaseline = Math.max(
          baselineDistanceRef.current ?? meters,
          meters
        );
        baselineDistanceRef.current = nextBaseline;
        setBaselineDistanceM(nextBaseline);
        setDistanceM(meters);
        setGpsStatus(null);

        const activeStepIdx = safeIdxRef.current;
        const activeRadius = alertRadiusMRef.current;
        const activeRoute = tripRouteRef.current;
        const activeTotal = activeRoute?.legs.length ?? totalSteps;

        if (
          meters <= activeRadius &&
          triggeredForStepRef.current !== activeStepIdx
        ) {
          triggeredForStepRef.current = activeStepIdx;
          setAlarmTriggered(true);
          playWayfindingChime();
          dispatchTripNotification({
            leg: currentLeg,
            stepIdxVal: activeStepIdx,
            totalStepsVal: activeTotal,
            distanceVal: meters,
            baselineVal: nextBaseline,
            alarmEnabledVal: true,
            alertRadiusVal: activeRadius,
            urgent: true,
          });
          return;
        }

        // Throttled silent live progress card update while approaching destination
        if (
          notifEnabledRef.current &&
          triggeredForStepRef.current !== activeStepIdx
        ) {
          const prevDist = lastNotifDistRef.current;
          const nowTs = Date.now();
          const distDelta =
            prevDist === null ? Infinity : Math.abs(meters - prevDist);
          const timeDelta = nowTs - lastNotifTsRef.current;

          if (distDelta >= 150 || (timeDelta >= 20_000 && distDelta >= 40)) {
            dispatchTripNotification({
              leg: currentLeg,
              stepIdxVal: activeStepIdx,
              totalStepsVal: activeTotal,
              distanceVal: meters,
              baselineVal: nextBaseline,
              alarmEnabledVal: true,
              alertRadiusVal: activeRadius,
              urgent: false,
            });
          }
        }
      },
      (err) => {
        if (err && err.code === 1) {
          setGpsStatus(
            "Izin GPS ditolak browser. Aktifkan izin lokasi agar Alarm GPS berjalan otomatis."
          );
          setAlarmEnabled(false);
        } else {
          setGpsStatus(
            "Sinyal GPS lemah (mis. bawah tanah MRT). Mencoba lagi otomatis..."
          );
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    watchIdRef.current = id;

    return () => {
      navigator.geolocation.clearWatch(id);
      watchIdRef.current = null;
    };
  }, [
    tripRoute,
    alarmEnabled,
    target,
    currentLeg,
    totalSteps,
    clearGpsWatch,
    dispatchTripNotification,
  ]);

  // Listen to action buttons tapped on OS notification (via service worker postMessage)
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; action?: string } | null;
      if (!data || data.type !== "JABOTRAN_TRIP_ACTION") return;
      if (!tripRouteRef.current) return;

      if (data.action === "next_step") {
        nextStep();
        setIsExpanded(true);
      } else if (data.action === "stop_trip") {
        stopTrip();
      } else if (data.action === "open_app") {
        setIsExpanded(true);
      }
    };
    navigator.serviceWorker.addEventListener("message", handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", handleSwMessage);
    };
  }, [nextStep, stopTrip]);

  const toggleAlarm = useCallback(async () => {
    const turningOn = !alarmEnabledRef.current;
    setAlarmEnabled(turningOn);
    if (!turningOn) {
      setAlarmTriggered(false);
      setGpsStatus(null);
      return;
    }
    if (
      typeof window !== "undefined" &&
      window.isSecureContext &&
      typeof Notification !== "undefined" &&
      Notification.permission === "default"
    ) {
      try {
        const perm = await Notification.requestPermission();
        if (perm === "granted") setNotifEnabled(true);
      } catch {
        // ignore
      }
    }
  }, []);

  const togglePhoneNotif = useCallback(async () => {
    setNotifHint(null);
    if (notifEnabledRef.current) {
      setNotifEnabled(false);
      await closeLiveTripNotification();
      return;
    }
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setNotifHint(
        `Notifikasi HP aktif otomatis di alamat HTTPS (${SITE_HOST}) atau localhost.`
      );
      return;
    }
    if (typeof Notification === "undefined") {
      setNotifHint(
        "Di iPhone, tambahkan JaboTransit ke Layar Utama (Add to Home Screen) agar Notifikasi HP aktif."
      );
      return;
    }
    if (Notification.permission === "denied") {
      setNotifHint(
        "Izin notifikasi diblokir browser. Aktifkan lewat ikon gembok di bilah alamat."
      );
      return;
    }
    try {
      const perm =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      if (perm === "granted") {
        setNotifEnabled(true);
      } else {
        setNotifHint("Izin notifikasi belum disetujui.");
      }
    } catch {
      setNotifHint("Browser membatasi notifikasi pada halaman ini.");
    }
  }, []);

  const testAlarmSound = useCallback(() => {
    playWayfindingChime();
  }, []);

  const value = useMemo<LiveTripContextValue>(
    () => ({
      tripRoute,
      departureDate,
      isExpanded,
      stepIdx,
      safeIdx,
      totalSteps,
      currentLeg,
      target,
      progressPct,
      alarmEnabled,
      alertRadiusM,
      distanceM,
      baselineDistanceM,
      alarmTriggered,
      gpsStatus,
      notifEnabled,
      notifHint,
      liveClockMs,
      startTrip,
      minimizeTrip,
      expandTrip,
      stopTrip,
      setStepIdx,
      nextStep,
      prevStep,
      dismissAlarmAndAdvance,
      toggleAlarm,
      setAlertRadiusM,
      togglePhoneNotif,
      testAlarmSound,
    }),
    [
      tripRoute,
      departureDate,
      isExpanded,
      stepIdx,
      safeIdx,
      totalSteps,
      currentLeg,
      target,
      progressPct,
      alarmEnabled,
      alertRadiusM,
      distanceM,
      baselineDistanceM,
      alarmTriggered,
      gpsStatus,
      notifEnabled,
      notifHint,
      liveClockMs,
      startTrip,
      minimizeTrip,
      expandTrip,
      stopTrip,
      setStepIdx,
      nextStep,
      prevStep,
      dismissAlarmAndAdvance,
      toggleAlarm,
      togglePhoneNotif,
      testAlarmSound,
    ]
  );

  return (
    <LiveTripContext.Provider value={value}>
      {children}
      {tripRoute && currentLeg && (
        <LiveTripFloatingPill
          visible={!isExpanded}
          leg={currentLeg}
          stepNum={safeIdx + 1}
          totalSteps={totalSteps}
          progressPct={progressPct}
          distanceM={distanceM}
          baselineDistanceM={baselineDistanceM}
          alarmEnabled={alarmEnabled}
          alertRadiusM={alertRadiusM}
          alarmTriggered={alarmTriggered}
          gpsStatus={gpsStatus}
          onExpand={expandTrip}
          onStop={stopTrip}
        />
      )}
    </LiveTripContext.Provider>
  );
}

export function useLiveTrip(): LiveTripContextValue {
  const ctx = useContext(LiveTripContext);
  if (!ctx) {
    throw new Error("useLiveTrip must be used within a LiveTripProvider");
  }
  return ctx;
}
