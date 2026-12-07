import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  CreditCard,
  Footprints,
  Navigation,
  Route,
  TrainFront,
  Umbrella,
} from "lucide-react";
import {
  getLinesForStation,
  getTransfersForStation,
  LINE_MAP,
  MODE_META,
  STATION_MAP,
  TRANSIT_LINES,
} from "@/lib/transitData";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return TRANSIT_LINES.map((line) => ({ slug: line.id }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const line = LINE_MAP[slug];
  if (!line) {
    return { title: "Jalur Tidak Ditemukan" };
  }

  const modeMeta = MODE_META[line.mode];
  const stopNames = line.stops
    .map((s) => STATION_MAP[s.stationId]?.name)
    .filter(Boolean);
  const firstStop = stopNames[0] ?? "";
  const lastStop = stopNames[stopNames.length - 1] ?? "";

  const title = `Rute ${line.name} — Daftar ${line.stops.length} Stasiun & Tarif 2026`;
  const description = `Daftar lengkap ${line.stops.length} stasiun/halte ${line.name} (${firstStop} – ${lastStop}), jam operasional ${line.operatingHours}, tarif ${line.fareNote}, dan panduan transit.`;

  return {
    title,
    description: description.slice(0, 160),
    keywords: [
      line.name,
      `rute ${line.name}`,
      `daftar stasiun ${line.name}`,
      modeMeta.label,
      firstStop,
      lastStop,
      "JaboTransit",
      "transum Jabodetabek 2026",
    ].filter(Boolean),
    alternates: {
      canonical: `/jalur/${line.id}`,
    },
    openGraph: {
      title: `${title} | JaboTransit`,
      description: description.slice(0, 160),
      url: `https://jabotransit.vercel.app/jalur/${line.id}`,
    },
  };
}

export default async function JalurDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const line = LINE_MAP[slug];
  if (!line) {
    notFound();
  }

  const modeMeta = MODE_META[line.mode];
  const firstStopId = line.stops[0]?.stationId;
  const lastStopId = line.stops[line.stops.length - 1]?.stationId;
  const firstStation = firstStopId ? STATION_MAP[firstStopId] : undefined;
  const lastStation = lastStopId ? STATION_MAP[lastStopId] : undefined;

  let cumulativeMin = 0;
  const stopDetails = line.stops
    .map((stop, index) => {
      if (index > 0) cumulativeMin += stop.minutesFromPrev;
      const station = STATION_MAP[stop.stationId];
      if (!station) return null;
      const otherLines = getLinesForStation(station.id).filter(
        (l) => l.id !== line.id
      );
      const transfers = getTransfersForStation(station.id);
      return {
        index,
        station,
        cumulativeMin,
        otherLines,
        transfers,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const relatedLines = TRANSIT_LINES.filter(
    (l) => l.mode === line.mode && l.id !== line.id
  ).slice(0, 6);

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
        name: "Daftar Jalur",
        item: "https://jabotransit.vercel.app/jalur",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: line.name,
        item: `https://jabotransit.vercel.app/jalur/${line.id}`,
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
          <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
            <Link
              href="/jalur"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-xs font-bold text-zinc-800 transition shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Semua Jalur</span>
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-2 min-w-0 hover:opacity-85 transition"
            >
              <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center shrink-0">
                <TrainFront className="w-4 h-4" />
              </div>
              <span className="text-sm font-extrabold tracking-tight text-zinc-900 truncate">
                JaboTransit
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 space-y-5">
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="text-xs text-zinc-500 flex items-center gap-1.5 flex-wrap"
          >
            <Link href="/" className="hover:text-zinc-900 hover:underline">
              Beranda
            </Link>
            <span>/</span>
            <Link href="/jalur" className="hover:text-zinc-900 hover:underline">
              Daftar Jalur
            </Link>
            <span>/</span>
            <span className="font-semibold text-zinc-800">{line.name}</span>
          </nav>

          {/* Corridor Summary Card */}
          <section className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-extrabold text-white"
                  style={{ backgroundColor: line.color }}
                >
                  {line.code}
                </span>
                <span className="text-xs font-bold text-zinc-600">
                  {modeMeta.label} · {modeMeta.operator}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-950">
                {line.name}
              </h1>
              <p className="text-sm text-zinc-600 leading-relaxed">
                {line.description}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <div className="rounded-xl bg-[#F6F5F1] border border-zinc-200 p-3">
                <div className="text-[11px] font-bold text-zinc-500 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Jam Operasional
                </div>
                <div className="text-sm font-extrabold text-zinc-950 mt-0.5">
                  {line.operatingHours}
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  Interval ±{line.peakHeadwayMinutes}–{line.headwayMinutes} mnt
                </div>
              </div>

              <div className="rounded-xl bg-[#F6F5F1] border border-zinc-200 p-3">
                <div className="text-[11px] font-bold text-zinc-500 flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5" />
                  Estimasi Tarif
                </div>
                <div className="text-sm font-extrabold text-zinc-950 mt-0.5">
                  {line.fareNote}
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5 truncate">
                  {modeMeta.acceptedCards.slice(0, 3).join(", ")}
                </div>
              </div>

              <div className="rounded-xl bg-[#F6F5F1] border border-zinc-200 p-3">
                <div className="text-[11px] font-bold text-zinc-500 flex items-center gap-1">
                  <Route className="w-3.5 h-3.5" />
                  Total Perhentian
                </div>
                <div className="text-sm font-extrabold text-zinc-950 mt-0.5">
                  {stopDetails.length} Stasiun / Halte
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  ±{cumulativeMin} mnt ujung ke ujung
                </div>
              </div>
            </div>

            {firstStation && lastStation && (
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href={`/?from=${encodeURIComponent(
                    firstStation.id
                  )}&to=${encodeURIComponent(lastStation.id)}`}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold transition"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Cek Rute {firstStation.name} → {lastStation.name} di Peta
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-zinc-900 text-xs font-bold transition"
                >
                  Cari dari Lokasi GPS Saya
                </Link>
              </div>
            )}
          </section>

          {/* Ordered Station List */}
          <section className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
            <h2 className="text-base font-extrabold text-zinc-950">
              Urutan Stasiun &amp; Halte ({stopDetails.length} Titik)
            </h2>

            <ol className="relative space-y-3">
              {stopDetails.map(
                ({
                  index,
                  station,
                  cumulativeMin: cumMin,
                  otherLines,
                  transfers,
                }) => (
                  <li
                    key={station.id}
                    className="relative pl-8 pb-3 border-b border-zinc-100 last:border-b-0 last:pb-0"
                  >
                    {/* Vertical line connector */}
                    {index < stopDetails.length - 1 && (
                      <span
                        className="absolute left-[11px] top-5 bottom-0 w-0.5"
                        style={{ backgroundColor: line.color, opacity: 0.35 }}
                        aria-hidden="true"
                      />
                    )}
                    {/* Station dot */}
                    <span
                      className="absolute left-0 top-1 w-6 h-6 rounded-full border-2 border-white shadow-sm flex items-center justify-center text-[10px] font-extrabold text-white"
                      style={{ backgroundColor: line.color }}
                    >
                      {index + 1}
                    </span>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="text-sm font-extrabold text-zinc-950">
                              {station.name}
                            </h3>
                            {station.isHub && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-900 text-white">
                                HUB
                              </span>
                            )}
                            {station.isNew2026 && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                                BARU 2026
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-zinc-500">
                            {station.area}
                            {station.hubName ? ` · ${station.hubName}` : ""} · +
                            {cumMin} mnt dari awal
                          </div>
                        </div>

                        <Link
                          href={`/?from=${encodeURIComponent(station.id)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-[11px] font-bold text-zinc-800 shrink-0 transition"
                        >
                          Rute dari sini
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>

                      {station.gateTips && (
                        <p className="text-xs text-zinc-600 leading-relaxed">
                          {station.gateTips}
                        </p>
                      )}

                      {otherLines.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 pt-0.5">
                          <span className="text-[11px] font-semibold text-zinc-500 mr-0.5">
                            Koridor lain:
                          </span>
                          {otherLines.map((ol) => (
                            <Link
                              key={ol.id}
                              href={`/jalur/${ol.id}`}
                              className="inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-bold text-white hover:opacity-90 transition"
                              style={{ backgroundColor: ol.color }}
                            >
                              {ol.code}
                            </Link>
                          ))}
                        </div>
                      )}

                      {transfers.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {transfers.map(({ targetStation, link }) => (
                            <span
                              key={`${link.fromStationId}-${link.toStationId}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6F5F1] border border-zinc-200 text-[11px] text-zinc-700"
                            >
                              <Footprints className="w-3 h-3 text-zinc-500" />
                              <span>
                                Transit ke{" "}
                                <strong className="text-zinc-900">
                                  {targetStation.name}
                                </strong>{" "}
                                ({link.walkMinutes} mnt via {link.facility})
                              </span>
                              {link.covered && (
                                <Umbrella className="w-3 h-3 text-emerald-700" />
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </li>
                )
              )}
            </ol>
          </section>

          {/* Related Corridors */}
          {relatedLines.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-zinc-500">
                Koridor {modeMeta.label} Lainnya
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {relatedLines.map((rl) => (
                  <Link
                    key={rl.id}
                    href={`/jalur/${rl.id}`}
                    className="bg-white rounded-xl border border-zinc-200 hover:border-zinc-900 px-3.5 py-2.5 flex items-center justify-between gap-2 transition"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span
                        className="px-2 py-0.5 rounded text-[10.5px] font-extrabold text-white shrink-0"
                        style={{ backgroundColor: rl.color }}
                      >
                        {rl.code}
                      </span>
                      <span className="text-xs font-bold text-zinc-900 truncate">
                        {rl.name}
                      </span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </main>

        <footer className="border-t border-zinc-200 bg-white mt-8">
          <div className="max-w-3xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
            <span>© 2026 Moch Syarif Hidayat · JaboTransit Jabodetabek</span>
            <div className="flex items-center gap-4">
              <Link
                href="/jalur"
                className="font-bold text-zinc-700 hover:underline"
              >
                Semua Jalur
              </Link>
              <Link
                href="/bantuan"
                className="font-bold text-zinc-700 hover:underline"
              >
                Panduan &amp; Saran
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
