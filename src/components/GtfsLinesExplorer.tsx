"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  MapPin,
  Search,
  X,
} from "lucide-react";
import {
  getResolvedGtfsStops,
  GTFS_CATEGORY_META,
  GtfsCategory,
  GtfsNetworkData,
  GtfsRouteItem,
} from "@/lib/gtfsFeeders";

interface GtfsLinesExplorerProps {
  gtfsNetwork: GtfsNetworkData | null;
  loading: boolean;
  selectedGtfsId: string | null;
  onSelectGtfsRoute: (route: GtfsRouteItem | null) => void;
  onFlyToPoint: (lat: number, lng: number, zoom?: number) => void;
}

const CATEGORY_ORDER: GtfsCategory[] = [
  "mikrotrans",
  "non_brt",
  "brt",
  "transjabodetabek",
  "royaltrans",
  "wisata",
];

export default function GtfsLinesExplorer({
  gtfsNetwork,
  loading,
  selectedGtfsId,
  onSelectGtfsRoute,
  onFlyToPoint,
}: GtfsLinesExplorerProps) {
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState<GtfsCategory | "all">(
    "mikrotrans"
  );
  const [visibleLimit, setVisibleLimit] = useState(30);

  const filtered = useMemo(() => {
    if (!gtfsNetwork) return [];
    const q = query.trim().toLowerCase();
    return gtfsNetwork.routes.filter((r) => {
      if (catFilter !== "all" && r.cat !== catFilter) return false;
      if (!q) return true;
      if (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.desc.toLowerCase().includes(q)
      ) {
        return true;
      }
      // Also match stop names along the route!
      return r.stops.some((idx) => {
        const st = gtfsNetwork.stops[idx];
        return st && st[0].toLowerCase().includes(q);
      });
    });
  }, [gtfsNetwork, query, catFilter]);

  if (loading && !gtfsNetwork) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 flex flex-col items-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-zinc-700" />
        <span>Memuat 241 rute GTFS resmi Transjakarta & Mikrotrans...</span>
      </div>
    );
  }

  if (!gtfsNetwork) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        Data GTFS Transjakarta gagal dimuat. Coba muat ulang halaman.
      </div>
    );
  }

  const displayed = filtered.slice(0, visibleLimit);

  return (
    <div className="space-y-3">
      {/* Instant Search Box */}
      <div className="relative flex items-center">
        <Search className="absolute left-3 w-3.5 h-3.5 text-zinc-400 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setVisibleLimit(30);
          }}
          placeholder="Cari kode JAK, non-BRT, atau nama halte (misal: JAK.45, 6C, Kemang)..."
          className="w-full pl-8 pr-8 py-2 text-xs bg-white border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Hapus pencarian GTFS"
            className="absolute right-2.5 p-1 text-zinc-400 hover:text-zinc-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => {
            setCatFilter("all");
            setVisibleLimit(30);
          }}
          className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition ${
            catFilter === "all"
              ? "bg-zinc-900 text-white border-zinc-900"
              : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400"
          }`}
        >
          Semua ({gtfsNetwork.stats.totalRoutes})
        </button>
        {CATEGORY_ORDER.map((cat) => {
          const count = gtfsNetwork.stats.byCategory[cat] ?? 0;
          if (count === 0) return null;
          const meta = GTFS_CATEGORY_META[cat];
          const active = catFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCatFilter(cat);
                setVisibleLimit(30);
              }}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition ${
                active
                  ? "text-white border-transparent"
                  : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400"
              }`}
              style={active ? { backgroundColor: meta.color } : undefined}
            >
              {meta.shortLabel} ({count})
            </button>
          );
        })}
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-[11px] text-zinc-500">
        <span>
          Menampilkan <strong className="text-zinc-800">{displayed.length}</strong>{" "}
          dari <strong className="text-zinc-800">{filtered.length}</strong> rute
          resmi
        </span>
        {selectedGtfsId && (
          <button
            type="button"
            onClick={() => onSelectGtfsRoute(null)}
            className="text-[10.5px] font-bold text-zinc-700 hover:text-zinc-950 underline"
          >
            Hapus sorotan peta
          </button>
        )}
      </div>

      {/* Route Cards */}
      <div className="space-y-1.5">
        {displayed.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-5 text-center text-xs text-zinc-500">
            Rute atau halte tidak ditemukan di data GTFS. Coba ubah kategori ke{" "}
            <strong>Semua</strong> atau gunakan kata kunci lain.
          </div>
        ) : (
          displayed.map((route) => {
            const isOpen = selectedGtfsId === route.id;
            const resolvedStops = isOpen
              ? getResolvedGtfsStops(gtfsNetwork, route)
              : [];
            return (
              <div
                key={route.id}
                className={`rounded-xl border transition overflow-hidden ${
                  isOpen
                    ? "border-zinc-900 bg-white shadow-sm"
                    : "border-zinc-200 bg-white hover:border-zinc-300"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectGtfsRoute(isOpen ? null : route)}
                  className="w-full text-left p-2.5 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[10.5px] font-extrabold px-2 py-0.5 rounded text-white shrink-0"
                        style={{ backgroundColor: route.color }}
                      >
                        {route.code}
                      </span>
                      <span className="text-xs font-bold text-zinc-900 truncate">
                        {route.name}
                      </span>
                    </div>
                    <div className="flex items-center flex-wrap gap-2 mt-1 text-[10.5px] text-zinc-500 tabular-nums">
                      <span>{route.desc}</span>
                      <span>|</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="w-3 h-3 text-zinc-400" />
                        ±{route.headway} mnt
                      </span>
                      <span>|</span>
                      <span>{route.stops.length} halte</span>
                    </div>
                  </div>
                  <div className="text-zinc-400 pt-1 shrink-0">
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-3 pb-3 pt-2 bg-[#F6F5F1] border-t border-zinc-200 space-y-2">
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <div className="bg-white rounded-lg p-2 border border-zinc-200">
                        <div className="text-zinc-500 text-[10px]">
                          Jam Layanan
                        </div>
                        <div className="font-bold text-zinc-900 tabular-nums">
                          {route.hours}
                        </div>
                      </div>
                      <div className="bg-white rounded-lg p-2 border border-zinc-200">
                        <div className="text-zinc-500 text-[10px]">Tarif</div>
                        <div className="font-bold text-emerald-700">
                          {route.fareLabel}
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-lg border border-zinc-200 p-2 space-y-1 max-h-56 overflow-y-auto">
                      {resolvedStops.map((st, idx) => (
                        <button
                          key={`${route.id}-st-${idx}`}
                          type="button"
                          onClick={() => onFlyToPoint(st.lat, st.lng, 15.2)}
                          className="w-full flex items-center gap-2 py-1 px-1.5 rounded hover:bg-[#F6F5F1] text-left group"
                        >
                          <MapPin
                            className="w-3 h-3 shrink-0"
                            style={{ color: route.color }}
                          />
                          <span className="text-[11.5px] font-medium text-zinc-800 group-hover:text-zinc-950 truncate">
                            {idx + 1}. {st.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {filtered.length > visibleLimit && (
        <button
          type="button"
          onClick={() => setVisibleLimit((n) => n + 40)}
          className="w-full py-2 rounded-xl bg-white border border-zinc-200 hover:border-zinc-900 text-xs font-bold text-zinc-800 transition"
        >
          Tampilkan lebih banyak ({filtered.length - visibleLimit} rute lagi)
        </button>
      )}

      <div className="text-[10.5px] text-zinc-400 text-center pt-1">
        Sumber data: GTFS Statis Resmi PT Transportasi Jakarta (CC BY 4.0)
      </div>
    </div>
  );
}
