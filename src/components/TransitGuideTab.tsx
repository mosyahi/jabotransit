"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Coffee,
  CreditCard,
  ExternalLink,
  HelpCircle,
  ShieldCheck,
} from "lucide-react";
import { MODE_META, MODE_ORDER } from "@/lib/transitData";
import { APP_VERSION } from "@/lib/appVersion";
import { Station } from "@/lib/types";

const GITHUB_REPO_URL = "https://github.com/mosyahi/jabotransit";
const GITHUB_DOCS_URL = "https://github.com/mosyahi/jabotransit#readme";
const SAWERIA_URL = "https://saweria.co/mosyahi";

function GitHubIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 0.297C5.37 0.297 0 5.67 0 12.297c0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.757-1.333-1.757-1.089-.745.083-.729.083-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297 24 5.67 18.627.297 12 .297z" />
    </svg>
  );
}

export interface TransitGuideTabProps {
  majorHubs: Station[];
  onFocusStation: (stationId: string) => void;
  onOpenWelcomeGuide: () => void;
}

export default function TransitGuideTab({
  majorHubs,
  onFocusStation,
  onOpenWelcomeGuide,
}: TransitGuideTabProps) {
  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onOpenWelcomeGuide}
        className="w-full flex items-center justify-between gap-2.5 rounded-xl bg-white hover:bg-[#FAF9F7] border border-zinc-200 hover:border-zinc-900 px-3.5 py-2.5 text-left transition"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[#F5F4F0] border border-zinc-200/80 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 text-zinc-800" />
          </span>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-zinc-900">
              Panduan Cepat Fitur (6 Slide)
            </div>
            <div className="text-[11px] text-zinc-500 truncate">
              Lihat ulang tur interaktif rute, 3D, teduh &amp; GPS
            </div>
          </div>
        </div>
        <ArrowRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
      </button>

      <div className="rounded-xl bg-white border border-zinc-200 border-l-4 border-l-emerald-700 p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 font-extrabold text-xs text-zinc-900">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            Skema Tarif Integrasi DKI 2027 (Pergub 31/2026)
          </div>
          <span className="text-[9.5px] font-extrabold px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
            Efektif 1–2 Jan 2027
          </span>
        </div>
        <ul className="text-[11px] text-zinc-600 space-y-1 leading-relaxed list-disc pl-4">
          <li>
            <strong className="text-zinc-900">Transjakarta BRT/Non-BRT:</strong>{" "}
            maks <strong className="text-emerald-800">Rp 5.000 / 3 jam</strong>{" "}
            (bebas pindah antar-layanan TJ, tanpa promo pagi Rp 2.000).
          </li>
          <li>
            <strong className="text-zinc-900">Mikrotrans (JakLingko):</strong>{" "}
            <strong className="text-emerald-800">Rp 2.000 / 3 jam</strong>;
            kombinasi Mikrotrans + Transjakarta total maks{" "}
            <strong className="text-emerald-800">Rp 5.000</strong>.
          </li>
          <li>
            <strong className="text-zinc-900">
              Transjabodetabek &amp; Integrasi Antarmoda:
            </strong>{" "}
            <strong className="text-emerald-800">
              Rp 2.500 + Rp 250/km, maks Rp 10.000 / 3 jam
            </strong>{" "}
            (MRT, LRT Jakarta, TJ, Mikrotrans). Tarif dasar MRT, LRT Jakarta
            &amp; KRL tetap.
          </li>
          <li>
            <strong className="text-zinc-900">BisKita Trans Depok:</strong>{" "}
            <strong className="text-emerald-800">Rp 6.000</strong> umum / Rp
            4.000 pelajar, lansia &amp; disabilitas (mulai 1 Jan 2027).
          </li>
          <li>
            <strong className="text-zinc-900">21 Golongan Gratis</strong>{" "}
            (KJP/KJMU, Kartu Pekerja, lansia, disabilitas, pencari kerja aktif,
            UMKM binaan, pasien rutin, dll) &amp; opsi{" "}
            <strong className="text-zinc-900">Langganan Bulanan</strong>{" "}
            (~Rp 200rb 1 moda / ~Rp 400rb multimoda).
          </li>
        </ul>
      </div>

      <div>
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
          Hub Transit Antarmoda Utama
        </h2>
        <div className="space-y-2">
          {majorHubs.map((hub) => (
            <button
              key={hub.id}
              type="button"
              onClick={() => onFocusStation(hub.id)}
              className="w-full text-left p-3 rounded-xl border border-zinc-200 bg-white hover:border-zinc-900 transition"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-zinc-900">
                  {hub.hubName}
                </span>
                <span className="text-[10px] font-semibold text-zinc-600 bg-[#F6F5F1] border border-zinc-200 px-2 py-0.5 rounded">
                  {hub.area}
                </span>
              </div>
              {hub.gateTips && (
                <p className="text-[11px] text-zinc-600 mt-1 leading-relaxed">
                  {hub.gateTips}
                </p>
              )}
            </button>
          ))}
        </div>
      </div>

      <div>
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
          Daftar Tarif, Jadwal &amp; Kartu 8 Moda
        </h2>
        <div className="space-y-2.5">
          {MODE_ORDER.map((m) => {
            const meta = MODE_META[m];
            return (
              <div
                key={m}
                className="rounded-xl border border-zinc-200 bg-white p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-zinc-900">
                    <span
                      className="w-3 h-3 rounded-sm"
                      style={{ backgroundColor: meta.color }}
                    />
                    {meta.label}
                  </span>
                  {meta.jaklingkoIntegrated && (
                    <span className="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded">
                      Integrasi JakLingko
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold text-emerald-700">
                  {meta.fareSummary}
                </div>
                <p className="text-[11px] text-zinc-600 leading-relaxed">
                  {meta.fareDetail}
                </p>
                <div className="text-[10.5px] text-zinc-500 pt-1 border-t border-zinc-100 tabular-nums">
                  <div>Jam layanan: {meta.operatingHours}</div>
                  <div>
                    Interval: {meta.headwayText} | Sibuk: {meta.peakHeadway}
                  </div>
                </div>
                <div className="flex items-center flex-wrap gap-1 pt-1">
                  <CreditCard className="w-3 h-3 text-zinc-400 mr-0.5" />
                  {meta.acceptedCards.map((c) => (
                    <span
                      key={c}
                      className="text-[10px] bg-[#F6F5F1] border border-zinc-200 text-zinc-700 px-1.5 py-0.5 rounded"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pusat Bantuan, FAQ & Papan Saran Card */}
      <div className="rounded-xl border border-zinc-200 bg-white p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-zinc-900">
            <HelpCircle className="w-4 h-4 text-emerald-700" />
            Pusat Bantuan, FAQ &amp; Papan Saran
          </div>
          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
            v{APP_VERSION}
          </span>
        </div>
        <p className="text-[11px] text-zinc-600 leading-relaxed">
          Baca panduan lengkap, cek riwayat pembaruan, kirim saran rute baru,
          atau laporkan bug langsung ke pengembang.
        </p>
        <Link
          href="/bantuan"
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11.5px] font-bold transition"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Buka Pusat Bantuan &amp; Saran</span>
        </Link>
      </div>

      {/* Support via Saweria Card */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
            <Coffee className="w-4 h-4 text-amber-700" />
            Dukung JaboTransit
          </div>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-amber-900 border border-amber-200">
            Gratis &amp; Tanpa Iklan
          </span>
        </div>
        <p className="text-[11px] text-amber-950/85 leading-relaxed">
          JaboTransit dikelola secara independen, 100% gratis, tanpa login, dan
          bebas iklan. Jika aplikasi ini membantu perjalanan Anda, Anda bisa ikut
          traktir kopi untuk dukung pengembangan &amp; pemeliharaan data rute.
        </p>
        <a
          href={SAWERIA_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11.5px] font-extrabold shadow-sm transition"
        >
          <Coffee className="w-3.5 h-3.5" />
          <span>Traktir Kopi via Saweria</span>
          <ExternalLink className="w-3 h-3 opacity-85" />
        </a>
      </div>

      {/* Documentation & Open Source Card */}
      <div className="rounded-xl border border-zinc-200 bg-white p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-zinc-900">
            <BookOpen className="w-4 h-4 text-zinc-700" />
            Dokumentasi &amp; Kode Sumber
          </div>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#F6F5F1] text-zinc-700 border border-zinc-200">
            Open Source
          </span>
        </div>
        <p className="text-[11px] text-zinc-600 leading-relaxed">
          JaboTransit dibangun menggunakan Next.js, MapLibre GL, data peta
          OpenFreeMap/OpenStreetMap, cuaca Open-Meteo, serta dukungan skrip
          sinkronisasi GTFS resmi Transjakarta (CC BY 4.0).
        </p>
        <div className="grid grid-cols-2 gap-2">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold transition"
          >
            <GitHubIcon className="w-3.5 h-3.5" />
            GitHub Repo
          </a>
          <a
            href={GITHUB_DOCS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-[#F6F5F1] hover:bg-zinc-200/70 border border-zinc-200 text-zinc-800 text-[11px] font-bold transition"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Dokumentasi
          </a>
        </div>
      </div>
    </div>
  );
}
