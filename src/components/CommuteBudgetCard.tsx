"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Bus,
  Calculator,
  Car,
  ParkingSquare,
  TrainFront,
} from "lucide-react";
import {
  findFlexibleTransitRoutes,
  formatDuration,
  formatRupiah,
} from "@/lib/routing";
import { GtfsNetworkData } from "@/lib/gtfsFeeders";
import { MODE_ORDER } from "@/lib/transitData";
import { PARK_AND_RIDE_MAP } from "@/lib/parkAndRide";
import { RecentTrip, RouteOption } from "@/lib/types";

interface CommuteBudgetCardProps {
  favoriteTrips: RecentTrip[];
  departureTime: Date | null;
  gtfsData?: GtfsNetworkData | null;
  onApplyTrip: (trip: RecentTrip) => void;
}

const DAILY_PARKING_MOTOR = 6000;
const DAILY_PARKING_CAR = 15000;

interface ComparisonEntry {
  key: string;
  label: string;
  badge: string;
  kind: "rail" | "bus" | "mixed";
  route: RouteOption;
  oneWay: number;
  dailyRoundTrip: number;
  monthlyTotal: number;
}

function classifyRouteKind(route: RouteOption): "rail" | "bus" | "mixed" {
  const railModes = new Set([
    "krl",
    "mrt",
    "lrt_jabodebek",
    "lrt_jakarta",
    "ka_bandara",
  ]);
  const hasRail = route.modesUsed.some((m) => railModes.has(m));
  const hasBus = route.modesUsed.some((m) => !railModes.has(m));
  if (hasRail && !hasBus) return "rail";
  if (hasBus && !hasRail) return "bus";
  return "mixed";
}

function shortPlace(name: string): string {
  return name.replace(/^(Stasiun|Halte TJ|MRT|LRTJ|LRT|Terminal)\s+/i, "");
}

export default function CommuteBudgetCard({
  favoriteTrips,
  departureTime,
  gtfsData = null,
  onApplyTrip,
}: CommuteBudgetCardProps) {
  const [selectedFavId, setSelectedFavId] = useState<string>(
    favoriteTrips[0]?.id ?? ""
  );
  const [workdays, setWorkdays] = useState<20 | 22 | 26>(22);
  const [parkingType, setParkingType] = useState<"none" | "motor" | "car">(
    "none"
  );

  const selectedFav = useMemo(
    () =>
      favoriteTrips.find((t) => t.id === selectedFavId) ??
      favoriteTrips[0] ??
      null,
    [favoriteTrips, selectedFavId]
  );

  const originParkingTip = useMemo(() => {
    const sid = selectedFav?.origin.stationId;
    if (!sid) return null;
    return PARK_AND_RIDE_MAP[sid] ?? null;
  }, [selectedFav]);

  const dailyParking =
    parkingType === "motor"
      ? DAILY_PARKING_MOTOR
      : parkingType === "car"
      ? DAILY_PARKING_CAR
      : 0;

  const comparison = useMemo(() => {
    if (!selectedFav) return { entries: [] as ComparisonEntry[], taxiMonthly: 0 };

    const fastestList = findFlexibleTransitRoutes(
      selectedFav.origin,
      selectedFav.dest,
      MODE_ORDER,
      "fastest",
      departureTime,
      false,
      gtfsData,
      false
    );
    const cheapestList = findFlexibleTransitRoutes(
      selectedFav.origin,
      selectedFav.dest,
      MODE_ORDER,
      "cheapest",
      departureTime,
      false,
      gtfsData,
      false
    );

    const uniqueBySig = new Map<string, RouteOption>();
    for (const r of [...fastestList, ...cheapestList]) {
      const sig = r.legs
        .map((l) =>
          l.type === "ride"
            ? `${l.lineId}:${l.fromStationId}-${l.toStationId}`
            : l.type
        )
        .join("|");
      if (!uniqueBySig.has(sig)) uniqueBySig.set(sig, r);
    }

    const candidates = Array.from(uniqueBySig.values());
    const entries: ComparisonEntry[] = [];
    const usedIds = new Set<string>();

    const pushEntry = (key: string, label: string, badge: string, route?: RouteOption) => {
      if (!route || usedIds.has(route.id) || entries.length >= 3) return;
      usedIds.add(route.id);
      const oneWay = route.fare.finalTotal;
      const dailyRoundTrip = oneWay * 2 + dailyParking;
      entries.push({
        key,
        label,
        badge,
        kind: classifyRouteKind(route),
        route,
        oneWay,
        dailyRoundTrip,
        monthlyTotal: dailyRoundTrip * workdays,
      });
    };

    const bestFastest = fastestList[0];
    const bestCheapest = cheapestList[0];
    pushEntry("fastest", "Opsi Tercepat", "Tercepat", bestFastest);
    pushEntry("cheapest", "Opsi Termurah", "Termurah", bestCheapest);

    // Add distinct rail-only or bus-only option if available
    const railAlt = candidates.find(
      (r) => !usedIds.has(r.id) && classifyRouteKind(r) === "rail"
    );
    const busAlt = candidates.find(
      (r) => !usedIds.has(r.id) && classifyRouteKind(r) === "bus"
    );
    if (railAlt) pushEntry("rail", "Opsi Kereta (KRL/MRT/LRT)", "Rel", railAlt);
    else if (busAlt) pushEntry("bus", "Opsi Bus / Transjabodetabek", "Bus", busAlt);

    const maxTaxiOneWay = candidates.reduce(
      (max, r) => Math.max(max, r.fare.estimatedTaxiComparison),
      0
    );
    const taxiMonthly = maxTaxiOneWay * 2 * workdays;

    return { entries, taxiMonthly };
  }, [selectedFav, departureTime, gtfsData, dailyParking, workdays]);

  if (!selectedFav) return null;

  const cheapestEntry = comparison.entries.reduce<ComparisonEntry | null>(
    (best, cur) => (!best || cur.monthlyTotal < best.monthlyTotal ? cur : best),
    null
  );
  const fastestEntry = comparison.entries.find((e) => e.key === "fastest") ?? null;
  const saveVsFastest =
    cheapestEntry && fastestEntry && cheapestEntry.key !== fastestEntry.key
      ? Math.max(0, fastestEntry.monthlyTotal - cheapestEntry.monthlyTotal)
      : 0;
  const saveVsTaxi = cheapestEntry
    ? Math.max(0, comparison.taxiMonthly - cheapestEntry.monthlyTotal)
    : 0;

  return (
    <div className="mt-2 rounded-xl bg-white border border-amber-200 p-3 space-y-2.5 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 font-extrabold text-zinc-900">
          <Calculator className="w-3.5 h-3.5 text-amber-700" />
          Kalkulator Ongkos Komuter Bulanan
        </div>
        <button
          type="button"
          onClick={() => onApplyTrip(selectedFav)}
          className="text-[10.5px] font-bold text-amber-800 hover:underline inline-flex items-center gap-0.5"
        >
          Buka Rute
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {/* Favorite Route Picker */}
      {favoriteTrips.length > 1 && (
        <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-0.5">
          {favoriteTrips.map((fav) => {
            const active = fav.id === selectedFav.id;
            return (
              <button
                key={`budget-${fav.id}`}
                type="button"
                onClick={() => setSelectedFavId(fav.id)}
                className={`px-2 py-1 rounded-lg border text-[10px] font-bold whitespace-nowrap transition ${
                  active
                    ? "bg-zinc-900 text-white border-zinc-900"
                    : "bg-[#FAF9F7] text-zinc-700 border-zinc-200 hover:border-zinc-400"
                }`}
              >
                {shortPlace(fav.origin.name)} → {shortPlace(fav.dest.name)}
              </button>
            );
          })}
        </div>
      )}

      {/* Workdays & Park & Ride Controls */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
            Hari Kerja / Bulan
          </div>
          <div className="flex items-center gap-1">
            {([20, 22, 26] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setWorkdays(days)}
                className={`flex-1 py-1 rounded-lg border text-[10.5px] font-extrabold transition tabular-nums ${
                  workdays === days
                    ? "bg-amber-600 text-white border-amber-700"
                    : "bg-[#FAF9F7] text-zinc-700 border-zinc-200 hover:border-amber-400"
                }`}
              >
                {days} hr
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 inline-flex items-center gap-1">
            <ParkingSquare className="w-3 h-3 text-zinc-600" />
            Park &amp; Ride
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                { id: "none", label: "Tidak" },
                { id: "motor", label: "Motor" },
                { id: "car", label: "Mobil" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setParkingType(opt.id)}
                className={`flex-1 py-1 rounded-lg border text-[10.5px] font-extrabold transition ${
                  parkingType === opt.id
                    ? "bg-zinc-900 text-white border-zinc-900"
                    : "bg-[#FAF9F7] text-zinc-700 border-zinc-200 hover:border-zinc-400"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {parkingType !== "none" && (
        <div className="rounded-lg bg-[#FAF9F7] border border-zinc-200 px-2.5 py-1.5 text-[10.5px] text-zinc-700">
          {originParkingTip ? (
            <>
              <span className="font-bold text-zinc-900">
                {originParkingTip.operator}:
              </span>{" "}
              {parkingType === "motor"
                ? originParkingTip.motorRate
                : originParkingTip.carRate ?? "Parkir mobil terbatas"}
              .{" "}
              <span className="text-zinc-500">
                (Estimasi hitungan: {formatRupiah(dailyParking)}/hari)
              </span>
            </>
          ) : (
            <span>
              Estimasi parkir {parkingType === "motor" ? "motor" : "mobil"}:{" "}
              <strong>{formatRupiah(dailyParking)}/hari</strong> (
              {formatRupiah(dailyParking * workdays)}/bln).
            </span>
          )}
        </div>
      )}

      {/* Comparison Rows */}
      <div className="space-y-1.5">
        {comparison.entries.map((entry) => {
          const isBestMonthly = cheapestEntry?.key === entry.key;
          return (
            <div
              key={entry.key}
              className={`rounded-xl border p-2 space-y-1 ${
                isBestMonthly
                  ? "bg-emerald-50/70 border-emerald-200"
                  : "bg-[#FAF9F7] border-zinc-200"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {entry.kind === "bus" ? (
                    <Bus className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  ) : (
                    <TrainFront className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                  )}
                  <span className="font-extrabold text-zinc-900 truncate">
                    {entry.label}
                  </span>
                  <span className="text-[9.5px] font-bold text-zinc-500 shrink-0">
                    {formatDuration(entry.route.totalMinutes)}
                  </span>
                </div>
                <span className="text-[11.5px] font-extrabold text-zinc-950 tabular-nums shrink-0">
                  {formatRupiah(entry.monthlyTotal)}/bln
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-zinc-600 tabular-nums">
                <span>
                  Sekali jalan: <strong>{formatRupiah(entry.oneWay)}</strong>
                </span>
                <span>
                  PP/hari ({parkingType === "none" ? "transit" : `+ parkir`}):{" "}
                  <strong>{formatRupiah(entry.dailyRoundTrip)}</strong>
                </span>
              </div>
            </div>
          );
        })}

        {/* Online Taxi Benchmark */}
        {comparison.taxiMonthly > 0 && (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-2.5 py-2 flex items-center justify-between gap-2 text-[10.5px] text-zinc-600">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Car className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              Pembanding Taksi Online (PP × {workdays} hr)
            </span>
            <span className="font-bold text-zinc-700 tabular-nums shrink-0">
              ±{formatRupiah(comparison.taxiMonthly)}/bln
            </span>
          </div>
        )}
      </div>

      {/* Savings Callout */}
      {(saveVsFastest > 0 || saveVsTaxi > 0) && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[10.5px] text-emerald-950 leading-relaxed tabular-nums">
          {saveVsFastest > 0 && (
            <div>
              Pilih opsi termurah menghemat{" "}
              <strong>{formatRupiah(saveVsFastest)}/bulan</strong> dibanding
              opsi tercepat.
            </div>
          )}
          {saveVsTaxi > 0 && (
            <div>
              Hemat <strong>±{formatRupiah(saveVsTaxi)}/bulan</strong> dibanding
              taksi online PP.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
