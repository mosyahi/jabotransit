import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  MapPin,
  Navigation,
  TrainFront,
} from "lucide-react";
import {
  DESTINATION_CATEGORY_LABELS,
  DestinationCategory,
  POPULAR_DESTINATIONS,
} from "@/lib/popularDestinations";
import { STATION_MAP } from "@/lib/transitData";

export const metadata: Metadata = {
  title: "Cara ke GBK, PIK 2, ICE BSD, JIExpo & Bandara Naik Transum 2026",
  description:
    "Panduan rute KRL, MRT, LRT & Transjakarta menuju destinasi populer Jabodetabek: GBK Senayan, ICE BSD, JIExpo Kemayoran, JIS, PIK 2, Kota Tua, Ancol, Ragunan, Blok M, Grand Indonesia & Bandara Soetta.",
  keywords: [
    "cara ke GBK naik MRT KRL",
    "cara ke ICE BSD naik KRL",
    "cara ke PIK 2 naik Transjakarta",
    "cara ke JIExpo Kemayoran naik transum",
    "cara ke JIS naik Transjakarta",
    "cara ke Bandara Soetta naik KA Bandara",
    "cara ke Kota Tua naik KRL",
    "cara ke Ragunan naik Transjakarta",
    "JaboTransit",
  ],
  alternates: {
    canonical: "/tujuan",
  },
  openGraph: {
    title: "Cara ke GBK, PIK 2, ICE BSD & Destinasi Populer Naik Transum | JaboTransit",
    description:
      "Cek stasiun & halte terdekat beserta rute 1-klik ke venue konser, wisata, mall, dan Bandara Soekarno-Hatta.",
    url: "https://jabotransit.vercel.app/tujuan",
  },
};

const CATEGORY_ORDER: DestinationCategory[] = [
  "konser",
  "wisata",
  "mall",
  "bandara",
];

export default function TujuanPopulerPage() {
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
        name: "Panduan Tujuan Populer",
        item: "https://jabotransit.vercel.app/tujuan",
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
                Tujuan Populer JaboTransit
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-6 space-y-6">
          <section className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F6F5F1] border border-zinc-200 text-[11px] font-bold text-zinc-700">
              <Compass className="w-3.5 h-3.5 text-zinc-900" />
              Konser, Event, Wisata, Mall &amp; Bandara
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-950">
              Cara ke Destinasi Populer Jabodetabek Naik Transum 2026
            </h1>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Mau nonton konser di GBK / ICE BSD / JIExpo / JIS, jalan-jalan ke
              PIK 2 atau Kota Tua, atau menuju Bandara Soekarno-Hatta? Pilih
              destinasi di bawah untuk melihat stasiun/halte terdekat, tips
              akses, dan langsung hitung rute dari lokasi Anda.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {CATEGORY_ORDER.map((cat) => (
                <a
                  key={cat}
                  href={`#cat-${cat}`}
                  className="px-3 py-1 rounded-lg bg-zinc-900 text-white text-xs font-bold hover:bg-zinc-800 transition"
                >
                  {DESTINATION_CATEGORY_LABELS[cat]}
                </a>
              ))}
            </div>
          </section>

          {CATEGORY_ORDER.map((cat) => {
            const items = POPULAR_DESTINATIONS.filter(
              (d) => d.category === cat
            );
            return (
              <section
                key={cat}
                id={`cat-${cat}`}
                className="space-y-3 scroll-mt-16"
              >
                <h2 className="text-base sm:text-lg font-extrabold text-zinc-950 border-b border-zinc-200 pb-2">
                  {DESTINATION_CATEGORY_LABELS[cat]}
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {items.map((dest) => {
                    const station = STATION_MAP[dest.stationId];
                    return (
                      <article
                        key={dest.id}
                        className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-[15px] font-extrabold text-zinc-950 leading-snug">
                                {dest.name}
                              </h3>
                              <div className="text-xs text-zinc-500 flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span>{dest.area}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {dest.recommendedModes.map((m) => (
                              <span
                                key={m}
                                className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-[#F6F5F1] border border-zinc-200 text-zinc-700"
                              >
                                {m}
                              </span>
                            ))}
                          </div>

                          <p className="text-xs text-zinc-700 leading-relaxed">
                            <strong className="text-zinc-900">
                              Akses Terdekat:{" "}
                            </strong>
                            {dest.accessSummary}
                          </p>
                          <p className="text-xs text-zinc-600 leading-relaxed bg-[#FAF9F7] border border-zinc-100 rounded-lg p-2.5">
                            <strong className="text-zinc-800">Tips: </strong>
                            {dest.tips}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2">
                          <Link
                            href={`/?to=${encodeURIComponent(dest.stationId)}`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold transition"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            Cari Rute ke Sini
                          </Link>
                          {station && (
                            <span className="text-[11px] font-semibold text-zinc-500 truncate">
                              via {station.name}
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <section className="bg-zinc-900 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-extrabold">
                Pulang Konser / Lembur Lewat Jam 22.00 WIB?
              </div>
              <p className="text-xs text-zinc-300 mt-0.5">
                Gunakan fitur Atur Jam di JaboTransit untuk mengecek peringatan
                kereta terakhir dan rute alternatif bus malam AMARI 24 Jam.
              </p>
            </div>
            <Link
              href="/bantuan"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-extrabold hover:bg-zinc-100 transition shrink-0"
            >
              Baca Panduan
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </section>
        </main>

        <footer className="border-t border-zinc-200 bg-white mt-8">
          <div className="max-w-4xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
            <span>© 2026 Moch Syarif Hidayat · JaboTransit Jabodetabek</span>
            <div className="flex items-center gap-4">
              <Link
                href="/jalur"
                className="font-bold text-zinc-700 hover:underline"
              >
                Daftar Jalur
              </Link>
              <Link
                href="/bantuan"
                className="font-bold text-zinc-700 hover:underline"
              >
                Panduan &amp; FAQ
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
