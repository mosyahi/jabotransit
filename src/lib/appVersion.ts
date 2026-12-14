export const APP_VERSION = "3.0.0";
export const APP_VERSION_SHORT = "v3.0";
export const APP_CODENAME = "3D Live Fleet & Regional Expansion";

export interface ChangelogRelease {
  version: string;
  label: string;
  highlights: string[];
}

export const CHANGELOG_RELEASES: ChangelogRelease[] = [
  {
    version: "v3.0.0",
    label: "Era 3D Live Fleet, Analisis Peta & Feeder Daerah",
    highlights: [
      "Renderer 3D low-poly pure WebGL (kereta KRL 10 gerbong + pantograf, MRT, LRT, bus 4 roda, Mikrotrans, jalan layang & tiang beton) dengan Chase Camera 3D.",
      "Mode Analisis Peta: Heatmap Kepadatan Layanan & Waktu Jalan Kaki ke Halte/Stasiun + toggle overlay 241 rute GTFS Transjakarta/Mikrotrans.",
      "Ekspansi feeder daerah penyangga: BisKita Trans Pakuan (Bogor), BisKita Bekasi Patriot, BisKita Wibawa Mukti (Cikarang), BisKita Depok, Trans Tangerang Ayo (Tayo), BSD Link & DAMRI Bandara.",
      "Papan Keberangkatan Berikutnya per stasiun, Info Park & Ride (48+ stasiun), dan tombol Kartu PNG untuk share rute ke WA / IG Story / X.",
      "Audit presisi seluruh koridor rel & jalan raya (100% Greenline Rangkasbitung, Nambo, KA Bandara Soetta, LRT Cikunir 2) + default peta Bersih (CARTO Voyager) dengan gedung 3D solid.",
    ],
  },
  {
    version: "v2.5.0",
    label: "Mobile Polish, 7.045 Bus Stop Non-BRT & Komunitas",
    highlights: [
      "Pencarian & routing 7.045 titik bus stop Non-BRT & Mikrotrans GTFS resmi (termasuk 7C Cibubur, dll).",
      "Halaman Pusat Bantuan, Panduan, FAQ, Papan Saran Komunitas & Lapor Bug dengan moderasi otomatis.",
      "Fitur Titik Temu, Tujuan Populer 1-klik, Guard Kereta Terakhir & Bus Malam AMARI 24 Jam, badge Ramah Lift & hemat CO2.",
    ],
  },
  {
    version: "v2.0.0",
    label: "Rute Multi-Titik, Alarm GPS & Info Live",
    highlights: [
      "Perencanaan rute multi-titik (A → B → C → D → E) dengan pilihan Tercepat, Termurah, Minim Transit & Jalur Teduh saat hujan.",
      "Panduan Jalan Live dengan Alarm GPS anti-bablas dan papan Info Live sesama penumpang.",
    ],
  },
  {
    version: "v1.0.0",
    label: "Rilis Perdana JaboTransit",
    highlights: [
      "Peta interaktif dan pencari rute multimoda KRL, MRT, LRT, KA Bandara, dan Transjakarta BRT + diagram skematik rel.",
    ],
  },
];
