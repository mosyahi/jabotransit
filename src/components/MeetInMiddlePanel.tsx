"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  MapPin,
  Navigation,
  Scale,
  Users,
} from "lucide-react";
import StationSearchInput from "./StationSearchInput";
import { SITE_URL } from "@/lib/siteConfig";
import { findFairMeetingHubs, MeetingHubCandidate } from "@/lib/meetInMiddle";
import {
  formatDuration,
  formatRupiah,
  stationToLocationPoint,
} from "@/lib/routing";
import { LocationPoint } from "@/lib/types";

interface MeetInMiddlePanelProps {
  departureTime: Date | null;
  onApplyRoute: (origin: LocationPoint, destStationId: string) => void;
  onFocusStation: (stationId: string) => void;
  onRequestGpsForSlot?: (onPoint: (pt: LocationPoint) => void) => void;
}

export default function MeetInMiddlePanel({
  departureTime,
  onApplyRoute,
  onFocusStation,
}: MeetInMiddlePanelProps) {
  const [personA, setPersonA] = useState<LocationPoint | null>(() =>
    stationToLocationPoint("krl-bekasi")
  );
  const [personB, setPersonB] = useState<LocationPoint | null>(() =>
    stationToLocationPoint("krl-rawa-buntu")
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const candidates = useMemo(() => {
    if (!personA || !personB) return [];
    return findFairMeetingHubs(personA, personB, departureTime);
  }, [personA, personB, departureTime]);

  const handleCopyHub = async (hub: MeetingHubCandidate) => {
    const aName = personA?.name ?? "Orang 1";
    const bName = personB?.name ?? "Orang 2";
    const text = `Rekomendasi Titik Temu di JaboTransit:\nHub: ${hub.name} (${hub.area})\n- Dari ${aName}: ${formatDuration(hub.routeFromA.totalMinutes)} (${formatRupiah(hub.routeFromA.fare.finalTotal)})\n- Dari ${bName}: ${formatDuration(hub.routeFromB.totalMinutes)} (${formatRupiah(hub.routeFromB.fare.finalTotal)})\nSelisih waktu cuma ±${hub.diffMinutes} menit!\nCek peta: ${SITE_URL}/?to=${encodeURIComponent(hub.stationId)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(hub.stationId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-xl border border-zinc-200 p-3 space-y-2.5">
        <div className="flex items-start gap-2">
          <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center shrink-0">
            <Users className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-extrabold text-zinc-950">
              Cari Titik Tengah Bertemu (Adil buat Berdua)
            </h2>
            <p className="text-[11px] text-zinc-500 leading-snug mt-0.5">
              Masukkan lokasi 2 orang — JaboTransit otomatis menghitung hub
              ketemuan paling cepat &amp; seimbang naik transum.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <StationSearchInput
            badgeText="1"
            badgeColor="#047857"
            placeholder="Lokasi Orang 1 (stasiun / alamat)..."
            value={personA}
            onChange={setPersonA}
            onRequestGps={() => {
              if (!navigator.geolocation) return;
              navigator.geolocation.getCurrentPosition((pos) => {
                setPersonA({
                  kind: "gps",
                  name: "Lokasi Saya (GPS)",
                  subtitle: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
                  lat: pos.coords.latitude,
                  lng: pos.coords.longitude,
                });
              });
            }}
            onRequestMapPick={() => {}}
          />
          <StationSearchInput
            badgeText="2"
            badgeColor="#1d4ed8"
            placeholder="Lokasi Orang 2 (stasiun / alamat)..."
            value={personB}
            onChange={setPersonB}
            onRequestGps={() => {
              if (!navigator.geolocation) return;
              navigator.geolocation.getCurrentPosition((pos) => {
                setPersonB({
                  kind: "gps",
                  name: "Lokasi Saya (GPS)",
                  subtitle: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
                  lat: pos.coords.latitude,
                  lng: pos.coords.longitude,
                });
              });
            }}
            onRequestMapPick={() => {}}
          />
        </div>
      </div>

      {/* Results */}
      {!personA || !personB ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-4 text-center text-xs text-zinc-500">
          Isi lokasi <strong>Orang 1</strong> dan <strong>Orang 2</strong> untuk
          melihat rekomendasi titik temu paling adil.
        </div>
      ) : candidates.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          Belum menemukan hub transit yang terhubung untuk kombinasi lokasi/jam
          ini.
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-500">
            <span>Top {candidates.length} Titik Temu Terbaik</span>
            <span className="inline-flex items-center gap-1 normal-case font-semibold text-emerald-700">
              <Scale className="w-3 h-3" />
              Urut paling adil
            </span>
          </div>

          {candidates.map((hub, idx) => (
            <div
              key={hub.stationId}
              className={`bg-white rounded-xl border p-3 space-y-2.5 transition ${
                idx === 0
                  ? "border-zinc-900 shadow-xs"
                  : "border-zinc-200 hover:border-zinc-400"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {idx === 0 && (
                      <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-zinc-900 text-white">
                        PALING ADIL
                      </span>
                    )}
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 tabular-nums">
                      Selisih ±{hub.diffMinutes} mnt
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFocusStation(hub.stationId)}
                    className="text-sm font-extrabold text-zinc-950 hover:underline text-left mt-1 block"
                  >
                    {hub.name}
                  </button>
                  <div className="text-[11px] text-zinc-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      {hub.area} · {hub.vibe}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyHub(hub)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-[10.5px] font-bold text-zinc-700 shrink-0"
                  title="Salin rekomendasi titik temu untuk dikirim ke WhatsApp"
                >
                  {copiedId === hub.stationId ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-700" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Salin
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[11px] tabular-nums">
                <div className="rounded-lg bg-[#FAF9F7] border border-zinc-200 p-2">
                  <div className="text-[10px] font-bold text-emerald-800 truncate">
                    Dari 1 ({personA.name.replace(/^(Stasiun|Halte TJ|MRT|LRTJ|LRT)\s+/i, "")})
                  </div>
                  <div className="font-extrabold text-zinc-900 mt-0.5">
                    {formatDuration(hub.routeFromA.totalMinutes)} ·{" "}
                    <span className="text-emerald-700">
                      {formatRupiah(hub.routeFromA.fare.finalTotal)}
                    </span>
                  </div>
                </div>
                <div className="rounded-lg bg-[#FAF9F7] border border-zinc-200 p-2">
                  <div className="text-[10px] font-bold text-blue-800 truncate">
                    Dari 2 ({personB.name.replace(/^(Stasiun|Halte TJ|MRT|LRTJ|LRT)\s+/i, "")})
                  </div>
                  <div className="font-extrabold text-zinc-900 mt-0.5">
                    {formatDuration(hub.routeFromB.totalMinutes)} ·{" "}
                    <span className="text-emerald-700">
                      {formatRupiah(hub.routeFromB.fare.finalTotal)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onApplyRoute(personA, hub.stationId)}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold transition"
                >
                  <Navigation className="w-3 h-3" />
                  Cek Rute 1
                  <ArrowRight className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onApplyRoute(personB, hub.stationId)}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-zinc-900 text-[11px] font-bold transition"
                >
                  <Navigation className="w-3 h-3" />
                  Cek Rute 2
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
