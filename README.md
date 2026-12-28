# JaboTransit v3.6.1 — Peta & Panduan Transportasi Umum Jabodetabek

**Live Production:** https://jabotransit.mosyahi.my.id  
**Showroom Armada 3D (360° Interaktif):** https://jabotransit.mosyahi.my.id/showroom-3d  
**Pusat Bantuan, FAQ & Papan Saran:** https://jabotransit.mosyahi.my.id/bantuan  
**Public API (JSON):** https://jabotransit.mosyahi.my.id/api/v1/network  
**Repositori GitHub:** https://github.com/mosyahi/jabotransit  
**Dukung Pengembangan (Saweria):** https://saweria.co/mosyahi

**JaboTransit** adalah aplikasi web **PWA *mobile-first*** berbasis **Next.js 15, React 19, Tailwind CSS 4, dan MapLibre GL JS** untuk memetakan seluruh jaringan transportasi umum Jabodetabek (**8 moda · 258 stasiun/halte inti · 55 koridor utama · 41 link transfer + 241 rute & 7.045 halte GTFS resmi**), merencanakan rute multimoda hingga **5 titik singgah (`A → B → C → D → E`)** lengkap dengan **panduan peron & pintu keluar**, memantau **banjir & cuaca 14 wilayah Jabodetabek+ secara real-time**, menikmati **Dunia Kota 3D WebGL Real-Jakarta** (dimuat *on-demand* agar tetap ringan), serta menggunakan **Panduan Perjalanan Live + Notifikasi HP & Alarm GPS** secara **100% gratis, tanpa login, dan tanpa iklan**.

---

## Ringkasan Keunggulan & Performa (v3.6.0)
- **100% Gratis Selamanya (*Zero Paid APIs*):** Peta vektor CARTO Voyager & OpenFreeMap, geocoding OSM Nominatim, routing jalan OSRM, cuaca Open-Meteo, pantauan banjir PetaBencana.id, GTFS resmi PT Transportasi Jakarta (CC BY 4.0), diagram skematik SVG lokal, dan Supabase Free tier.
- **Optimasi PageSpeed Mobile & Mode Hemat Data (Lite 2D):** Auto-popup panduan diganti chip non-blocking, modul WebGL 3D dimuat *on-demand* hanya saat tombol **3D** diklik (chunk terpisah `23,8 KB`), lazy-load komponen sekunder (`RouteDetailCard`, `CommuteBudgetCard`, `TransitGuideTab`, `SaweriaSupportToast`), defer ringan mount peta (`CLS = 0`), penundaan fetch sekunder, serta **Mode Hemat Data (Lite 2D)** yang otomatis mendeteksi jaringan lambat (`saveData` / 2G / 3G).
- **Presisi Geometri Jalan & Rel Asli (Zero Hairpins):** Seluruh 55 koridor (termasuk lengkungan rel **LRT Jakarta Kelapa Gading**, **KRL Merak Krenceng**, **Manggarai–Cikini**, dan koridor baru **`B51` Cikarang–Cawang**) telah divalidasi otomatis melalui `npm run validate:data`.
- **PWA *Installable* & Mode Offline Bawah Tanah:** Bisa dipasang ke layar utama HP; pencarian rute, panduan tarif, direktori 241 rute GTFS, dan Peta Skematik Rel tetap berfungsi meski sinyal hilang di terowongan MRT bawah tanah.

---

## Fitur Utama (v3.6.0)

### 1. Perencanaan Rute Multimoda, Tarif Khusus Rp 1, Countdown Kereta Terakhir & Kalkulator Komuter
- **Door-to-Door Bebas & Simpan Rute Favorit (1-Klik):** Mulai, singgah, atau akhiri perjalanan dari **Lokasi (A)** (GPS), **alamat/mall bebas**, **Di Peta**, **Tujuan Populer 1-Klik**, atau **stasiun/halte resmi**. Simpan rute harian Anda agar muncul di strip **Rute Favorit Tersimpan** tanpa login.
- **Panduan Peron Naik & Pintu Keluar Turun:** Informasi peron untuk **23 hub utama** + panduan **Pintu Keluar & Akses** di seluruh **83 hub utama** langsung pada kartu hasil rute.
- **Tarif Khusus Rp 1 Otomatis (Pemprov DKI):** Deteksi otomatis event tarif khusus **Rp 1** (**Nataru 24–25 Des 2026 & 31 Des – 1 Jan 2027**, **HUT DKI 22 Jun**, **HUT RI 17 Agu**) untuk MRT, LRT Jakarta, Transjakarta & Transjabodetabek.
- **Countdown Real-Time Kereta/Bus Terakhir (WIB):** Pengingat aktif pukul `20:30–04:29 WIB` lengkap dengan badge risiko tertinggal transit terakhir dan pintasan 1-klik ke **Bus Malam AMARI 24 Jam**.
- **Kalkulator Ongkos Komuter Bulanan + Park & Ride:** Hitung estimasi biaya bulanan (`20 / 22 / 26` hari kerja) termasuk opsi **Park & Ride Motor/Mobil** dibandingkan taksi online langsung dari daftar rute favorit.
- **Rute Multi-Titik (hingga 5 lokasi), Titik Temu & Feeder Mikrotrans (`JAK`):** Rangkai perjalanan berantai, cari titik pertemuan paling adil dari 2–4 lokasi asal, atau nikmati penyambungan otomatis Mikrotrans **Rp 0**.

### 2. Info Live 4 Sub-Tab, Cuaca 14 Wilayah & Pantauan Banjir Jabodetabek (PetaBencana.id)
- **Pantauan Banjir & Genangan Real-Time (24 Jam):** Terhubung langsung ke Open GeoJSON API **PetaBencana.id / BPBD** (di-cache 5 menit):
  - **Ringkasan & Cuaca:** Status **Aman / Jumlah Titik Aktif**, ketinggian air (`cm`), stasiun terdekat, dan tombol **Lihat di Peta** / **Lapor Genangan**.
  - **Marker & Toggle Peta:** Layer **`Titik Banjir (PetaBencana.id)`** dengan warna sesuai tingkat keparahan (`Tinggi` / `Sedang` / `Waspada`) dan popup detail.
  - **Peringatan Otomatis di Kartu Rute:** Muncul badge **`Waspada Genangan`** jika terdapat titik banjir aktif ≤ `650 m` dari stasiun/halte rute.
- **Cuaca 14 Wilayah Jabodetabek+ & Animasi Hujan:** Prakiraan *real-time* dari Open-Meteo terkalibrasi curah hujan tropis nyata untuk Jakarta (5 wilayah), Tangerang Kota/Selatan, Bandara Soetta, Depok, Bogor, Bekasi, Cikarang, Karawang, dan Rangkasbitung.
- **Laporan Warga (Supabase Realtime):** Papan laporan lapangan 24 jam yang diamankan **distributed rate-limiter Supabase**, filter kata kasar, dan honeypot anti-spam.

### 3. Peta Interaktif 2D/3D WebGL Real-Jakarta & Showroom 3D (`/showroom-3d`)
- **Mode Hemat Data (Lite 2D) & Kredit Peta Ringkas `ⓘ`:** Toggle cepat di menu Layer untuk perangkat low-end/hemat kuota; kredit peta OSM/CARTO tampil rapi sebagai ikon bulat `ⓘ` kecil dan terbuka saat diklik.
- **3 Gaya Peta + Gedung 3D Pastel & Kontras Aspal–Trotoar–Marka:** Pilihan **Bersih** (CARTO Voyager), **Detail** (OpenFreeMap Liberty), dan **Malam** (OpenFreeMap Fiord).
- **18 Armada 3D Real-Jakarta (*On-Demand*):** KRL Merah–Putih, KAI Diesel CC206 + K3, MRT Ratangga, LRT Jabodebek & Jakarta, KA Bandara, Bus TJ Single & Gandeng 18m, BYD EV, Metrotrans, Royaltrans, Bus Wisata, BisKita, Tayo, BSD Link, DAMRI, dan JakLingko — dapat diputar 360° di `/showroom-3d`.
- **Viaduct Mulus, Stasiun Peron Ganda, Zebra Cross & Audio PA Bahasa Indonesia:** Kamera *Ikuti Armada* mendukung putar 360° & zoom bebas, pemberhentian stasiun realistis + suara PA Bahasa Indonesia, kecepatan `1× / 5× / 10× / 15×`, serta sistem anti-tabrakan armada di lajur kiri Indonesia.
- **Heatmap Kepadatan, Jarak Jalan, 241 Rute GTFS & Peta Skematik Rel (SVG):** Beralih *0ms* ke diagram skematik rel bergaya *Swiss wayfinding*.

### 4. Panduan Perjalanan Live, Kartu PNG (4:5 & 9:16), Panduan Cepat 6-Slide & Pusat Bantuan
- **Alarm Anti-Kebablasan (GPS) & Notif HP Live:** Pantau jarak ke stasiun turun (`500 m | 800 m | 1,2 km`) lengkap dengan getar, suara *chime*, dan notifikasi live HP.
- **Kartu Rute PNG Boarding Pass & Share 2×2 Rapi:** Tombol **`Kirim WA`**, **`Kartu PNG`** (`4:5` & `9:16`), **`Salin Teks`**, dan **`Salin Link`** tertata rapi dalam grid 2×2 tanpa teks terpotong.
- **Panduan Cepat 6-Slide (Non-Blocking Chip) & Pusat Bantuan (`/bantuan`):** Pengunjung baru disambut chip tipis non-blocking (dapat dibuka ulang lewat ikon buku di header), dilengkapi FAQ, changelog, dan papan saran komunitas berfitur upvote.

---

## Cakupan Jaringan 8 Moda (Update 2026 — 258 Stasiun · 55 Koridor · 41 Transfer)

| Moda | Cakupan Utama | Tarif & Integrasi |
| :--- | :--- | :--- |
| **KRL Commuter Line & KA Lokal** | Lin Bogor, Cabang Nambo, Lin Cikarang (**Stasiun Karet diintegrasikan ke BNI City per 1 Sep 2026**), Lin Rangkasbitung (**Jatake TOD BSD Barat**), Lin Tangerang, Lin Tanjung Priok, **Merak (`LM`)**, & **Walahar (`LW`)** | KRL Rp 3.000 (25 km pertama) + Rp 1.000 / 10 km; **Merak Rp 3.000** & **Walahar Rp 4.000** *(Access by KAI)* |
| **MRT Jakarta** | Lin Utara–Selatan (Lebak Bulus Grab ↔ Bundaran HI, 13 stasiun) | Rp 3.000 – Rp 14.000 (Integrasi JakLingko) |
| **LRT Jabodebek** | Lin Cibubur (Dukuh Atas ↔ Harjamukti) & Lin Bekasi (Dukuh Atas ↔ Halim Whoosh ↔ Jatimulya) | Rp 5.000 – Rp 20.000 (maks Rp 10.000 off-peak) |
| **LRT Jakarta** | **Fase 1A + 1B:** 11 stasiun penuh Pegangsaan Dua ↔ **Pramuka BPKP** ↔ **Pasar Pramuka** ↔ **Manggarai** | Rp 5.000 flat (Integrasi JakLingko) |
| **Transjakarta BRT** | Lengkap Koridor 1 s.d. 14 (termasuk **AMARI 24 Jam** & **Halte Senayan Bank Jakarta / GBK**) + 31 rute BRT GTFS | Rp 3.500 flat (Rp 2.000 pukul 05:00–07:00 WIB) |
| **Transjabodetabek & Feeder Daerah** | Koridor ekspres (`B51` Cikarang–Cawang, `B25` Becakayu, `T31` PIK 2–Blok M, `P11`, `S61`, `D41`, `D21`, `D11`, `B11`, `B41`, `S11`, `S21`, `T11` Poris Plawad–Petamburan, `SH1`, `7C`) + **BisKita**, **Tayo**, **BSD Link**, **DAMRI Bandara** | Transjabodetabek Rp 3.500 (Rp 2.000 promo pagi); feeder daerah sesuai operator |
| **KA Bandara (Railink)** | Manggarai ↔ BNI City ↔ Duri ↔ **Rawa Buaya** ↔ Batu Ceper ↔ Bandara Soekarno-Hatta | Rp 10.000 – Rp 70.000 |
| **Mikrotrans & Non-BRT** | 98 rute Mikrotrans (`JAK`) + 78 Non-BRT + 13 Royaltrans + 3 Wisata (GTFS Resmi Transjakarta, 7.045 halte) | Mikrotrans **Rp 0 (Gratis — wajib tap kartu)** |

> **Skema Tarif Baru 2027 (Otomatis WIB — Pergub DKI No. 31/2026):** Mulai **2 Januari 2027**, mesin tarif JaboTransit otomatis menghitung Transjakarta BRT/Non-BRT **maks Rp 5.000 / 3 jam**, Mikrotrans **Rp 2.000 / 3 jam** (gabung TJ total **Rp 5.000**), serta Transjabodetabek & integrasi antarmoda DKI (MRT, LRTJ, TJ, Mikrotrans) **`Rp 2.500 + Rp 250/km` maks Rp 10.000 / 3 jam**. **BisKita Trans Depok** Rp 6.000 (umum) / Rp 4.000 (khusus) mulai **1 Jan 2027**. Promo **Tahun Baru Rp 1** (`31 Des 2026 – 1 Jan 2027`) turut mencakup **KRL & LRT Jabodebek**. 21 golongan masyarakat tetap gratis.

---

## Tech Stack & Sumber Data

| Komponen | Teknologi / Sumber |
| :--- | :--- |
| **Framework** | Next.js 15.5 (App Router, React 19, TypeScript) |
| **Styling & Ikon** | Tailwind CSS 4, Plus Jakarta Sans, Lucide React (`optimizePackageImports`) |
| **Peta Geografis & 3D** | MapLibre GL JS v5 + CARTO Voyager + OpenFreeMap + On-Demand WebGL 3D Fleet Layer |
| **Peta Skematik & Cuaca** | Custom Interactive SVG (Octilinear 45°/90°) + Lightweight HTML5 `<canvas>` Rain Overlay |
| **Routing Engine** | Client-side Multi-Modal Time-Aware Dijkstra (`src/lib/routing.ts`, terkunci WIB) |
| **Geocoding & Jalan** | OpenStreetMap Nominatim (`/api/geocode`) + OSRM road shapes (`/api/road-path`) |
| **Cuaca & Banjir Live** | Open-Meteo API 14 Wilayah + **PetaBencana.id Open GeoJSON** (`/api/live-info`) |
| **Database & Keamanan** | Supabase PostgreSQL + Distributed Rate-Limiter RPC + RLS + Realtime |
| **Data GTFS Resmi** | Feed GTFS Statis PT Transportasi Jakarta (CC BY 4.0) via `npm run sync:gtfs` |
| **PWA & Hosting** | Custom Service Worker (`public/sw.js`) + Vercel (`sin1`, `https://jabotransit.mosyahi.my.id`) |

---

## Struktur Direktori Utama

```text
jabodetabek-transit/
├── public/
│   ├── data/
│   │   ├── core-road-shapes.json      # Geometri rel & jalan asli OSM/OSRM untuk 55 koridor
│   │   └── tj-gtfs-network.json       # 241 rute & 7.045 halte GTFS resmi
│   └── sw.js                          # Service Worker PWA (jabotran-shell-v3.6.0)
├── scripts/
│   ├── lib/parseTransitNetwork.mjs    # Loader modular jaringan transit untuk skrip Node
│   ├── validate-transit-data.mjs      # Auto-validator 6 invarian (berjalan otomatis di prebuild)
│   ├── build-core-road-shapes.mjs     # Builder geometri jalan/rel koridor
│   ├── build-core-rail-shapes.mjs     # Builder geometri khusus jalur rel
│   └── sync-gtfs-transjakarta.mjs     # Sinkronisasi GTFS resmi Transjakarta
├── supabase/
│   └── schema.sql                     # Skema tabel, RLS, Realtime, RPC & api_rate_limits
├── src/
│   ├── app/
│   │   ├── api/                       # 7 endpoint API (community, geocode, live-info, presence, reports, road-path, v1/network)
│   │   ├── bantuan/page.tsx           # Pusat Bantuan, FAQ, Changelog v3.6.0 & Papan Saran
│   │   ├── jalur/                     # Direktori lengkap 55 koridor & halaman SEO per koridor
│   │   ├── showroom-3d/page.tsx       # Showroom interaktif 18 Armada 3D (putar 360°)
│   │   └── tujuan/page.tsx            # Panduan destinasi populer
│   ├── components/                    # UI modular (JaboTransitApp, TransitMap, RouteDetailCard, CommuteBudgetCard, TransitGuideTab, LiveDashboardPanel, dll.)
│   ├── hooks/                         # useLiteMode, useMapGeoJsonData, useLiveTransitData, useTransitFavorites
│   └── lib/
│       ├── transit/                   # Dataset modular (modes, mrt, krl, lrt, transjakarta, transjabodetabek, transfers, network, geometry)
│       ├── appVersion.ts              # Versi aplikasi (v3.6.0) & changelog terstruktur
│       ├── siteConfig.ts              # Domain kanonik (NEXT_PUBLIC_SITE_URL)
│       ├── floodMatcher.ts            # Pencocokan titik banjir PetaBencana.id ke rute
│       ├── specialFareEvents.ts       # Event tarif khusus Rp 1 DKI (Nataru, HUT DKI, HUT RI)
│       ├── rateLimit.ts               # Rate limiter terdistribusi Supabase + fallback lokal
│       ├── mapBasemap3d.ts            # Tema peta, declutter, gedung 3D & sprite armada
│       ├── webgl3dFleet.ts            # Lazy-loaded WebGL 3D armada, viaduct & lajur kiri
│       └── routing.ts                 # Mesin Dijkstra multimoda terkunci Asia/Jakarta (WIB)
└── next.config.ts / vercel.json
```

---

## Public Read-Only API (v1.1.0 — CORS Enabled)

| Endpoint | Format & Cache | Isi Data |
| :--- | :--- | :--- |
| `GET /api/v1/network` | Static JSON (`s-maxage=86400`) | 8 moda, **258** stasiun inti, **55** koridor, **41** transfer, destinasi populer, **53** Park & Ride, event tarif khusus Rp 1, `retiredStations`, stats GTFS & daftar lengkap **10** endpoint |
| `GET /data/tj-gtfs-network.json` | Static CDN JSON | 241 rute & 7.045 halte resmi GTFS Transjakarta + Mikrotrans JAK |
| `GET /data/core-road-shapes.json` | Static CDN JSON | Geometri rel & jalan asli OSM/OSRM untuk seluruh 55 koridor |
| `GET /api/live-info` | Edge Cache (`s-maxage=60`) | Jam WIB, status operasional, cuaca 14 wilayah, **pantauan banjir PetaBencana.id** & update 2026 |
| `GET /api/reports` | Edge Cache (`s-maxage=10`) | Feed read-only laporan kondisi lapangan 24 jam terakhir |
| `GET /api/geocode` | Dynamic API | Pencarian alamat & reverse geocoding (OSM Nominatim) |
| `GET /api/road-path` | Dynamic API | Jalur akses jalan kaki/OSRM |
| `GET /api/community` | Dynamic API | Daftar saran publik komunitas |
| `POST /api/presence` | Dynamic API | Statistik pengunjung aktif online & rekap akses |

---

## Menjalankan & Validasi Lokal

```bash
git clone https://github.com/mosyahi/jabotransit.git
cd jabotransit
npm install
npm run validate:data
npm run dev
```

Untuk build produksi:
```bash
npm run build
npm run start
```

---

## Keamanan, Privasi & Atribusi Data
- **Keamanan Web:** HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), escaping HTML popup peta, validasi ketat input API, **distributed rate limiter Supabase**, serta Row Level Security (RLS) ketat.
- **Privasi Lokasi:** Koordinat GPS hanya diproses secara lokal di perangkat pengguna dan tidak pernah disimpan di server.
- **Atribusi Data Terbuka:** OpenStreetMap contributors, CARTO, OpenFreeMap, OSRM, Open-Meteo, **PetaBencana.id / BPBD**, dan GTFS PT Transportasi Jakarta (CC BY 4.0).
