# JaboTransit — Peta & Panduan Transportasi Umum Jabodetabek

**Live Demo:** https://jabotransit.vercel.app  
**Repositori:** https://github.com/mosyahi/jabotransit

Aplikasi web *mobile-friendly* berbasis **Next.js 15, Tailwind CSS, dan MapLibre GL JS** untuk melihat keseluruhan jaringan transportasi umum Jabodetabek, merencanakan perjalanan multimoda secara fleksibel (*door-to-door*), mengecek estimasi tarif & jarak, serta memantau informasi operasional dan cuaca real-time.

---

## Fitur Utama
- **Rute Fleksibel (*Door-to-Door*):** Mulai dan akhiri perjalanan dari **Lokasi Saya (GPS)**, **ketik alamat/mall/jalan bebas** di Jabodetabek (OpenStreetMap Nominatim), atau **Pilih di Peta**. Sistem otomatis menghitung akses awal/akhir (*jalan kaki* atau *ojek online/angkot*) ke stasiun/halte terdekat.
- **8 Moda Terintegrasi (Update 2026):**
  - **KRL Commuter Line:** Lin Bogor, Cabang Nambo (**Stasiun Pondok Rajeg**), Lin Cikarang (via Manggarai & Senen), Lin Rangkasbitung (**Stasiun Jatake TOD BSD Barat**, beroperasi Jan 2026), Lin Tangerang, dan Lin Tanjung Priok.
  - **MRT Jakarta:** Lin Utara–Selatan (Lebak Bulus Grab – Bundaran HI).
  - **LRT Jabodebek:** Lin Cibubur & Lin Bekasi (termasuk Hub Kereta Cepat Whoosh Halim).
  - **LRT Jakarta (Fase 1A + 1B, Sep 2026):** 11 stasiun penuh dari Pegangsaan Dua (Kelapa Gading) hingga **Stasiun Manggarai**.
  - **Transjakarta BRT:** Lengkap Koridor 1 s.d. 14.
  - **Transjabodetabek:** 12 rute ekspres penyangga (`P11` Bogor–Blok M, `T31` PIK 2–Blok M, `S61` Alam Sutera–Blok M, `D41` Sawangan–Lebak Bulus, `D21`, `D11`, `B11`, `B41`, `S11`, `S21`, `T11`, `SH1`).
  - **KA Bandara Soekarno-Hatta (Railink).**
  - **Mikrotrans (JakLingko).**
- **Rincian Jarak, Waktu, & Tarif Lengkap:** Estimasi jam berangkat–tiba (WIB), jarak tempuh (km/meter), rincian waktu (*di kendaraan, tunggu, akses/transit*), daftar stasiun dilewati, **Tarif Integrasi JakLingko (maks Rp 10.000)**, simulasi PP & komuter 22 hari kerja, serta rekomendasi kartu pembayaran.
- **Info Live Real-Time:** Cuaca langsung 5 kota Jabodetabek (Open-Meteo API) dengan peringatan hujan untuk jalur transit, status jam sibuk/AMARI 24 jam, pembaruan jaringan 2026, serta laporan kondisi lapangan.
- **Peta Interaktif & Mobile-First:** 3 gaya peta gratis tanpa API key (OpenFreeMap *Bersih*, *Detail*, *Malam*), garis jalur paralel, pin penanda `A / Transit / B`, serta *swipeable bottom sheet* untuk layar HP.

---

## Tech Stack & Sumber Data
| Komponen | Teknologi / Sumber |
| :--- | :--- |
| Framework | Next.js 15 (App Router, TypeScript) |
| Styling | Tailwind CSS 4 + Plus Jakarta Sans + Lucide Icons |
| Peta | MapLibre GL JS + OpenFreeMap Vector Tiles (`positron`, `liberty`, `fiord`) |
| Geocoding | OpenStreetMap Nominatim (`/api/geocode`) |
| Cuaca Real-Time | Open-Meteo API (`/api/live-info`) |
| Laporan Real-Time | Supabase PostgreSQL + RLS + Realtime (`/api/reports`) |
| Sinkronisasi GTFS | Feed GTFS Statis Resmi Transjakarta (CC BY 4.0) via `npm run sync:gtfs` |
| Deployment | Vercel (`sin1` Singapore region) |

---

## Setup Laporan Kondisi Lapangan Real-Time (Supabase Gratis)
Tanpa konfigurasi Supabase, fitur laporan otomatis berjalan di **Mode Lokal (`localStorage`)**. Untuk mengaktifkan **Mode Live Global Lintas Pengguna**:
1. Buat proyek gratis di [Supabase](https://supabase.com) (atau tambahkan integrasi **Supabase** dari **Vercel Dashboard → Storage**).
2. Buka **Supabase SQL Editor**, lalu jalankan isi file `supabase/schema.sql`.
3. Pastikan environment variables berikut terpasang di `.env.local` (lokal) atau **Vercel Project Settings → Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Redeploy di Vercel — badge pada tab **Info Live** otomatis berubah menjadi **Live Global**.

---

## Menjalankan Secara Lokal

```bash
git clone https://github.com/mosyahi/jabotransit.git
cd jabotransit
npm install
npm run dev
```

Buka `http://localhost:3000` di browser.

## Sinkronisasi Data GTFS Resmi Transjakarta & JakLingko
Untuk mengunduh dan merangkum feed GTFS statis resmi PT Transportasi Jakarta (CC BY 4.0):

```bash
npm run sync:gtfs
```

---

## Hak Cipta & Pengembang
© 2026 **[Moch Syarif Hidayat](https://github.com/mosyahi)** — [https://github.com/mosyahi/jabotransit](https://github.com/mosyahi/jabotransit)
