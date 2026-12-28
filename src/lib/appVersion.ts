export const APP_VERSION = "3.6.1";
export const APP_VERSION_SHORT = "v3.6.1";
export const APP_CODENAME =
  "Skema Tarif Baru 2027 Otomatis (Pergub DKI 31/2026 & BisKita Depok) + PageSpeed 100/100/100";

export type ChangelogTag =
  | "Perbaikan Jalur"
  | "Fitur Baru"
  | "3D & Kamera"
  | "Cuaca & Info"
  | "Performa & Cache";

export interface ChangelogItem {
  tag: ChangelogTag;
  text: string;
}

export interface ChangelogRelease {
  version: string;
  date: string;
  label: string;
  summary: string;
  items: ChangelogItem[];
}

export const CHANGELOG_RELEASES: ChangelogRelease[] = [
  {
    version: "v3.6.1",
    date: "Desember 2026",
    label: "Tarif Jabodetabek 2027 Otomatis (Pergub DKI 31/2026 & BisKita Depok) + PageSpeed Fase 2",
    summary:
      "Mesin hitung tarif otomatis mengikuti tanggal WIB untuk transisi tarif 1–2 Januari 2027 (Pergub DKI No. 31/2026, BisKita Trans Depok Rp 6.000, serta Promo Tahun Baru Rp 1 mencakup KRL & LRT Jabodebek), ditambah optimasi PageSpeed Mobile Fase 2 (Accessibility 100, Best Practices 100, SEO 100).",
    items: [
      {
        tag: "Fitur Baru",
        text: "Transisi tarif otomatis 2 Januari 2027 (Pergub DKI No. 31/2026): Transjakarta BRT/Non-BRT maks Rp 5.000/3 jam (bebas pindah layanan TJ, tanpa promo pagi Rp 2.000), Mikrotrans Rp 2.000/3 jam (gabung TJ total maks Rp 5.000), Transjabodetabek & integrasi antarmoda DKI Rp 2.500 + Rp 250/km maksimal Rp 10.000/3 jam.",
      },
      {
        tag: "Fitur Baru",
        text: "Tarif regional otomatis BisKita Trans Depok (Rp 6.000 umum / Rp 4.000 pelajar, lansia & disabilitas mulai 1 Jan 2027) serta perluasan Promo Tahun Baru Rp 1 (31 Des 2026 – 1 Jan 2027) mencakup KRL Commuter Line, LRT Jabodebek, MRT, LRT Jakarta, Transjakarta, Transjabodetabek & Mikrotrans.",
      },
      {
        tag: "Cuaca & Info",
        text: "Banner & rincian perubahan tarif 2027 (termasuk 21 golongan masyarakat gratis & opsi langganan bulanan ~Rp 200rb–400rb) pada tab Info Live, Tarif & Hub, dan FAQ.",
      },
      {
        tag: "Performa & Cache",
        text: "Optimasi PageSpeed Mobile Fase 2 (penghentian RAF idle mode 2D & hujan, hapus batas zoom viewport, perbaikan kontras WCAG AA): Accessibility 100, Best Practices 100, SEO 100, TBT turun 90% (29.460 ms → 3.030 ms), dan pembaruan cache Service Worker jabotran-shell-v3.6.1.",
      },
    ],
  },
  {
    version: "v3.6.0",
    date: "Desember 2026",
    label: "Update Jaringan 2026, Pantauan Banjir Real-Time, Mode Hemat Data & Optimasi PageSpeed Mobile",
    summary:
      "Pembaruan besar jaringan 2026 (258 stasiun · 55 koridor · 41 transfer), integrasi pantauan banjir Jabodetabek real-time (PetaBencana.id), fitur tarif khusus Rp 1, hitung mundur kereta terakhir, kalkulator ongkos komuter bulanan, Mode Hemat Data (Lite 2D), optimasi PageSpeed Mobile menyeluruh, serta Public API v1.1.0 di domain resmi jabotransit.mosyahi.my.id.",
    items: [
      {
        tag: "Perbaikan Jalur",
        text: "Pembaruan jaringan 2026 (258 stasiun inti, 55 koridor, 41 transfer): penutupan Stasiun Karet & integrasi ke Stasiun BNI City (1 Sep 2026), penamaan resmi LRTJ 1B (Pramuka BPKP & Pasar Pramuka) serta Halte TJ Senayan Bank Jakarta (GBK), koridor baru B51 (Cikarang – Cawang), penambahan halte pada T11, B41, D11, D21, D41, S11, S61, T31, SH1, serta pelurusan lengkungan rel LRT Jakarta Kelapa Gading, KRL Merak Krenceng, dan Manggarai–Cikini.",
      },
      {
        tag: "Cuaca & Info",
        text: "Pantauan Banjir & Genangan Jabodetabek real-time (PetaBencana.id / BPBD) lengkap dengan kartu status di tab Info Live (Ringkasan & Cuaca), marker dan tombol toggle Titik Banjir di peta, serta peringatan otomatis Waspada Genangan pada kartu rute bila terdapat titik banjir dekat stasiun/halte yang dilewati.",
      },
      {
        tag: "Fitur Baru",
        text: "Tarif Khusus Rp 1 otomatis untuk event Pemprov DKI (Nataru, HUT DKI, HUT RI) pada MRT, LRT Jakarta, Transjakarta & Transjabodetabek, hitung mundur real-time Kereta/Bus Terakhir (WIB), Kalkulator Ongkos Komuter Bulanan + Park & Ride, serta Mode Hemat Data (Lite 2D) dengan deteksi otomatis koneksi lambat.",
      },
      {
        tag: "Performa & Cache",
        text: "Optimasi PageSpeed Mobile: auto-popup diganti chip panduan non-blocking, dynamic-import modul WebGL 3D hanya saat tombol 3D diklik (chunk 3D terpisah 23,8 KB), lazy-load kartu rute/kalkulator/panduan, defer ringan mount peta (CLS = 0), dan penundaan fetch sekunder (chunk app/page turun 384 KB → 307 KB).",
      },
      {
        tag: "Performa & Cache",
        text: "Perapihan tombol mobile & desktop (baris aksi cepat 1-baris rata dengan titik indikator hujan, tombol share 2×2 tanpa wrap, filter moda desktop 1 baris, kredit peta OSM/CARTO diringkas jadi ikon ⓘ), upgrade Public API /api/v1/network v1.1.0 (10 endpoint + Park & Ride + event tarif khusus + data GTFS), domain kanonik https://jabotransit.mosyahi.my.id, rate-limiter terdistribusi Supabase, arsitektur data modular + auto-validator (npm run validate:data), serta pembaruan Service Worker jabotran-shell-v3.6.0.",
      },
    ],
  },
  {
    version: "v3.5.0",
    date: "Desember 2026",
    label: "Realisme 3D Menyeluruh: Aspal & Trotoar, Viaduct Mulus, Stasiun Peron Ganda & Anti-Tabrakan",
    summary:
      "Peningkatan besar presisi & realisme peta 3D dalam 4 fase: penghapusan belokan tajam & jalur memotong taman, kontras aspal–trotoar–marka, jalur layang tanpa patahan, desain ulang Stasiun Rel ber-peron sisi ganda, sinkronisasi zebra cross tanpa pohon di tengah jalan, serta sistem anti-tabrakan armada di lajur kiri Indonesia.",
    items: [
      {
        tag: "Perbaikan Jalur",
        text: "Pelurusan 52 segmen jalan & pembersihan seluruh belokan tajam (hairpin) pada D21, S11, T11, TAYO 1, BSD Link, BisKita Cikarang (mulai dari Jl. Yos Sudarso), KRL Merak, serta Bundaran Grogol (TJ 3/8/9 kini melengkung mulus di aspal tanpa memotong taman bundaran atau lintasan rel).",
      },
      {
        tag: "3D & Kamera",
        text: "Pembedaan visual jalan yang jauh lebih tegas pada tema Bersih: aspal abu-abu gelap/sedang kontras terhadap trotoar terang (sidewalk curb) lengkap dengan marka garis putus-putus putih berbasis GPU.",
      },
      {
        tag: "3D & Kamera",
        text: "Jalur layang (viaduct) LRT, MRT, dan TJ Koridor 13 dibangun ulang sebagai pita kontinyu mulus dengan belokan bevel tanpa celah terputus, ramp naik-turun realistis, serta desain baru Stasiun Rel 3D ber-peron sisi ganda terbuka (kereta melaju rapi di antara peron, tidak lagi di atas atap) & halte BRT yang tidak menembus dek layang.",
      },
      {
        tag: "3D & Kamera",
        text: "Pembersihan penuh pohon, lampu jalan, dan rambu dari badan jalan & area zebra cross (spatial exclusion grid 24 m + deteksi aspal adaptif), serta sinkronisasi pejalan kaki, lampu lalu lintas, bus, dan mobil ambient agar pejalan kaki menunggu saat kendaraan melintas dan mobil berhenti di zebra cross merah/kuning.",
      },
      {
        tag: "3D & Kamera",
        text: "Sistem Anti-Tabrakan Armada & Lajur Kiri Indonesia: jarak aman otomatis antar kereta searah, bus searah, persimpangan bus, hingga mobil ambient (deduplikasi 18 m & jarak aman bus 24 m) dengan offset lajur kiri pas di atas rel ganda viaduct (±2,45 m) sehingga armada berpapasan mulus tanpa bersenggolan.",
      },
      {
        tag: "Performa & Cache",
        text: "Pembaruan Service Worker jabotran-shell-v3.5.0 dengan pembersihan cache otomatis agar seluruh pengguna langsung menerima geometri jalan & peningkatan 3D terbaru tanpa menambah beban bundle.",
      },
    ],
  },
  {
    version: "v3.4.0",
    date: "Desember 2026",
    label: "Audit Jalur Tol & Feeder, Info Peron & Pintu Keluar, Panduan Cepat & Kartu PNG 9:16",
    summary:
      "Perbaikan trase & titik awal koridor T11, B11, P11, D21, S11, dan feeder daerah, panduan peron + pintu keluar langsung di kartu rute, panduan singkat lengkap untuk pengguna baru, serta desain ulang Kartu Share PNG (Feed 4:5 & IG Story 9:16).",
    items: [
      {
        tag: "Perbaikan Jalur",
        text: "Audit & perbaikan 13 segmen jalan/tol & rel: Transjabodetabek T11 kini berangkat tepat dari Terminal Poris Plawad (bukan Batu Ceper) via Tol Jakarta–Tangerang, B11 mulai dari Summarecon Mall Bekasi → LRT Bekasi Barat → Cawang via Tol Japek, perapihan ramp Tol Jagorawi P11, pelurusan D21 (UI–Lebak Bulus), S11 (BSD–Grogol), TAYO 1, BSD Link, BisKita Cikarang, TJ Koridor 8 & 10, serta tambahan geometri rel Walahar & Merak.",
      },
      {
        tag: "Fitur Baru",
        text: "Panduan Peron & Pintu Keluar diperluas ke 23 hub utama (termasuk Jakarta Kota, Bekasi, Cikarang/Walahar, Rangkasbitung/Merak, Bogor, Kebayoran/Velbak, Grogol, Pasar Senen, Blok M, Bundaran HI, Lebak Bulus, LRT Halim Whoosh) + kelengkapan Pintu Keluar di seluruh 83 hub utama yang kini tampil langsung pada langkah turun di kartu hasil rute.",
      },
      {
        tag: "Fitur Baru",
        text: "Panduan Cepat Interaktif 6-Slide (1× tampil untuk pengguna baru, bisa dibuka ulang dari ikon buku di header): tampilan editorial bersih mobile-friendly dengan animasi khusus sesuai topik di tiap slide (jalur rute & peron, Diorama Live 3D identik Showroom 3D yang bisa diputar 360°, skybridge teduh hujan & cuaca 14 wilayah, simulasi alarm GPS + notif HP, guard AMARI 24 jam, hingga preview Boarding Pass PNG & Peta Skematik).",
      },
      {
        tag: "Fitur Baru",
        text: "Desain ulang Kartu Share PNG bergaya Boarding Pass Transit Modern dengan pilihan format Feed / WA (4:5) dan IG Story / Status (9:16), dilengkapi strip alur warna moda, badge Transit Beratap · Aman Hujan, hemat biaya & CO2, tips pintu keluar tujuan, dan tautan jelas https://jabotransit.vercel.app.",
      },
      {
        tag: "Performa & Cache",
        text: "Pembaruan Service Worker jabotran-shell-v3.4.0 dengan cache busting otomatis agar seluruh pengguna langsung menerima jalur dan fitur terbaru.",
      },
    ],
  },
  {
    version: "v3.3.0",
    date: "Desember 2026",
    label: "Presisi Trase Tol P11 & S11, Rute Favorit, Transit Teduh & Auto-Update Cache",
    summary:
      "Perbaikan akurasi jalur tol/koridor hasil laporan warga, bookmark rute harian 1-klik, badge transit beratap, cuaca 14 wilayah, kamera putar 360° mulus di HP/web, serta pembaruan cache otomatis.",
    items: [
      {
        tag: "Perbaikan Jalur",
        text: "Perbaikan penuh trase & halte Transjabodetabek P11 (Bogor – Blok M): kini berangkat dari Terminal Baranangsiang / Cidangiang dan melintas penuh via Jalan Tol Jagorawi dengan pemberhentian tepat di dekat exit tol (Mall Bellanova Sentul, Pintu Tol Citeureup, Cibubur Junction / LRT Harjamukti, Pancoran, Tegal Mampang, Terminal Blok M).",
      },
      {
        tag: "Perbaikan Jalur",
        text: "Perbaikan trase Transjabodetabek S11 (BSD – Grogol via Tol Serpong–Kunciran & Tol Jakarta–Tangerang), penambahan Halte TJ Jembatan Dua & Latumeten pada Koridor 9 (plus alias Grogol Grab & JPO beratap ke Stasiun Grogol agar sambungan rute seperti Jembatan Dua → Grogol → Mikrotrans 8K → SMAN 65 langsung terbaca), serta perapihan 18 segmen koridor (B25 Becakayu, D21, KA Bandara Rawa Buaya, KRL Tangerang, TJ 1/5/8/9/14, T31, SH1, BisKita, Tayo, BSD Link, JAK 36/45).",
      },
      {
        tag: "Fitur Baru",
        text: "Tombol Simpan Rute Favorit (Bookmark) 1-klik di setiap kartu hasil rute + strip horizontal 'Rute Favorit Tersimpan' di tab Rute (disimpan ringan di perangkat tanpa perlu login).",
      },
      {
        tag: "Fitur Baru",
        text: "Badge 'Transit Beratap · Aman Hujan' dan estimasi waktu jalan kaki antarhalte ('Jalan ±X mnt') kini tampil jauh lebih menonjol di kartu rute & tiap langkah transit.",
      },
      {
        tag: "Cuaca & Info",
        text: "Cuaca diperluas menjadi 14 wilayah Jabodetabek+ (termasuk Jakarta Barat, Jakarta Utara, Jakarta Timur, Tangerang Selatan/BSD, Bandara Soetta, Cikarang, Karawang, dan Rangkasbitung) dengan animasi hujan peta otomatis mengikuti lokasi/posisi peta aktif & terkalibrasi curah hujan nyata.",
      },
      {
        tag: "3D & Kamera",
        text: "Kamera mode Ikuti Armada 3D kini mendukung putar bebas 360°, tilt sudut pandang, dan zoom in/out mulus di HP maupun desktop (lengkap dengan tombol Reset Sudut), plus perbaikan depth 3D agar rumah tidak menutupi bus/viaduct saat diputar.",
      },
      {
        tag: "Performa & Cache",
        text: "Pembaruan Service Worker v3.3.0 (Network-First untuk data rute & penghapusan otomatis cache lama per versi) agar semua pengguna langsung mendapatkan versi dan rute terbaru tanpa perlu clear cache manual.",
      },
    ],
  },
  {
    version: "v3.2.0",
    date: "Desember 2026",
    label: "Dunia 3D Real-Jakarta, Showroom 360°, Zebra Cross & Suara PA Stasiun",
    summary:
      "Overhaul total 18 armada 3D khas Jakarta, Showroom 360° interaktif, jalan aspal abu-abu bersih, zebra cross + lampu lalu lintas 3D, serta pemberhentian stasiun realistis dengan pengumuman suara.",
    items: [
      {
        tag: "3D & Kamera",
        text: "18 model armada 3D Real-Jakarta (Pure WebGL ringan): KRL Merah–Putih kepala rata + pantograf, Lokomotif Diesel KAI CC206 + K3 (Merak & Walahar), MRT Ratangga aerodinamis, LRT Jabodebek & Jakarta, KA Bandara, Bus TJ Biru Single & Gandeng 18m, BYD EV, Metrotrans, Royaltrans, Bus Wisata 2 Lantai, BisKita, Tayo, BSD Link, DAMRI, dan JakLingko — dapat diputar 360° di /showroom-3d.",
      },
      {
        tag: "3D & Kamera",
        text: "Dunia Kota 3D Hidup: jalan aspal abu-abu arsitektural bersih, rel berbatu ballast + bantalan + rel baja ganda, gedung pastel 6 warna, 3 spesies pohon realistis, Zebra Cross + Lampu Lalu Lintas 3 warna + Rambu Lalu Lintas, 6 karakter pejalan kaki menyeberang di Zebra Cross saat lampu merah, dan 3 spesies burung terbang tinggi.",
      },
      {
        tag: "Fitur Baru",
        text: "Pemberhentian stasiun/halte realistis + audio kabin/rel/lalu lintas prosedural + bel stasiun + pengumuman suara PA Bahasa Indonesia, kecepatan simulasi 1× / 5× / 10× / 15×, dan buka-tutup Layer tanpa memutus mode Ikuti Armada.",
      },
      {
        tag: "Perbaikan Jalur",
        text: "Sanitizer geometri seluruh 54 koridor (menghilangkan 105 patahan zig-zag sambungan stasiun) dan pembersihan kanopi permukaan di 6 stasiun MRT bawah tanah.",
      },
    ],
  },
  {
    version: "v3.1.0",
    date: "Desember 2026",
    label: "Redesign Layout Bersih, Ekspansi Merak–Purwakarta, Cuaca Live & Notifikasi HP",
    summary:
      "Tampilan mobile Google-Maps style yang lebih lega (>70% peta), ekspansi Lin Merak & Walahar, animasi cuaca real-time, dan notifikasi perjalanan live di HP.",
    items: [
      {
        tag: "Fitur Baru",
        text: "Redesign UI/UX Mobile & Desktop: Search Pill melayang, popover terpadu Layer & Analisis, navigasi bawah 5 tab (termasuk pintasan Bantuan), kartu stasiun terang + swipe-down, dan carousel Rute Populer & Riwayat.",
      },
      {
        tag: "Perbaikan Jalur",
        text: "Ekspansi jaringan 2026: Commuter Line Merak (LM), Commuter Line Walahar (LW) dengan catatan tiket Access by KAI, KA Bandara Rawa Buaya, dan Transjabodetabek B25 Becakayu.",
      },
      {
        tag: "Cuaca & Info",
        text: "Animasi Cuaca Real-Time di peta, upgrade Panduan Perjalanan Live dengan Notifikasi HP otomatis, dan Dashboard Info Live 4 sub-tab.",
      },
      {
        tag: "Performa & Cache",
        text: "Optimasi performa ~85% lebih ringan: pemisahan pacing 2D/3D, 0 re-render React saat zoom, dan peningkatan akurasi klik stasiun.",
      },
    ],
  },
  {
    version: "v3.0.0",
    date: "November 2026",
    label: "Era 3D Live Fleet, Analisis Heatmap & Feeder Daerah",
    summary:
      "Peluncuran renderer WebGL 3D, analisis peta kepadatan/jarak jalan, overlay 241 rute GTFS, Park & Ride, dan share kartu rute PNG.",
    items: [
      {
        tag: "3D & Kamera",
        text: "Renderer 3D WebGL armada KRL/MRT/LRT/Bus + Chase Camera 3D dan mode Analisis Peta (Heatmap Kepadatan & Jarak Jalan ke Halte) + overlay 241 rute GTFS.",
      },
      {
        tag: "Fitur Baru",
        text: "Feeder daerah penyangga (BisKita Bogor/Bekasi/Cikarang/Depok, Tayo, BSD Link, DAMRI Bandara), Papan Keberangkatan stasiun, Info Park & Ride (48+ stasiun), dan Bagikan Kartu Rute PNG.",
      },
    ],
  },
  {
    version: "v2.5.0",
    date: "Oktober 2026",
    label: "7.045 Bus Stop Non-BRT, Pusat Bantuan & Papan Saran Komunitas",
    summary:
      "Integrasi GTFS resmi Transjakarta, halaman Pusat Bantuan & Papan Saran berfitur upvote, serta pengaman kereta terakhir & ramah lift.",
    items: [
      {
        tag: "Fitur Baru",
        text: "Pencarian & routing 7.045 bus stop Non-BRT & Mikrotrans GTFS resmi, Pusat Bantuan (/bantuan) dengan FAQ & Papan Saran komunitas, Titik Temu, Tujuan Populer 1-klik, Guard Kereta Terakhir + AMARI 24 Jam, badge Ramah Lift, dan estimasi hemat bulanan + CO2.",
      },
    ],
  },
  {
    version: "v2.0.0",
    date: "September 2026",
    label: "Rute Multi-Titik, Alarm GPS & Info Live",
    summary:
      "Perencanaan rute multi-singgah (A→B→C→D→E), Alarm GPS anti-bablas, dan papan Info Live sesama komuter.",
    items: [
      {
        tag: "Fitur Baru",
        text: "Rute multi-titik hingga 5 lokasi dengan opsi Tercepat, Termurah, Minim Transit & Jalur Teduh, ditambah Panduan Jalan Live ber-Alarm GPS dan laporan warga real-time.",
      },
    ],
  },
  {
    version: "v1.0.0",
    date: "Agustus 2026",
    label: "Rilis Perdana JaboTransit",
    summary:
      "Peta interaktif & pencari rute multimoda Jabodetabek lengkap dengan diagram skematik rel.",
    items: [
      {
        tag: "Fitur Baru",
        text: "Peta interaktif dan pencari rute multimoda KRL, MRT, LRT, KA Bandara, dan Transjakarta BRT + diagram skematik rel.",
      },
    ],
  },
];
