"use client";

import React from "react";
import { Bus, Footprints, MapPin, TrainFront } from "lucide-react";
import {
  estimateLegEtaMinutes,
  formatDistanceId,
  getLegEndpoints,
  getLegTotalMeters,
  getModeVisualMeta,
  ModeVisualMeta,
} from "@/lib/liveTripNotification";
import { RouteLeg } from "@/lib/types";

interface LiveJourneyTrackProps {
  leg: RouteLeg;
  progressPct: number;
  distanceM: number | null;
  baselineDistanceM: number | null;
  alarmEnabled: boolean;
  alertRadiusM: number;
  alarmTriggered: boolean;
  gpsStatus?: string | null;
  variant?: "full" | "compact";
}

function VehicleIcon({
  kind,
  className,
}: {
  kind: ModeVisualMeta["kind"];
  className?: string;
}) {
  if (kind === "rail") return <TrainFront className={className} />;
  if (kind === "bus") return <Bus className={className} />;
  if (kind === "walk") return <Footprints className={className} />;
  return <MapPin className={className} />;
}

export default function LiveJourneyTrack({
  leg,
  progressPct,
  distanceM,
  baselineDistanceM,
  alarmEnabled,
  alertRadiusM,
  alarmTriggered,
  gpsStatus = null,
  variant = "full",
}: LiveJourneyTrackProps) {
  const meta = getModeVisualMeta(leg);
  const clampedPct = Math.min(94, Math.max(6, progressPct));

  if (variant === "compact") {
    const accent = alarmTriggered ? "#34D399" : meta.accent;
    return (
      <div className="relative w-full h-[5px] rounded-full bg-white/15 overflow-visible">
        <div
          className="absolute inset-y-0 left-0 rounded-full overflow-hidden transition-[width] duration-700 ease-out"
          style={{
            width: `${clampedPct}%`,
            backgroundColor: accent,
          }}
        >
          <span className="absolute inset-0 jt-track-flow opacity-90" />
        </div>
        <span
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-zinc-950 shadow-sm transition-[left] duration-700 ease-out flex items-center justify-center"
          style={{
            left: `${clampedPct}%`,
            backgroundColor: alarmTriggered ? "#6EE7B7" : "#FFFFFF",
          }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: alarmTriggered ? "#065F46" : accent }}
          />
        </span>
      </div>
    );
  }

  const { fromLabel, toLabel } = getLegEndpoints(leg);
  const eta = estimateLegEtaMinutes(leg, distanceM);
  const effectiveTotal = Math.max(
    getLegTotalMeters(leg),
    baselineDistanceM ?? 0,
    distanceM ?? 0,
    1
  );
  const zoneWidthPct = Math.min(
    32,
    Math.max(14, (alertRadiusM / effectiveTotal) * 100)
  );

  const statusText = alarmTriggered
    ? "Siap Turun!"
    : distanceM !== null
    ? `±${formatDistanceId(distanceM)} lagi`
    : !alarmEnabled
    ? "Alarm OFF"
    : gpsStatus
    ? "Mencari GPS..."
    : "Memantau GPS...";

  const etaPill = alarmTriggered
    ? "Tiba"
    : eta !== null
    ? `±${eta} mnt`
    : `${progressPct}%`;

  const stopDots =
    leg.type === "ride" ? Math.min(5, Math.max(0, leg.stopCount - 1)) : 0;

  return (
    <div
      className={`rounded-2xl border p-3 space-y-2.5 transition-colors duration-500 ${
        alarmTriggered
          ? "bg-gradient-to-br from-emerald-950 to-emerald-900 border-emerald-500/60 text-white shadow-sm"
          : "bg-gradient-to-br from-[#FAF9F7] to-[#F1EFE9] border-zinc-200/90 text-zinc-900 shadow-2xs"
      }`}
    >
      {/* Top status row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-extrabold shrink-0 ${
              alarmTriggered ? "bg-emerald-400 text-emerald-950" : "text-white"
            }`}
            style={
              alarmTriggered ? undefined : { backgroundColor: meta.accent }
            }
          >
            <VehicleIcon kind={meta.kind} className="w-2.5 h-2.5" />
            {meta.badgeText}
          </span>
          <span
            className={`text-[11px] font-extrabold truncate tabular-nums ${
              alarmTriggered ? "text-emerald-200" : "text-zinc-800"
            }`}
          >
            {statusText}
          </span>
        </div>

        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums shrink-0 ${
            alarmTriggered
              ? "bg-emerald-400/20 text-emerald-200 border border-emerald-400/40"
              : "bg-white border border-zinc-200 text-zinc-700"
          }`}
        >
          {etaPill}
        </span>
      </div>

      {/* Animated live journey track */}
      <div className="relative h-11 flex items-center mx-1">
        {/* Shaded alarm radius zone on right */}
        {alarmEnabled && (
          <div
            className={`absolute right-0 top-1 bottom-1 rounded-xl border border-dashed pointer-events-none transition-all duration-500 ${
              alarmTriggered
                ? "bg-emerald-400/20 border-emerald-300/60"
                : "bg-emerald-500/10 border-emerald-500/40"
            }`}
            style={{ width: `${zoneWidthPct}%` }}
            title={`Zona alarm GPS ${formatDistanceId(alertRadiusM)}`}
          />
        )}

        {/* Base rail */}
        <div
          className={`relative w-full h-2.5 rounded-full overflow-hidden ${
            alarmTriggered ? "bg-white/15" : "bg-zinc-200/90"
          }`}
        >
          {/* Filled progress bar with continuous motion flow */}
          <div
            className="absolute inset-y-0 left-0 rounded-full overflow-hidden transition-[width] duration-700 ease-out"
            style={{
              width: `${clampedPct}%`,
              backgroundColor: alarmTriggered ? "#34D399" : meta.accent,
            }}
          >
            <span className="absolute inset-0 jt-track-flow" />
          </div>
        </div>

        {/* Intermediate stop dots for ride legs */}
        {stopDots > 0 &&
          Array.from({ length: stopDots }).map((_, i) => {
            const dotLeft = ((i + 1) / (stopDots + 1)) * 100;
            const passed = dotLeft < clampedPct;
            return (
              <span
                key={`stop-dot-${i}`}
                className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full pointer-events-none ${
                  passed
                    ? "bg-white/75"
                    : alarmTriggered
                    ? "bg-white/30"
                    : "bg-white ring-1 ring-zinc-300"
                }`}
                style={{ left: `${dotLeft}%` }}
              />
            );
          })}

        {/* Origin dot */}
        <span
          className={`absolute left-0 top-1/2 -translate-x-0.5 -translate-y-1/2 w-3 h-3 rounded-full bg-emerald-500 border-2 shadow-2xs pointer-events-none ${
            alarmTriggered ? "border-emerald-950" : "border-white"
          }`}
        />

        {/* Destination dot */}
        <span
          className={`absolute right-0 top-1/2 translate-x-0.5 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 shadow-2xs pointer-events-none ${
            alarmTriggered
              ? "bg-emerald-300 border-emerald-950"
              : "bg-rose-500 border-white"
          }`}
        >
          {alarmTriggered && (
            <span className="absolute inset-0 rounded-full bg-emerald-300/70 jt-radar-ring" />
          )}
        </span>

        {/* Moving vehicle marker with radar ping & bob */}
        <div
          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-700 ease-out z-10"
          style={{ left: `${clampedPct}%` }}
        >
          <span
            className={`absolute inset-0 rounded-full jt-radar-ring pointer-events-none ${
              alarmTriggered ? "bg-emerald-300/50" : "bg-sky-500/25"
            }`}
          />
          <div
            className={`relative w-7 h-7 rounded-full border-2 flex items-center justify-center shadow-md jt-vehicle-bob ${
              alarmTriggered
                ? "bg-emerald-50 border-emerald-400 text-emerald-800"
                : "bg-white text-white"
            }`}
            style={
              alarmTriggered
                ? undefined
                : { borderColor: meta.accent, color: meta.accent }
            }
          >
            <VehicleIcon kind={meta.kind} className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>

      {/* Bottom endpoint labels */}
      <div className="flex items-center justify-between gap-2 text-[10.5px]">
        <span
          className={`truncate font-semibold max-w-[44%] ${
            alarmTriggered ? "text-emerald-200/85" : "text-zinc-500"
          }`}
          title={fromLabel}
        >
          {fromLabel}
        </span>
        {alarmEnabled && (
          <span
            className={`text-[9.5px] font-bold shrink-0 ${
              alarmTriggered ? "text-emerald-300" : "text-emerald-700"
            }`}
          >
            Alarm {formatDistanceId(alertRadiusM)}
          </span>
        )}
        <span
          className={`truncate font-extrabold max-w-[44%] text-right ${
            alarmTriggered ? "text-white" : "text-zinc-900"
          }`}
          title={toLabel}
        >
          {toLabel}
        </span>
      </div>
    </div>
  );
}
