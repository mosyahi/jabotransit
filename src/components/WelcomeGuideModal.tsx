"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  BellRing,
  BookOpen,
  Box,
  CheckCircle2,
  CloudRain,
  Compass,
  ImageDown,
  Moon,
  Route,
  X,
} from "lucide-react";
import { APP_VERSION } from "@/lib/appVersion";

export const WELCOME_GUIDE_STORAGE_KEY = "jabotran_welcome_guide_seen_v34";

interface WelcomeGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const GUIDE_CARDS = [
  {
    step: "01",
    icon: Route,
    accent: "bg-zinc-900 text-white",
    title: "Rute Door-to-Door, Peron & Pintu Keluar",
    desc: "Ketik alamat, gedung, atau stasiun di Asal (A) & Tujuan (B), tambah hingga 5 titik singgah, lalu cek info Peron naik, Pintu Keluar turun, estimasi tarif integrasi JakLingko, dan klik Simpan untuk bookmark rute favorit.",
    tags: ["8 Moda · 54 Koridor", "241 Rute Mikrotrans", "Simpan Favorit"],
  },
  {
    step: "02",
    icon: Box,
    accent: "bg-sky-700 text-white",
    title: "Peta 3D, Ikuti Armada & Suara Stasiun",
    desc: "Ketuk tombol 3D untuk melihat gedung Jakarta & 18 model armada nyata (KRL, MRT, LRT, TJ, Royaltrans, Transjabo, BisKita). Klik kendaraan lalu tekan Ikuti Armada 3D untuk kamera putar 360° bebas + pengumuman suara stasiun.",
    tags: ["Kamera 360° Bebas", "Speed 1× – 15×", "Showroom 3D"],
  },
  {
    step: "03",
    icon: CloudRain,
    accent: "bg-emerald-700 text-white",
    title: "Jalur Teduh Hujan & Cuaca 14 Wilayah",
    desc: "Aktifkan opsi Utamakan Jalur Teduh untuk prioritas Transit Beratap · Aman Hujan lengkap dengan estimasi menit jalan kaki. Pantau cuaca real-time 14 wilayah Jabodetabek+ dan laporan kondisi lapangan di tab Info Live.",
    tags: ["Transit Beratap", "Animasi Hujan Live", "Laporan Komuter"],
  },
  {
    step: "04",
    icon: BellRing,
    accent: "bg-amber-600 text-white",
    title: "Mulai Jalan: Alarm GPS & Notif HP Live",
    desc: "Tekan Mulai Jalan pada rute pilihan untuk panduan perjalanan real-time, aktifkan Notif HP Live di bilah notifikasi, serta Alarm Jarak GPS (500 m – 1,2 km) supaya tidak terlewat atau bablas stasiun turun.",
    tags: ["Anti-Bablas GPS", "Notif Bar HP", "Privasi Lokal"],
  },
  {
    step: "05",
    icon: Moon,
    accent: "bg-indigo-700 text-white",
    title: "Guard Kereta Terakhir, AMARI & Pintasan",
    desc: "Pulang malam? Atur jam berangkat untuk cek jadwal kereta terakhir + tombol cepat Bus AMARI 24 Jam. Tersedia juga pintasan Tujuan Populer (GBK, PIK 2, ICE BSD, Bandara), Lokasi Rutin, Titik Temu, Park & Ride, dan Ramah Lift.",
    tags: ["AMARI 24 Jam", "Park & Ride", "Ramah Lift"],
  },
  {
    step: "06",
    icon: ImageDown,
    accent: "bg-teal-700 text-white",
    title: "Kartu Share PNG, Skematik & Offline PWA",
    desc: "Bagikan hasil rute sebagai Kartu PNG siap posting (Feed / WA 4:5 atau IG Story 9:16), buka Peta Skematik Rel, dan pasang ke Layar Utama HP (PWA) agar tetap kebuka cepat meski sinyal hilang di terowongan MRT.",
    tags: ["PNG 4:5 & 9:16", "Peta Skematik", "Bisa Offline"],
  },
];

export default function WelcomeGuideModal({
  open,
  onClose,
}: WelcomeGuideModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/60 backdrop-blur-[2px] p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-guide-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] bg-[#FAF9F7] rounded-2xl border border-zinc-200 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-zinc-950 text-white px-4 py-3.5 sm:px-6 sm:py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                <Compass className="w-3 h-3" />
                Panduan Cepat JaboTransit v{APP_VERSION}
              </span>
              <span className="text-[10.5px] font-semibold text-zinc-400">
                Gratis 100% · Tanpa Login · Tanpa Iklan
              </span>
            </div>
            <h2
              id="welcome-guide-title"
              className="text-base sm:text-lg font-extrabold tracking-tight leading-snug"
            >
              Semua Fitur Transum Jabodetabek dalam Satu Peta
            </h2>
            <p className="text-[11.5px] text-zinc-300 leading-relaxed">
              Sekilas panduan fitur lengkap agar perjalanan KRL, MRT, LRT,
              Transjakarta, Transjabodetabek, Mikrotrans, dan feeder daerah Anda
              makin mudah.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan cepat"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Feature Cards */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3.5 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {GUIDE_CARDS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="bg-white rounded-xl border border-zinc-200 p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${item.accent}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[9.5px] font-extrabold uppercase tracking-wider text-zinc-400">
                          Fitur {item.step}
                        </div>
                        <h3 className="text-[12.5px] font-extrabold text-zinc-950 leading-tight">
                          {item.title}
                        </h3>
                      </div>
                    </div>
                    <p className="text-[11.5px] text-zinc-600 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1 pt-1 border-t border-zinc-100">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#F6F5F1] border border-zinc-200 text-zinc-700"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="bg-white border-t border-zinc-200 px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <Link
            href="/bantuan"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-700 hover:text-zinc-950 underline underline-offset-2"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Panduan Lengkap, FAQ &amp; Papan Saran</span>
          </Link>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-xl border border-zinc-200 hover:bg-zinc-100 text-xs font-bold text-zinc-600 transition"
            >
              Lewati
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-extrabold transition"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Mulai Pakai JaboTransit</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
