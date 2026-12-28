"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Cloud,
  CloudDrizzle,
  CloudLightning,
  CloudRain,
  Droplets,
  MapPin,
  MessageSquarePlus,
  Moon,
  Newspaper,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sun,
  Thermometer,
  Umbrella,
  Waves,
  Wind,
} from "lucide-react";
import { MODE_META, MODE_ORDER } from "@/lib/transitData";
import { getTariff2027BannerInfo } from "@/lib/farePolicy";
import { LiveStatusPayload, TransitMode } from "@/lib/types";
import LiveVisitorBadge from "./LiveVisitorBadge";
import LiveReportsBoard from "./LiveReportsBoard";

export type LiveSubTab = "ringkasan" | "laporan" | "cuaca" | "update";

interface LiveDashboardPanelProps {
  liveStatus: LiveStatusPayload | null;
  liveLoading: boolean;
  onRefreshLive: () => void;
  onFocusStation: (stationId: string) => void;
  onFocusCoords?: (lat: number, lng: number, zoom?: number) => void;
  onEnableCoveredRoutes: () => void;
  onSwitchToAmari: () => void;
  preferCovered: boolean;
  requestedSubTab?: { tab: LiveSubTab; openForm?: boolean; nonce: number } | null;
}

function LiveWeatherIcon({
  code,
  className = "w-4 h-4",
}: {
  code: number;
  className?: string;
}) {
  if (code >= 95) return <CloudLightning className={className} />;
  if (code >= 61) return <CloudRain className={className} />;
  if (code >= 51) return <CloudDrizzle className={className} />;
  if (code >= 2) return <Cloud className={className} />;
  return <Sun className={className} />;
}

function getModeLiveStatus(
  mode: TransitMode,
  hour: number,
  period: LiveStatusPayload["servicePeriod"]
): {
  statusLabel: string;
  tone: "ok" | "peak" | "promo" | "night" | "closed";
  detail: string;
} {
  const isPeak = period === "sibuk_pagi" || period === "sibuk_sore";
  const isPromo = period === "pagi_promo";

  switch (mode) {
    case "krl": {
      if (hour >= 0 && hour < 4) {
        return {
          statusLabel: "Tutup",
          tone: "closed",
          detail: "Buka kembali 04:00 WIB",
        };
      }
      if (isPeak) {
        return {
          statusLabel: "Padat",
          tone: "peak",
          detail: "Tiap 5–7 mnt · Rp 3–14rb",
        };
      }
      return {
        statusLabel: "Normal",
        tone: "ok",
        detail: "Tiap 10–15 mnt · s.d 23:55",
      };
    }
    case "mrt": {
      if (hour >= 0 && hour < 5) {
        return {
          statusLabel: "Tutup",
          tone: "closed",
          detail: "Buka kembali 05:00 WIB",
        };
      }
      if (isPeak) {
        return {
          statusLabel: "Sibuk",
          tone: "peak",
          detail: "Tiap 5 mnt · Rp 3–14rb",
        };
      }
      return {
        statusLabel: "Normal",
        tone: "ok",
        detail: "Tiap 10 mnt · s.d 24:00",
      };
    }
    case "lrt_jabodebek": {
      if (hour >= 23 || hour < 5) {
        return {
          statusLabel: "Tutup",
          tone: "closed",
          detail: "Buka kembali 05:30 WIB",
        };
      }
      if (isPeak) {
        return {
          statusLabel: "Peak",
          tone: "peak",
          detail: "Tiap 6–8 mnt · Maks Rp 20rb",
        };
      }
      return {
        statusLabel: "Off-Peak",
        tone: "ok",
        detail: "Tiap 10–12 mnt · Maks Rp 10rb",
      };
    }
    case "lrt_jakarta": {
      if (hour >= 23 || hour < 5) {
        return {
          statusLabel: "Tutup",
          tone: "closed",
          detail: "Buka kembali 05:30 WIB",
        };
      }
      return {
        statusLabel: "Normal",
        tone: "ok",
        detail: "Tiap 10 mnt · Flat Rp 5rb",
      };
    }
    case "transjakarta": {
      if (isPromo) {
        return {
          statusLabel: "Promo 2rb",
          tone: "promo",
          detail: "Tarif pagi 05:00–07:00 WIB",
        };
      }
      if (hour >= 22 || hour < 5) {
        return {
          statusLabel: "AMARI 24J",
          tone: "night",
          detail: "Bus malam koridor utama · Rp 3.5rb",
        };
      }
      return {
        statusLabel: isPeak ? "Ramai" : "24 Jam",
        tone: isPeak ? "peak" : "ok",
        detail: "Tiap 3–8 mnt · Rp 3.5rb",
      };
    }
    case "transjabodetabek": {
      if (hour >= 22 || hour < 5) {
        return {
          statusLabel: "Tutup",
          tone: "closed",
          detail: "Buka kembali 05:00 WIB",
        };
      }
      if (isPromo) {
        return {
          statusLabel: "Promo 2rb",
          tone: "promo",
          detail: "Tarif pagi 05:00–07:00 WIB",
        };
      }
      return {
        statusLabel: isPeak ? "Ramai" : "Aktif",
        tone: isPeak ? "peak" : "ok",
        detail: "Tol Ekspres · Rp 3.5rb",
      };
    }
    case "ka_bandara": {
      if (hour >= 23 || hour < 5) {
        return {
          statusLabel: "Tutup",
          tone: "closed",
          detail: "Buka kembali 05:00 WIB",
        };
      }
      return {
        statusLabel: "Aktif",
        tone: "ok",
        detail: "Tiap 30 mnt · via Rawa Buaya",
      };
    }
    case "jaklingko": {
      if (hour >= 22 || hour < 5) {
        return {
          statusLabel: "Tutup",
          tone: "closed",
          detail: "Buka kembali 05:00 WIB",
        };
      }
      return {
        statusLabel: "Gratis Rp 0",
        tone: "promo",
        detail: "Wajib tap kartu · 05–22 WIB",
      };
    }
  }
}

const MAJOR_HUB_WATCH: Array<{
  stationId: string;
  label: string;
  modesHint: string;
  peakSensitivity: "high" | "med";
}> = [
  {
    stationId: "krl-manggarai",
    label: "Manggarai",
    modesHint: "KRL · KA Bandara · LRTJ",
    peakSensitivity: "high",
  },
  {
    stationId: "krl-tanah-abang",
    label: "Tanah Abang",
    modesHint: "KRL Rangkas · Cikarang",
    peakSensitivity: "high",
  },
  {
    stationId: "mrt-dukuh-atas",
    label: "Dukuh Atas",
    modesHint: "MRT · KRL · LRT · TJ",
    peakSensitivity: "high",
  },
  {
    stationId: "lrt-cawang",
    label: "Cawang",
    modesHint: "LRT JBD · TJ · Transjabo",
    peakSensitivity: "high",
  },
  {
    stationId: "mrt-blok-m",
    label: "Blok M / CSW",
    modesHint: "MRT · TJ · Transjabo",
    peakSensitivity: "med",
  },
  {
    stationId: "krl-bogor",
    label: "St. Bogor",
    modesHint: "KRL Bogor · BisKita",
    peakSensitivity: "med",
  },
];

function getToneClasses(tone: "ok" | "peak" | "promo" | "night" | "closed") {
  switch (tone) {
    case "peak":
      return "bg-amber-50 text-amber-900 border-amber-200";
    case "promo":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "night":
      return "bg-indigo-50 text-indigo-900 border-indigo-200";
    case "closed":
      return "bg-zinc-100 text-zinc-500 border-zinc-200";
    default:
      return "bg-emerald-50/70 text-emerald-800 border-emerald-200/80";
  }
}

export default function LiveDashboardPanel({
  liveStatus,
  liveLoading,
  onRefreshLive,
  onFocusStation,
  onFocusCoords,
  onEnableCoveredRoutes,
  onSwitchToAmari,
  preferCovered,
  requestedSubTab = null,
}: LiveDashboardPanelProps) {
  const [subTab, setSubTab] = useState<LiveSubTab>("ringkasan");
  const [autoOpenReportForm, setAutoOpenReportForm] = useState(false);

  useEffect(() => {
    if (!requestedSubTab) return;
    setSubTab(requestedSubTab.tab);
    if (requestedSubTab.openForm) {
      setAutoOpenReportForm(true);
    }
  }, [requestedSubTab]);

  const wibHour = useMemo(() => {
    if (typeof liveStatus?.wibHour === "number") return liveStatus.wibHour;
    try {
      const h = new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        hour12: false,
      }).format(new Date());
      return Number(h) || 12;
    } catch {
      return 12;
    }
  }, [liveStatus?.wibHour]);

  const period = liveStatus?.servicePeriod ?? "normal";
  const crowdLevel =
    liveStatus?.crowdLevel ??
    (period === "sibuk_pagi" || period === "sibuk_sore"
      ? "padat"
      : period === "pagi_promo"
      ? "sedang"
      : "rendah");

  const rainyCitiesCount = useMemo(
    () => (liveStatus?.weather ?? []).filter((w) => w.isRain).length,
    [liveStatus?.weather]
  );

  const periodBadge =
    crowdLevel === "padat"
      ? {
          label: "Padat / Sibuk",
          cls: "bg-amber-50 text-amber-900 border-amber-200",
          dot: "bg-amber-500",
        }
      : crowdLevel === "sedang"
      ? {
          label: "Mulai Ramai",
          cls: "bg-sky-50 text-sky-900 border-sky-200",
          dot: "bg-sky-500",
        }
      : period === "malam_amari"
      ? {
          label: "Mode Malam",
          cls: "bg-indigo-50 text-indigo-900 border-indigo-200",
          dot: "bg-indigo-500",
        }
      : {
          label: "Lancar",
          cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
          dot: "bg-emerald-500",
        };

  return (
    <div className="space-y-3">
      {/* Unified Light Hero Card: Live Status + Active Tariff + Online Stats */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-3.5 space-y-2.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="relative flex h-2 w-2 shrink-0">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${periodBadge.dot}`}
              />
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${periodBadge.dot}`}
              />
            </span>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500 truncate">
              Pantauan Live Jabodetabek
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {liveStatus?.wibTime && (
              <span className="text-[11px] font-extrabold text-zinc-800 bg-[#F6F5F1] border border-zinc-200 px-2 py-0.5 rounded-lg tabular-nums">
                {liveStatus.wibTime}
              </span>
            )}
            <button
              type="button"
              onClick={onRefreshLive}
              disabled={liveLoading}
              aria-label="Perbarui info live"
              title="Perbarui status & cuaca terbaru"
              className="p-1.5 rounded-lg bg-[#F6F5F1] border border-zinc-200 text-zinc-600 hover:text-zinc-950 hover:border-zinc-400 transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${liveLoading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {liveStatus ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-[15px] font-extrabold text-zinc-950 leading-tight">
                {liveStatus.servicePeriodLabel}
              </h2>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border shrink-0 ${periodBadge.cls}`}
              >
                {periodBadge.label}
              </span>
            </div>
            <p className="text-[11.5px] text-zinc-600 leading-relaxed">
              {liveStatus.servicePeriodDetail}
            </p>
            {liveStatus.activeTariffHint && (
              <div className="flex items-center gap-1.5 rounded-xl bg-[#FAF9F7] border border-zinc-200/80 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="truncate">{liveStatus.activeTariffHint}</span>
              </div>
            )}
            {liveStatus.specialFareEvent && (
              <div
                className={`rounded-xl border px-3 py-2 space-y-0.5 ${
                  liveStatus.specialFareEvent.isActiveNow
                    ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                    : "bg-amber-50 border-amber-200 text-amber-950"
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                      liveStatus.specialFareEvent.isActiveNow
                        ? "bg-emerald-600 text-white border-emerald-700"
                        : "bg-amber-100 text-amber-900 border-amber-300"
                    }`}
                  >
                    {liveStatus.specialFareEvent.isActiveNow
                      ? `AKTIF HARI INI · ${liveStatus.specialFareEvent.badge}`
                      : `SEGERA · ${liveStatus.specialFareEvent.dateRangeLabel}`}
                  </span>
                </div>
                <div className="text-[12px] font-extrabold leading-snug pt-0.5">
                  {liveStatus.specialFareEvent.title}
                </div>
                <p className="text-[11px] leading-relaxed opacity-90">
                  {liveStatus.specialFareEvent.detail}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-zinc-500 py-1">
            Memuat status layanan &amp; cuaca Jabodetabek...
          </div>
        )}

        {/* Night AMARI Quick Switch (only shown during night service) */}
        {period === "malam_amari" && (
          <button
            type="button"
            onClick={onSwitchToAmari}
            className="w-full inline-flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950 text-[11px] font-bold hover:bg-indigo-100 transition"
          >
            <span className="inline-flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-indigo-700" />
              <span>Filter Peta ke Bus Malam AMARI 24 Jam</span>
            </span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        )}

        {/* Compact Integrated Visitor Stats Strip */}
        <LiveVisitorBadge variant="strip" />
      </div>

      {/* Rain Advisory Strip with 1-Tap Action */}
      {liveStatus?.rainWarning && (
        <div className="rounded-2xl bg-sky-50 border border-sky-200 p-3 space-y-2">
          <div className="flex items-start gap-2 text-xs text-sky-950">
            <CloudRain className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="font-extrabold flex items-center gap-1.5">
                <span>Peringatan Hujan Komuter</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white border border-sky-200 text-sky-800">
                  {rainyCitiesCount} wilayah
                </span>
              </div>
              <p className="text-[11px] text-sky-900/90 mt-0.5 leading-relaxed">
                {liveStatus.rainWarning}
              </p>
            </div>
          </div>
          {!preferCovered && (
            <button
              type="button"
              onClick={onEnableCoveredRoutes}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-[11px] font-bold transition"
            >
              <Umbrella className="w-3.5 h-3.5" />
              <span>Aktifkan Rute Teduh &amp; Minim Jalan</span>
            </button>
          )}
        </div>
      )}

      {/* 4-Segment Sub-Navigation Pill Bar (Clean & Zero Endless Scroll) */}
      <div className="grid grid-cols-4 gap-1 bg-white border border-zinc-200 rounded-xl p-1 shadow-2xs">
        {(
          [
            { id: "ringkasan", label: "Ringkasan", icon: Activity },
            { id: "laporan", label: "Laporan", icon: MessageSquarePlus },
            { id: "cuaca", label: "Cuaca", icon: CloudRain },
            { id: "update", label: "Update", icon: Newspaper },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`relative flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 py-1.5 px-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition ${
                active
                  ? "bg-zinc-900 text-white shadow-2xs"
                  : "text-zinc-600 hover:text-zinc-950 hover:bg-[#F6F5F1]"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{label}</span>
              {id === "cuaca" && rainyCitiesCount > 0 && !active && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-sky-500" />
              )}
            </button>
          );
        })}
      </div>

      {/* ==================== SUB-TAB 1: RINGKASAN ==================== */}
      {subTab === "ringkasan" && (
        <div className="space-y-3.5">
          {/* 8-Mode Live Operational Matrix */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-emerald-700" />
                Status 8 Moda Saat Ini
              </span>
              <span className="text-[10px] font-semibold text-zinc-400">
                Jadwal WIB
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {MODE_ORDER.map((m) => {
                const meta = MODE_META[m];
                const st = getModeLiveStatus(m, wibHour, period);
                return (
                  <div
                    key={m}
                    className="rounded-xl bg-white border border-zinc-200 p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-zinc-900 truncate">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span className="truncate">{meta.shortLabel}</span>
                      </span>
                      <span
                        className={`text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-md border shrink-0 ${getToneClasses(
                          st.tone
                        )}`}
                      >
                        {st.statusLabel}
                      </span>
                    </div>
                    <div className="text-[10px] text-zinc-500 truncate tabular-nums">
                      {st.detail}
                    </div>
                  </div>
                );
              })}
            </div>
            {(() => {
              const info2027 = getTariff2027BannerInfo(
                liveStatus?.updatedAt ? new Date(liveStatus.updatedAt) : null
              );
              return (
                <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-2.5 text-amber-950 space-y-1">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900">
                      {info2027.badge}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubTab("update")}
                      className="text-[10px] font-bold text-amber-900 underline"
                    >
                      Rincian →
                    </button>
                  </div>
                  <div className="text-[11.5px] font-extrabold leading-snug">
                    {info2027.title}
                  </div>
                  <p className="text-[10.5px] leading-relaxed text-amber-900/95">
                    {info2027.summary}
                  </p>
                </div>
              );
            })()}
          </div>

          {/* Hub Transit Crowd Radar (Horizontal Scroll, 1-Tap Focus on Map) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-zinc-600" />
                Estimasi Hub Utama
              </span>
              <span className="text-[10px] font-medium text-zinc-400">
                Ketuk fokus peta
              </span>
            </div>
            <div className="no-scrollbar flex items-stretch gap-2 overflow-x-auto pb-1">
              {MAJOR_HUB_WATCH.map((hub) => {
                const isBusy =
                  crowdLevel === "padat" && hub.peakSensitivity === "high";
                const isMod =
                  crowdLevel === "padat" ||
                  (crowdLevel === "sedang" && hub.peakSensitivity === "high");
                const hubStatus = isBusy
                  ? { label: "Padat", cls: "bg-amber-50 text-amber-900 border-amber-200" }
                  : isMod
                  ? { label: "Ramai", cls: "bg-sky-50 text-sky-900 border-sky-200" }
                  : { label: "Lancar", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" };
                return (
                  <button
                    key={hub.stationId}
                    type="button"
                    onClick={() => onFocusStation(hub.stationId)}
                    className="w-[148px] shrink-0 text-left rounded-xl bg-white border border-zinc-200 hover:border-zinc-900 p-2.5 space-y-1 transition"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-extrabold text-zinc-900 truncate">
                        {hub.label}
                      </span>
                      <span
                        className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${hubStatus.cls}`}
                      >
                        {hubStatus.label}
                      </span>
                    </div>
                    <div className="text-[10px] text-zinc-500 truncate">
                      {hub.modesHint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick 6-City Weather Horizontal Strip */}
          {liveStatus && liveStatus.weather.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                  <CloudRain className="w-3.5 h-3.5 text-sky-700" />
                  Cuaca {liveStatus.weather.length} Wilayah
                </span>
                <button
                  type="button"
                  onClick={() => setSubTab("cuaca")}
                  className="text-[11px] font-bold text-emerald-700 hover:underline"
                >
                  Semua →
                </button>
              </div>
              <div className="no-scrollbar flex items-stretch gap-2 overflow-x-auto pb-1">
                {liveStatus.weather.map((w) => (
                  <button
                    key={w.city}
                    type="button"
                    onClick={() => setSubTab("cuaca")}
                    className={`w-[132px] shrink-0 text-left rounded-xl border p-2.5 bg-white transition ${
                      w.isRain
                        ? "border-sky-300 bg-sky-50/35"
                        : "border-zinc-200 hover:border-zinc-400"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-zinc-900 truncate">
                        {w.city.replace(/^Jakarta\s+/i, "Jak")}
                      </span>
                      <LiveWeatherIcon
                        code={w.weatherCode}
                        className={`w-3.5 h-3.5 shrink-0 ${
                          w.isRain ? "text-sky-700" : "text-amber-500"
                        }`}
                      />
                    </div>
                    <div className="mt-1 flex items-baseline justify-between tabular-nums">
                      <span className="text-base font-extrabold text-zinc-950">
                        {w.tempC}°C
                      </span>
                      <span
                        className={`text-[10px] font-semibold truncate ${
                          w.isRain ? "text-sky-800" : "text-zinc-500"
                        }`}
                      >
                        {w.conditionLabel}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Live Flood Watch Status Card (Jabodetabek) */}
          {(() => {
            const floods = liveStatus?.floods ?? [];
            const activeCount = floods.length;
            const maxDepth = liveStatus?.floodSummary?.maxDepthCm ?? null;
            return (
              <div
                className={`rounded-2xl border p-3 space-y-2 ${
                  activeCount > 0
                    ? "bg-rose-50/80 border-rose-200 text-rose-950"
                    : "bg-white border-zinc-200 text-zinc-900"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-extrabold flex items-center gap-1.5">
                      <Waves
                        className={`w-3.5 h-3.5 shrink-0 ${
                          activeCount > 0 ? "text-rose-700" : "text-emerald-700"
                        }`}
                      />
                      <span>Pantauan Banjir Jabodetabek</span>
                    </div>
                    <p
                      className={`text-[10.5px] mt-0.5 leading-snug ${
                        activeCount > 0 ? "text-rose-900/90" : "text-zinc-500"
                      }`}
                    >
                      {activeCount > 0
                        ? `${activeCount} titik genangan/banjir aktif${
                            maxDepth ? ` (maks ±${maxDepth} cm)` : ""
                          } dalam 24 jam terakhir.`
                        : "Tidak ada laporan banjir aktif di Jabodetabek (24 jam terakhir · PetaBencana.id)."}
                    </p>
                  </div>
                  <span
                    className={`text-[9.5px] font-extrabold px-1.5 py-0.5 rounded-md border shrink-0 whitespace-nowrap ${
                      activeCount > 0
                        ? "bg-rose-100 border-rose-300 text-rose-900"
                        : "bg-emerald-50 border-emerald-200 text-emerald-800"
                    }`}
                  >
                    {activeCount > 0 ? `${activeCount} Titik` : "Aman"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {activeCount > 0 && onFocusCoords ? (
                    <button
                      type="button"
                      onClick={() =>
                        onFocusCoords(floods[0].lat, floods[0].lng, 14.5)
                      }
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[10.5px] font-bold whitespace-nowrap transition"
                    >
                      Lihat di Peta
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSubTab("cuaca")}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#F6F5F1] hover:bg-zinc-200/70 border border-zinc-200 text-zinc-800 text-[10.5px] font-bold whitespace-nowrap transition"
                    >
                      Detail Cuaca &amp; Banjir
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAutoOpenReportForm(true);
                      setSubTab("laporan");
                    }}
                    className={`py-1.5 px-2.5 rounded-lg border text-[10.5px] font-bold whitespace-nowrap transition ${
                      activeCount > 0
                        ? "bg-white border-rose-200 text-rose-900 hover:bg-rose-100"
                        : "bg-white border-zinc-200 text-zinc-700 hover:border-zinc-900"
                    }`}
                  >
                    Lapor Genangan
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Compact Community Reports Preview (jumps straight to Laporan tab) */}
          <LiveReportsBoard
            compactPreview
            onOpenFullReports={() => setSubTab("laporan")}
          />
        </div>
      )}

      {/* ==================== SUB-TAB 2: LAPORAN WARGA ==================== */}
      {subTab === "laporan" && (
        <LiveReportsBoard
          key={autoOpenReportForm ? "open" : "default"}
          defaultOpenForm={autoOpenReportForm}
        />
      )}

      {/* ==================== SUB-TAB 3: CUACA 14 WILAYAH JABODETABEK+ ==================== */}
      {subTab === "cuaca" && (
        <div className="space-y-3">
          {liveStatus && liveStatus.weather.length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              {liveStatus.weather.map((w) => (
                <div
                  key={w.city}
                  className={`rounded-2xl border p-3 bg-white space-y-2 ${
                    w.isRain
                      ? "border-sky-300 ring-1 ring-sky-100"
                      : "border-zinc-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-zinc-900 leading-snug truncate">
                        {w.city}
                      </div>
                      {w.area && (
                        <div className="text-[9.5px] text-zinc-400 truncate mt-0.5">
                          {w.area}
                        </div>
                      )}
                    </div>
                    <span
                      className={`p-1.5 rounded-xl shrink-0 ${
                        w.isRain
                          ? "bg-sky-50 text-sky-700"
                          : "bg-amber-50 text-amber-600"
                      }`}
                    >
                      <LiveWeatherIcon
                        code={w.weatherCode}
                        className="w-4 h-4"
                      />
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-1 tabular-nums">
                    <span className="text-xl font-extrabold text-zinc-950 leading-none">
                      {w.tempC}°C
                    </span>
                    <span
                      className={`text-[10.5px] font-bold truncate ${
                        w.isRain ? "text-sky-800" : "text-zinc-600"
                      }`}
                    >
                      {w.conditionLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1 pt-1.5 border-t border-zinc-100 text-[10px] text-zinc-500 tabular-nums">
                    <span className="inline-flex items-center gap-1 truncate">
                      <Thermometer className="w-3 h-3 text-zinc-400 shrink-0" />
                      Terasa {w.feelsLikeC ?? w.tempC}°
                    </span>
                    <span className="inline-flex items-center gap-1 truncate">
                      <Droplets className="w-3 h-3 text-sky-500 shrink-0" />
                      {w.humidityPct ?? 72}%
                    </span>
                    <span className="inline-flex items-center gap-1 col-span-2 truncate">
                      <Wind className="w-3 h-3 text-zinc-400 shrink-0" />
                      Angin {w.windKmh} km/j
                      {typeof w.rainMm === "number" && w.rainMm > 0
                        ? ` · Hujan ${w.rainMm} mm`
                        : ""}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-zinc-200 p-4 text-center text-xs text-zinc-500">
              Data cuaca sedang dimuat dari Open-Meteo...
            </div>
          )}

          {/* Pantauan Banjir & Genangan Jabodetabek (24 Jam) */}
          <div className="rounded-2xl bg-white border border-zinc-200 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] font-extrabold text-zinc-900 flex items-center gap-1.5">
                <Waves className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                <span>Pantauan Banjir &amp; Genangan (24 Jam)</span>
              </div>
              <span className="text-[10px] font-semibold text-zinc-400 shrink-0">
                PetaBencana.id
              </span>
            </div>

            {liveStatus?.floods && liveStatus.floods.length > 0 ? (
              <div className="space-y-2">
                {liveStatus.floods.map((f) => {
                  const sevCls =
                    f.severity === "tinggi"
                      ? "bg-rose-100 text-rose-900 border-rose-300"
                      : f.severity === "sedang"
                      ? "bg-amber-100 text-amber-950 border-amber-300"
                      : "bg-sky-50 text-sky-900 border-sky-200";
                  const sevLabel =
                    f.severity === "tinggi"
                      ? "Tinggi"
                      : f.severity === "sedang"
                      ? "Sedang"
                      : "Waspada";
                  return (
                    <div
                      key={f.id}
                      className="rounded-xl border border-zinc-200 bg-[#FAF9F7] p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11.5px] font-extrabold text-zinc-900 truncate">
                          {f.area}
                        </span>
                        <span
                          className={`text-[9.5px] font-extrabold px-1.5 py-0.5 rounded border shrink-0 whitespace-nowrap ${sevCls}`}
                        >
                          {sevLabel}
                          {f.depthCm ? ` · ±${f.depthCm} cm` : ""}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-zinc-600 leading-relaxed">
                        {f.description}
                      </p>
                      <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-zinc-500">
                        <span className="truncate">
                          {f.nearestStationName
                            ? `Dekat ${f.nearestStationName} (±${f.distanceToStationMeters} m)`
                            : f.city}
                        </span>
                        {onFocusCoords && (
                          <button
                            type="button"
                            onClick={() => onFocusCoords(f.lat, f.lng, 15.2)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white border border-zinc-200 hover:border-zinc-900 text-zinc-800 font-bold whitespace-nowrap shrink-0 transition"
                          >
                            <MapPin className="w-3 h-3 text-rose-600 shrink-0" />
                            <span>Lihat di Peta</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-2.5 space-y-2">
                <div className="flex items-start gap-2 text-[11px] text-emerald-950">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <span>
                    Tidak ada laporan banjir aktif di Jabodetabek (24 jam
                    terakhir · PetaBencana.id).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAutoOpenReportForm(true);
                    setSubTab("laporan");
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 text-[10.5px] font-bold text-emerald-900 transition"
                >
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Lapor Genangan</span>
                </button>
              </div>
            )}
          </div>

          {/* Commuter Weather Tips Card */}
          <div className="rounded-2xl bg-white border border-zinc-200 p-3 space-y-2">
            <div className="text-[11px] font-extrabold text-zinc-900 flex items-center gap-1.5">
              <Umbrella className="w-3.5 h-3.5 text-sky-700" />
              <span>Jalur Transit Beratap Rekomendasi</span>
            </div>
            <p className="text-[11px] text-zinc-600 leading-relaxed">
              Saat hujan, utamakan transit indoor via{" "}
              <strong className="text-zinc-900">Terowongan Kendal</strong>,{" "}
              <strong className="text-zinc-900">JPM Dukuh Atas</strong>,{" "}
              <strong className="text-zinc-900">Skybridge CSW Blok M</strong>,
              dan <strong className="text-zinc-900">Skywalk Kebayoran</strong>.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "mrt-dukuh-atas", label: "Dukuh Atas" },
                { id: "mrt-blok-m", label: "CSW Blok M" },
                { id: "krl-kebayoran", label: "Kebayoran" },
                { id: "krl-manggarai", label: "Manggarai" },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onFocusStation(s.id)}
                  className="px-2.5 py-1 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-[10.5px] font-bold text-zinc-800 transition"
                >
                  {s.label} →
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 4: UPDATE JARINGAN 2026 ==================== */}
      {subTab === "update" && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Pembaruan Jaringan &amp; Layanan 2026
            </span>
            <span className="text-[10px] font-semibold text-zinc-400">
              {(liveStatus?.updates ?? []).length} info
            </span>
          </div>

          {(liveStatus?.updates ?? []).map((upd) => (
            <div
              key={upd.id}
              className="rounded-2xl bg-white border border-zinc-200 p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${
                    upd.category === "baru"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                      : upd.category === "proyek"
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-[#F6F5F1] text-zinc-700 border-zinc-200"
                  }`}
                >
                  {upd.category}
                </span>
                <span className="text-[10.5px] font-semibold text-zinc-500">
                  {upd.dateLabel}
                </span>
              </div>
              <h3 className="text-xs font-extrabold text-zinc-900 leading-snug">
                {upd.title}
              </h3>
              <p className="text-[11px] text-zinc-600 leading-relaxed">
                {upd.summary}
              </p>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-100">
                <div className="flex flex-wrap gap-1">
                  {upd.affectedModes.map((m) => (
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
                {upd.focusStationId && (
                  <button
                    type="button"
                    onClick={() => onFocusStation(upd.focusStationId!)}
                    className="inline-flex items-center gap-1 text-[10.5px] font-bold text-zinc-800 hover:text-emerald-700 shrink-0"
                  >
                    <span>Lihat di Peta</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
