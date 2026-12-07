import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  CreditCard,
  MapPin,
  Route,
  TrainFront,
} from "lucide-react";
import {
  MODE_META,
  MODE_ORDER,
  STATIONS,
  STATION_MAP,
  TRANSIT_LINES,
} from "@/lib/transitData";

export const metadata: Metadata = {
  title: "Daftar Jalur & Stasiun KRL, MRT, LRT, Transjakarta 2026",
  description:
    "Direktori lengkap 43 koridor & 192 stasiun/halte inti transportasi umum Jabodetabek 2026: KRL Commuter Line, MRT Jakarta, LRT Jabodebek, LRT Jakarta, Transjakarta 1–14, Transjabodetabek, KA Bandara & Mikrotrans.",
  alternates: {
    canonical: "/jalur",
  },
  openGraph: {
    title: "Daftar Jalur & Stasiun KRL, MRT, LRT & Transjakarta 2026 | JaboTransit",
    description:
      "Cek daftar lengkap rute, stasiun, halte, jam operasional, dan estimasi tarif seluruh 8 moda transportasi umum Jabodetabek.",
    url: "https://jabotransit.vercel.app/jalur",
  },
};

export default function JalurDirectoryPage() {
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "JaboTransit",
        item: "https://jabotransit.vercel.app",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Daftar Jalur & Stasiun",
        item: "https://jabotransit.vercel.app/jalur",
      },
    ],
  };

  return (
    <div className="h-[100dvh] overflow-y-auto overscroll-y-contain bg-[#FAF9F7] text-zinc-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <div className="min-h-full flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-zinc-200">
          <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-xs font-bold text-zinc-800 transition shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Buka Peta Rute</span>
            </Link>

            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center shrink-0">
                <TrainFront className="w-4 h-4" />
              </div>
              <span className="text-sm font-extrabold tracking-tight text-zinc-900 truncate">
                Direktori Jalur JaboTransit
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 space-y-6">
          <section className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-2.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500">
              Update 2026 · 8 Moda · {STATIONS.length} Stasiun &amp; Halte Inti ·{" "}
              {TRANSIT_LINES.length} Koridor Utama
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-950">
              Daftar Jalur, Stasiun &amp; Tarif Transum Jabodetabek 2026
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Pilih koridor di bawah untuk melihat urutan stasiun dan halte
              lengkap, jam keberangkatan pertama/terakhir, estimasi tarif, titik
              transit, serta langsung merencanakan rute di peta interaktif
              JaboTransit.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {MODE_ORDER.map((mode) => {
                const meta = MODE_META[mode];
                return (
                  <a
                    key={mode}
                    href={`#mode-${mode}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-white transition hover:opacity-90"
                    style={{ backgroundColor: meta.color }}
                  >
                    {meta.shortLabel}
                  </a>
                );
              })}
            </div>
          </section>

          {MODE_ORDER.map((mode) => {
            const meta = MODE_META[mode];
            const lines = TRANSIT_LINES.filter((l) => l.mode === mode);
            if (lines.length === 0) return null;

            return (
              <section
                key={mode}
                id={`mode-${mode}`}
                className="space-y-3 scroll-mt-16"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-200 pb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: meta.color }}
                    />
                    <h2 className="text-base sm:text-lg font-extrabold text-zinc-950">
                      {meta.label}
                    </h2>
                  </div>
                  <div className="text-xs text-zinc-500">
                    {meta.operator} · {meta.fareSummary}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {lines.map((line) => {
                    const firstSt = STATION_MAP[line.stops[0]?.stationId ?? ""];
                    const lastSt =
                      STATION_MAP[
                        line.stops[line.stops.length - 1]?.stationId ?? ""
                      ];

                    return (
                      <Link
                        key={line.id}
                        href={`/jalur/${line.id}`}
                        className="group bg-white rounded-xl border border-zinc-200 hover:border-zinc-900 p-4 flex flex-col justify-between gap-3 transition"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-extrabold text-white"
                              style={{ backgroundColor: line.color }}
                            >
                              {line.code}
                            </span>
                            <span className="text-[11px] font-semibold text-zinc-500 tabular-nums">
                              {line.stops.length} perhentian
                            </span>
                          </div>
                          <h3 className="text-sm font-extrabold text-zinc-950 group-hover:underline leading-snug">
                            {line.name}
                          </h3>
                          {firstSt && lastSt && (
                            <p className="text-xs text-zinc-600 flex items-center gap-1 flex-wrap">
                              <MapPin className="w-3 h-3 text-zinc-400 shrink-0" />
                              <span>{firstSt.name}</span>
                              <ArrowRight className="w-3 h-3 text-zinc-400 shrink-0" />
                              <span>{lastSt.name}</span>
                            </p>
                          )}
                        </div>

                        <div className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {line.operatingHours}
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-zinc-800">
                            <CreditCard className="w-3 h-3" />
                            Lihat daftar
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <section className="bg-zinc-900 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-extrabold">
                Cari Rute Gabungan Multi-Moda (Termasuk 241 Rute GTFS Transjakarta)
              </div>
              <p className="text-xs text-zinc-300 mt-0.5">
                Gunakan peta interaktif untuk menghitung kombinasi KRL, MRT, LRT,
                Transjakarta, dan Mikrotrans JAK dari lokasi Anda.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-extrabold hover:bg-zinc-100 transition shrink-0"
            >
              <Route className="w-3.5 h-3.5" />
              Mulai Cari Rute
            </Link>
          </section>
        </main>

        <footer className="border-t border-zinc-200 bg-white mt-8">
          <div className="max-w-4xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
            <span>© 2026 Moch Syarif Hidayat · JaboTransit Jabodetabek</span>
            <div className="flex items-center gap-4">
              <Link
                href="/bantuan"
                className="font-bold text-zinc-700 hover:underline"
              >
                Panduan, FAQ &amp; Saran
              </Link>
              <Link href="/" className="font-bold text-zinc-900 hover:underline">
                Peta Interaktif
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
