"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Footprints,
  LocateFixed,
  MapPin,
  Navigation,
  Smartphone,
  TrainFront,
  Volume2,
  X,
} from "lucide-react";
import { STATION_MAP } from "@/lib/transitData";
import { haversineKm } from "@/lib/routing";
import {
  getLastServiceAlert,
  getPlatformGuidance,
  getRouteLastTrainCountdown,
} from "@/lib/commuterTips";
import {
  formatReportAgeId,
  LiveReportItem,
  matchLiveReportsToLeg,
} from "@/lib/liveReportMatcher";
import { RouteLeg, RouteOption } from "@/lib/types";
import { SITE_HOST } from "@/lib/siteConfig";

interface LiveTripNavigatorProps {
  route: RouteOption;
  departureTime: Date | null;
  liveReports?: LiveReportItem[];
  nowMs?: number | null;
  onClose: () => void;
  onFocusStation: (stationId: string) => void;
}

function playWayfindingChime(): void {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([260, 110, 260, 110, 380]);
    }
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880, 1174.66];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.16;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // ignore audio restrictions
  }
}

async function sendLiveTripNotification(
  title: string,
  body: string,
  urgent = false
): Promise<boolean> {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return false;
  }
  if (Notification.permission !== "granted") return false;

  const opts: NotificationOptions = {
    body,
    icon: "/icon.svg",
    badge: "/icon.svg",
    tag: "jabotran-live-trip",
    requireInteraction: urgent,
    silent: !urgent,
  };

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, opts);
        return true;
      }
    }
  } catch {
    // fall back to window Notification
  }

  try {
    new Notification(title, opts);
    return true;
  } catch {
    return false;
  }
}

function buildStepNotificationSummary(
  leg: RouteLeg,
  stepNum: number,
  totalSteps: number
): { title: string; body: string } {
  if (leg.type === "ride") {
    return {
      title: `JaboTransit Live (${stepNum}/${totalSteps}) · Naik ${leg.lineCode}`,
      body: `${leg.fromStationName} → Turun di ${leg.toStationName} (${leg.stopCount} perhentian · ±${leg.rideMinutes} mnt)`,
    };
  }
  if (leg.type === "transfer") {
    return {
      title: `JaboTransit Live (${stepNum}/${totalSteps}) · Transit`,
      body: `Jalan kaki ±${leg.walkMinutes} mnt via ${leg.facility} menuju ${leg.toStationName}`,
    };
  }
  if (leg.type === "access") {
    return {
      title: `JaboTransit Live (${stepNum}/${totalSteps}) · ${leg.transportLabel}`,
      body: `${leg.fromName} → ${leg.toName} (±${leg.minutes} mnt)`,
    };
  }
  return {
    title: `JaboTransit Live (${stepNum}/${totalSteps}) · Tiba Titik ${leg.badge}`,
    body: `${leg.pointName} · Lanjut ke ${leg.nextPointName}`,
  };
}

function getLegTarget(leg: RouteLeg): {
  name: string;
  lat: number;
  lng: number;
  stationId?: string;
} | null {
  if (leg.type === "ride") {
    const st = STATION_MAP[leg.toStationId];
    if (!st) return null;
    return { name: st.name, lat: st.lat, lng: st.lng, stationId: st.id };
  }
  if (leg.type === "access") {
    return {
      name: leg.toName,
      lat: leg.toCoords[1],
      lng: leg.toCoords[0],
      stationId: leg.stage === "first_mile" ? leg.stationId : undefined,
    };
  }
  if (leg.type === "transfer") {
    const st = STATION_MAP[leg.toStationId];
    if (!st) return null;
    return { name: st.name, lat: st.lat, lng: st.lng, stationId: st.id };
  }
  if (leg.type === "waypoint" && leg.stationId) {
    const st = STATION_MAP[leg.stationId];
    if (!st) return null;
    return { name: st.name, lat: st.lat, lng: st.lng, stationId: st.id };
  }
  return null;
}

const EMPTY_LIVE_REPORTS: LiveReportItem[] = [];

export default function LiveTripNavigator({
  route,
  departureTime,
  liveReports = EMPTY_LIVE_REPORTS,
  nowMs = null,
  onClose,
  onFocusStation,
}: LiveTripNavigatorProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [alarmEnabled, setAlarmEnabled] = useState(false);
  const [alertRadiusM, setAlertRadiusM] = useState<500 | 800 | 1200>(800);
  const [distanceM, setDistanceM] = useState<number | null>(null);
  const [alarmTriggered, setAlarmTriggered] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  // Live Phone Notification state
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [notifHint, setNotifHint] = useState<string | null>(null);

  // Mobile swipe-down to close
  const [dragY, setDragY] = useState(0);
  const dragRef = useRef<{ startY: number; startTime: number } | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const triggeredForStepRef = useRef<number | null>(null);

  // Lightweight 30s live clock for Last Train Countdown ticking while navigating
  const [liveClockMs, setLiveClockMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setLiveClockMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const totalSteps = route.legs.length;
  const safeIdx = Math.min(stepIdx, Math.max(0, totalSteps - 1));
  const currentLeg = route.legs[safeIdx];
  const target = useMemo(
    () => (currentLeg ? getLegTarget(currentLeg) : null),
    [currentLeg]
  );

  const effectiveCountdownDate = useMemo(
    () => departureTime ?? new Date(liveClockMs),
    [departureTime, liveClockMs]
  );

  const lastTrainCountdown = useMemo(
    () =>
      getRouteLastTrainCountdown(
        route.legs.slice(safeIdx),
        effectiveCountdownDate
      ),
    [route.legs, safeIdx, effectiveCountdownDate]
  );

  // Auto-enable live phone notifications on mount if user already granted permission earlier
  useEffect(() => {
    if (
      typeof Notification !== "undefined" &&
      Notification.permission === "granted"
    ) {
      setNotifEnabled(true);
    }
  }, []);

  // Push/update persistent phone notification whenever step changes & notifEnabled is ON
  useEffect(() => {
    if (!notifEnabled || !currentLeg) return;
    const { title, body } = buildStepNotificationSummary(
      currentLeg,
      safeIdx + 1,
      totalSteps
    );
    sendLiveTripNotification(title, body, false);
  }, [notifEnabled, currentLeg, safeIdx, totalSteps]);

  // Reset triggered banner when user moves to a different step
  useEffect(() => {
    setAlarmTriggered(false);
    setDistanceM(null);
    triggeredForStepRef.current = null;
  }, [safeIdx]);

  // Manage GPS watchPosition cleanly while alarm is active
  useEffect(() => {
    if (!alarmEnabled || !target) {
      if (watchIdRef.current !== null && typeof navigator !== "undefined") {
        navigator.geolocation?.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setGpsStatus(null);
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
        setDistanceM(meters);
        setGpsStatus(null);

        if (meters <= alertRadiusM && triggeredForStepRef.current !== safeIdx) {
          triggeredForStepRef.current = safeIdx;
          setAlarmTriggered(true);
          playWayfindingChime();
          sendLiveTripNotification(
            "JaboTransit — Siap Turun Sekarang!",
            `Anda sudah dekat ${target.name} (±${meters} m lagi). Bersiap menuju pintu keluar.`,
            true
          );
        }
      },
      () => {
        setGpsStatus(
          "Izin GPS tidak aktif atau sinyal lemah (mis. bawah tanah MRT)."
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    watchIdRef.current = id;

    return () => {
      navigator.geolocation.clearWatch(id);
      watchIdRef.current = null;
    };
  }, [alarmEnabled, target, alertRadiusM, safeIdx]);

  const handleTogglePhoneNotif = useCallback(async () => {
    setNotifHint(null);
    if (notifEnabled) {
      setNotifEnabled(false);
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
        if (currentLeg) {
          const { title, body } = buildStepNotificationSummary(
            currentLeg,
            safeIdx + 1,
            totalSteps
          );
          await sendLiveTripNotification(title, body, false);
        }
      } else {
        setNotifHint("Izin notifikasi belum disetujui.");
      }
    } catch {
      setNotifHint("Browser membatasi notifikasi pada halaman ini.");
    }
  }, [notifEnabled, currentLeg, safeIdx, totalSteps]);

  const toggleAlarm = useCallback(async () => {
    setAlarmEnabled((prev) => {
      const next = !prev;
      if (!next) {
        setAlarmTriggered(false);
      }
      return next;
    });
    if (
      !alarmEnabled &&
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
  }, [alarmEnabled]);

  const legLiveAlert = useMemo(
    () =>
      currentLeg
        ? matchLiveReportsToLeg(currentLeg, liveReports, nowMs)[0] ?? null
        : null,
    [currentLeg, liveReports, nowMs]
  );

  if (!currentLeg) return null;

  const platformTip =
    currentLeg.type === "ride"
      ? getPlatformGuidance(
          currentLeg.lineId,
          currentLeg.fromStationId,
          currentLeg.directionLabel
        )
      : null;

  const lastService =
    currentLeg.type === "ride"
      ? getLastServiceAlert(currentLeg.lineId, departureTime)
      : null;

  const activeAccent =
    currentLeg.type === "ride"
      ? currentLeg.color
      : currentLeg.type === "transfer"
      ? "#D97706"
      : "#0284C7";

  return (
    <div
      style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
      className={`fixed md:absolute bottom-[56px] md:bottom-4 left-0 right-0 md:left-4 md:right-auto md:w-[416px] max-h-[68dvh] md:max-h-[82vh] flex flex-col z-40 bg-white border-t md:border border-zinc-200 rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden ${
        dragY === 0 ? "transition-transform duration-200 ease-out" : ""
      }`}
    >
      {/* Crisp Light Swipeable Header */}
      <div
        onPointerDown={(e) => {
          if (typeof window !== "undefined" && window.innerWidth >= 768) return;
          if ((e.target as HTMLElement).closest("button")) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { startY: e.clientY, startTime: Date.now() };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setDragY(Math.max(0, e.clientY - dragRef.current.startY));
        }}
        onPointerUp={(e) => {
          if (!dragRef.current) return;
          const dy = Math.max(0, e.clientY - dragRef.current.startY);
          const dt = Math.max(1, Date.now() - dragRef.current.startTime);
          dragRef.current = null;
          setDragY(0);
          if (dy > 60 || dy / dt > 0.35) onClose();
        }}
        onPointerCancel={() => {
          dragRef.current = null;
          setDragY(0);
        }}
        className="px-4 pt-2.5 pb-2.5 bg-white border-b border-zinc-100 shrink-0 select-none touch-none md:touch-auto cursor-grab md:cursor-default active:cursor-grabbing"
      >
        <div className="md:hidden w-10 h-1 rounded-full bg-zinc-300 mx-auto mb-2" />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-extrabold shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
            <span className="text-xs font-extrabold text-zinc-900 truncate">
              Panduan Perjalanan · Langkah {safeIdx + 1}/{totalSteps}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-400 text-[11px] font-bold text-zinc-700 transition shrink-0"
            aria-label="Tutup panduan jalan"
          >
            <X className="w-3.5 h-3.5" />
            Tutup
          </button>
        </div>

        {/* Segmented Step Progress Indicator */}
        <div className="flex items-center gap-1 mt-2.5">
          {route.legs.map((leg, i) => {
            const isDone = i < safeIdx;
            const isActive = i === safeIdx;
            return (
              <button
                key={`prog-${i}`}
                type="button"
                onClick={() => setStepIdx(i)}
                aria-label={`Langkah ${i + 1}`}
                className="flex-1 h-1.5 rounded-full transition-all"
                style={{
                  backgroundColor: isActive
                    ? activeAccent
                    : isDone
                    ? "#10B981"
                    : "#E4E4E7",
                  opacity: isActive ? 1 : isDone ? 0.75 : 1,
                }}
                title={
                  leg.type === "ride"
                    ? `${leg.lineCode} (${leg.fromStationName} → ${leg.toStationName})`
                    : leg.type === "transfer"
                    ? `Transit ${leg.facility}`
                    : leg.type === "access"
                    ? leg.transportLabel
                    : leg.pointName
                }
              />
            );
          })}
        </div>
      </div>

      {/* Compact Live Last-Train Countdown Strip */}
      {lastTrainCountdown && (
        <div
          className={`px-4 py-2 border-b text-[11px] flex items-center justify-between gap-2 shrink-0 ${
            lastTrainCountdown.status === "closed"
              ? "bg-rose-50 border-rose-200 text-rose-950"
              : lastTrainCountdown.status === "critical" ||
                lastTrainCountdown.transferMissRisk
              ? "bg-amber-50 border-amber-200 text-amber-950"
              : lastTrainCountdown.status === "amari_24h"
              ? "bg-emerald-50 border-emerald-200 text-emerald-950"
              : "bg-indigo-50 border-indigo-200 text-indigo-950"
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span className="font-bold truncate">
              {lastTrainCountdown.allAmari24h
                ? "Sisa rute beroperasi 24 Jam (AMARI)"
                : lastTrainCountdown.status === "closed"
                ? `Jadwal terakhir ${lastTrainCountdown.lineCode} sudah lewat (${lastTrainCountdown.lastDeparture} WIB)`
                : `Kereta/bus terakhir ${lastTrainCountdown.lineCode} (${lastTrainCountdown.lastDeparture} WIB): sisa ${lastTrainCountdown.countdownText}`}
            </span>
          </div>
          {lastTrainCountdown.transferMissRisk && (
            <span className="shrink-0 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9.5px] font-extrabold uppercase">
              Risiko Tertinggal Transit Terakhir
            </span>
          )}
        </div>
      )}

      {/* Triggered Arrival Alarm Banner */}
      {alarmTriggered && target && (
        <div className="bg-emerald-600 text-white px-4 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BellRing className="w-4 h-4 shrink-0 animate-bounce" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold">SIAP TURUN SEKARANG!</div>
              <div className="text-[11px] text-emerald-100 truncate">
                {target.name}{" "}
                {distanceM !== null ? `(±${distanceM} m lagi)` : "sudah dekat"}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setAlarmTriggered(false);
              if (safeIdx < totalSteps - 1) setStepIdx(safeIdx + 1);
            }}
            className="px-3 py-1 rounded-lg bg-white text-emerald-900 text-[11px] font-extrabold shrink-0"
          >
            Lanjut
          </button>
        </div>
      )}

      {/* Scrollable Main Step Card */}
      <div className="p-3.5 space-y-3 flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#FAF9F7]">
        {currentLeg.type === "ride" && (
          <div
            className="rounded-2xl bg-white border border-zinc-200 border-l-4 p-3 space-y-2.5 shadow-2xs"
            style={{ borderLeftColor: currentLeg.color }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1 rounded-lg text-white shadow-2xs"
                style={{ backgroundColor: currentLeg.color }}
              >
                <TrainFront className="w-3.5 h-3.5" />
                {currentLeg.lineCode}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#F6F5F1] border border-zinc-200 text-[11px] font-bold text-zinc-700 tabular-nums">
                <Clock className="w-3 h-3 text-zinc-500" />±
                {currentLeg.rideMinutes} mnt · {currentLeg.stopCount} titik
              </span>
            </div>

            <div className="text-[11px] font-semibold text-zinc-500">
              {currentLeg.lineName} ({currentLeg.directionLabel})
            </div>

            {/* Visual Board -> Alight Mini Timeline */}
            <div className="relative pl-4 space-y-2">
              <span
                className="absolute left-[5px] top-2 bottom-2 w-0.5 rounded-full opacity-40"
                style={{ backgroundColor: currentLeg.color }}
              />
              <div className="relative">
                <span className="absolute -left-4 top-1 w-2.5 h-2.5 rounded-full bg-emerald-600 border-2 border-white ring-1 ring-emerald-500" />
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Naik di
                </div>
                <div className="text-[13.5px] font-extrabold text-zinc-950 leading-snug">
                  {currentLeg.fromStationName}
                </div>
              </div>
              <div className="relative">
                <span className="absolute -left-4 top-1 w-2.5 h-2.5 rounded-full bg-rose-600 border-2 border-white ring-1 ring-rose-500" />
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Turun di
                </div>
                <div className="text-[13.5px] font-extrabold text-emerald-800 leading-snug">
                  {currentLeg.toStationName}
                </div>
              </div>
            </div>

            {platformTip && (
              <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-2.5 text-[11.5px] space-y-0.5">
                <div className="font-extrabold text-sky-950">
                  Peron: {platformTip.platform}
                </div>
                {platformTip.carTip && (
                  <div className="text-sky-900/85 leading-relaxed">
                    {platformTip.carTip}
                  </div>
                )}
              </div>
            )}

            {lastService && (
              <div
                className={`rounded-xl border px-2.5 py-2 text-[11px] font-semibold flex items-start gap-1.5 ${
                  lastService.severity === "closed" ||
                  lastService.severity === "urgent"
                    ? "bg-rose-50 border-rose-200 text-rose-900"
                    : "bg-amber-50 border-amber-200 text-amber-900"
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{lastService.text}</span>
              </div>
            )}
          </div>
        )}

        {currentLeg.type === "transfer" && (
          <div className="rounded-2xl bg-amber-50/70 border border-amber-200 p-3.5 space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-extrabold">
              <Footprints className="w-3.5 h-3.5" />
              Transit Jalan Kaki · ±{currentLeg.walkMinutes} mnt (
              {currentLeg.distanceMeters} m)
            </div>
            <div className="text-sm font-extrabold text-amber-950">
              {currentLeg.facility}
            </div>
            <p className="text-xs text-amber-950/85 leading-relaxed">
              {currentLeg.instructions}
            </p>
          </div>
        )}

        {currentLeg.type === "access" && (
          <div className="rounded-2xl bg-sky-50/70 border border-sky-200 p-3.5 space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-700 text-white text-xs font-extrabold">
              <Navigation className="w-3.5 h-3.5" />
              {currentLeg.transportLabel} · ±{currentLeg.minutes} mnt
            </div>
            <div className="text-sm font-extrabold text-sky-950">
              {currentLeg.fromName} → {currentLeg.toName}
            </div>
            <p className="text-xs text-sky-950/85 leading-relaxed">
              {currentLeg.guidance}
            </p>
          </div>
        )}

        {currentLeg.type === "waypoint" && (
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-extrabold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Tiba di Titik Singgah {currentLeg.badge}
            </div>
            <div className="text-sm font-extrabold text-emerald-950">
              {currentLeg.pointName}
            </div>
            <p className="text-xs text-emerald-900">
              Siap lanjut ke titik {currentLeg.nextBadge}:{" "}
              <strong>{currentLeg.nextPointName}</strong>.
            </p>
          </div>
        )}

        {/* Live Community Alert on Active Step */}
        {legLiveAlert && (
          <div
            className={`rounded-xl border px-3 py-2 text-[11px] flex items-start gap-2 ${
              legLiveAlert.report.category === "Pengalihan"
                ? "bg-rose-50 border-rose-200 text-rose-950"
                : legLiveAlert.isAdverse
                ? "bg-amber-50 border-amber-300 text-amber-950"
                : "bg-emerald-50 border-emerald-200 text-emerald-950"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <div className="min-w-0 leading-snug">
              <span className="font-extrabold">
                Live ({formatReportAgeId(legLiveAlert.report.created_at, nowMs)}
                ): {legLiveAlert.report.area} — {legLiveAlert.report.category}.
              </span>{" "}
              <span>{legLiveAlert.report.message}</span>
            </div>
          </div>
        )}

        {/* Live Phone Notification & GPS Arrival Alarm Card */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-3 space-y-2.5 shadow-2xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePhoneNotif}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-[11px] font-extrabold transition ${
                notifEnabled
                  ? "bg-sky-50 border-sky-400 text-sky-900"
                  : "bg-[#FAF9F7] border-zinc-200 text-zinc-800 hover:border-zinc-900"
              }`}
              title="Tampilkan update langkah perjalanan di bilah notifikasi HP"
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span>{notifEnabled ? "Notif HP Aktif" : "Notif HP Live"}</span>
            </button>

            {target &&
              (currentLeg.type === "ride" || currentLeg.type === "access") && (
                <button
                  type="button"
                  onClick={toggleAlarm}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-[11px] font-extrabold transition ${
                    alarmEnabled
                      ? "bg-emerald-700 hover:bg-emerald-800 text-white"
                      : "bg-zinc-900 hover:bg-zinc-800 text-white"
                  }`}
                >
                  {alarmEnabled ? (
                    <>
                      <BellRing className="w-3.5 h-3.5 shrink-0" />
                      <span>Alarm Aktif</span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-3.5 h-3.5 shrink-0" />
                      <span>Alarm Turun GPS</span>
                    </>
                  )}
                </button>
              )}

            <button
              type="button"
              onClick={playWayfindingChime}
              title="Tes bunyi & getar alarm"
              className="inline-flex items-center justify-center p-2 rounded-xl bg-[#FAF9F7] border border-zinc-200 hover:border-zinc-900 text-zinc-700 shrink-0 transition"
              aria-label="Tes bunyi alarm"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {notifHint && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[10.5px] text-amber-900 leading-snug">
              {notifHint}
            </div>
          )}

          {target &&
            (currentLeg.type === "ride" || currentLeg.type === "access") && (
              <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-zinc-100">
                <span className="text-zinc-500 font-medium">
                  Radius alarm turun:
                </span>
                <div className="inline-flex items-center gap-1">
                  {([500, 800, 1200] as const).map((rad) => (
                    <button
                      key={rad}
                      type="button"
                      onClick={() => setAlertRadiusM(rad)}
                      className={`px-2 py-0.5 rounded-lg font-bold text-[10.5px] border transition tabular-nums ${
                        alertRadiusM === rad
                          ? "bg-emerald-700 text-white border-emerald-700"
                          : "bg-[#FAF9F7] text-zinc-600 border-zinc-200"
                      }`}
                    >
                      {rad >= 1000 ? `${rad / 1000} km` : `${rad} m`}
                    </button>
                  ))}
                </div>
              </div>
            )}

          {alarmEnabled && target && (
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-zinc-100 text-[11px]">
              {distanceM !== null ? (
                <span className="inline-flex items-center gap-1 font-bold text-emerald-800 tabular-nums">
                  <LocateFixed className="w-3.5 h-3.5 shrink-0" />±
                  {distanceM >= 1000
                    ? `${(distanceM / 1000).toFixed(1)} km`
                    : `${distanceM} m`}{" "}
                  ke {target.name}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-zinc-600">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  {gpsStatus ?? "Mencari sinyal GPS..."}
                </span>
              )}
              <button
                type="button"
                onClick={toggleAlarm}
                className="inline-flex items-center gap-1 text-[10.5px] font-bold text-zinc-500 hover:text-zinc-900 shrink-0"
              >
                <BellOff className="w-3 h-3" />
                Matikan
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Clean Bottom Thumb Navigation Bar */}
      <div className="px-3.5 py-2.5 bg-white border-t border-zinc-200 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          disabled={safeIdx === 0}
          onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#F6F5F1] border border-zinc-200 disabled:opacity-40 text-xs font-bold text-zinc-800 hover:border-zinc-900 transition"
        >
          <ChevronLeft className="w-4 h-4" />
          Sebelumnya
        </button>

        {target?.stationId && (
          <button
            type="button"
            onClick={() => onFocusStation(target.stationId!)}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-sky-50 border border-sky-200 hover:border-sky-500 text-xs font-bold text-sky-900 transition"
            title="Fokus tujuan langkah ini di peta"
          >
            <MapPin className="w-3.5 h-3.5 text-sky-700" />
            Peta
          </button>
        )}

        {safeIdx < totalSteps - 1 ? (
          <button
            type="button"
            onClick={() => setStepIdx((s) => Math.min(totalSteps - 1, s + 1))}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition"
          >
            Berikutnya
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition"
          >
            <CheckCircle2 className="w-4 h-4" />
            Tiba!
          </button>
        )}
      </div>
    </div>
  );
}
