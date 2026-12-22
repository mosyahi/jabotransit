"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  ChevronDown,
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
import LiveJourneyTrack from "@/components/LiveJourneyTrack";
import {
  AlertRadiusOption,
  useLiveTrip,
} from "@/contexts/LiveTripContext";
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
import { formatDistanceId } from "@/lib/liveTripNotification";

interface LiveTripNavigatorProps {
  liveReports?: LiveReportItem[];
  nowMs?: number | null;
  onFocusStation: (stationId: string) => void;
}

const EMPTY_LIVE_REPORTS: LiveReportItem[] = [];

export default function LiveTripNavigator({
  liveReports = EMPTY_LIVE_REPORTS,
  nowMs = null,
  onFocusStation,
}: LiveTripNavigatorProps) {
  const {
    tripRoute,
    departureDate,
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
    minimizeTrip,
    stopTrip,
    setStepIdx,
    nextStep,
    prevStep,
    dismissAlarmAndAdvance,
    toggleAlarm,
    setAlertRadiusM,
    togglePhoneNotif,
    testAlarmSound,
  } = useLiveTrip();

  // Mobile swipe-down to MINIMIZE (keeps GPS alarm & notifications running!)
  const [dragY, setDragY] = useState(0);
  const dragRef = useRef<{ startY: number; startTime: number } | null>(null);

  const effectiveCountdownDate = useMemo(
    () => departureDate ?? new Date(liveClockMs),
    [departureDate, liveClockMs]
  );

  const lastTrainCountdown = useMemo(
    () =>
      tripRoute
        ? getRouteLastTrainCountdown(
            tripRoute.legs.slice(safeIdx),
            effectiveCountdownDate
          )
        : null,
    [tripRoute, safeIdx, effectiveCountdownDate]
  );

  const legLiveAlert = useMemo(
    () =>
      currentLeg
        ? matchLiveReportsToLeg(currentLeg, liveReports, nowMs)[0] ?? null
        : null,
    [currentLeg, liveReports, nowMs]
  );

  if (!tripRoute || !currentLeg) return null;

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
      ? getLastServiceAlert(currentLeg.lineId, departureDate)
      : null;

  const activeAccent =
    currentLeg.type === "ride"
      ? currentLeg.color
      : currentLeg.type === "transfer"
      ? "#D97706"
      : "#0284C7";

  const handleFocusOnMap = () => {
    if (!target?.stationId) return;
    onFocusStation(target.stationId);
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      minimizeTrip();
    }
  };

  return (
    <div
      style={dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
      className={`fixed md:absolute bottom-[56px] md:bottom-4 left-0 right-0 md:left-4 md:right-auto md:w-[416px] max-h-[70dvh] md:max-h-[84vh] flex flex-col z-40 bg-white border-t md:border border-zinc-200 rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden ${
        dragY === 0 ? "transition-transform duration-200 ease-out" : ""
      }`}
    >
      {/* Crisp Light Swipeable Header (swipe down = Minimize, keep Alarm GPS ON) */}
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
          if (dy > 60 || dy / dt > 0.35) minimizeTrip();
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
              Panduan · Langkah {safeIdx + 1}/{totalSteps}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={minimizeTrip}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-[11px] font-bold text-zinc-700 transition"
              aria-label="Perkecil panduan perjalanan"
              title="Perkecil panel — Alarm GPS & Notif tetap aktif di latar belakang"
            >
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Perkecil</span>
            </button>
            <button
              type="button"
              onClick={stopTrip}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-600 hover:border-rose-600 hover:text-white text-[11px] font-bold text-rose-700 transition"
              aria-label="Akhiri perjalanan"
              title="Akhiri perjalanan & matikan Alarm GPS"
            >
              <X className="w-3.5 h-3.5" />
              <span>Akhiri</span>
            </button>
          </div>
        </div>

        {/* Segmented Step Progress Indicator */}
        <div className="flex items-center gap-1 mt-2.5">
          {tripRoute.legs.map((leg, i) => {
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
                {distanceM !== null
                  ? `(±${formatDistanceId(distanceM)} lagi)`
                  : "sudah dekat"}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissAlarmAndAdvance}
            className="px-3 py-1 rounded-lg bg-white text-emerald-900 text-[11px] font-extrabold shrink-0"
          >
            {safeIdx < totalSteps - 1 ? "Lanjut" : "OK"}
          </button>
        </div>
      )}

      {/* Scrollable Main Step Card */}
      <div className="p-3.5 space-y-3 flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#FAF9F7]">
        {/* Animated Live Journey Progress Card */}
        <LiveJourneyTrack
          leg={currentLeg}
          progressPct={progressPct}
          distanceM={distanceM}
          baselineDistanceM={baselineDistanceM}
          alarmEnabled={alarmEnabled}
          alertRadiusM={alertRadiusM}
          alarmTriggered={alarmTriggered}
          gpsStatus={gpsStatus}
          variant="full"
        />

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
              onClick={togglePhoneNotif}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-[11px] font-extrabold transition ${
                notifEnabled
                  ? "bg-sky-50 border-sky-400 text-sky-900"
                  : "bg-sky-600 border-sky-600 text-white hover:bg-sky-700"
              }`}
              title="Tampilkan kartu & progress perjalanan live di bilah notifikasi HP"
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
              onClick={testAlarmSound}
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
                  {([500, 800, 1200] as AlertRadiusOption[]).map((rad) => (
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
                  {formatDistanceId(distanceM)} ke {target.name}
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

          {!alarmEnabled && gpsStatus && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[10.5px] text-amber-900 leading-snug">
              {gpsStatus}
            </div>
          )}

          <p className="text-[10px] text-zinc-500 leading-relaxed pt-1 border-t border-zinc-100">
            Aman pindah tab atau <strong>Perkecil</strong> panel — Alarm GPS &amp;
            Notif HP tetap aktif di latar belakang. Tekan{" "}
            <strong>Akhiri</strong> untuk mematikan.
          </p>
        </div>
      </div>

      {/* Clean Bottom Thumb Navigation Bar */}
      <div className="px-3.5 py-2.5 bg-white border-t border-zinc-200 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          disabled={safeIdx === 0}
          onClick={prevStep}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#F6F5F1] border border-zinc-200 disabled:opacity-40 text-xs font-bold text-zinc-800 hover:border-zinc-900 transition"
        >
          <ChevronLeft className="w-4 h-4" />
          Sebelumnya
        </button>

        {target?.stationId && (
          <button
            type="button"
            onClick={handleFocusOnMap}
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
            onClick={nextStep}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition"
          >
            Berikutnya
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={stopTrip}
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
