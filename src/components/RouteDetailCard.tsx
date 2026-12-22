"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bike,
  Bookmark,
  Bus,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Copy,
  CreditCard,
  ExternalLink,
  Footprints,
  ImageDown,
  Link2,
  MapPin,
  MessageCircle,
  Moon,
  Navigation,
  ParkingSquare,
  Radio,
  Receipt,
  Repeat,
  Route as RouteIcon,
  ShieldCheck,
  Sun,
  ThumbsUp,
  TrainFront,
  Umbrella,
} from "lucide-react";
import { MODE_META, STATION_MAP } from "@/lib/transitData";
import { SITE_HOST, SITE_URL } from "@/lib/siteConfig";
import {
  buildShareableRouteUrl,
  formatClockAdd,
  formatDuration,
  formatRupiah,
  formatWhatsAppRouteText,
} from "@/lib/routing";
import { LocationPoint, RouteOption, RoutePriority } from "@/lib/types";
import {
  evaluateRouteAccessibility,
  evaluateRouteLateNightGuard,
  getLastServiceAlert,
  getPlatformGuidance,
  getRouteLastTrainCountdown,
  getStationDepartureWindow,
  getStationExitGuidance,
} from "@/lib/commuterTips";
import {
  formatReportAgeId,
  MatchedRouteAlert,
} from "@/lib/liveReportMatcher";
import { MatchedRouteFlood } from "@/lib/floodMatcher";
import { getParkAndRideInfo } from "@/lib/parkAndRide";
import {
  ShareCardFormat,
  shareOrDownloadRouteCardPng,
} from "@/lib/routeShareCard";

interface RouteDetailCardProps {
  route: RouteOption;
  isSelected: boolean;
  departureTime: Date | null;
  originPoint: LocationPoint | null;
  destPoint: LocationPoint | null;
  viaPoints?: LocationPoint[];
  priority: RoutePriority;
  customTimeStr: string | null;
  liveAlerts?: MatchedRouteAlert[];
  floodAlerts?: MatchedRouteFlood[];
  nowMs?: number | null;
  cleanerAlternativeIdx?: number | null;
  onSelect: () => void;
  onFocusStation: (stationId: string) => void;
  onStartNavigation?: () => void;
  isActiveTrip?: boolean;
  onSelectAlternative?: (idx: number) => void;
  onOpenLiveReports?: () => void;
  onSwitchToAmariOnly?: () => void;
  isAmariOnlyMode?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
}

const EMPTY_VIA: LocationPoint[] = [];
const EMPTY_ALERTS: MatchedRouteAlert[] = [];
const EMPTY_FLOODS: MatchedRouteFlood[] = [];

function RouteDetailCard({
  route,
  isSelected,
  departureTime,
  originPoint,
  destPoint,
  viaPoints = EMPTY_VIA,
  priority,
  customTimeStr,
  liveAlerts = EMPTY_ALERTS,
  floodAlerts = EMPTY_FLOODS,
  nowMs = null,
  cleanerAlternativeIdx = null,
  onSelect,
  onFocusStation,
  onStartNavigation,
  isActiveTrip = false,
  onSelectAlternative,
  onOpenLiveReports,
  onSwitchToAmariOnly,
  isAmariOnlyMode = false,
  isFavorite = false,
  onToggleFavorite,
}: RouteDetailCardProps) {
  const [expandedStops, setExpandedStops] = useState<Record<number, boolean>>(
    {}
  );
  const [copiedKind, setCopiedKind] = useState<
    "text" | "link" | "budget" | "png" | null
  >(null);
  const [pngBusy, setPngBusy] = useState(false);
  const [showPngMenu, setShowPngMenu] = useState(false);

  const originParking = useMemo(() => {
    const firstRide = route.legs.find((l) => l.type === "ride");
    if (!firstRide || firstRide.type !== "ride") return null;
    const info = getParkAndRideInfo(firstRide.fromStationId);
    if (!info) return null;
    return { stationName: firstRide.fromStationName, info };
  }, [route.legs]);

  const lateNightGuard = useMemo(
    () => evaluateRouteLateNightGuard(route.legs, departureTime),
    [route.legs, departureTime]
  );

  const lastTrainCountdown = useMemo(
    () => getRouteLastTrainCountdown(route.legs, departureTime),
    [route.legs, departureTime]
  );

  const accessibility = useMemo(
    () => evaluateRouteAccessibility(route),
    [route]
  );

  const monthlyCo2SavedKg = Math.max(
    1,
    Math.round(route.totalDistanceKm * 0.12 * 44)
  );

  const shareUrl = useMemo(() => {
    if (!originPoint || !destPoint) return `${SITE_URL}/`;
    return buildShareableRouteUrl(
      originPoint,
      destPoint,
      priority,
      customTimeStr,
      viaPoints
    );
  }, [originPoint, destPoint, priority, customTimeStr, viaPoints]);

  const copyTextSafe = async (text: string): Promise<boolean> => {
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof window !== "undefined" &&
        window.isSecureContext
      ) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fall through to textarea fallback
    }

    try {
      if (typeof document === "undefined") return false;
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-9999px";
      ta.style.left = "-9999px";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopy = async (kind: "text" | "link", e: React.MouseEvent) => {
    e.stopPropagation();
    if (!originPoint || !destPoint) return;
    const payload =
      kind === "link"
        ? shareUrl
        : formatWhatsAppRouteText(
            originPoint,
            destPoint,
            route,
            shareUrl,
            departureTime,
            viaPoints
          );
    const ok = await copyTextSafe(payload);
    if (ok) {
      setCopiedKind(kind);
      setTimeout(() => setCopiedKind(null), 2200);
      window.dispatchEvent(new Event("jabotran:gratitude"));
    }
  };

  const handleShareCardPng = async (
    format: ShareCardFormat,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    if (!originPoint || !destPoint || pngBusy) return;
    setShowPngMenu(false);
    setPngBusy(true);
    try {
      const lastRide = [...route.legs]
        .reverse()
        .find((l) => l.type === "ride");
      const finalExitTip =
        lastRide && lastRide.type === "ride"
          ? getStationExitGuidance(lastRide.toStationId)
          : null;
      const result = await shareOrDownloadRouteCardPng({
        origin: originPoint,
        destination: destPoint,
        viaPoints,
        route,
        departureTime,
        isLiftFriendly: accessibility.isLiftFriendly,
        format,
        exitTip: finalExitTip,
      });
      if (result === "shared" || result === "downloaded") {
        setCopiedKind("png");
        setTimeout(() => setCopiedKind(null), 2400);
        window.dispatchEvent(new Event("jabotran:gratitude"));
      }
    } finally {
      setPngBusy(false);
    }
  };

  const handleOpenWhatsApp = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!originPoint || !destPoint) return;
    const text = formatWhatsAppRouteText(
      originPoint,
      destPoint,
      route,
      shareUrl,
      departureTime,
      viaPoints
    );
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
    window.dispatchEvent(new Event("jabotran:gratitude"));
  };

  const legSchedule = useMemo(() => {
    let cursorMin = 0;
    return route.legs.map((leg) => {
      if (leg.type === "waypoint") {
        const clock = departureTime
          ? formatClockAdd(departureTime, cursorMin)
          : "--:--";
        return { startClock: clock, endClock: clock };
      } else if (leg.type === "ride") {
        const boardMin = cursorMin + leg.waitMinutes;
        const alightMin = boardMin + leg.rideMinutes;
        cursorMin = alightMin;
        return {
          startClock: departureTime
            ? formatClockAdd(departureTime, boardMin)
            : "--:--",
          endClock: departureTime
            ? formatClockAdd(departureTime, alightMin)
            : "--:--",
        };
      } else if (leg.type === "transfer") {
        const startMin = cursorMin;
        const endMin = cursorMin + leg.walkMinutes;
        cursorMin = endMin;
        return {
          startClock: departureTime
            ? formatClockAdd(departureTime, startMin)
            : "--:--",
          endClock: departureTime
            ? formatClockAdd(departureTime, endMin)
            : "--:--",
        };
      } else {
        const startMin = cursorMin;
        const endMin = cursorMin + leg.minutes;
        cursorMin = endMin;
        return {
          startClock: departureTime
            ? formatClockAdd(departureTime, startMin)
            : "--:--",
          endClock: departureTime
            ? formatClockAdd(departureTime, endMin)
            : "--:--",
        };
      }
    });
  }, [route.legs, departureTime]);

  const startClock = departureTime ? formatClockAdd(departureTime, 0) : "--:--";
  const arrivalClock = departureTime
    ? formatClockAdd(departureTime, route.totalMinutes)
    : "--:--";
  const taxiSavings = Math.max(
    0,
    route.fare.estimatedTaxiComparison - route.fare.finalTotal
  );

  return (
    <div
      onClick={onSelect}
      className={`rounded-xl border transition cursor-pointer overflow-hidden ${
        isSelected
          ? "border-zinc-900 bg-white shadow-sm ring-1 ring-zinc-900"
          : "border-zinc-200 bg-white hover:border-zinc-300"
      }`}
    >
      {/* Compact Header Summary */}
      <div className="p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`text-[10.5px] font-bold uppercase tracking-wide px-2 py-0.5 rounded ${
                  isSelected
                    ? "bg-zinc-900 text-white"
                    : "bg-zinc-100 text-zinc-700"
                }`}
              >
                {route.tag}
              </span>
              {route.waypointCount && route.waypointCount > 2 && (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200">
                  <MapPin className="w-3 h-3" />
                  {route.waypointCount} Titik
                </span>
              )}
              {route.fare.isJaklingkoIntegrated && (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                  <ShieldCheck className="w-3 h-3" />
                  Tarif Integrasi
                </span>
              )}
              {route.isMorningPromo && (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                  <Sun className="w-3 h-3" />
                  Promo Pagi Rp 2rb
                </span>
              )}
              {route.isComfortCoveredMode && (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200">
                  <Umbrella className="w-3 h-3" />
                  Teduh &amp; Minim Jalan
                </span>
              )}
              {accessibility.isLiftFriendly && (
                <span
                  className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200"
                  title="Seluruh stasiun naik, turun, dan transit pada rute ini dilengkapi Lift / Eskalator"
                >
                  <ShieldCheck className="w-3 h-3" />
                  Ramah Lift
                </span>
              )}
              {route.fare.specialFareEvent?.isActiveNow && (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold px-2 py-0.5 rounded bg-emerald-600 text-white">
                  <ShieldCheck className="w-3 h-3" />
                  Tarif Khusus Rp 1 Berlaku
                </span>
              )}
              {route.isNightAmariMode && (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded bg-zinc-900 text-zinc-100">
                  <Moon className="w-3 h-3" />
                  AMARI 24 Jam
                </span>
              )}
              {lateNightGuard &&
                (lateNightGuard.severity === "closed" ||
                  lateNightGuard.severity === "urgent") && (
                  <span
                    className={`inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded border ${
                      lateNightGuard.severity === "closed"
                        ? "bg-rose-50 text-rose-900 border-rose-200"
                        : "bg-amber-50 text-amber-950 border-amber-300"
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    {lateNightGuard.severity === "closed"
                      ? "Lewat Jadwal Terakhir"
                      : "Mepet Kereta Terakhir"}
                  </span>
                )}
              {floodAlerts.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border bg-rose-50 text-rose-900 border-rose-200">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  Waspada Genangan
                </span>
              )}
              {liveAlerts.length > 0 && (
                <span
                  className={`inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded border ${
                    liveAlerts[0].report.category === "Pengalihan"
                      ? "bg-rose-50 text-rose-900 border-rose-200"
                      : liveAlerts[0].isAdverse
                      ? "bg-amber-50 text-amber-950 border-amber-300"
                      : "bg-emerald-50 text-emerald-800 border-emerald-200"
                  }`}
                >
                  {liveAlerts[0].isAdverse ? (
                    <AlertTriangle className="w-3 h-3" />
                  ) : (
                    <Radio className="w-3 h-3" />
                  )}
                  {liveAlerts[0].isAdverse
                    ? `Live: ${liveAlerts[0].report.category}`
                    : "Terpantau Lancar"}
                </span>
              )}
            </div>
            <div className="mt-1.5 text-xs font-medium text-zinc-500 tabular-nums">
              {startClock} – {arrivalClock} WIB
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-base font-extrabold text-zinc-900 tabular-nums leading-tight">
              {formatDuration(route.totalMinutes)}
            </div>
            <div className="text-xs font-bold text-emerald-700 tabular-nums mt-0.5 flex items-center justify-end gap-1.5">
              {route.fare.integrationSavings > 0 && (
                <span className="text-[11px] font-normal line-through text-zinc-400">
                  {formatRupiah(route.fare.normalTotal)}
                </span>
              )}
              <span>{formatRupiah(route.fare.finalTotal)}</span>
            </div>
          </div>
        </div>

        {/* Full chain including access legs & transit legs */}
        <div className="flex items-center flex-wrap gap-1.5 mt-2.5">
          {route.legs
            .filter((l) => l.type !== "transfer")
            .map((leg, idx, arr) => {
              if (leg.type === "waypoint") {
                return (
                  <React.Fragment key={`wp-pill-${idx}`}>
                    <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold px-1.5 py-0.5 rounded bg-sky-700 text-white">
                      {leg.badge}
                    </span>
                    {idx < arr.length - 1 && (
                      <ArrowRight className="w-3 h-3 text-zinc-400" />
                    )}
                  </React.Fragment>
                );
              }
              if (leg.type === "access") {
                const AccessIcon =
                  leg.transportType === "walk"
                    ? Footprints
                    : leg.transportType === "gtfs_feeder"
                    ? Bus
                    : leg.transportType === "ojol_or_angkot"
                    ? Bike
                    : Car;
                return (
                  <React.Fragment key={`acc-pill-${idx}`}>
                    <span
                      className={`inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded ${
                        leg.transportType === "gtfs_feeder"
                          ? "text-white"
                          : "bg-zinc-100 text-zinc-800 border border-zinc-300"
                      }`}
                      style={
                        leg.transportType === "gtfs_feeder"
                          ? { backgroundColor: leg.feederColor ?? "#0F766E" }
                          : undefined
                      }
                    >
                      <AccessIcon className="w-3 h-3" />
                      {leg.transportType === "gtfs_feeder"
                        ? leg.feederCode ?? "Feeder"
                        : leg.transportType === "walk"
                        ? "Jalan"
                        : "Akses"}
                    </span>
                    {idx < arr.length - 1 && (
                      <ArrowRight className="w-3 h-3 text-zinc-400" />
                    )}
                  </React.Fragment>
                );
              }
              return (
                <React.Fragment key={`${leg.lineId}-${idx}`}>
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded text-white"
                    style={{ backgroundColor: leg.color }}
                  >
                    {leg.mode === "transjakarta" ||
                    leg.mode === "transjabodetabek" ||
                    leg.mode === "jaklingko" ? (
                      <Bus className="w-3 h-3" />
                    ) : (
                      <TrainFront className="w-3 h-3" />
                    )}
                    {leg.lineCode}
                  </span>
                  {idx < arr.length - 1 && (
                    <ArrowRight className="w-3 h-3 text-zinc-400" />
                  )}
                </React.Fragment>
              );
            })}
        </div>

        {/* Key metrics strip */}
        <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-zinc-100 text-[11px] text-zinc-600 tabular-nums">
          <div className="flex items-center gap-1">
            <RouteIcon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span className="font-semibold text-zinc-800">
              {route.totalDistanceKm.toFixed(1)} km
            </span>
          </div>
          <div className="flex items-center gap-1 justify-center">
            <Repeat className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span>
              {route.transferCount === 0
                ? "Langsung"
                : `${route.transferCount}x transit`}
            </span>
            {route.transferCount > 0 &&
              route.legs
                .filter((l) => l.type === "transfer")
                .every((l) => l.covered) && (
                <span className="text-[9.5px] font-extrabold px-1 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 shrink-0">
                  Teduh
                </span>
              )}
          </div>
          <div className="flex items-center gap-1 justify-end">
            <Footprints className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span>
              {route.totalWalkMeters > 0
                ? `±${Math.max(1, Math.round(route.totalWalkMeters / 75))}m (${route.totalWalkMeters} m)`
                : "0 m"}
            </span>
          </div>
        </div>
      </div>

      {/* Expanded Details */}
      {isSelected && (
        <div className="px-3.5 pb-4 pt-3 bg-[#F6F5F1] border-t border-zinc-200 space-y-3.5">
          {/* Primary Live Trip Navigator CTA + 1-Click Save Favorite Route */}
          {(onStartNavigation || onToggleFavorite) && (
            <div className="flex items-center gap-1.5">
              {onStartNavigation && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartNavigation();
                  }}
                  className={`flex-1 min-w-0 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-extrabold transition shadow-xs ${
                    isActiveTrip
                      ? "bg-emerald-700 hover:bg-emerald-800 text-white"
                      : "bg-zinc-900 hover:bg-zinc-800 text-white"
                  }`}
                >
                  {isActiveTrip ? (
                    <>
                      <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse shrink-0" />
                      <span className="truncate">Buka Panduan Live</span>
                    </>
                  ) : (
                    <>
                      <Navigation className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">Mulai Jalan + Alarm GPS</span>
                    </>
                  )}
                </button>
              )}
              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite();
                  }}
                  title={
                    isFavorite
                      ? "Hapus dari Rute Favorit"
                      : "Simpan rute ini ke Rute Favorit (1-klik)"
                  }
                  aria-pressed={isFavorite}
                  className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-extrabold transition shrink-0 ${
                    isFavorite
                      ? "bg-amber-50 border-amber-400 text-amber-900"
                      : "bg-white border-zinc-200 hover:border-zinc-900 text-zinc-800"
                  }`}
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isFavorite ? "fill-amber-500 text-amber-600" : "text-zinc-500"
                    }`}
                  />
                  <span>{isFavorite ? "Tersimpan" : "Simpan"}</span>
                </button>
              )}
            </div>
          )}

          {/* Quick Share Actions (2x2 symmetrical grid — zero 2-line wrap in sidebar & mobile) */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleOpenWhatsApp}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold whitespace-nowrap transition"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Kirim WA</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!pngBusy) setShowPngMenu((v) => !v);
              }}
              disabled={pngBusy}
              title="Buat & bagikan kartu rute gambar PNG untuk WA, IG Story, atau X"
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-white text-[11px] font-bold whitespace-nowrap transition disabled:opacity-60 ${
                showPngMenu
                  ? "bg-sky-900 ring-2 ring-sky-300"
                  : "bg-sky-700 hover:bg-sky-800"
              }`}
            >
              {copiedKind === "png" ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>PNG Siap</span>
                </>
              ) : (
                <>
                  <ImageDown className="w-3.5 h-3.5 shrink-0" />
                  <span>{pngBusy ? "Membuat..." : "Kartu PNG"}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={(e) => handleCopy("text", e)}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 text-[11px] font-bold whitespace-nowrap transition"
            >
              {copiedKind === "text" ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span>Salin Teks</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={(e) => handleCopy("link", e)}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 text-[11px] font-bold whitespace-nowrap transition"
            >
              {copiedKind === "link" ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span>Salin Link</span>
                </>
              )}
            </button>
          </div>

          {showPngMenu && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="rounded-xl bg-sky-50/90 border border-sky-200 p-2 flex flex-wrap items-center justify-between gap-1.5"
            >
              <span className="text-[10.5px] font-bold text-sky-950 px-1">
                Pilih format kartu PNG (link {SITE_HOST} tercantum):
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => handleShareCardPng("feed", e)}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-sky-100 border border-sky-300 text-sky-950 text-[10.5px] font-extrabold transition"
                >
                  Feed / WA (4:5)
                </button>
                <button
                  type="button"
                  onClick={(e) => handleShareCardPng("story", e)}
                  className="px-2.5 py-1 rounded-lg bg-sky-800 hover:bg-sky-900 text-white text-[10.5px] font-extrabold transition"
                >
                  IG Story (9:16)
                </button>
              </div>
            </div>
          )}

          {/* Origin Station Park & Ride Quick Info (if starting station supports motor/car parking) */}
          {originParking && (
            <div className="rounded-xl bg-sky-50/80 border border-sky-200 px-3 py-2 text-[11px] text-sky-950 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold inline-flex items-center gap-1.5 truncate">
                  <ParkingSquare className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                  <span className="truncate">
                    Park &amp; Ride di {originParking.stationName}
                  </span>
                </span>
                <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-white border border-sky-200 text-sky-800 shrink-0">
                  {originParking.info.overnight ? "Bisa Inap" : "Harian"}
                </span>
              </div>
              <div className="text-[10.5px] text-sky-900 leading-snug">
                <span className="font-semibold">Motor:</span>{" "}
                {originParking.info.motorRate}
                {originParking.info.carRate
                  ? ` · Mobil: ${originParking.info.carRate}`
                  : ""}
              </div>
            </div>
          )}

          {/* Live Flood Warnings near stations/access points on THIS route */}
          {floodAlerts.length > 0 && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/90 p-2.5 space-y-1.5 text-[11px] text-rose-950">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-extrabold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-700" />
                  Peringatan Banjir / Genangan Dekat Rute
                </span>
              </div>
              <div className="space-y-1">
                {floodAlerts.map(({ flood, stationName, distanceMeters }) => (
                  <div
                    key={flood.id}
                    className="rounded-lg bg-white/90 border border-rose-200/80 px-2.5 py-1.5 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2 font-bold">
                      <span className="truncate">
                        Dekat {stationName} (±{distanceMeters} m)
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 shrink-0">
                        {flood.depthCm ? `±${flood.depthCm} cm` : "Genangan"}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-rose-900/90 leading-snug">
                      {flood.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Smart Live Community Alerts matching stations/corridors on THIS route */}
          {liveAlerts.length > 0 && (
            <div
              className={`rounded-xl border p-2.5 space-y-2 text-[11px] ${
                liveAlerts[0].report.category === "Pengalihan"
                  ? "bg-rose-50/90 border-rose-200 text-rose-950"
                  : liveAlerts[0].isAdverse
                  ? "bg-amber-50/90 border-amber-300 text-amber-950"
                  : "bg-emerald-50/80 border-emerald-200 text-emerald-950"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-extrabold">
                  {liveAlerts[0].isAdverse ? (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Radio className="w-3.5 h-3.5 shrink-0" />
                  )}
                  Laporan Lapangan di Jalur Ini
                </span>
                {onOpenLiveReports && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenLiveReports();
                    }}
                    className="text-[10.5px] font-bold underline opacity-80 hover:opacity-100 shrink-0"
                  >
                    Cek / Lapor
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                {liveAlerts.slice(0, 2).map(({ report }) => (
                  <div
                    key={report.id}
                    className="rounded-lg bg-white/85 border border-black/10 px-2.5 py-1.5 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-zinc-900 truncate">
                        {report.area}
                      </span>
                      <span className="text-[10px] font-bold text-zinc-600 shrink-0 tabular-nums">
                        {report.category} ·{" "}
                        {formatReportAgeId(report.created_at, nowMs)}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-700 leading-snug">
                      {report.message}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] text-zinc-500">
                      <span>Oleh {report.reporter_name}</span>
                      {report.confirm_count > 1 && (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-zinc-700">
                          <ThumbsUp className="w-2.5 h-2.5" />
                          {report.confirm_count} konfirmasi
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {liveAlerts[0].isAdverse &&
                cleanerAlternativeIdx !== null &&
                onSelectAlternative && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectAlternative(cleanerAlternativeIdx);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold transition"
                  >
                    <span>Coba rute alternatif lebih lancar</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
            </div>
          )}

          {/* Route-Level Last-Train Countdown & Late-Night AMARI 24h Guard */}
          {lastTrainCountdown && !lastTrainCountdown.allAmari24h && (
            <div
              className={`rounded-xl border p-2.5 space-y-1.5 text-[11px] ${
                lastTrainCountdown.status === "closed"
                  ? "bg-rose-50 border-rose-200 text-rose-950"
                  : lastTrainCountdown.status === "critical" ||
                    lastTrainCountdown.transferMissRisk
                  ? "bg-amber-50 border-amber-300 text-amber-950"
                  : "bg-indigo-50/75 border-indigo-200 text-indigo-950"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0">
                  <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-extrabold leading-snug">
                      Hitung Mundur Kereta Terakhir:{" "}
                      <span className="tabular-nums">
                        {lastTrainCountdown.status === "closed"
                          ? "Sudah lewat"
                          : `Sisa ${lastTrainCountdown.countdownText}`}
                      </span>
                    </div>
                    <p className="leading-relaxed opacity-90">
                      Menuju keberangkatan terakhir{" "}
                      <strong className="tabular-nums">
                        {lastTrainCountdown.lastDeparture} WIB
                      </strong>{" "}
                      ({lastTrainCountdown.lineCode} dari{" "}
                      {lastTrainCountdown.fromStationName}).
                    </p>
                  </div>
                </div>
                {lastTrainCountdown.transferMissRisk && (
                  <span className="shrink-0 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9.5px] font-extrabold uppercase tracking-wide">
                    Risiko Tertinggal Transit Terakhir
                  </span>
                )}
              </div>
              {lateNightGuard?.canSuggestAmari &&
                onSwitchToAmariOnly &&
                !isAmariOnlyMode && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSwitchToAmariOnly();
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold transition"
                  >
                    <Moon className="w-3 h-3" />
                    <span>Cari Alternatif Bus AMARI 24 Jam</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
            </div>
          )}

          {lateNightGuard &&
            (!lastTrainCountdown || lastTrainCountdown.allAmari24h) && (
            <div
              className={`rounded-xl border p-2.5 space-y-2 text-[11px] ${
                lateNightGuard.severity === "closed"
                  ? "bg-rose-50 border-rose-200 text-rose-950"
                  : lateNightGuard.severity === "urgent"
                  ? "bg-amber-50 border-amber-300 text-amber-950"
                  : lateNightGuard.severity === "amari_safe"
                  ? "bg-emerald-50/80 border-emerald-200 text-emerald-950"
                  : "bg-zinc-100 border-zinc-200 text-zinc-800"
              }`}
            >
              <div className="flex items-start gap-2">
                {lateNightGuard.severity === "amari_safe" ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="font-extrabold">{lateNightGuard.title}</div>
                  <p className="leading-relaxed opacity-90">
                    {lateNightGuard.detail}
                  </p>
                </div>
              </div>
              {lateNightGuard.canSuggestAmari &&
                onSwitchToAmariOnly &&
                !isAmariOnlyMode && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSwitchToAmariOnly();
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold transition"
                  >
                    <Moon className="w-3 h-3" />
                    <span>Cari Alternatif Bus AMARI 24 Jam</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
            </div>
          )}

          {route.fare.specialFareEvent?.isActiveNow && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-950 flex items-start gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-extrabold">
                  Tarif Khusus Rp 1 Berlaku — {route.fare.specialFareEvent.title}
                </div>
                <p className="text-[10.5px] opacity-90">
                  {route.fare.specialFareEvent.detail}
                </p>
              </div>
            </div>
          )}

          {route.timeContextNote && (
            <div className="rounded-lg bg-white border border-zinc-200 border-l-4 border-l-zinc-900 px-3 py-2 text-[11px] text-zinc-700 flex items-start gap-2">
              {route.isNightAmariMode ? (
                <Moon className="w-3.5 h-3.5 text-zinc-800 shrink-0 mt-0.5" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
              )}
              <span>{route.timeContextNote}</span>
            </div>
          )}
          {/* Time breakdown bar */}
          <div className="grid grid-cols-3 gap-1.5 bg-white border border-zinc-200 rounded-lg p-2 text-center tabular-nums">
            <div>
              <div className="text-[10px] text-zinc-500">Naik Transum</div>
              <div className="text-xs font-bold text-zinc-900">
                {route.totalRideMinutes} mnt
              </div>
            </div>
            <div className="border-x border-zinc-100">
              <div className="text-[10px] text-zinc-500">Est. Tunggu</div>
              <div className="text-xs font-bold text-zinc-900">
                {route.totalWaitMinutes} mnt
              </div>
            </div>
            <div>
              <div className="text-[10px] text-zinc-500">Akses & Transit</div>
              <div className="text-xs font-bold text-zinc-900">
                {route.totalAccessMinutes +
                  (route.legs
                    .filter((l) => l.type === "transfer")
                    .reduce((s, l) => s + l.walkMinutes, 0))} mnt
              </div>
            </div>
          </div>

          {/* Step-by-step Timetable */}
          <div className="space-y-2.5">
            {route.legs.map((leg, idx) => {
              const sched = legSchedule[idx];

              if (leg.type === "waypoint") {
                return (
                  <div
                    key={`waypoint-${idx}`}
                    className="rounded-lg bg-sky-50 border border-sky-200 p-2.5 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-sky-700 text-white text-[10.5px] font-extrabold flex items-center justify-center shrink-0">
                        {leg.badge}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-sky-950 truncate">
                          Tiba di {leg.pointName}
                        </div>
                        <div className="text-[10.5px] text-sky-800 truncate">
                          Lanjut etape berikutnya menuju {leg.nextBadge}:{" "}
                          {leg.nextPointName}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-bold text-sky-900 tabular-nums">
                        {sched.startClock}
                      </span>
                      {leg.stationId && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onFocusStation(leg.stationId!);
                          }}
                          className="p-1 rounded bg-white border border-sky-200 text-sky-800 hover:border-sky-700"
                          title="Fokus titik singgah di peta"
                        >
                          <MapPin className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              }

              if (leg.type === "access") {
                const AccessIcon =
                  leg.transportType === "walk"
                    ? Footprints
                    : leg.transportType === "gtfs_feeder"
                    ? Bus
                    : leg.transportType === "ojol_or_angkot"
                    ? Bike
                    : Car;
                const isFeeder = leg.transportType === "gtfs_feeder";
                return (
                  <div
                    key={`access-${idx}`}
                    className={`rounded-lg p-3 text-xs space-y-1.5 ${
                      isFeeder
                        ? "bg-white border border-teal-300 text-zinc-900"
                        : "bg-zinc-900 text-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold">
                        {isFeeder && leg.feederCode ? (
                          <span
                            className="text-[10px] font-extrabold px-1.5 py-0.5 rounded text-white shrink-0"
                            style={{
                              backgroundColor: leg.feederColor ?? "#0F766E",
                            }}
                          >
                            {leg.feederCode}
                          </span>
                        ) : (
                          <AccessIcon className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                        )}
                        <span>
                          {leg.stage === "first_mile"
                            ? `Akses Awal: ${leg.transportLabel}`
                            : `Akses Akhir: ${leg.transportLabel}`}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-bold tabular-nums shrink-0 ${
                          isFeeder ? "text-emerald-700" : "text-emerald-300"
                        }`}
                      >
                        {leg.estimatedFare === 0
                          ? "Rp 0 (Gratis)"
                          : isFeeder
                          ? formatRupiah(leg.estimatedFare)
                          : `Est. ${formatRupiah(leg.estimatedFare)}`}
                      </span>
                    </div>
                    <div
                      className={`flex items-center gap-2 text-[11px] tabular-nums ${
                        isFeeder ? "text-zinc-500" : "text-zinc-300"
                      }`}
                    >
                      <span>
                        {sched.startClock} – {sched.endClock}
                      </span>
                      <span>|</span>
                      <span>±{leg.minutes} mnt</span>
                      <span>|</span>
                      <span>
                        {leg.distanceKm < 1
                          ? `${leg.distanceMeters} m`
                          : `${leg.distanceKm.toFixed(1)} km`}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] leading-relaxed ${
                        isFeeder ? "text-zinc-700" : "text-zinc-200"
                      }`}
                    >
                      {leg.guidance}
                    </p>
                  </div>
                );
              }

              if (leg.type === "transfer") {
                return (
                  <div
                    key={`transfer-${idx}`}
                    className={`rounded-lg border p-2.5 text-xs ${
                      leg.covered
                        ? "bg-emerald-50/75 border-emerald-200"
                        : "bg-amber-50 border-amber-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`font-bold flex items-center gap-1.5 ${
                          leg.covered ? "text-emerald-950" : "text-amber-950"
                        }`}
                      >
                        <Footprints
                          className={`w-3.5 h-3.5 shrink-0 ${
                            leg.covered ? "text-emerald-700" : "text-amber-700"
                          }`}
                        />
                        <span>{leg.facility}</span>
                      </div>
                      <span
                        className={`text-[10.5px] font-extrabold px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                          leg.covered
                            ? "bg-white border border-emerald-200 text-emerald-900"
                            : "bg-white border border-amber-200 text-amber-900"
                        }`}
                      >
                        Jalan ±{leg.walkMinutes} mnt ({leg.distanceMeters} m)
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 flex-wrap text-[10.5px]">
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold ${
                          leg.covered
                            ? "bg-emerald-700 text-white"
                            : "bg-amber-200/80 text-amber-950"
                        }`}
                      >
                        <Umbrella className="w-3 h-3 shrink-0" />
                        {leg.covered
                          ? "Transit Beratap · Aman Hujan"
                          : "Area Terbuka · Siapkan Payung"}
                      </span>
                      <span
                        className={`tabular-nums font-semibold ${
                          leg.covered ? "text-emerald-800" : "text-amber-800"
                        }`}
                      >
                        {sched.startClock}–{sched.endClock}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] mt-1.5 leading-relaxed ${
                        leg.covered ? "text-emerald-950/85" : "text-amber-950/85"
                      }`}
                    >
                      {leg.instructions}
                    </p>
                  </div>
                );
              }

              const meta = MODE_META[leg.mode];
              const intermediateStops = leg.stationIds.slice(1, -1);
              const stopsOpen = Boolean(expandedStops[idx]);
              const platformTip = getPlatformGuidance(
                leg.lineId,
                leg.fromStationId,
                leg.directionLabel
              );
              const exitTip = getStationExitGuidance(leg.toStationId);
              const stationWindow = getStationDepartureWindow(
                leg.lineId,
                leg.fromStationId,
                leg.toStationId
              );
              const lastService = getLastServiceAlert(
                leg.lineId,
                departureTime,
                leg.fromStationId,
                leg.toStationId
              );

              return (
                <div
                  key={`ride-${idx}`}
                  className="bg-white rounded-lg border border-zinc-200 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="text-[10.5px] font-bold px-2 py-0.5 rounded text-white shrink-0"
                        style={{ backgroundColor: leg.color }}
                      >
                        {leg.lineCode}
                      </span>
                      <span className="text-xs font-bold text-zinc-900 truncate">
                        {leg.lineName}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-zinc-900 tabular-nums shrink-0">
                      {leg.fare === 0 &&
                      (leg.mode === "transjakarta" ||
                        leg.mode === "transjabodetabek")
                        ? "Rp 0 (Lanjut)"
                        : formatRupiah(leg.fare)}
                    </span>
                  </div>

                  <div
                    className="pl-3 border-l-2 space-y-2 ml-1"
                    style={{ borderColor: leg.color }}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusStation(leg.fromStationId);
                        }}
                        className="text-xs font-bold text-zinc-900 hover:underline text-left"
                      >
                        {leg.fromStationName}
                      </button>
                      <span className="text-[11px] font-semibold text-zinc-500 tabular-nums shrink-0">
                        {sched.startClock}
                      </span>
                    </div>

                    <div className="text-[11px] text-zinc-500 space-y-1">
                      <div>
                        {leg.directionLabel} | Interval ±{leg.headwayMinutes} mnt
                      </div>
                      {stationWindow && !stationWindow.is24h && (
                        <div className="text-[10.5px] text-zinc-500 tabular-nums">
                          Est. lewat {leg.fromStationName}:{" "}
                          <span className="font-semibold text-zinc-700">
                            {stationWindow.firstAtStation} –{" "}
                            {stationWindow.lastAtStation} WIB
                          </span>
                        </div>
                      )}
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-zinc-600 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-zinc-400" />
                          {leg.rideMinutes} mnt (+{leg.waitMinutes} mnt tunggu)
                        </span>
                        <span>|</span>
                        <span>{leg.distanceKm.toFixed(1)} km</span>
                        <span>|</span>
                        <span>{leg.stopCount} perhentian</span>
                      </div>

                      {platformTip && (
                        <div className="mt-1.5 rounded-lg bg-[#F6F5F1] border border-zinc-200 px-2.5 py-1.5 text-[10.5px] text-zinc-800 space-y-0.5">
                          <div className="font-bold text-zinc-900">
                            Peron: {platformTip.platform}
                          </div>
                          {platformTip.carTip && (
                            <div className="text-zinc-600 leading-snug">
                              {platformTip.carTip}
                            </div>
                          )}
                        </div>
                      )}

                      {lastService && (
                        <div
                          className={`mt-1.5 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-semibold flex items-start gap-1.5 ${
                            lastService.severity === "closed" ||
                            lastService.severity === "urgent"
                              ? "bg-rose-50 border-rose-200 text-rose-900"
                              : "bg-amber-50 border-amber-200 text-amber-900"
                          }`}
                        >
                          <Clock className="w-3 h-3 shrink-0 mt-0.5" />
                          <span>{lastService.text}</span>
                        </div>
                      )}

                      {intermediateStops.length > 0 && (
                        <div className="pt-0.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedStops((prev) => ({
                                ...prev,
                                [idx]: !prev[idx],
                              }));
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-700 hover:text-zinc-950"
                          >
                            {stopsOpen ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                            {stopsOpen
                              ? "Sembunyikan stasiun dilewati"
                              : `Lihat ${intermediateStops.length} stasiun/halte dilewati`}
                          </button>

                          {stopsOpen && (
                            <ul className="mt-1.5 pl-2 space-y-1 border-l border-zinc-200">
                              {intermediateStops.map((stId, stopIdx) => {
                                const st = STATION_MAP[stId];
                                const fallbackName =
                                  leg.stopNames?.[stopIdx + 1];
                                if (!st && !fallbackName) return null;
                                if (!st) {
                                  return (
                                    <li
                                      key={stId}
                                      className="inline-flex items-center gap-1.5 text-[11px] text-zinc-600"
                                    >
                                      <MapPin className="w-2.5 h-2.5 text-zinc-400 shrink-0" />
                                      <span>{fallbackName}</span>
                                    </li>
                                  );
                                }
                                return (
                                  <li key={stId}>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onFocusStation(stId);
                                      }}
                                      className="inline-flex items-center gap-1.5 text-[11px] text-zinc-600 hover:text-zinc-950"
                                    >
                                      <MapPin className="w-2.5 h-2.5 text-zinc-400" />
                                      {st.name}
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onFocusStation(leg.toStationId);
                        }}
                        className="text-xs font-bold text-zinc-900 hover:underline text-left"
                      >
                        {leg.toStationName}
                      </button>
                      <span className="text-[11px] font-semibold text-zinc-500 tabular-nums shrink-0">
                        {sched.endClock}
                      </span>
                    </div>

                    {exitTip && (
                      <div className="rounded-lg bg-emerald-50/65 border border-emerald-200/80 px-2.5 py-1.5 text-[10.5px] text-emerald-950 leading-snug">
                        <span className="font-bold text-emerald-900">
                          Pintu Keluar &amp; Akses:{" "}
                        </span>
                        <span className="text-emerald-900/90">{exitTip}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-1.5 border-t border-zinc-100 flex items-center justify-between text-[10.5px] text-zinc-500">
                    <span>{meta.operator}</span>
                    <span
                      className="font-bold px-1.5 py-0.5 rounded"
                      style={{
                        backgroundColor: meta.tintBg,
                        color: meta.tintText,
                      }}
                    >
                      {meta.shortLabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Complete Fare & Commuter Budget Breakdown */}
          <div className="rounded-lg bg-white border border-zinc-200 p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-bold text-zinc-900">
                <Receipt className="w-3.5 h-3.5 text-zinc-600" />
                Rincian Tarif & Estimasi Biaya
              </div>
              <span className="font-extrabold text-emerald-700 tabular-nums">
                {formatRupiah(route.fare.finalTotal)}
              </span>
            </div>

            <div className="space-y-1.5 text-[11px]">
              {route.fare.items.map((item, i) => (
                <div
                  key={`${item.mode}-${i}`}
                  className="flex items-start justify-between gap-2 text-zinc-600"
                >
                  <div>
                    <div className="font-medium text-zinc-800">{item.label}</div>
                    {item.note && (
                      <div className="text-[10px] text-zinc-500">
                        {item.note}
                      </div>
                    )}
                  </div>
                  <span className="font-semibold text-zinc-800 tabular-nums shrink-0">
                    {formatRupiah(item.amount)}
                  </span>
                </div>
              ))}

              {route.fare.integrationSavings > 0 && (
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-dashed border-zinc-200 text-emerald-800 font-semibold">
                  <span>Potongan Tarif Integrasi JakLingko</span>
                  <span className="tabular-nums">
                    -{formatRupiah(route.fare.integrationSavings)}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 text-[11px] tabular-nums">
              <div className="bg-[#F6F5F1] rounded-md px-2.5 py-1.5">
                <div className="text-[10px] text-zinc-500">Pulang-Pergi (PP)</div>
                <div className="font-bold text-zinc-900">
                  {formatRupiah(route.fare.roundTripTotal)}
                </div>
              </div>
              <div className="bg-[#F6F5F1] rounded-md px-2.5 py-1.5">
                <div className="text-[10px] text-zinc-500">
                  Komuter 22 Hari Kerja
                </div>
                <div className="font-bold text-zinc-900">
                  {formatRupiah(route.fare.monthlyWorkdaysTotal)}
                </div>
              </div>
            </div>

            {taxiSavings > 5000 && (
              <div className="text-[11px] text-zinc-700 bg-emerald-50/75 border border-emerald-200/80 rounded-lg px-2.5 py-2 space-y-1.5 tabular-nums">
                <div className="leading-relaxed">
                  Hemat sekitar{" "}
                  <strong className="text-emerald-800">
                    {formatRupiah(taxiSavings * 44)}/bln
                  </strong>{" "}
                  ({formatRupiah(taxiSavings)}/jalan vs taksi online) dan kurangi
                  emisi{" "}
                  <strong className="text-emerald-800">
                    ±{monthlyCo2SavedKg} kg CO₂/bln
                  </strong>
                  .
                </div>
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const originLabel = originPoint?.name ?? "Asal";
                    const destLabel = destPoint?.name ?? "Tujuan";
                    const summary = `Hitung ongkos komuter di JaboTransit (${originLabel} → ${destLabel}):\n- Sekali jalan: ${formatRupiah(route.fare.finalTotal)} (${formatDuration(route.totalMinutes)})\n- PP 22 hari kerja: ${formatRupiah(route.fare.monthlyWorkdaysTotal)}/bln\n- Estimasi hemat vs taksi online: ±${formatRupiah(taxiSavings * 44)}/bln & ±${monthlyCo2SavedKg} kg CO₂\nCek rute kamu: ${shareUrl}`;
                    try {
                      await navigator.clipboard.writeText(summary);
                      setCopiedKind("budget");
                      setTimeout(() => setCopiedKind(null), 2000);
                      window.dispatchEvent(new Event("jabotran:gratitude"));
                    } catch {
                      // ignore clipboard restriction
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-emerald-300 hover:border-emerald-700 text-emerald-900 text-[10.5px] font-bold transition"
                >
                  {copiedKind === "budget" ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-700" />
                      Ringkasan Hemat Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3 text-emerald-700" />
                      Salin Ringkasan Hemat Bulanan
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Subtle inline voluntary Saweria nudge right beneath route savings */}
            <a
              href="https://saweria.co/mosyahi"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-between gap-2 rounded-lg bg-amber-50/75 hover:bg-amber-100/80 border border-amber-200/90 px-2.5 py-2 text-[11px] text-amber-950 transition"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Coffee className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span className="truncate font-medium">
                  Terbantu rute ini? Dukung tetap gratis
                </span>
              </span>
              <span className="inline-flex items-center gap-0.5 font-extrabold text-amber-900 shrink-0">
                <span>Saweria</span>
                <ExternalLink className="w-3 h-3" />
              </span>
            </a>

            <div className="pt-2 border-t border-zinc-100">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-700 mb-1.5">
                <CreditCard className="w-3.5 h-3.5 text-zinc-500" />
                Kartu / Pembayaran yang Disiapkan:
              </div>
              <div className="flex flex-wrap gap-1">
                {route.fare.cardsRecommended.map((card) => (
                  <span
                    key={card}
                    className="text-[10.5px] bg-[#F6F5F1] border border-zinc-200 text-zinc-800 px-2 py-0.5 rounded"
                  >
                    {card}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default React.memo(RouteDetailCard);
