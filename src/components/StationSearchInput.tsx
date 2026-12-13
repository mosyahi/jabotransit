"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bus,
  Crosshair,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  TrainFront,
  X,
} from "lucide-react";
import { MODE_META, STATIONS } from "@/lib/transitData";
import {
  GtfsNetworkData,
  GtfsStopSearchResult,
  searchGtfsStops,
} from "@/lib/gtfsFeeders";
import { LocationPoint, Station } from "@/lib/types";

interface StationSearchInputProps {
  badgeText: string;
  badgeColor: string;
  placeholder: string;
  value: LocationPoint | null;
  onChange: (point: LocationPoint | null) => void;
  onRequestGps: () => void;
  onRequestMapPick: () => void;
  gpsLoading?: boolean;
  gtfsNetwork?: GtfsNetworkData | null;
  onRequestGtfsLoad?: () => void;
}

interface GeocodeItem {
  id: string;
  name: string;
  subtitle: string;
  lat: number;
  lng: number;
}

export default function StationSearchInput({
  badgeText,
  badgeColor,
  placeholder,
  value,
  onChange,
  onRequestGps,
  onRequestMapPick,
  gpsLoading = false,
  gtfsNetwork = null,
  onRequestGtfsLoad,
}: StationSearchInputProps) {
  const [query, setQuery] = useState(value?.name ?? "");
  const [open, setOpen] = useState(false);
  const [geoResults, setGeoResults] = useState<GeocodeItem[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value?.name ?? "");
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        if (value) setQuery(value.name);
      }
    };
    document.addEventListener("pointerdown", handleClickOutside);
    return () =>
      document.removeEventListener("pointerdown", handleClickOutside);
  }, [value]);

  // Debounced live Nominatim geocoding for arbitrary addresses/places in Jabodetabek
  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 3 || (value && trimmed === value.name)) {
      setGeoResults([]);
      setGeoLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setGeoLoading(true);
      try {
        const res = await fetch(
          `/api/geocode?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setGeoResults(Array.isArray(data.results) ? data.results : []);
        }
      } catch {
        // ignore abort/offline errors
      } finally {
        setGeoLoading(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, value]);

  const filteredStations: Station[] = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (value && q === value.name.toLowerCase())) {
      return STATIONS.filter((s) => s.isHub).slice(0, 8);
    }
    return STATIONS.filter((s) => {
      const inName = s.name.toLowerCase().includes(q);
      const inArea = s.area.toLowerCase().includes(q);
      const inAlias = s.aliases?.some((a) => a.toLowerCase().includes(q));
      const inHub = s.hubName?.toLowerCase().includes(q);
      return inName || inArea || inAlias || inHub;
    }).slice(0, 6);
  }, [query, value]);

  // Search all 7,045 official Transjakarta GTFS Bus Stops (Non-BRT, Mikrotrans, Transjabo, Royaltrans)
  const filteredGtfsStops: GtfsStopSearchResult[] = React.useMemo(() => {
    const q = query.trim();
    if (!gtfsNetwork || q.length < 2 || (value && q === value.name)) {
      return [];
    }
    const coreNames = new Set(
      filteredStations.map((s) =>
        s.name
          .toLowerCase()
          .replace(/^(stasiun|halte tj|halte transjabodetabek|halte mikrotrans|mrt|lrtj?)\s+/i, "")
      )
    );
    return searchGtfsStops(gtfsNetwork, q, 8)
      .filter((st) => !coreNames.has(st.name.toLowerCase()))
      .slice(0, 6);
  }, [gtfsNetwork, query, value, filteredStations]);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <span
          className="absolute left-2.5 w-5 h-5 rounded-full text-[10px] font-extrabold text-white flex items-center justify-center shrink-0"
          style={{ backgroundColor: badgeColor }}
        >
          {badgeText}
        </span>
        <input
          type="text"
          value={query}
          onFocus={() => {
            setOpen(true);
            onRequestGtfsLoad?.();
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            onRequestGtfsLoad?.();
            if (!e.target.value) onChange(null);
          }}
          placeholder={placeholder}
          className="w-full pl-9 pr-8 py-2.5 text-[13px] font-medium bg-[#F6F5F1] border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-zinc-900 transition"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              onChange(null);
              setOpen(true);
            }}
            aria-label={`Hapus input ${badgeText}`}
            className="absolute right-2 p-1 text-zinc-400 hover:text-zinc-700 rounded-md hover:bg-zinc-200/60"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <Search className="absolute right-2.5 w-3.5 h-3.5 text-zinc-400 pointer-events-none" />
        )}
      </div>

      {open && (
        <div className="absolute z-50 mt-1.5 w-full bg-white border border-zinc-200 rounded-xl shadow-xl max-h-64 sm:max-h-80 overflow-y-auto">
          {/* Quick Flexible Location Pickers: GPS & Pick on Map */}
          <div className="grid grid-cols-2 gap-1.5 p-2 bg-[#F6F5F1] border-b border-zinc-200">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onRequestGps();
              }}
              disabled={gpsLoading}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-white border border-zinc-200 hover:border-zinc-900 text-[11.5px] font-bold text-zinc-800 transition"
            >
              {gpsLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-600" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5 text-sky-700" />
              )}
              Lokasi Saya
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onRequestMapPick();
              }}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-white border border-zinc-200 hover:border-zinc-900 text-[11.5px] font-bold text-zinc-800 transition"
            >
              <Crosshair className="w-3.5 h-3.5 text-amber-700" />
              Pilih di Peta
            </button>
          </div>

          {/* Section 1: Transit Stations / Stops */}
          {filteredStations.length > 0 && (
            <div>
              <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                Stasiun & Halte Transum
              </div>
              {filteredStations.map((station) => (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => {
                    onChange({
                      kind: "station",
                      stationId: station.id,
                      name: station.name,
                      subtitle: station.area,
                      lat: station.lat,
                      lng: station.lng,
                    });
                    setQuery(station.name);
                    setOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#F6F5F1] transition flex items-start justify-between gap-2 border-b border-zinc-100 last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <TrainFront className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                      <span className="text-[12.5px] font-semibold text-zinc-900 truncate">
                        {station.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-500 pl-5 truncate">
                      {station.area}
                      {station.aliases && station.aliases.length > 0
                        ? ` | ${station.aliases.slice(0, 2).join(", ")}`
                        : ""}
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1 shrink-0 pt-0.5">
                    {station.modes.slice(0, 2).map((m) => (
                      <span
                        key={m}
                        className="text-[9.5px] font-bold px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: MODE_META[m].tintBg,
                          color: MODE_META[m].tintText,
                        }}
                      >
                        {MODE_META[m].shortLabel}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Section 1B: Official Transjakarta Non-BRT / Mikrotrans / Transjabo Bus Stops (7,045 GTFS stops) */}
          {filteredGtfsStops.length > 0 && (
            <div className="border-t border-zinc-200">
              <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-sky-700">
                Bus Stop Non-BRT & Feeder Transjakarta
              </div>
              {filteredGtfsStops.map((stop) => (
                <button
                  key={`gtfs-stop-${stop.stopIndex}`}
                  type="button"
                  onClick={() => {
                    onChange({
                      kind: "custom",
                      name: stop.name,
                      subtitle: `Bus Stop ${stop.categoryLabel} (${stop.routeCodes
                        .slice(0, 5)
                        .join(", ")})`,
                      lat: stop.lat,
                      lng: stop.lng,
                    });
                    setQuery(stop.name);
                    setOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#F6F5F1] transition flex items-start justify-between gap-2 border-b border-zinc-100 last:border-b-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Bus className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                      <span className="text-[12.5px] font-semibold text-zinc-900 truncate">
                        {stop.name}
                      </span>
                    </div>
                    <div className="text-[10.5px] text-zinc-500 pl-5 truncate">
                      {stop.categoryLabel} · Melayani{" "}
                      {stop.routeCodes.slice(0, 6).join(", ")}
                      {stop.routeCodes.length > 6
                        ? ` +${stop.routeCodes.length - 6}`
                        : ""}
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1 shrink-0 pt-0.5 max-w-[96px]">
                    {stop.routeCodes.slice(0, 3).map((code) => (
                      <span
                        key={code}
                        className="text-[9.5px] font-extrabold px-1.5 py-0.5 rounded text-white"
                        style={{ backgroundColor: stop.badgeColor }}
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Section 2: Arbitrary Jabodetabek Addresses / Landmarks via OpenStreetMap */}
          {(geoLoading || geoResults.length > 0) && (
            <div className="border-t border-zinc-200">
              <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                <span>Lokasi / Alamat di Luar Stasiun</span>
                {geoLoading && <Loader2 className="w-3 h-3 animate-spin" />}
              </div>
              {geoResults.map((place) => (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => {
                    onChange({
                      kind: "custom",
                      name: place.name,
                      subtitle: place.subtitle,
                      lat: place.lat,
                      lng: place.lng,
                    });
                    setQuery(place.name);
                    setOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#F6F5F1] transition flex items-start gap-2 border-b border-zinc-100 last:border-b-0"
                >
                  <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-zinc-900 truncate">
                      {place.name}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      {place.subtitle}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {filteredStations.length === 0 &&
            filteredGtfsStops.length === 0 &&
            !geoLoading &&
            geoResults.length === 0 && (
              <div className="px-3 py-4 text-xs text-zinc-500 text-center space-y-1">
                <div>Ketik minimal 3 huruf nama jalan, mall, atau kawasan di Jabodetabek.</div>
                <div className="inline-flex items-center gap-1 text-[11px] text-zinc-700 font-semibold">
                  <Navigation className="w-3 h-3" />
                  Atau gunakan tombol Lokasi Saya / Pilih di Peta di atas.
                </div>
              </div>
            )}
        </div>
      )}
    </div>
  );
}
