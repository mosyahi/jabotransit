# JaboTransit — Peta & Panduan Transportasi Umum Jabodetabek

**Live Production:** https://jabotransit.vercel.app  
**Repositori GitHub:** https://github.com/mosyahi/jabotransit

**JaboTransit** adalah aplikasi web **PWA *mobile-first*** berbasis **Next.js 15, Tailwind CSS 4, dan MapLibre GL JS** untuk memetakan seluruh jaringan transportasi umum Jabodetabek, merencanakan rute multimoda fleksibel hingga **5 titik singgah (`A → B → C → D → E`)**, mengecek estimasi tarif integrasi & panduan peron, memantau cuaca serta laporan lapangan *real-time*, hingga menggunakan **Mode Peta Skematik Rel** dan **Alarm Stasiun Turun (GPS)** secara gratis tanpa API berbayar.

---

## Ringkasan Keunggulan & Performa
- **100% Gratis Selamanya (*Zero Paid APIs*):** Peta vektor OpenFreeMap, geocoding OSM Nominatim, cuaca Open-Meteo, GTFS resmi PT Transportasi Jakarta (CC BY 4.0), diagram skematik SVG lokal, dan Supabase Free tier.
- **Super Ringan di HP & Desktop:** *First Load JS* halaman utama hanya **`~156 kB`** berkat *dynamic code splitting* (`TransitMap`, `SchematicRailMap`, `LiveTripNavigator`, `LiveReportsBoard`, dan `GtfsLinesExplorer` dimuat *on-demand*).
- **241 Rute GTFS Resmi dalam 155,7 KB (gzip):** Seluruh 241 rute & 7.045 halte unik Transjakarta/Mikrotrans disederhanakan menggunakan algoritma *Ramer–Douglas–Peucker* dan dimuat secara *lazy-load* tanpa membebani *initial load*.
- **PWA *Installable* & Mode Offline Bawah Tanah:** Bisa dipasang ke layar utama HP; pencarian rute, panduan tarif, 241 rute GTFS, dan Peta Skematik Rel tetap berfungsi meski sinyal hilang di terowongan MRT bawah tanah.

---

## Fitur Utama

### 1. Perencanaan Rute Fleksibel & Multi-Titik (`A → B → C → D → E`)
- **Door-to-Door Bebas:** Mulai, singgah, atau akhiri perjalanan dari **Lokasi Saya (GPS)**, **ketik alamat/mall/kawasan bebas** (OpenStreetMap Nominatim), **Pilih Langsung di Peta**, atau **stasiun/halte resmi**.
- **Rute Multi-Titik (hingga 5 lokasi):** Klik **`+ Tambah Titik`** di form rute atau **`+ Singgah`** dari kartu stasiun untuk merangkai perjalanan berantai (mis. *Bekasi → Manggarai → Blok M → Lebak Bulus*) dengan waktu kedatangan & tarif yang dihitung berantai antar etape.
- **Pencocokan Feeder Mikrotrans (`JAK`) Otomatis:** Untuk titik asal/tujuan di luar stasiun (radius 650 m dari koridor GTFS), sistem otomatis mencocokkan rute resmi **Mikrotrans JAK (`Rp 0 Gratis`)** atau **Non-BRT** lengkap dengan jalur polyline jalan asli.
- **3 Prioritas + Mode Teduh:** Pilih **Tercepat**, **Termurah**, atau **Minim Transit**, serta aktifkan filter 1-klik **Utamakan Jalur Teduh & Minim Jalan** (memprioritaskan jembatan penghubung beratap seperti JPM Dukuh Atas / Skywalk CSW dan mengurangi jalan kaki terbuka — otomatis memberi penanda saat hujan terdeteksi).

### 2. Mode Peta Ganda (`Peta Geografis ↔ Skematik Rel`)
- **Peta Geografis (MapLibre GL + OpenFreeMap):** 3 gaya peta gratis tanpa watermark (*Bersih / Positron*, *Detail / Liberty*, *Malam / Fiord*), garis koridor paralel, pin `A / B / C / D / Transit`, fokus cepat area Jabodetabek, dan konteks WebGL tetap tersimpan di memori saat beralih mode (*0ms switch*).
- **Mode Peta Skematik Rel (SVG 100% Lokal):** Diagram rel bersudut 45°/90° bergaya *Swiss wayfinding* mencakup 11 jalur rel utama & ~85 stasiun, mendukung **cubit 2 jari (*pinch-to-zoom* 60fps)**, **geser 1 jari**, **ketuk 2 kali (*double-tap*)**, tema terang/gelap, sorotan rute otomatis, serta badge koneksi BRT di hub utama.

### 3. Mode "Mulai Jalan" + Alarm Stasiun Turun (GPS)
- Tersedia tombol **`Mulai Jalan + Alarm Stasiun Turun (GPS)`** pada setiap kartu rekomendasi rute.
- Menampilkan panduan 1-langkah-per-layar yang besar & jelas di HP, lengkap dengan navigasi `Sebelumnya / Peta / Berikutnya`.
- **Alarm Anti-Kebablasan:** Memantau jarak GPS ke stasiun tujuan dengan pilihan radius **`500 m | 800 m | 1,2 km`**, membunyikan *chime* Web Audio + getar perangkat + notifikasi browser saat sudah dekat stasiun turun, lengkap dengan tombol **`Tes`** suara/getar.

### 4. Panduan Peron Spesifik, Kereta Terakhir & Jadwal AMARI
- **Panduan Peron & Gerbong Strategis:** Tampil otomatis untuk hub tersibuk Jabodetabek (**Manggarai, Tanah Abang, Duri, Kampung Bandan, Jatinegara, Dukuh Atas, Cawang/Cikoko, CSW/ASEAN, Citayam**) agar komuter tidak bingung lantai/nomor peron.
- **Hitung Mundur Kereta Terakhir:** Saat berangkat dalam rentang ≤ 2 jam sebelum jam layanan berakhir, kartu rute menampilkan peringatan sisa menit menuju keberangkatan terakhir.
- **Atur Jam Berangkat & Filter AMARI 24 Jam:** Otomatis menerapkan **Promo Pagi Transjakarta Rp 2.000** (`05:00–07:00 WIB`), batas tarif **LRT Jabodebek** jam sibuk (maks Rp 20.000) vs luar jam sibuk (maks Rp 10.000), dan menyaring koridor aktif **AMARI 24 Jam** pada jam malam (`22:00–05:00 WIB`).

### 5. Direktori 241 Rute GTFS Resmi Transjakarta & JakLingko
- Di tab **Jalur → GTFS TJ & JAK (241)**, pengguna dapat mencari kode rute (mis. `JAK.45`, `6C`, `1M`) maupun nama halte di antara **7.045 halte unik**:
  - **Mikrotrans (`JAK`):** 98 rute (`Rp 0` — wajib tap kartu)
  - **Non-BRT (Feeder & Rusun):** 78 rute
  - **BRT:** 31 rute
  - **Transjabodetabek:** 18 rute
  - **Royaltrans:** 13 rute
  - **Bus Wisata:** 3 rute
- Klik rute untuk menggambar polyline jalan asli & titik halte di peta; klik nama halte untuk langsung terbang ke lokasi halte tersebut.

### 6. Bagikan Rute WA, Link Shareable, Shortcut Rutin & Info Live
- **Kirim WA / Salin Teks / Salin Link:** Format panduan langkah-demi-langkah siap kirim ke WhatsApp beserta URL *deep-link* (`?from=...&via=...&to=...&p=...&time=...`).
- **Lokasi Rutin (1-Klik) & Riwayat:** Simpan alamat **Rumah**, **Kantor**, dan **Kampus** di perangkat untuk tombol cepat `Rumah → Kantor` / `Pulang`, plus 5 riwayat pencarian terakhir (termasuk rute multi-titik).
- **Info Live & Laporan Kondisi Lapangan (24 Jam):** Cuaca real-time 5 kota Jabodetabek (Jakarta, Bogor, Depok, Tangerang, Bekasi) + papan laporan kondisi lapangan lintas pengguna secara *real-time* via **Supabase Realtime** (kepadatan peron, hujan/genangan, pengalihan, fasilitas) lengkap dengan tombol konfirmasi **`Masih Terjadi`**.

---

## Cakupan Jaringan 8 Moda (Update 2026)

| Moda | Cakupan Utama | Tarif & Integrasi |
| :--- | :--- | :--- |
| **KRL Commuter Line** | Lin Bogor, Cabang Nambo (**Stasiun Pondok Rajeg**), Lin Cikarang (via Manggarai & Pasar Senen), Lin Rangkasbitung (**Stasiun Jatake TOD BSD Barat**, Jan 2026), Lin Tangerang, Lin Tanjung Priok | Rp 3.000 (25 km pertama) + Rp 1.000 / 10 km |
| **MRT Jakarta** | Lin Utara–Selatan (Lebak Bulus Grab ↔ Bundaran HI, 13 stasiun) | Rp 3.000 – Rp 14.000 (Integrasi JakLingko) |
| **LRT Jabodebek** | Lin Cibubur (Dukuh Atas ↔ Harjamukti) & Lin Bekasi (Dukuh Atas ↔ Halim Whoosh ↔ Jatimulya) | Rp 5.000 – Rp 20.000 (maks Rp 10.000 di luar jam sibuk) |
| **LRT Jakarta** | **Fase 1A + 1B (Sep 2026):** 11 stasiun penuh Pegangsaan Dua (Kelapa Gading) ↔ Velodrome ↔ **Manggarai** | Rp 5.000 flat (Integrasi JakLingko) |
| **Transjakarta BRT** | Lengkap Koridor 1 s.d. 14 (termasuk layanan AMARI 24 Jam) + 31 rute BRT GTFS | Rp 3.500 flat (Rp 2.000 pukul 05:00–07:00 WIB) |
| **Transjabodetabek** | 12 rute ekspres penyangga inti (`P11`, `T31` PIK 2–Blok M, `S61`, `D41`, `D21`, `D11`, `B11`, `B41`, `S11`, `S21`, `T11`, `SH1`) + 18 rute GTFS | Rp 3.500 flat (Rp 2.000 promo pagi) |
| **KA Bandara (Railink)** | Manggarai ↔ BNI City ↔ Duri ↔ Batu Ceper ↔ Bandara Soekarno-Hatta | Rp 10.000 – Rp 70.000 |
| **Mikrotrans & Non-BRT** | 98 rute Mikrotrans (`JAK`) + 78 Non-BRT + 13 Royaltrans + 3 Wisata (GTFS Resmi Transjakarta) | Mikrotrans **Rp 0 (Gratis — tap kartu)** |

> **Tarif Integrasi JakLingko:** Berpindah minimal 2 moda dalam ekosistem MRT Jakarta, LRT Jakarta, Transjakarta, Transjabodetabek, atau Mikrotrans dalam waktu 3 jam (memakai Kartu/Aplikasi JakLingko) otomatis dihitung maksimal **Rp 10.000**.

---

## Tech Stack & Sumber Data

| Komponen | Teknologi / Sumber |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router, React 19, TypeScript) |
| **Styling & Ikon** | Tailwind CSS 4, Plus Jakarta Sans, Lucide React (`optimizePackageImports`) |
| **Peta Geografis** | MapLibre GL JS + OpenFreeMap Vector Tiles (`positron`, `liberty`, `fiord`) |
| **Peta Skematik** | Custom Interactive SVG (Octilinear 45°/90°, Native `TouchEvent` Pinch-Zoom) |
| **Routing Engine** | Client-side Multi-Modal Time-Aware Dijkstra (`src/lib/routing.ts`) |
| **Geocoding** | OpenStreetMap Nominatim API (proxied via `/api/geocode`) |
| **Cuaca & Status Live** | Open-Meteo API (proxied & cached via `/api/live-info`) |
| **Laporan Real-Time** | Supabase PostgreSQL + Row Level Security (RLS) + Realtime (`/api/reports`) |
| **Data GTFS Resmi** | Feed GTFS Statis PT Transportasi Jakarta (CC BY 4.0) via `npm run sync:gtfs` |
| **PWA & Offline** | Next.js `manifest.ts` (`/manifest.webmanifest`) + Custom Service Worker (`public/sw.js`) |
| **Hosting** | Vercel (region `sin1` Singapore, auto-deploy dari branch `main`) |

---

## Struktur Direktori Proyek

```text
jabodetabek-transit/
├── public/
│   ├── data/
│   │   └── tj-gtfs-network.json       # 241 rute & 7.045 halte GTFS resmi (155,7 KB gzip)
│   └── sw.js                          # Service Worker ringan untuk PWA & mode offline MRT
├── scripts/
│   └── sync-gtfs-transjakarta.mjs     # Skrip unduh, simplifikasi RDP & kompilasi GTFS resmi
├── supabase/
│   └── schema.sql                     # Skema tabel transit_reports, RLS, & RPC konfirmasi
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── geocode/route.ts       # Pencarian alamat & reverse geocoding (Nominatim)
│   │   │   ├── live-info/route.ts     # Cuaca 5 kota Jabodetabek & status periode layanan
│   │   │   └── reports/route.ts       # GET/POST/PATCH laporan komunitas + rate-limiter
│   │   ├── icon.svg                   # Favicon vektor
│   │   ├── apple-icon.tsx             # Ikon Apple Touch & PWA (180x180 PNG)
│   │   ├── opengraph-image.tsx        # Kartu pratinjau WA / X / Threads (1200x630)
│   │   ├── twitter-image.tsx          # Kartu pratinjau Twitter/X
│   │   ├── manifest.ts                # Web App Manifest PWA (/manifest.webmanifest)
│   │   ├── layout.tsx                 # Metadata SEO, font, & viewport
│   │   └── page.tsx                   # Entry point aplikasi
│   ├── components/
│   │   ├── JaboTransitApp.tsx         # Shell utama, 4 tab, mobile bottom sheet, & state
│   │   ├── TransitMap.tsx             # Peta MapLibre GL (memoized, precomputed lines)
│   │   ├── SchematicRailMap.tsx       # Diagram Skematik Rel SVG (lazy-load, pinch-zoom)
│   │   ├── LiveTripNavigator.tsx      # Mode Mulai Jalan & Alarm Turun GPS (lazy-load)
│   │   ├── RouteDetailCard.tsx        # Kartu rincian rute, tarif, peron, WA/URL share
│   │   ├── StationSearchInput.tsx     # Input pencarian stasiun, alamat, GPS & pilih peta
│   │   ├── GtfsLinesExplorer.tsx      # Direktori 241 rute GTFS TJ & JAK (lazy-load)
│   │   ├── LiveReportsBoard.tsx       # Papan laporan lapangan Supabase Realtime (lazy-load)
│   │   └── PwaInstallControl.tsx      # Registrasi SW, tombol Install PWA & indikator offline
│   └── lib/
│       ├── types.ts                   # Tipe TypeScript jaringan, rute multi-titik & tarif
│       ├── transitData.ts             # 144 stasiun inti, 43 koridor 8 moda & link transit
│       ├── routing.ts                 # Mesin Dijkstra door-to-door, multi-titik & tarif
│       ├── gtfsFeeders.ts             # Loader JSON GTFS & pencocokan feeder Mikrotrans JAK
│       ├── commuterTips.ts            # Panduan peron hub sibuk & hitung mundur kereta terakhir
│       └── supabase.ts                # Klien Supabase browser/server & helper waktu relatif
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

## Setup Laporan Kondisi Lapangan Real-Time (Supabase Gratis)

Tanpa konfigurasi Supabase, fitur laporan otomatis berjalan di **Mode Lokal (`localStorage`)** tanpa error. Untuk mengaktifkan **Mode Live Global Lintas Pengguna**:

1. Buat proyek gratis di [Supabase](https://supabase.com) (atau tambahkan integrasi **Supabase** dari **Vercel Dashboard → Storage**).
2. Buka **Supabase SQL Editor**, lalu jalankan isi file [`supabase/schema.sql`](supabase/schema.sql) untuk membuat tabel `transit_reports`, kebijakan RLS, publikasi Realtime, dan fungsi RPC `confirm_transit_report`.
3. Pasang environment variables berikut di `.env.local` (lokal) atau **Vercel Project Settings → Environment Variables** (lihat contoh di `.env.example`):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-or-publishable-key>
   SUPABASE_SERVICE_ROLE_KEY=<supabase-service-role-key-server-only>
   ```
   *(Seluruh operasi tulis laporan, saran, dan upvote hanya dieksekusi di server API menggunakan `SUPABASE_SERVICE_ROLE_KEY` setelah melewati validasi rate-limit, honeypot, dan filter kata kasar — policy `INSERT/UPDATE/DELETE` untuk `anon` ditutup total di RLS.)*
4. Deploy ulang di Vercel — badge pada tab **Info Live** otomatis berubah menjadi **Live Global**.

---

## Public Read-Only API (untuk Mobile Apps & Kontributor Open-Source)

JaboTransit menyediakan endpoint JSON read-only yang di-cache di Vercel Edge CDN (mendukung CORS `Access-Control-Allow-Origin: *`) sehingga pengembang aplikasi mobile (Flutter, React Native, Kotlin, Swift) dapat mengunduh data jaringan resmi dan menghitung rute secara lokal (offline-first) tanpa membebani server:

| Endpoint | Format & Cache | Isi Data |
| :--- | :--- | :--- |
| `GET /api/v1/network` | Static JSON (`s-maxage=86400`) | 8 moda, 192 stasiun/halte inti, 43 koridor utama, transfer links & 12 tujuan populer |
| `GET /data/tj-gtfs-network.json` | Static CDN JSON | 241 rute & 7.045 titik halte resmi GTFS Transjakarta + Mikrotrans JAK |
| `GET /data/core-road-shapes.json` | Static CDN JSON | Geometri jalan asli untuk 31 koridor bus & Mikrotrans |
| `GET /api/live-info` | Edge Cache (`s-maxage=60`) | Jam WIB, status operasional & cuaca Jabodetabek real-time |
| `GET /api/reports` | Edge Cache (`s-maxage=10`) | Feed read-only laporan kondisi lapangan 24 jam terakhir |

*Tip integrasi mobile:* Unduh `/api/v1/network` sekali per hari lalu simpan secara lokal di perangkat, dan porting logika pencarian rute dari [`src/lib/routing.ts`](src/lib/routing.ts) agar aplikasi tetap cepat & dapat bekerja offline.

---

## Sinkronisasi Data GTFS Resmi Transjakarta & JakLingko

Untuk memperbarui `public/data/tj-gtfs-network.json` dan `data/gtfs-summary.json` langsung dari feed GTFS statis resmi PT Transportasi Jakarta (`https://gtfs.transjakarta.co.id/files/file_gtfs.zip`, lisensi CC BY 4.0):

```bash
npm run sync:gtfs
```

Skrip ini mengunduh arsip GTFS ke `data/gtfs-raw/` (diabaikan oleh `.gitignore`), mengekstrak seluruh rute & daftar halte, menyederhanakan koordinat polyline jalan via *Ramer–Douglas–Peucker*, dan menghasilkan berkas JSON kompak siap saji di `public/data/tj-gtfs-network.json`.

---

## Keamanan, Privasi & Atribusi Data
- **Keamanan Web:** Dilengkapi HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`), escaping HTML untuk popup peta, validasi ketat input API, *in-memory rate limiting* di `/api/reports`, serta Supabase Row Level Security (RLS).
- **Privasi Lokasi:** Koordinat GPS untuk pencarian rute dan *Alarm Stasiun Turun* hanya diproses secara lokal di perangkat pengguna dan tidak pernah disimpan di server.
- **Atribusi Data Terbuka:**
  - Data peta & jalan: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors & [OpenFreeMap](https://openfreemap.org).
  - Data cuaca real-time: [Open-Meteo](https://open-meteo.com).
  - Data jaringan bus & Mikrotrans GTFS: PT Transportasi Jakarta ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

---

## Hak Cipta & Pengembang
© 2026 **[Moch Syarif Hidayat](https://github.com/mosyahi)** — [https://github.com/mosyahi/jabotransit](https://github.com/mosyahi/jabotransit)
