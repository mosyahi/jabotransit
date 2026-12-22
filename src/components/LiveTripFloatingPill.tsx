"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { BellRing, ChevronUp, X } from "lucide-react";
import LiveJourneyTrack from "@/components/LiveJourneyTrack";
import {
  estimateLegEtaMinutes,
  formatDistanceId,
  getLegEndpoints,
  getModeVisualMeta,
} from "@/lib/liveTripNotification";
import { RouteLeg } from "@/lib/types";

interface LiveTripFloatingPillProps {
  visible: boolean;
  leg: RouteLeg;
  stepNum: number;
  totalSteps: number;
  progressPct: number;
  distanceM: number | null;
  baselineDistanceM: number | null;
  alarmEnabled: boolean;
  alertRadiusM: number;
  alarmTriggered: boolean;
  gpsStatus: string | null;
  onExpand: () => void;
  onStop: () => void;
}

export default function LiveTripFloatingPill({
  visible,
  leg,
  stepNum,
  totalSteps,
  progressPct,
  distanceM,
  baselineDistanceM,
  alarmEnabled,
  alertRadiusM,
  alarmTriggered,
  gpsStatus,
  onExpand,
  onStop,
}: LiveTripFloatingPillProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isHome = pathname === "/";

  if (!visible && isHome) return null;

  const meta = getModeVisualMeta(leg);
  const { toLabel } = getLegEndpoints(leg);
  const eta = estimateLegEtaMinutes(leg, distanceM);

  const readoutText = alarmTriggered
    ? distanceM !== null
      ? `±${formatDistanceId(distanceM)}`
      : "DEKAT!"
    : distanceM !== null
    ? `±${formatDistanceId(distanceM)}`
    : eta !== null
    ? `±${eta} mnt`
    : `${progressPct}%`;

  const alarmStatusText = alarmTriggered
    ? "SIAP TURUN!"
    : alarmEnabled
    ? `Alarm ${formatDistanceId(alertRadiusM)}`
    : "GPS OFF";

  const positionClass = isHome
    ? "fixed bottom-[64px] left-2.5 right-2.5 md:bottom-4 md:left-[376px] lg:left-[426px] md:right-auto md:w-[376px]"
    : "fixed bottom-4 left-3 right-3 md:left-auto md:right-5 md:bottom-5 md:w-[376px]";

  const handleOpen = () => {
    onExpand();
    if (!isHome) {
      router.push("/");
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${positionClass} z-[45] jt-toast-in`}
    >
      <div
        className={`rounded-2xl border shadow-2xl overflow-hidden transition-colors duration-300 backdrop-blur-md ${
          alarmTriggered
            ? "bg-emerald-950/95 border-emerald-400/75 text-white ring-2 ring-emerald-400/35"
            : "bg-zinc-950/95 border-zinc-700/80 text-white"
        }`}
      >
        <div className="flex items-center gap-2 px-3 pt-2.5 pb-2">
          <button
            type="button"
            onClick={handleOpen}
            className="flex-1 min-w-0 flex items-center gap-2.5 text-left active:scale-[0.99] transition"
            aria-label={`Buka panduan perjalanan menuju ${toLabel}`}
          >
            {/* Radar pulse indicator */}
            <div className="relative w-7 h-7 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <span
                className={`absolute inset-0 rounded-xl jt-radar-ring pointer-events-none ${
                  alarmTriggered
                    ? "bg-emerald-400/60"
                    : alarmEnabled
                    ? "bg-emerald-400/30"
                    : "bg-zinc-400/20"
                }`}
              />
              {alarmTriggered ? (
                <BellRing className="relative w-3.5 h-3.5 text-emerald-300 animate-bounce" />
              ) : (
                <span
                  className="relative w-2.5 h-2.5 rounded-full"
                  style={{
                    backgroundColor: alarmEnabled ? "#34D399" : "#A1A1AA",
                  }}
                />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="px-1.5 py-0.5 rounded text-[9.5px] font-extrabold text-white shrink-0 leading-none"
                  style={{
                    backgroundColor: alarmTriggered ? "#10B981" : meta.accent,
                  }}
                >
                  {meta.badgeText}
                </span>
                <span className="text-[11.5px] font-extrabold text-white truncate">
                  {leg.type === "waypoint" ? `Tiba: ${toLabel}` : `Turun: ${toLabel}`}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                <span className="text-zinc-300 tabular-nums shrink-0">
                  {stepNum}/{totalSteps}
                </span>
                <span className="text-zinc-500">·</span>
                <span
                  className={`truncate ${
                    alarmTriggered
                      ? "text-emerald-300 font-extrabold"
                      : alarmEnabled
                      ? "text-emerald-300/95"
                      : "text-zinc-400"
                  }`}
                >
                  {alarmStatusText}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`text-xs font-extrabold tabular-nums ${
                  alarmTriggered ? "text-emerald-300" : "text-white"
                }`}
              >
                {readoutText}
              </span>
              <ChevronUp className="w-4 h-4 text-zinc-400 shrink-0" />
            </div>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onStop();
            }}
            aria-label="Akhiri perjalanan"
            title="Akhiri perjalanan & matikan Alarm GPS"
            className="w-7 h-7 rounded-xl bg-white/10 hover:bg-rose-600/90 text-zinc-300 hover:text-white flex items-center justify-center shrink-0 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Embedded animated mini journey bar */}
        <div className="px-3 pb-2.5">
          <LiveJourneyTrack
            leg={leg}
            progressPct={progressPct}
            distanceM={distanceM}
            baselineDistanceM={baselineDistanceM}
            alarmEnabled={alarmEnabled}
            alertRadiusM={alertRadiusM}
            alarmTriggered={alarmTriggered}
            gpsStatus={gpsStatus}
            variant="compact"
          />
        </div>
      </div>
    </div>
  );
}
