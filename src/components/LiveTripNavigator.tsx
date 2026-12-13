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
  TrainFront,
  Volume2,
  X,
} from "lucide-react";
import { STATION_MAP } from "@/lib/transitData";
import { haversineKm } from "@/lib/routing";
import { getLastServiceAlert, getPlatformGuidance } from "@/lib/commuterTips";
import {
  formatReportAgeId,
  LiveReportItem,
  matchLiveReportsToLeg,
} from "@/lib/liveReportMatcher";
import { RouteLeg, RouteOption } from "@/lib/types";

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
      navigator.vibrate([280, 120, 280, 120, 420]);
    }
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880, 1174.66]; // D5 -> A5 -> D6 clean transit chime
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

  const watchIdRef = useRef<number | null>(null);
  const triggeredForStepRef = useRef<number | null>(null);

  const totalSteps = route.legs.length;
  const safeIdx = Math.min(stepIdx, Math.max(0, totalSteps - 1));
  const currentLeg = route.legs[safeIdx];
  const target = useMemo(
    () => (currentLeg ? getLegTarget(currentLeg) : null),
    [currentLeg]
  );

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
          if (
            typeof Notification !== "undefined" &&
            Notification.permission === "granted"
          ) {
            try {
              new Notification("JaboTransit — Siap Turun!", {
                body: `Anda sudah dekat ${target.name} (±${meters} m).`,
              });
            } catch {
              // ignore notification error on mobile browsers
            }
          }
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

  const toggleAlarm = useCallback(() => {
    setAlarmEnabled((prev) => {
      const next = !prev;
      if (next) {
        // Request gentle notification permission if available & play soft confirmation
        if (
          typeof Notification !== "undefined" &&
          Notification.permission === "default"
        ) {
          Notification.requestPermission().catch(() => {});
        }
      } else {
        setAlarmTriggered(false);
      }
      return next;
    });
  }, []);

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

  const legLiveAlert = useMemo(
    () => matchLiveReportsToLeg(currentLeg, liveReports, nowMs)[0] ?? null,
    [currentLeg, liveReports, nowMs]
  );

  return (
    <div className="fixed md:absolute bottom-[56px] md:bottom-4 left-0 right-0 md:left-4 md:right-auto md:w-[410px] max-h-[62dvh] md:max-h-none flex flex-col z-40 bg-white border-t md:border border-zinc-300 rounded-t-2xl md:rounded-2xl shadow-2xl overflow-hidden">
      {/* Header + Progress Bar */}
      <div className="bg-zinc-900 text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span className="text-xs font-extrabold tracking-tight truncate">
            Panduan Jalan Live · Langkah {safeIdx + 1}/{totalSteps}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold text-zinc-200 transition shrink-0"
          aria-label="Tutup panduan jalan"
        >
          <X className="w-3.5 h-3.5" />
          Selesai
        </button>
      </div>

      {/* Slim progress indicator */}
      <div className="h-1 bg-zinc-100 w-full">
        <div
          className="h-full bg-zinc-900 transition-all duration-300"
          style={{ width: `${((safeIdx + 1) / totalSteps) * 100}%` }}
        />
      </div>

      {/* Triggered Arrival Alarm Banner */}
      {alarmTriggered && target && (
        <div className="bg-emerald-700 text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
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
            className="px-2.5 py-1 rounded-lg bg-white text-emerald-900 text-[11px] font-extrabold shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {/* Main Step Content (Big, crisp mobile-friendly typography) */}
      <div className="p-3.5 space-y-3 max-h-[46dvh] overflow-y-auto">
        {currentLeg.type === "ride" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1 rounded-lg text-white"
                style={{ backgroundColor: currentLeg.color }}
              >
                <TrainFront className="w-3.5 h-3.5" />
                {currentLeg.lineCode}
              </span>
              <span className="text-xs font-bold text-zinc-600 tabular-nums">
                {currentLeg.stopCount} perhentian · ±{currentLeg.rideMinutes} mnt
              </span>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-zinc-500">
                {currentLeg.lineName} ({currentLeg.directionLabel})
              </div>
              <div className="mt-1 text-sm font-extrabold text-zinc-900 leading-snug">
                Naik di {currentLeg.fromStationName}
              </div>
              <div className="text-sm font-extrabold text-emerald-800 leading-snug">
                Turun di {currentLeg.toStationName}
              </div>
            </div>

            {platformTip && (
              <div className="rounded-xl bg-[#F6F5F1] border border-zinc-200 p-2.5 text-[11.5px] space-y-0.5">
                <div className="font-extrabold text-zinc-900">
                  Peron: {platformTip.platform}
                </div>
                {platformTip.carTip && (
                  <div className="text-zinc-600 leading-relaxed">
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
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-950 text-xs font-extrabold">
              <Footprints className="w-3.5 h-3.5" />
              Transit · ±{currentLeg.walkMinutes} mnt ({currentLeg.distanceMeters} m)
            </div>
            <div className="text-sm font-extrabold text-zinc-900">
              {currentLeg.facility}
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              {currentLeg.instructions}
            </p>
          </div>
        )}

        {currentLeg.type === "access" && (
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-xs font-extrabold">
              <Navigation className="w-3.5 h-3.5" />
              {currentLeg.transportLabel} · ±{currentLeg.minutes} mnt
            </div>
            <div className="text-sm font-extrabold text-zinc-900">
              {currentLeg.fromName} → {currentLeg.toName}
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              {currentLeg.guidance}
            </p>
          </div>
        )}

        {currentLeg.type === "waypoint" && (
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-700 text-white text-xs font-extrabold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Tiba di Titik Singgah {currentLeg.badge}
            </div>
            <div className="text-sm font-extrabold text-zinc-900">
              {currentLeg.pointName}
            </div>
            <p className="text-xs text-zinc-600">
              Siap melanjutkan perjalanan menuju titik {currentLeg.nextBadge}:{" "}
              <strong className="text-zinc-900">{currentLeg.nextPointName}</strong>.
            </p>
          </div>
        )}

        {/* Live Community Alert on Active Step */}
        {legLiveAlert && (
          <div
            className={`rounded-xl border px-2.5 py-2 text-[11px] flex items-start gap-1.5 ${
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
                Live ({formatReportAgeId(legLiveAlert.report.created_at, nowMs)}):{" "}
                {legLiveAlert.report.area} — {legLiveAlert.report.category}.
              </span>{" "}
              <span>{legLiveAlert.report.message}</span>
            </div>
          </div>
        )}

        {/* GPS Proximity Arrival Alarm Box */}
        {target && (currentLeg.type === "ride" || currentLeg.type === "access") && (
          <div className="rounded-xl border border-zinc-200 bg-[#FAF9F7] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleAlarm}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-extrabold transition ${
                  alarmEnabled
                    ? "bg-emerald-700 hover:bg-emerald-800 text-white"
                    : "bg-zinc-900 hover:bg-zinc-800 text-white"
                }`}
              >
                {alarmEnabled ? (
                  <>
                    <BellRing className="w-3.5 h-3.5" />
                    Alarm Turun Aktif
                  </>
                ) : (
                  <>
                    <Bell className="w-3.5 h-3.5" />
                    Aktifkan Alarm Turun (GPS)
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={playWayfindingChime}
                title="Tes bunyi & getar alarm"
                className="inline-flex items-center gap-1 py-2 px-2.5 rounded-lg bg-white border border-zinc-200 hover:border-zinc-900 text-[11px] font-bold text-zinc-700 shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Tes
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-zinc-500 font-medium">
                Ingatkan sebelum turun:
              </span>
              <div className="inline-flex items-center gap-1">
                {([500, 800, 1200] as const).map((rad) => (
                  <button
                    key={rad}
                    type="button"
                    onClick={() => setAlertRadiusM(rad)}
                    className={`px-2 py-0.5 rounded-md font-bold text-[10.5px] border transition tabular-nums ${
                      alertRadiusM === rad
                        ? "bg-zinc-900 text-white border-zinc-900"
                        : "bg-white text-zinc-600 border-zinc-200"
                    }`}
                  >
                    {rad >= 1000 ? `${rad / 1000} km` : `${rad} m`}
                  </button>
                ))}
              </div>
            </div>

            {alarmEnabled && (
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-zinc-200 text-[11px]">
                {distanceM !== null ? (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-800 tabular-nums">
                    <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                    ±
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
        )}
      </div>

      {/* Bottom Thumb Navigation Bar */}
      <div className="px-3.5 py-2.5 bg-[#F6F5F1] border-t border-zinc-200 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={safeIdx === 0}
          onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white border border-zinc-200 disabled:opacity-40 text-xs font-bold text-zinc-800 hover:border-zinc-900 transition"
        >
          <ChevronLeft className="w-4 h-4" />
          Sebelumnya
        </button>

        {target?.stationId && (
          <button
            type="button"
            onClick={() => onFocusStation(target.stationId!)}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-white border border-zinc-200 hover:border-zinc-900 text-xs font-bold text-zinc-700 transition"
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
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold transition"
          >
            Berikutnya
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition"
          >
            <CheckCircle2 className="w-4 h-4" />
            Tiba!
          </button>
        )}
      </div>
    </div>
  );
}
