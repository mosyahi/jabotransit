# JaboTransit v3.5.0 — Peta & Panduan Transportasi Umum Jabodetabek

**Live Production:** https://jabotransit.vercel.app  
**Showroom Armada 3D (360° Interaktif):** https://jabotransit.vercel.app/showroom-3d  
**Pusat Bantuan, FAQ & Papan Saran:** https://jabotransit.vercel.app/bantuan  
**Repositori GitHub:** https://github.com/mosyahi/jabotransit  
**Dukung Pengembangan (Saweria):** https://saweria.co/mosyahi

**JaboTransit** adalah aplikasi web **PWA *mobile-first*** berbasis **Next.js 15, React 19, Tailwind CSS 4, dan MapLibre GL JS** untuk memetakan seluruh jaringan transportasi umum Jabodetabek (**8 moda · 228 stasiun/halte inti · 54 koridor utama + 241 rute & 7.045 halte GTFS resmi**), merencanakan rute multimoda hingga **5 titik singgah (`A → B → C → D → E`)** lengkap dengan **panduan peron & pintu keluar**, menikmati **Dunia Kota 3D WebGL Real-Jakarta** (18 armada nyata, zebra cross, lampu lalu lintas & rambu, kamera 360° bebas + suara kabin & pengumuman PA Bahasa Indonesia), menganalisis **heatmap kepadatan & jarak jalan**, memantau **Info Live & cuaca 14 wilayah Jabodetabek+**, hingga menggunakan **Panduan Perjalanan Live + Notifikasi HP & Alarm GPS** secara **100% gratis, tanpa login, dan tanpa iklan**.

---

## Ringkasan Keunggulan & Performa
- **100% Gratis Selamanya (*Zero Paid APIs*):** Peta vektor CARTO Voyager & OpenFreeMap, geocoding OSM Nominatim, routing jalan OSRM, cuaca Open-Meteo, GTFS resmi PT Transportasi Jakarta (CC BY 4.0), diagram skematik SVG lokal, dan Supabase Free tier.
- **Ringan & Responsif di HP maupun Desktop:** *Dynamic code splitting* (`TransitMap`, `SchematicRailMap`, `LiveTripNavigator`, `LiveDashboardPanel`, `GtfsLinesExplorer`, `MeetInMiddlePanel`, `NearbyStopsPanel` dimuat *on-demand*), adaptif 2D/3D WebGL throttling, zero re-render saat zoom/pan, dan 0% CPU untuk animasi cuaca saat cerah.
- **Presisi Geometri Jalan & Rel Asli (Zero Hairpins):** Seluruh 54 koridor (rel KRL/MRT/LRT/KA Bandara/Merak/Walahar maupun koridor bus BRT/Transjabodetabek/feeder daerah) telah diaudit mengikuti kelokan jalur rel & jalan raya OpenStreetMap/OSRM tanpa belokan tajam atau memotong taman.
- **PWA *Installable* & Mode Offline Bawah Tanah:** Bisa dipasang ke layar utama HP; pencarian rute, panduan tarif, direktori 241 rute GTFS, dan Peta Skematik Rel tetap berfungsi meski sinyal hilang di terowongan MRT bawah tanah.

---

## Fitur Utama (v3.5.0)

### 1. Perencanaan Rute Multimoda, Info Peron & Pintu Keluar, Multi-Titik & Rute Favorit
- **Door-to-Door Bebas & Simpan Rute Favorit (1-Klik):** Mulai, singgah, atau akhiri perjalanan dari **Lokasi Saya (GPS)**, **alamat/mall bebas**, **Pilih Langsung di Peta**, **Tujuan Populer 1-Klik**, atau **stasiun/halte resmi**. Simpan rute harian Anda dengan tombol **Simpan** agar muncul di strip **Rute Favorit Tersimpan** tanpa perlu login.
- **Panduan Peron Naik & Pintu Keluar Turun:** Informasi peron untuk **23 hub utama** (Manggarai, Tanah Abang, Duri, Jakarta Kota, Bekasi, Cikarang/Walahar, Rangkasbitung/Merak, Kebayoran/Velbak, Grogol, Dukuh Atas, Blok M, Bundaran HI, Lebak Bulus, LRT Halim Whoosh, dll.) plus panduan **Pintu Keluar & Akses** di seluruh **83 hub utama** yang tampil langsung pada kartu hasil rute.
- **Rute Multi-Titik (hingga 5 lokasi) & Kalkulator Titik Temu:** Rangkai perjalanan berantai dengan tarif & waktu terhitung otomatis antar etape, atau gunakan tab **Titik Temu** untuk mencari stasiun pertemuan paling adil dari 2–4 lokasi asal berbeda.
- **Pencocokan Feeder Mikrotrans (`JAK`) & Non-BRT Otomatis:** Otomatis menjembatani rute **Mikrotrans JAK (`Rp 0 Gratis`)** dan **Non-BRT** (termasuk sambungan seperti Koridor 9 Jembatan Dua → Grogol Grab → `8K` → SMAN 65) dengan geometri jalan asli.
- **3 Prioritas + Badge Transit Beratap & Estimasi Jalan Kaki + Ramah Lift + CO2:** Pilih **Tercepat**, **Termurah**, atau **Minim Transit**; aktifkan **Utamakan Jalur Teduh** saat hujan; lihat badge tegas **Transit Beratap · Aman Hujan** beserta menit & jarak jalan antarhalte, badge **Ramah Lift**, perbandingan **hemat biaya bulanan**, serta estimasi **pengurangan emisi CO2**.

### 2. Peta Interaktif 2D/3D WebGL Real-Jakarta, Kamera 360°, Anti-Tabrakan & Showroom 3D
- **3 Gaya Peta + Gedung 3D Pastel & Kontras Aspal–Trotoar–Marka:** Pilihan tema **Bersih** (CARTO Voyager dengan aspal abu-abu arsitektural kontras terhadap trotoar terang & garis marka putus-putus putih berbasis GPU), **Detail** (OpenFreeMap Liberty), dan **Malam** (OpenFreeMap Fiord), ditambah gedung 3D beratap pastel 6 warna & gedung pencakar langit berketinggian nyata.
- **18 Armada 3D Real-Jakarta + Showroom 360° (`/showroom-3d`):** KRL Merah–Putih kepala rata + pantograf, KAI Diesel CC206 + K3 (Merak & Walahar), MRT Ratangga aerodinamis, LRT Jabodebek & Jakarta, KA Bandara, Bus Transjakarta Biru Single & Gandeng 18m, BYD EV, Metrotrans, Royaltrans, Bus Wisata 2 Lantai, BisKita, Tayo, BSD Link, DAMRI, dan JakLingko — dapat diputar 360° di halaman **Showroom Armada 3D**.
- **Dunia Kota 3D Hidup, Stasiun Peron Ganda, Viaduct Mulus & Anti-Tabrakan:** Rel kereta berbatu ballast + bantalan + rel baja ganda, jalur layang beton (*continuous mitered viaduct*) dengan belokan bevel mulus + ramp naik-turun, **Stasiun Rel 3D ber-peron sisi ganda terbuka** (kereta melaju rapi di antara peron), halte BRT modern bebas tabrakan dek layang, 3 spesies pohon bebas dari badan jalan, **Zebra Cross + Lampu Lalu Lintas 3 warna tersinkron** (pejalan kaki menunggu saat kendaraan lewat & mobil berhenti saat merah/kuning), serta **sistem anti-tabrakan armada di lajur kiri Indonesia** (jarak aman antar kereta, bus, persimpangan, dan mobil ambient).
- **Mode Ikuti Armada 3D + Putar 360° & Zoom Bebas + Audio PA Bahasa Indonesia:** Putar kamera bebas 360° & *tilt* langsung dengan geser layar + zoom bebas di HP/desktop tanpa memutus mode mengikuti, lengkap dengan pemberhentian stasiun realistis, bel + suara PA Bahasa Indonesia, kecepatan **`1× / 5× / 10× / 15×`**, serta pembaruan cache Service Worker otomatis (`v3.5.0`).
- **Animasi Cuaca Real-Time di Peta:** Overlay `<canvas>` ultra-ringan yang otomatis menampilkan efek gerimis, hujan, atau hujan petir langsung di peta sesuai data cuaca Open-Meteo (bisa ON/OFF dari menu **Layer**).
- **Analisis Peta Transum (GPU Heatmap):** Visualisasi **Kepadatan Rute** (dengan daftar 5 hub terpadat yang bisa diklik) dan **Jarak Jalan ke Halte** (stasiun rel maupun seluruh 7.200+ halte GTFS).
- **Overlay 241 Rute GTFS & Peta Skematik Rel (SVG):** Tampilkan seluruh 241 rute Mikrotrans/Non-BRT langsung di peta, atau beralih instan (*0ms*) ke **Diagram Skematik Rel** bergaya *Swiss wayfinding* dengan *pinch-to-zoom* 60fps.
- **Papan Keberangkatan Stasiun & Info Park & Ride:** Klik titik atau label stasiun/halte mana saja untuk melihat jadwal keberangkatan berikutnya, fasilitas, tips peron/gate, dan info lokasi **Park & Ride** (parkir motor/mobil resmi beserta kisaran tarif).

### 3. Panduan Perjalanan Live + Notifikasi HP Live & Alarm GPS
- Tombol **`Mulai Jalan + Alarm Stasiun Turun (GPS)`** pada setiap kartu rekomendasi rute membuka panduan bertahap tema terang dengan progress bar tersegmentasi dan mini-timeline **Naik → Turun**.
- **Notifikasi HP Live (`Notif HP`):** Menampilkan progres tahap aktif langsung di bilah notifikasi HP (via Service Worker Notification) yang otomatis diperbarui saat mulai jalan, berpindah tahap, hingga mendekati stasiun turun.
- **Alarm Anti-Kebablasan (GPS):** Memantau jarak ke tujuan dengan pilihan radius **`500 m | 800 m | 1,2 km`**, membunyikan *chime* Web Audio + getar HP + notifikasi saat sudah dekat.

### 4. Pusat Info Live 4 Sub-Tab (Web & Mobile)
- **Ringkasan:** Status operasional WIB, tingkat kepadatan, info tarif yang sedang berlaku (Promo Pagi Rp 2.000 / Peak / Off-Peak / AMARI), rekap **Pengunjung Online & Total Akses**, matriks **Status 8 Moda Saat Ini**, dan radar **Estimasi Hub Utama** (1-klik fokus peta).
- **Laporan Warga (24 Jam):** Papan laporan kondisi lapangan lintas pengguna secara *real-time* via **Supabase Realtime**, dilengkapi tombol **+ Tulis**, **Isi Cepat 1-Klik**, filter kategori dengan counter, dan tombol konfirmasi **`Masih Terjadi`**.
- **Cuaca 14 Wilayah Jabodetabek+ & Deteksi Hujan Lokal:** Prakiraan *real-time* untuk **Jakarta Pusat, Jakarta Utara, Jakarta Barat, Jakarta Selatan, Jakarta Timur, Tangerang Kota, Tangerang Selatan (BSD), Bandara Soetta, Depok, Bogor, Bekasi Kota, Cikarang, Karawang, dan Rangkasbitung**, dengan animasi hujan peta otomatis mengikuti cuaca wilayah aktif (GPS / posisi peta) & terkalibrasi curah hujan nyata.
- **Update 2026:** Ringkasan pembaruan jaringan terbaru (Lin Merak & Walahar, B25 Becakayu, KA Bandara Rawa Buaya, LRTJ 1B Manggarai, Stasiun Jatake, Progres MRT 2A) dengan tombol **Lihat di Peta →**.

### 5. Panduan Cepat Pengguna Baru, Kartu Rute PNG (4:5 & 9:16), WA & Pusat Bantuan (`/bantuan`)
- **Panduan Cepat Interaktif 6-Slide (Onboarding 1× Tampil):** Tampilan editorial bersih & *mobile-friendly* dengan animasi khusus sesuai topik pada tiap slide (rute & peron, Diorama Live 3D identik `/showroom-3d` yang bisa diputar 360°, skybridge teduh & cuaca 14 wilayah, simulasi Alarm GPS + Notif HP, Guard AMARI 24 Jam, hingga Kartu PNG & Offline PWA — dapat dibuka ulang kapan saja lewat tombol ikon buku di header).
- **Kartu Rute PNG Boarding Pass (`Feed / WA 4:5` & `IG Story 9:16`):** Hasilkan gambar PNG beresolusi tinggi dengan alur warna moda, badge Transit Beratap, hemat biaya & CO2, tips pintu keluar tujuan, dan tautan **`https://jabotransit.vercel.app`**, plus kirim WA, salin teks, dan *deep-link*.
- **Pusat Bantuan (`/bantuan`), Direktori Jalur (`/jalur`) & Tujuan Populer (`/tujuan`):** Lengkap dengan panduan interaktif, FAQ terbaru, **Laporan Versi (Changelog Accordion)**, serta **Papan Saran & Keluhan Komunitas** berfitur upvote.

---

## Cakupan Jaringan 8 Moda (Update 2026 — 228 Stasiun · 54 Koridor)

| Moda | Cakupan Utama | Tarif & Integrasi |
| :--- | :--- | :--- |
| **KRL Commuter Line & KA Lokal** | Lin Bogor, Cabang Nambo (**Pondok Rajeg**), Lin Cikarang (Full & Half Loop), Lin Rangkasbitung (**Stasiun Jatake TOD BSD Barat**), Lin Tangerang, Lin Tanjung Priok, **Commuter Line Merak (`LM`, Rangkasbitung–Merak)**, & **Commuter Line Walahar (`LW`, Cikarang–Purwakarta)** | KRL Rp 3.000 (25 km pertama) + Rp 1.000 / 10 km; **Lin Merak Rp 3.000** & **Lin Walahar Rp 4.000** *(wajib tiket Access by KAI)* |
| **MRT Jakarta** | Lin Utara–Selatan (Lebak Bulus Grab ↔ Bundaran HI, 13 stasiun) | Rp 3.000 – Rp 14.000 (Integrasi JakLingko) |
| **LRT Jabodebek** | Lin Cibubur (Dukuh Atas ↔ Harjamukti) & Lin Bekasi (Dukuh Atas ↔ Halim Whoosh ↔ Jatimulya) | Rp 5.000 – Rp 20.000 (maks Rp 10.000 di luar jam sibuk) |
| **LRT Jakarta** | **Fase 1A + 1B:** 11 stasiun penuh Pegangsaan Dua (Kelapa Gading) ↔ Velodrome ↔ **Manggarai** | Rp 5.000 flat (Integrasi JakLingko) |
| **Transjakarta BRT** | Lengkap Koridor 1 s.d. 14 (termasuk layanan **AMARI 24 Jam**) + 31 rute BRT GTFS | Rp 3.500 flat (Rp 2.000 pukul 05:00–07:00 WIB) |
| **Transjabodetabek & Feeder Daerah** | Koridor ekspres (`B25` Bekasi–Dukuh Atas via Becakayu, `T31` PIK 2–Blok M, `P11`, `S61`, `D41`, `D21`, `D11`, `B11`, `B41`, `S11`, `S21`, `T11`, `SH1`, `7C`) + **BisKita** (Bogor, Bekasi, Cikarang, Depok), **Tayo Tangerang**, **BSD Link**, **DAMRI Bandara** | Transjabodetabek Rp 3.500 (Rp 2.000 promo pagi); feeder daerah sesuai operator |
| **KA Bandara (Railink)** | Manggarai ↔ BNI City ↔ Duri ↔ **Rawa Buaya** ↔ Batu Ceper ↔ Bandara Soekarno-Hatta | Rp 10.000 – Rp 70.000 |
| **Mikrotrans & Non-BRT** | 98 rute Mikrotrans (`JAK`) + 78 Non-BRT + 13 Royaltrans + 3 Wisata (GTFS Resmi Transjakarta, 7.045 halte) | Mikrotrans **Rp 0 (Gratis — wajib tap kartu)** |

> **Tarif Integrasi JakLingko:** Berpindah minimal 2 moda dalam ekosistem MRT Jakarta, LRT Jakarta, Transjakarta, Transjabodetabek, atau Mikrotrans dalam waktu 3 jam (memakai Kartu/Aplikasi JakLingko) otomatis dihitung maksimal **Rp 10.000**.

---

## Tech Stack & Sumber Data

| Komponen | Teknologi / Sumber |
| :--- | :--- |
| **Framework** | Next.js 15.5 (App Router, React 19, TypeScript) |
| **Styling & Ikon** | Tailwind CSS 4, Plus Jakarta Sans, Lucide React (`optimizePackageImports`) |
| **Peta Geografis & 3D** | MapLibre GL JS v5 + CARTO Voyager + OpenFreeMap Vector Tiles + Custom WebGL 3D Fleet Layer |
| **Peta Skematik & Cuaca** | Custom Interactive SVG (Octilinear 45°/90°) + Lightweight HTML5 `<canvas>` Rain Overlay |
| **Routing Engine** | Client-side Multi-Modal Time-Aware Dijkstra (`src/lib/routing.ts`) |
| **Geocoding & Jalan** | OpenStreetMap Nominatim (`/api/geocode`) + OSRM road shapes (`/api/road-path`) |
| **Cuaca & Status Live** | Open-Meteo API 14 Wilayah Jabodetabek+ (proxied & cached via `/api/live-info`) |
| **Database & Realtime** | Supabase PostgreSQL + Server-only Write API + RLS + Realtime (`/api/reports`, `/api/community`, `/api/presence`) |
| **Data GTFS Resmi** | Feed GTFS Statis PT Transportasi Jakarta (CC BY 4.0) via `npm run sync:gtfs` |
| **PWA & Notifikasi** | Next.js `manifest.ts` + Custom Service Worker (`public/sw.js`) + Web Notifications API |
| **Hosting** | Vercel (region `sin1` Singapore, auto-deploy dari branch `main`) |

---

## Struktur Direktori Proyek

```text
jabodetabek-transit/
├── public/
│   ├── data/
│   │   ├── core-road-shapes.json      # Geometri rel & jalan asli OSM/OSRM untuk 54 koridor
│   │   └── tj-gtfs-network.json       # 241 rute & 7.045 halte GTFS resmi (155,7 KB gzip)
│   └── sw.js                          # Service Worker PWA, cache offline & notifikasi live
├── scripts/
│   └── sync-gtfs-transjakarta.mjs     # Skrip unduh, simplifikasi RDP & kompilasi GTFS resmi
├── supabase/
│   └── schema.sql                     # Skema tabel reports, community, presence, RLS & RPC
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── community/route.ts     # Papan saran & upvote (server-validated + rate-limit)
│   │   │   ├── geocode/route.ts       # Pencarian alamat & reverse geocoding (Nominatim)
│   │   │   ├── live-info/route.ts     # Cuaca 14 wilayah Jabodetabek+, status WIB & update 2026
│   │   │   ├── presence/route.ts      # Pengunjung aktif online & rekap total akses
│   │   │   ├── reports/route.ts       # GET/POST/PATCH laporan lapangan + rate-limiter
│   │   │   ├── road-path/route.ts     # Proxy jalur jalan akses awal/akhir (OSRM)
│   │   │   └── v1/network/route.ts    # Public Read-Only Network API (JSON + CORS)
│   │   ├── bantuan/page.tsx           # Pusat Bantuan, FAQ, Changelog v3.5.0 & Papan Saran
│   │   ├── jalur/                     # Direktori lengkap 54 koridor & halaman SEO per koridor
│   │   ├── showroom-3d/page.tsx       # Halaman interaktif Showroom 18 Armada 3D (putar 360°)
│   │   ├── tujuan/page.tsx            # Panduan destinasi populer (GBK, PIK 2, ICE BSD, Bandara)
│   │   ├── manifest.ts                # Web App Manifest PWA
│   │   ├── layout.tsx                 # Metadata SEO, JSON-LD, font & viewport
│   │   └── page.tsx                   # Entry point aplikasi utama
│   ├── components/
│   │   ├── JaboTransitApp.tsx         # Shell utama, 5-tab mobile nav, swipeable bottom sheet
│   │   ├── TransitMap.tsx             # Peta MapLibre GL 2D/3D, aspal/trotoar/marka & heatmap
│   │   ├── Showroom3DClient.tsx       # Viewer WebGL Showroom 18 Armada 3D & diorama 360°
│   │   ├── WelcomeGuideModal.tsx      # Panduan Cepat interaktif 6-slide + Diorama 3D
│   │   ├── WeatherMapOverlay.tsx      # Overlay animasi hujan/gerimis/petir real-time (<canvas>)
│   │   ├── LiveDashboardPanel.tsx     # Menu Live 4 sub-tab (Ringkasan, Laporan, Cuaca, Update)
│   │   ├── LiveReportsBoard.tsx       # Papan laporan lapangan Supabase Realtime + isi cepat
│   │   ├── LiveTripNavigator.tsx      # Panduan Perjalanan Live, Notif HP Live & Alarm GPS
│   │   ├── LiveVisitorBadge.tsx       # Indikator online sekarang & total kunjungan tercatat
│   │   ├── RouteDetailCard.tsx        # Kartu rute, peron, pintu keluar, CO2, PNG 4:5/9:16 & WA
│   │   ├── SchematicRailMap.tsx       # Diagram Skematik Rel SVG (lazy-load, pinch-zoom)
│   │   ├── StationSearchInput.tsx     # Input pencarian stasiun, alamat, GPS & pilih peta
│   │   ├── GtfsLinesExplorer.tsx      # Direktori 241 rute GTFS TJ & JAK (lazy-load)
│   │   ├── MeetInMiddlePanel.tsx      # Kalkulator titik temu 2–4 lokasi (lazy-load)
│   │   ├── NearbyStopsPanel.tsx       # Pencarian halte & stasiun sekitar peta (lazy-load)
│   │   ├── HelpCenterClient.tsx       # UI interaktif Pusat Bantuan, FAQ, Changelog & Saran
│   │   ├── SaweriaSupportToast.tsx    # Dukungan sukarela non-intrusif via Saweria
│   │   └── PwaInstallControl.tsx      # Registrasi SW, tombol Install PWA & indikator offline
│   └── lib/
│       ├── appVersion.ts              # Versi aplikasi (v3.5.0) & catatan rilis terstruktur
│       ├── transitData.ts             # 228 stasiun inti, 54 koridor 8 moda & link transit
│       ├── routing.ts                 # Mesin Dijkstra multimoda, multi-titik, KA Lokal & tarif
│       ├── vehicleSimulator.ts        # Simulator jadwal armada WIB + anti-collision solver
│       ├── webgl3dFleet.ts            # Custom WebGL 3D armada, viaduct mulus & lajur kiri
│       ├── jakarta3dModels.ts         # 18 model armada 3D, Stasiun Rel peron ganda & halte BRT
│       ├── world3dProps.ts            # Generator properti kota 3D, pohon, rambu & zebra cross
│       ├── departureBoard.ts          # Generator papan keberangkatan real-time per stasiun
│       ├── parkAndRide.ts             # Direktori parkir resmi (Park & Ride) dekat stasiun
│       ├── routeCardImage.ts          # Generator kartu Boarding Pass PNG (4:5 & 9:16)
│       ├── popularDestinations.ts     # Direktori destinasi populer 1-klik
│       ├── gtfsFeeders.ts             # Loader JSON GTFS & pencocokan feeder Mikrotrans JAK
│       ├── roadShapes.ts              # Loader geometri OSM/OSRM & jalur akses jalan
│       ├── commuterTips.ts            # Panduan peron 23 hub, pintu keluar 83 hub & kereta terakhir
│       ├── liveReportMatcher.ts       # Pencocokan laporan lapangan ke rute yang dipilih
│       ├── supabase.ts                # Klien Supabase browser/server & helper waktu relatif
│       └── types.ts                   # Tipe TypeScript jaringan, rute, cuaca & status live
├── next.config.ts                     # Security headers, cache /data & /sw.js, icon optimization
└── vercel.json                        # Konfigurasi region sin1
```

---

## Parameter URL *Deep-Link* (Shareable Routes)

JaboTransit mendukung tautan langsung yang membuka rute secara otomatis:

| Parameter | Contoh | Keterangan |
| :--- | :--- | :--- |
| `from` | `krl-bekasi` | ID stasiun asal (`A`) |
| `fromLat`, `fromLng`, `fromName` | `-6.288`, `106.808`, `Cilandak` | Koordinat & nama titik asal non-stasiun |
| `via` | `s:krl-manggarai\|s:mrt-blok-m` | Hingga 3 titik singgah (`s:<stationId>` atau `g:<lat>,<lng>,<nama>`) dipisah `\|` |
| `to` | `mrt-lebak-bulus` | ID stasiun tujuan akhir |
| `toLat`, `toLng`, `toName` | `-6.175`, `106.827`, `Monas` | Koordinat & nama titik tujuan non-stasiun |
| `p` | `fastest` \| `cheapest` \| `least_transfers` | Prioritas pencarian rute |
| `time` | `06:00` atau `23:00` | Jam keberangkatan kustom (`HH:MM` WIB) untuk simulasi Promo Pagi / AMARI |

**Contoh tautan rute 4 titik:**
```text
https://jabotransit.vercel.app/?from=krl-bekasi&via=s:krl-manggarai|s:mrt-blok-m&to=mrt-lebak-bulus
```

---

## Menjalankan Secara Lokal

```bash
git clone https://github.com/mosyahi/jabotransit.git
cd jabotransit
npm install
npm run dev
```

Buka `http://localhost:3000` di browser.

### Build Produksi
```bash
npm run build
npm run start
```

---

## Setup Database & Fitur Real-Time (Supabase Gratis)

Tanpa konfigurasi Supabase, fitur laporan otomatis berjalan di **Mode Lokal (`localStorage`)** tanpa error. Untuk mengaktifkan **Laporan Live Global, Papan Saran Komunitas & Statistik Pengunjung Online**:

1. Buat proyek gratis di [Supabase](https://supabase.com) (atau tambahkan integrasi **Supabase** dari **Vercel Dashboard → Storage**).
2. Buka **Supabase SQL Editor**, lalu jalankan isi file [`supabase/schema.sql`](supabase/schema.sql) untuk membuat tabel `transit_reports`, `community_posts`, `site_presence`, kebijakan RLS, publikasi Realtime, dan fungsi RPC.
3. Pasang environment variables berikut di `.env.local` (lokal) atau **Vercel Project Settings → Environment Variables** (lihat contoh di `.env.example`):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-or-publishable-key>
   SUPABASE_SERVICE_ROLE_KEY=<supabase-service-role-key-server-only>
   ```
   *(Seluruh operasi tulis laporan, saran, dan upvote hanya dieksekusi di server API menggunakan `SUPABASE_SERVICE_ROLE_KEY` setelah melewati validasi rate-limit, honeypot, dan filter kata kasar — policy `INSERT/UPDATE/DELETE` untuk `anon` ditutup total di RLS.)*
4. Deploy ulang di Vercel — badge pada tab **Live** otomatis berubah menjadi **Live**.

---

## Public Read-Only API (untuk Mobile Apps & Kontributor Open-Source)

JaboTransit menyediakan endpoint JSON read-only yang di-cache di Vercel Edge CDN (mendukung CORS `Access-Control-Allow-Origin: *`) sehingga pengembang aplikasi mobile (Flutter, React Native, Kotlin, Swift) dapat mengunduh data jaringan resmi dan menghitung rute secara lokal (*offline-first*):

| Endpoint | Format & Cache | Isi Data |
| :--- | :--- | :--- |
| `GET /api/v1/network` | Static JSON (`s-maxage=86400`) | 8 moda, 228 stasiun/halte inti, 54 koridor utama, transfer links & destinasi populer |
| `GET /data/tj-gtfs-network.json` | Static CDN JSON | 241 rute & 7.045 titik halte resmi GTFS Transjakarta + Mikrotrans JAK |
| `GET /data/core-road-shapes.json` | Static CDN JSON | Geometri rel & jalan asli OSM/OSRM untuk seluruh koridor utama |
| `GET /api/live-info` | Edge Cache (`s-maxage=60`) | Jam WIB, status operasional, cuaca 14 wilayah Jabodetabek+ & update 2026 |
| `GET /api/reports` | Edge Cache (`s-maxage=10`) | Feed read-only laporan kondisi lapangan 24 jam terakhir |

---

## Sinkronisasi Data GTFS Resmi Transjakarta & JakLingko

Untuk memperbarui `public/data/tj-gtfs-network.json` dan `data/gtfs-summary.json` langsung dari feed GTFS statis resmi PT Transportasi Jakarta (`https://gtfs.transjakarta.co.id/files/file_gtfs.zip`, lisensi CC BY 4.0):

```bash
npm run sync:gtfs
```

---

## Keamanan, Privasi & Atribusi Data
- **Keamanan Web:** Dilengkapi HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), escaping HTML untuk popup peta, validasi ketat input API, *rate limiting* di server API, serta Supabase Row Level Security (RLS) ketat.
- **Privasi Lokasi:** Koordinat GPS untuk pencarian rute dan *Alarm Stasiun Turun* hanya diproses secara lokal di perangkat pengguna dan tidak pernah disimpan di server.
- **Atribusi Data Terbuka:**
  - Data peta, rel & jalan: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, [CARTO](https://carto.com/attributions), & [OpenFreeMap](https://openfreemap.org).
  - Data cuaca real-time: [Open-Meteo](https://open-meteo.com).
  - Data jaringan bus & Mikrotrans GTFS: PT Transportasi Jakarta ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

---

## Hak Cipta & Pengembang
© 2026 **[Moch Syarif Hidayat](https://github.com/mosyahi)** — [https://github.com/mosyahi/jabotransit](https://github.com/mosyahi/jabotransit) · [Dukung via Saweria](https://saweria.co/mosyahi)
