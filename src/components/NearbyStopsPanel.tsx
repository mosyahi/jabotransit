"use client";

import React, { useMemo } from "react";
import { Compass, MapPin, Navigation, TrainFront } from "lucide-react";
import { GtfsNetworkData } from "@/lib/gtfsFeeders";
import { haversineKm } from "@/lib/routing";
import { getLinesForStation, STATIONS } from "@/lib/transitData";
import { LocationPoint } from "@/lib/types";

interface NearbyStopsPanelProps {
  center: { lat: number; lng: number };
  gtfsNetwork: GtfsNetworkData | null;
  onFocusStation: (stationId: string) => void;
  onFocusCoords: (lat: number, lng: number, zoom?: number) => void;
  onSetDestination: (point: LocationPoint) => void;
}

interface NearbyItem {
  key: string;
  kind: "core" | "gtfs";
  stationId?: string;
  name: string;
  subtitle: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  badges: Array<{ code: string; color: string }>;
}

export default function NearbyStopsPanel({
  center,
  gtfsNetwork,
  onFocusStation,
  onFocusCoords,
  onSetDestination,
}: NearbyStopsPanelProps) {
  // Pre-build stopIndex -> serving GTFS routes map once per network load
  const gtfsStopRoutesMap = useMemo(() => {
    const map = new Map<number, Array<{ code: string; color: string }>>();
    if (!gtfsNetwork) return map;
    for (const r of gtfsNetwork.routes) {
      for (const stopIdx of r.stops) {
        const list = map.get(stopIdx);
        if (!list) {
          map.set(stopIdx, [{ code: r.code, color: r.color }]);
        } else if (
          list.length < 5 &&
          !list.some((x) => x.code === r.code)
        ) {
          list.push({ code: r.code, color: r.color });
        }
      }
    }
    return map;
  }, [gtfsNetwork]);

  const nearbyItems = useMemo(() => {
    const coreCandidates: NearbyItem[] = [];
    for (const st of STATIONS) {
      const distM = Math.round(
        haversineKm(center.lat, center.lng, st.lat, st.lng) * 1000
      );
      if (distM > 3500) continue;
      const lines = getLinesForStation(st.id);
      coreCandidates.push({
        key: `core-${st.id}`,
        kind: "core",
        stationId: st.id,
        name: st.name,
        subtitle: st.area,
        lat: st.lat,
        lng: st.lng,
        distanceMeters: distM,
        badges: lines.slice(0, 4).map((l) => ({
          code: l.code,
          color: l.color,
        })),
      });
    }

    const gtfsCandidates: NearbyItem[] = [];
    if (gtfsNetwork) {
      const seenNames = new Set(
        coreCandidates.map((c) => c.name.toLowerCase())
      );
      for (let i = 0; i < gtfsNetwork.stops.length; i++) {
        const [name, lat, lng] = gtfsNetwork.stops[i];
        // Fast bounding-box pre-filter (~2.2 km) before Haversine
        if (Math.abs(lat - center.lat) > 0.02 || Math.abs(lng - center.lng) > 0.02) {
          continue;
        }
        const distM = Math.round(haversineKm(center.lat, center.lng, lat, lng) * 1000);
        if (distM > 1500) continue;
        const normName = name.toLowerCase();
        if (seenNames.has(normName)) continue;
        seenNames.add(normName);

        const badges = gtfsStopRoutesMap.get(i) ?? [];
        if (badges.length === 0) continue;

        gtfsCandidates.push({
          key: `gtfs-${i}`,
          kind: "gtfs",
          name,
          subtitle: "Halte / Pengumpan GTFS TJ",
          lat,
          lng,
          distanceMeters: distM,
          badges,
        });
      }
    }

    return [...coreCandidates, ...gtfsCandidates]
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .slice(0, 16);
  }, [center.lat, center.lng, gtfsNetwork, gtfsStopRoutesMap]);

  return (
    <div className="space-y-2.5">
      <div className="rounded-xl bg-white border border-zinc-200 p-3 flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-zinc-800 shrink-0" />
          <div className="min-w-0">
            <div className="font-extrabold text-zinc-900 truncate">
              Stasiun &amp; Halte di Sekitar Peta
            </div>
            <div className="text-[10.5px] text-zinc-500">
              Geser peta untuk melihat halte &amp; koridor di area tersebut
            </div>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded bg-[#F6F5F1] border border-zinc-200 font-bold text-zinc-700 tabular-nums shrink-0">
          {nearbyItems.length} titik
        </span>
      </div>

      {nearbyItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-5 text-center text-xs text-zinc-500">
          Tidak ada stasiun atau halte dalam radius 3 km dari pusat peta saat
          ini. Coba geser peta ke area Jabodetabek.
        </div>
      ) : (
        <div className="space-y-1.5">
          {nearbyItems.map((item) => (
            <div
              key={item.key}
              className="bg-white rounded-xl border border-zinc-200 hover:border-zinc-400 p-2.5 space-y-2 transition"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (item.kind === "core" && item.stationId) {
                      onFocusStation(item.stationId);
                    } else {
                      onFocusCoords(item.lat, item.lng, 16);
                    }
                  }}
                  className="text-left min-w-0 flex-1 group"
                >
                  <div className="flex items-center gap-1.5">
                    {item.kind === "core" ? (
                      <TrainFront className="w-3.5 h-3.5 text-zinc-800 shrink-0" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    )}
                    <span className="text-xs font-extrabold text-zinc-950 group-hover:underline truncate">
                      {item.name}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-zinc-500 mt-0.5 truncate">
                    {item.subtitle}
                  </div>
                </button>

                <span className="text-[11px] font-extrabold text-zinc-700 tabular-nums bg-[#F6F5F1] border border-zinc-200 px-2 py-0.5 rounded shrink-0">
                  {item.distanceMeters < 1000
                    ? `${item.distanceMeters} m`
                    : `${(item.distanceMeters / 1000).toFixed(1)} km`}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex flex-wrap gap-1">
                  {item.badges.map((b) => (
                    <span
                      key={b.code}
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded text-white"
                      style={{ backgroundColor: b.color }}
                    >
                      {b.code}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onSetDestination(
                      item.kind === "core" && item.stationId
                        ? {
                            kind: "station",
                            stationId: item.stationId,
                            name: item.name,
                            subtitle: item.subtitle,
                            lat: item.lat,
                            lng: item.lng,
                          }
                        : {
                            kind: "custom",
                            name: item.name,
                            subtitle: item.subtitle,
                            lat: item.lat,
                            lng: item.lng,
                          }
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[10.5px] font-bold transition shrink-0"
                >
                  <Navigation className="w-2.5 h-2.5" />
                  Ke Sini
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
