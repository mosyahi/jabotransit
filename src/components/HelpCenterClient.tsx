"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Coffee,
  ExternalLink,
  HelpCircle,
  History,
  Lock,
  MapPin,
  MessageSquarePlus,
  Moon,
  Network,
  RefreshCw,
  Route,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  ThumbsUp,
  TrainFront,
  Umbrella,
} from "lucide-react";
import { moderateUserText } from "@/lib/contentModeration";
import { APP_VERSION, CHANGELOG_RELEASES } from "@/lib/appVersion";
import { SITE_URL } from "@/lib/siteConfig";

type HelpTab = "panduan" | "faq" | "saran" | "keluhan";

type PublicCategory =
  | "Fitur Baru"
  | "Rute & Stasiun"
  | "Tampilan / UX"
  | "Lainnya";

interface PublicSuggestion {
  id: string;
  post_type: string;
  category: string;
  title: string;
  body: string;
  author_name: string;
  status: "Ditinjau" | "Direncanakan" | "Selesai";
  admin_reply: string | null;
  upvote_count: number;
  created_at: string;
}

const UPVOTED_STORAGE_KEY = "jabotran-upvoted-posts-v1";

const GUIDE_ITEMS = [
  {
    step: "01",
    icon: Route,
    title: "Cari Rute Door-to-Door, Info Peron, Pintu Keluar & Favorit",
    summary:
      "Ketik nama tempat, gedung, alamat, atau stasiun di kotak Asal (A) dan Tujuan (B), atau tekan + Tambah Titik (C) hingga 5 titik singgah. Setiap hasil rute menampilkan info Peron naik, Pintu Keluar saat turun, estimasi tarif integrasi, dan tombol Simpan untuk bookmark rute favorit.",
    tips: [
      "Tekan tombol Lokasi Saya (A) agar titik berangkat otomatis mengikuti posisi GPS Anda.",
      "Gunakan filter Tercepat, Termurah, atau Minim Transit, lalu klik Simpan untuk menyimpan rute harian ke daftar Rute Favorit Tersimpan.",
      "Bagikan rute ke WA / IG Story / X lewat tombol Kartu PNG (pilih format Feed 4:5 atau IG Story 9:16), Kirim WA, atau Salin Link.",
    ],
  },
  {
    step: "02",
    icon: Network,
    title: "Peta 3D Real-Jakarta, Kamera 360°, Cuaca 14 Wilayah & Peta Skematik",
    summary:
      "Buka tombol Layer (di HP) atau Layer & Analisis (di Desktop) untuk mengatur gaya peta (Bersih dengan aspal–trotoar–marka tegas / Detail / Malam), 18 model armada 3D anti-tabrakan di lajur kiri Indonesia, stasiun peron ganda & viaduct mulus, overlay 241 rute Mikrotrans GTFS, Analisis Heatmap, serta Animasi Cuaca Hujan real-time 14 wilayah Jabodetabek+.",
    tips: [
      "Klik tombol 3D lalu klik kereta/bus dan tekan Ikuti Armada 3D untuk kamera putar 360° & zoom bebas lengkap dengan pemberhentian stasiun dan pengumuman suara.",
      "Kunjungi /showroom-3d untuk melihat dan memutar 360° seluruh 18 model kendaraan khas Jabodetabek.",
      "Animasi hujan di peta menyesuaikan cuaca wilayah lokasi/peta aktif dan bisa dimatikan kapan saja di menu Layer.",
    ],
  },
  {
    step: "03",
    icon: BellRing,
    title: "Panduan Perjalanan Live, Notifikasi HP & Alarm GPS",
    summary:
      "Setelah memilih rute, tekan tombol Mulai Jalan + Alarm GPS untuk langsung mengaktifkan panduan langkah demi langkah, alarm jarak GPS anti-bablas, dan kartu Notifikasi HP Live.",
    tips: [
      "Tekan tombol Notif HP Live agar progres rute & peringatan siap turun muncul di bar notifikasi HP (aktif di HTTPS / aplikasi PWA).",
      "Saat Anda memperkecil panel (swipe ke bawah) atau membuka menu lain (Jalur, Live, Tarif, Layer, Bantuan), Alarm GPS & Notif HP tetap aktif di latar belakang lewat kapsul mini melayang. Tekan Akhiri untuk berhenti.",
      "Pilih radius alarm turun (500 m, 800 m, atau 1,2 km); seluruh pelacakan GPS berjalan lokal di perangkat Anda tanpa disimpan ke server.",
    ],
  },
  {
    step: "04",
    icon: Umbrella,
    title: "Filter Jalur Teduh & Info Live Komunitas",
    summary:
      "Saat hujan atau terik, aktifkan Utamakan Jalur Teduh & Minim Jalan agar sistem memprioritaskan skybridge, jembatan beratap, dan jarak jalan kaki paling pendek.",
    tips: [
      "Jika ada laporan kepadatan, gangguan eskalator, atau genangan di rute Anda, kartu peringatan akan muncul otomatis di detail rute.",
      "Buka tab Info Live untuk melihat cuaca Jabodetabek dan mengirim laporan kondisi lapangan terbaru.",
    ],
  },
  {
    step: "05",
    icon: MapPin,
    title: "Pintasan Tujuan Populer & Lokasi Rutin (1-Klik)",
    summary:
      "Mau ke venue konser (GBK, ICE BSD, JIExpo, JIS), wisata (PIK 2, Kota Tua, Ancol, Ragunan), mall, atau Bandara Soetta? Ketuk kartu Tujuan Populer untuk mengisi Tujuan (B) otomatis tanpa mengetik.",
    tips: [
      "Simpan stasiun/alamat Rumah, Kantor, dan Kampus di blok Lokasi Rutin (tersimpan lokal di HP, tanpa login) agar muncul tombol 1-klik Rumah → Kantor dan Pulang.",
      "Buka halaman Direktori Jalur (/jalur) atau Panduan Tujuan Populer (/tujuan) untuk melihat daftar stasiun lengkap dan tips pintu keluar.",
    ],
  },
  {
    step: "06",
    icon: Moon,
    title: "Guard Kereta Terakhir & Bus Malam AMARI 24 Jam",
    summary:
      "Pulang lembur atau selesai nonton konser lewat jam 21.00 WIB? JaboTransit otomatis memeriksa jam keberangkatan setiap segmen rute terhadap jadwal kereta/bus terakhir.",
    tips: [
      "Gunakan tombol Atur Jam (misal 22:30 atau 23:30 WIB) untuk simulasi perjalanan pulang malam sejak awal.",
      "Jika rute mepet atau melewati jadwal terakhir KRL/LRT/MRT, klik tombol Cari Alternatif Bus AMARI 24 Jam untuk langsung beralih ke koridor bus malam Transjakarta 24 jam.",
    ],
  },
  {
    step: "07",
    icon: Smartphone,
    title: "Pasang di Layar Utama HP (Offline PWA)",
    summary:
      "JaboTransit bisa dipasang seperti aplikasi native tanpa lewat Play Store / App Store, sangat ringan, dan tetap bisa membuka rute & peta skematik saat sinyal hilang di terowongan MRT.",
    tips: [
      "Android (Chrome): ketuk ikon menu titik tiga di kanan atas lalu pilih Tambahkan ke layar utama / Instal aplikasi.",
      "iPhone (Safari): ketuk ikon Bagikan (kotak panah atas) di bawah lalu pilih Tambahkan ke Layar Utama.",
    ],
  },
];

const FAQ_ITEMS = [
  {
    q: "Apakah JaboTransit benar-benar gratis dan perlu login akun?",
    a: "Gratis 100% tanpa iklan dan tidak perlu login akun. Anda bisa langsung mencari rute, memakai alarm GPS, maupun membaca panduan tanpa mendaftar.",
  },
  {
    q: "Apakah jadwal dan posisi kereta bersifat real-time atau estimasi?",
    a: "Perhitungan rute menggunakan data resmi jaringan stasiun/halte 2026 (258 stasiun & halte inti — termasuk KRL Merak & Walahar, Transjabodetabek tol B51/P11/S11/B11/B25/T11/T31/D21, feeder BisKita, Tayo, BSD Link & DAMRI — plus 7.045 titik GTFS Transjakarta) dengan jadwal interval jam sibuk/non-sibuk (WIB). Untuk kondisi lapangan aktual seperti kepadatan, hujan, atau pantauan banjir (PetaBencana.id), cek tab Info Live.",
  },
  {
    q: "Bagaimana cara kerja tarif integrasi JakLingko & perubahan tarif 2027 (Pergub DKI 31/2026)?",
    a: "Mulai 2 Januari 2027 berlaku Pergub DKI No. 31/2026: Transjakarta BRT/Non-BRT maks Rp 5.000/3 jam (bebas pindah antar-layanan TJ, tanpa tarif pagi Rp 2.000), Mikrotrans Rp 2.000/3 jam (kombinasi Mikrotrans + TJ total maks Rp 5.000), Transjabodetabek & integrasi antarmoda DKI (TJ, MRT, LRT Jakarta) menggunakan skema Rp 2.500 + Rp 250/km maksimal Rp 10.000/3 jam. BisKita Trans Depok resmi berbayar Rp 6.000 umum (Rp 4.000 khusus) mulai 1 Jan 2027. Tarif dasar MRT, LRT Jakarta & KRL tetap, 21 golongan masyarakat tetap gratis, dan JaboTransit otomatis menghitung sesuai tanggal WIB!",
  },
  {
    q: "Kenapa rute Mikrotrans (JAK) kadang muncul di awal atau akhir perjalanan?",
    a: "Jika lokasi awal atau tujuan Anda berada agak jauh dari stasiun KRL/MRT/BRT, JaboTransit otomatis mencarikan angkot Mikrotrans JAK resmi terdekat (dari 98 koridor JAK) sebagai penghubung supaya Anda tidak perlu jalan kaki terlalu jauh.",
  },
  {
    q: "Kenapa titik GPS saya belum terdeteksi atau kurang akurat?",
    a: "Pastikan izin Lokasi (Location) untuk browser sudah diizinkan di pengaturan HP, dan hindari membuka di dalam ruangan tertutup atau terowongan bawah tanah saat pertama kali mengunci GPS. Anda juga selalu bisa mengetik alamat secara manual atau memilih langsung di peta.",
  },
  {
    q: "Apakah lokasi GPS saya direkam atau dikirim ke server?",
    a: "Tidak. Koordinat GPS Anda hanya diproses langsung di perangkat (browser) Anda untuk mencari stasiun terdekat dan membunyikan alarm tujuan. JaboTransit tidak menyimpan riwayat lokasi pribadi di server.",
  },
  {
    q: "Apakah bisa dipakai saat sinyal hilang di bawah tanah MRT?",
    a: "Bisa! Setelah halaman pernah dibuka sekali (atau dipasang sebagai aplikasi ke layar utama), antarmuka utama, perhitungan rute lokal, dan Peta Skematik Rel tetap bisa digunakan secara offline.",
  },
  {
    q: "Bagaimana cara melaporkan stasiun/halte yang kurang atau rute yang kurang tepat?",
    a: "Buka tab Keluhan & Lapor di halaman ini, pilih kategori Data Kurang / Salah, lalu tuliskan nama stasiun/koridor atau rute yang dimaksud. Laporan langsung masuk ke pengembang untuk segera diperbarui.",
  },
  {
    q: "Apa bedanya tab Papan Saran dan Keluhan & Lapor?",
    a: "Papan Saran bersifat publik agar semua komuter bisa melihat ide fitur baru dan memberi dukungan (Upvote) pada saran yang paling dibutuhkan. Sedangkan Keluhan & Lapor bersifat privat — hanya dibaca pengembang — cocok untuk lapor bug, error HP tertentu, atau koreksi data.",
  },
  {
    q: "Kenapa kiriman saya ditolak oleh sistem filter bahasa?",
    a: "Agar papan saran dan laporan komunitas tetap nyaman dibaca siapa saja, sistem secara otomatis mendeteksi dan memblokir kata-kata kasar, umpatan, kata promosi/spam, serta tautan URL atau nomor telepon.",
  },
  {
    q: "Bagaimana cara cek rute pulang malam / lewat jam 22.00 WIB (AMARI 24 Jam)?",
    a: "Tekan tombol Atur Jam lalu pilih perkiraan jam pulang (misal 22:45 atau 23:30 WIB). Sistem akan otomatis mengecek jadwal kereta terakhir pada tiap segmen rute. Jika sudah mepet atau tutup, akan muncul peringatan merah/kuning lengkap dengan tombol 1-klik Cari Alternatif Bus AMARI 24 Jam.",
  },
  {
    q: "Bagaimana cara cepat mencari rute ke GBK, PIK 2, ICE BSD, JIExpo, atau Bandara Soetta?",
    a: "Di bawah hasil rute terdapat blok Tujuan Populer (1-Klik) dengan filter Konser & Event, Wisata, Mall, dan Bandara. Ketuk salah satu tujuan untuk otomatis mengisi kolom Tujuan (B), lalu tekan Lokasi Saya (A) untuk langsung mendapatkan rute dari posisi Anda. Anda juga bisa membuka halaman /tujuan untuk panduan lengkapnya.",
  },
  {
    q: "Bagaimana cara menyimpan lokasi Rumah, Kantor, atau Kampus 1-klik?",
    a: "Isi terlebih dahulu alamat/stasiun di kolom Asal (A) atau Tujuan (B), lalu gulir ke blok Lokasi Rutin (1-Klik), ketuk slot Rumah, Kantor, atau Kampus, dan pilih Pakai Asal (A) atau Pakai Tujuan (B). Data tersimpan aman secara lokal di perangkat Anda tanpa perlu akun.",
  },
  {
    q: "Apakah animasi kereta dan bus yang bergerak di peta merupakan posisi GPS asli?",
    a: "Animasi armada di peta adalah Simulasi Jadwal berbasis rute resmi, jam operasional WIB, dan interval headway tiap koridor (bukan GPS langsung dari kereta/bus karena operator belum membuka API GPS publik gratis). Fitur ini bisa dinyalakan/dimatikan kapan saja lewat tombol Armada agar hemat baterai HP.",
  },
  {
    q: "Di mana saya bisa melihat daftar lengkap semua stasiun KRL, MRT, LRT, dan halte Transjakarta?",
    a: "Buka tab Jalur di peta utama atau kunjungi halaman Direktori Jalur (/jalur) untuk melihat seluruh 55 koridor utama dan 258 stasiun/halte inti (100% KRL Jabodetabek + Commuter Line Merak & Walahar, MRT, LRT Jabodebek, LRT Jakarta, KA Bandara termasuk Rawa Buaya, Transjakarta BRT 1–14, Transjabodetabek tol lengkap termasuk B51 Cikarang–Cawang, hingga feeder BisKita, Tayo, BSD Link & DAMRI) lengkap dengan jam operasional, panduan peron, pintu keluar, dan tarif.",
  },
  {
    q: "Bagaimana cara membuka ulang Panduan Cepat fitur JaboTransit?",
    a: "Di Desktop ketuk tombol ikon buku di pojok kanan atas header; di HP ketuk chip Panduan pada baris tombol atas peta atau tombol Panduan Cepat Fitur (6 Slide) di tab Tarif & Hub.",
  },
  {
    q: "Bagaimana cara membagikan rute sebagai gambar ke WhatsApp, IG Story, atau X?",
    a: `Pada kartu hasil rute yang terbuka, ketuk tombol Kartu PNG lalu pilih format Feed / WA (4:5) atau IG Story (9:16). JaboTransit langsung membuat kartu bergaya boarding pass lengkap dengan alur moda, estimasi waktu, tarif, badge jalur teduh, dan tautan ${SITE_URL}.`,
  },
  {
    q: "Apakah naik Commuter Line Merak (Rangkasbitung–Merak) dan Walahar (Cikarang–Purwakarta) bisa tap kartu KMT / e-Money?",
    a: "Tidak bisa. Berbeda dengan KRL Jabodetabek, Commuter Line Merak (Rp 3.000 flat) dan Commuter Line Walahar (Rp 4.000 flat) merupakan KA Lokal yang wajib pesan tiket melalui aplikasi Access by KAI (bisa mulai H-7). Jika dari Jakarta, Anda naik KRL dulu sampai Stasiun Rangkasbitung atau Stasiun Cikarang, tap out KRL, lalu boarding menggunakan tiket Access by KAI.",
  },
  {
    q: "Bagaimana cara kerja Notifikasi HP Live dan Animasi Cuaca Hujan di peta?",
    a: "Saat menekan Mulai Jalan pada hasil rute, Anda bisa mengaktifkan tombol Notif HP Live agar langkah perjalanan dan peringatan siap turun muncul di bilah notifikasi HP (di Android langsung bekerja lewat browser/PWA HTTPS; di iPhone pasang dulu JaboTransit ke Layar Utama). Sedangkan Animasi Cuaca di peta otomatis menampilkan efek gerimis/hujan ringan saat data cuaca real-time Open-Meteo sedang hujan, dan bisa dimatikan kapan saja di menu Layer.",
  },
];

function formatRelativeTime(isoDate: string, nowMs: number | null): string {
  if (!nowMs) return "Terkini";
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return "Baru saja";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay} hari lalu`;
}

function statusBadgeClass(status: PublicSuggestion["status"]): string {
  if (status === "Selesai") {
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  }
  if (status === "Direncanakan") {
    return "bg-sky-50 text-sky-800 border-sky-200";
  }
  return "bg-zinc-100 text-zinc-700 border-zinc-200";
}

export default function HelpCenterClient() {
  const [activeTab, setActiveTab] = useState<HelpTab>("panduan");
  const [nowMs, setNowMs] = useState<number | null>(null);

  // FAQ state
  const [faqQuery, setFaqQuery] = useState("");
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [openChangelogVersions, setOpenChangelogVersions] = useState<string[]>([
    CHANGELOG_RELEASES[0]?.version ?? `v${APP_VERSION}`,
  ]);

  const toggleChangelogVersion = (version: string) => {
    setOpenChangelogVersions((prev) =>
      prev.includes(version)
        ? prev.filter((v) => v !== version)
        : [...prev, version]
    );
  };

  // Public Suggestion Board state (lazy-loaded only when user opens "saran" tab!)
  const [posts, setPosts] = useState<PublicSuggestion[]>([]);
  const [postsLoaded, setPostsLoaded] = useState(false);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [postsError, setPostsError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"popular" | "latest">("popular");
  const [filterCat, setFilterCat] = useState<string>("Semua");
  const [upvotedIds, setUpvotedIds] = useState<string[]>([]);
  const [upvotingId, setUpvotingId] = useState<string | null>(null);

  // Public Suggestion Form
  const [showSaranForm, setShowSaranForm] = useState(false);
  const [saranCategory, setSaranCategory] =
    useState<PublicCategory>("Fitur Baru");
  const [saranTitle, setSaranTitle] = useState("");
  const [saranBody, setSaranBody] = useState("");
  const [saranAuthor, setSaranAuthor] = useState("");
  const [saranHoneypot, setSaranHoneypot] = useState("");
  const [submittingSaran, setSubmittingSaran] = useState(false);
  const [saranFeedback, setSaranFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Private Complaint / Data Correction Form
  const [complaintType, setComplaintType] = useState<
    "data_salah" | "bug" | "keluhan"
  >("data_salah");
  const [complaintTitle, setComplaintTitle] = useState("");
  const [complaintBody, setComplaintBody] = useState("");
  const [complaintAuthor, setComplaintAuthor] = useState("");
  const [complaintHoneypot, setComplaintHoneypot] = useState("");
  const [submittingComplaint, setSubmittingComplaint] = useState(false);
  const [complaintFeedback, setComplaintFeedback] = useState<{
    type: "ok" | "err";
    text: string;
    refCode?: string;
  } | null>(null);

  // Read initial ?tab= query param + localStorage upvoted IDs safely after mount
  useEffect(() => {
    setNowMs(Date.now());
    try {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (
        tab === "panduan" ||
        tab === "faq" ||
        tab === "saran" ||
        tab === "keluhan"
      ) {
        setActiveTab(tab);
      }
      const raw = window.localStorage.getItem(UPVOTED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setUpvotedIds(
            parsed.filter((x): x is string => typeof x === "string")
          );
        }
      }
    } catch {
      // ignore storage/URL errors
    }
  }, []);

  const fetchPublicPosts = useCallback(
    async (sort: "popular" | "latest", cat: string) => {
      setLoadingPosts(true);
      setPostsError(null);
      try {
        const qs = new URLSearchParams({ sort });
        if (cat !== "Semua") qs.set("category", cat);
        const res = await fetch(`/api/community?${qs.toString()}`);
        const data = (await res.json()) as {
          posts?: PublicSuggestion[];
          error?: string;
        };
        if (Array.isArray(data.posts)) {
          setPosts(data.posts);
        }
        if (data.error) {
          setPostsError(data.error);
        }
        setPostsLoaded(true);
      } catch {
        setPostsError("Gagal memuat papan saran. Periksa koneksi internet Anda.");
      } finally {
        setLoadingPosts(false);
      }
    },
    []
  );

  // Lazy fetch only when user actually views the "Papan Saran" tab
  useEffect(() => {
    if (activeTab === "saran") {
      fetchPublicPosts(sortBy, filterCat);
    }
  }, [activeTab, sortBy, filterCat, fetchPublicPosts]);

  // Live gentle profanity/spam check on client (instant feedback, saves wasted API calls)
  const saranModerationWarning = useMemo(() => {
    const check = moderateUserText(
      `${saranTitle} ${saranBody} ${saranAuthor}`
    );
    return check.ok ? null : check.message ?? null;
  }, [saranTitle, saranBody, saranAuthor]);

  const complaintModerationWarning = useMemo(() => {
    const check = moderateUserText(
      `${complaintTitle} ${complaintBody} ${complaintAuthor}`
    );
    return check.ok ? null : check.message ?? null;
  }, [complaintTitle, complaintBody, complaintAuthor]);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (item) =>
        item.q.toLowerCase().includes(q) || item.a.toLowerCase().includes(q)
    );
  }, [faqQuery]);

  const handleSubmitSaran = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaranFeedback(null);

    if (saranModerationWarning) {
      setSaranFeedback({ type: "err", text: saranModerationWarning });
      return;
    }
    if (saranTitle.trim().length < 4) {
      setSaranFeedback({
        type: "err",
        text: "Judul saran minimal 4 karakter.",
      });
      return;
    }
    if (saranBody.trim().length < 10) {
      setSaranFeedback({
        type: "err",
        text: "Jelaskan saran minimal 10 karakter agar mudah dipahami.",
      });
      return;
    }

    setSubmittingSaran(true);
    try {
      const res = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postType: "saran",
          visibility: "public",
          category: saranCategory,
          title: saranTitle.trim(),
          body: saranBody.trim(),
          authorName: saranAuthor.trim() || "Komuter",
          website: saranHoneypot,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        post?: PublicSuggestion | null;
      };
      if (!res.ok) {
        setSaranFeedback({
          type: "err",
          text: data.error ?? "Gagal mengirim saran.",
        });
        return;
      }

      if (data.post) {
        setPosts((prev) => [data.post!, ...prev]);
        // Mark own post as upvoted so user doesn't double-vote own suggestion
        setUpvotedIds((prev) => {
          const next = Array.from(new Set([...prev, data.post!.id]));
          try {
            window.localStorage.setItem(
              UPVOTED_STORAGE_KEY,
              JSON.stringify(next)
            );
          } catch {
            // ignore
          }
          return next;
        });
      }

      setSaranTitle("");
      setSaranBody("");
      setSaranFeedback({
        type: "ok",
        text: "Saran Anda sudah terbit di Papan Saran Komunitas. Terima kasih!",
      });
      setShowSaranForm(false);
    } catch {
      setSaranFeedback({
        type: "err",
        text: "Koneksi bermasalah. Coba kirim ulang sebentar lagi.",
      });
    } finally {
      setSubmittingSaran(false);
    }
  };

  const handleUpvote = async (postId: string) => {
    if (upvotedIds.includes(postId) || upvotingId === postId) return;
    setUpvotingId(postId);
    try {
      const res = await fetch("/api/community", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: postId }),
      });
      const data = (await res.json()) as {
        upvote_count?: number;
        error?: string;
      };
      if (res.ok && typeof data.upvote_count === "number") {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId ? { ...p, upvote_count: data.upvote_count! } : p
          )
        );
        setUpvotedIds((prev) => {
          const next = Array.from(new Set([...prev, postId]));
          try {
            window.localStorage.setItem(
              UPVOTED_STORAGE_KEY,
              JSON.stringify(next)
            );
          } catch {
            // ignore
          }
          return next;
        });
      }
    } finally {
      setUpvotingId(null);
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setComplaintFeedback(null);

    if (complaintModerationWarning) {
      setComplaintFeedback({ type: "err", text: complaintModerationWarning });
      return;
    }
    if (complaintTitle.trim().length < 4) {
      setComplaintFeedback({
        type: "err",
        text: "Ringkasan laporan minimal 4 karakter.",
      });
      return;
    }
    if (complaintBody.trim().length < 10) {
      setComplaintFeedback({
        type: "err",
        text: "Detail kendala/data minimal 10 karakter agar mudah kami perbaiki.",
      });
      return;
    }

    const mappedCategory =
      complaintType === "data_salah"
        ? "Data Kurang / Salah"
        : complaintType === "bug"
        ? "Bug / Error"
        : "Lainnya";

    setSubmittingComplaint(true);
    try {
      const res = await fetch("/api/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postType: complaintType,
          visibility: "private",
          category: mappedCategory,
          title: complaintTitle.trim(),
          body: complaintBody.trim(),
          authorName: complaintAuthor.trim() || "Komuter",
          website: complaintHoneypot,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        referenceCode?: string;
      };
      if (!res.ok) {
        setComplaintFeedback({
          type: "err",
          text: data.error ?? "Gagal mengirim laporan.",
        });
        return;
      }

      setComplaintTitle("");
      setComplaintBody("");
      setComplaintFeedback({
        type: "ok",
        text: "Laporan Anda berhasil diterima secara privat oleh pengembang. Terima kasih sudah membantu menyempurnakan JaboTransit!",
        refCode: data.referenceCode,
      });
    } catch {
      setComplaintFeedback({
        type: "err",
        text: "Koneksi bermasalah. Coba kirim ulang sebentar lagi.",
      });
    } finally {
      setSubmittingComplaint(false);
    }
  };

  const tabItems: Array<{
    id: HelpTab;
    label: string;
    icon: typeof BookOpen;
  }> = [
    { id: "panduan", label: "Panduan", icon: BookOpen },
    { id: "faq", label: "FAQ", icon: HelpCircle },
    { id: "saran", label: "Papan Saran", icon: MessageSquarePlus },
    { id: "keluhan", label: "Keluhan & Lapor", icon: AlertTriangle },
  ];

  return (
    <div className="h-[100dvh] overflow-y-auto overscroll-y-contain bg-[#FAF9F7] text-zinc-900">
      <div className="min-h-full flex flex-col">
      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-zinc-200">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-xs font-bold text-zinc-800 transition shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Peta</span>
          </Link>

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-zinc-900 text-white flex items-center justify-center shrink-0">
              <TrainFront className="w-4 h-4" />
            </div>
            <span className="text-sm font-extrabold tracking-tight text-zinc-900 truncate">
              Pusat Bantuan JaboTransit
            </span>
            <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
              v{APP_VERSION}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 space-y-5">
        {/* Intro Card */}
        <section className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F6F5F1] border border-zinc-200 text-[11px] font-bold text-zinc-700">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            Panduan, Tanya Jawab &amp; Ruang Saran Komuter
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-950">
            Ada yang bisa dibantu dalam perjalanan Anda?
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Pelajari fitur unggulan JaboTransit, baca jawaban pertanyaan populer,
            dukung ide fitur di papan saran komunitas, atau laporkan data
            stasiun/bug secara langsung.
          </p>
        </section>

        {/* Clean 4-Tab Switcher (2x2 on small phone, 4-col on sm+) */}
        <nav
          aria-label="Navigasi Pusat Bantuan"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
        >
          {tabItems.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs sm:text-[13px] font-bold transition ${
                  active
                    ? "bg-zinc-900 text-white border-zinc-900 shadow-sm"
                    : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400 hover:text-zinc-950"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* ==================== TAB 1: PANDUAN ==================== */}
        {activeTab === "panduan" && (
          <section className="space-y-3.5">
            {GUIDE_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.step}
                  className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#F6F5F1] border border-zinc-200 flex items-center justify-center text-zinc-900 shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                        Langkah {item.step}
                      </div>
                      <h2 className="text-[15px] sm:text-base font-extrabold text-zinc-950 leading-snug">
                        {item.title}
                      </h2>
                    </div>
                  </div>

                  <p className="text-sm text-zinc-600 leading-relaxed">
                    {item.summary}
                  </p>

                  <ul className="space-y-1.5 pt-1 border-t border-zinc-100">
                    {item.tips.map((tip) => (
                      <li
                        key={tip}
                        className="flex items-start gap-2 text-[13px] text-zinc-700 leading-relaxed"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}

            {/* Version History / Changelog Card (Clean Collapsible Timeline) */}
            <section className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 space-y-4">
              <div className="flex items-start sm:items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center shrink-0">
                    <History className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-[15px] font-extrabold text-zinc-950">
                      Riwayat Pembaruan JaboTransit
                    </h2>
                    <p className="text-[11.5px] text-zinc-500">
                      Versi aktif saat ini: <strong className="text-zinc-800">v{APP_VERSION}</strong> · Cache otomatis diperbarui
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10.5px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-600 text-white shrink-0">
                    v{APP_VERSION} Terbaru
                  </span>
                </div>
              </div>

              <div className="relative space-y-2.5 pt-2 border-t border-zinc-100">
                {CHANGELOG_RELEASES.map((rel, rIdx) => {
                  const isLatest = rIdx === 0;
                  const isOpen = openChangelogVersions.includes(rel.version);
                  const tagColors: Record<string, string> = {
                    "Perbaikan Jalur": "bg-amber-100 text-amber-900 border-amber-200",
                    "Fitur Baru": "bg-emerald-100 text-emerald-900 border-emerald-200",
                    "3D & Kamera": "bg-sky-100 text-sky-900 border-sky-200",
                    "Cuaca & Info": "bg-cyan-100 text-cyan-900 border-cyan-200",
                    "Performa & Cache": "bg-zinc-200 text-zinc-800 border-zinc-300",
                  };

                  return (
                    <div
                      key={rel.version}
                      className={`rounded-2xl border overflow-hidden transition ${
                        isLatest
                          ? "bg-emerald-50/40 border-emerald-200 shadow-2xs"
                          : "bg-[#FAF9F7] border-zinc-200"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleChangelogVersion(rel.version)}
                        aria-expanded={isOpen}
                        className="w-full text-left p-3.5 sm:p-4 flex items-start justify-between gap-3 hover:bg-black/[0.02] transition"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-[11px] font-extrabold px-2 py-0.5 rounded-md tabular-nums ${
                                isLatest
                                  ? "bg-emerald-700 text-white"
                                  : "bg-zinc-900 text-white"
                              }`}
                            >
                              {rel.version}
                            </span>
                            {isLatest && (
                              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-200">
                                Aktif
                              </span>
                            )}
                            <span className="text-[10.5px] font-semibold text-zinc-500">
                              {rel.date} · {rel.items.length} pembaruan
                            </span>
                          </div>
                          <div className="text-xs sm:text-[13px] font-extrabold text-zinc-950 leading-snug">
                            {rel.label}
                          </div>
                          <p className="text-[11.5px] text-zinc-600 leading-relaxed">
                            {rel.summary}
                          </p>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-zinc-500 shrink-0 mt-1 transition-transform duration-200 ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="px-3.5 sm:px-4 pb-3.5 sm:pb-4 pt-2 border-t border-zinc-200/70 bg-white/80 space-y-2">
                          {rel.items.map((item, iIdx) => (
                            <div
                              key={`${rel.version}-${iIdx}`}
                              className="flex items-start gap-2 text-[12px] sm:text-[12.5px] text-zinc-700 leading-relaxed"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-1" />
                              <div className="min-w-0 space-y-0.5">
                                <span
                                  className={`inline-block text-[9.5px] font-extrabold px-1.5 py-0.25 rounded border mr-1.5 align-middle ${
                                    tagColors[item.tag] ??
                                    "bg-zinc-100 text-zinc-700 border-zinc-200"
                                  }`}
                                >
                                  {item.tag}
                                </span>
                                <span className="align-middle">{item.text}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="bg-zinc-900 text-white rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-extrabold">
                  Siap mencoba rute perjalanan Anda?
                </div>
                <p className="text-xs text-zinc-300 mt-0.5">
                  Semua 8 moda Jabodetabek (KRL, MRT, LRT, Transjakarta,
                  Transjabodetabek, KA Bandara, Mikrotrans) siap digunakan.
                </p>
              </div>
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white text-zinc-950 text-xs font-extrabold hover:bg-zinc-100 transition shrink-0"
              >
                <Route className="w-3.5 h-3.5" />
                Buka Peta Rute
              </Link>
            </div>
          </section>
        )}

        {/* ==================== TAB 2: FAQ ==================== */}
        {activeTab === "faq" && (
          <section className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Cari pertanyaan (misal: tarif, GPS, offline, iPhone)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-zinc-200 focus:border-zinc-900 focus:outline-none text-sm text-zinc-900 placeholder:text-zinc-400"
              />
            </div>

            {filteredFaqs.length === 0 ? (
              <div className="bg-white rounded-2xl border border-zinc-200 p-6 text-center space-y-2">
                <p className="text-sm font-bold text-zinc-700">
                  Pertanyaan tidak ditemukan untuk kata kunci tersebut.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("keluhan")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-xs font-bold"
                >
                  Kirim Pertanyaan / Keluhan
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredFaqs.map((item, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div
                      key={item.q}
                      className="bg-white rounded-xl border border-zinc-200 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAF9F7] transition"
                        aria-expanded={isOpen}
                      >
                        <span className="text-sm font-bold text-zinc-900 leading-snug">
                          {item.q}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform ${
                            isOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="px-4 pb-4 pt-1 text-[13.5px] text-zinc-600 leading-relaxed border-t border-zinc-100">
                          {item.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ==================== TAB 3: PAPAN SARAN KOMUNITAS ==================== */}
        {activeTab === "saran" && (
          <section className="space-y-4">
            {/* Top Bar + Moderation Notice */}
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-zinc-950">
                    Papan Saran Komunitas Global
                  </h2>
                  <p className="text-xs text-zinc-600 mt-0.5 leading-relaxed">
                    Kirim ide fitur atau rute yang Anda butuhkan, lalu klik{" "}
                    <span className="font-bold text-zinc-900">Dukung</span> pada
                    saran komuter lain agar jadi prioritas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowSaranForm((v) => !v);
                    setSaranFeedback(null);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold transition shrink-0"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  {showSaranForm ? "Tutup Form" : "Tulis Saran"}
                </button>
              </div>

              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F6F5F1] border border-zinc-200 text-[11.5px] text-zinc-600">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Deteksi otomatis kata kasar, spam, dan tautan aktif. Mohon
                  gunakan bahasa yang sopan dan membangun.
                </span>
              </div>

              {saranFeedback && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold border ${
                    saranFeedback.type === "ok"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : "bg-rose-50 border-rose-200 text-rose-900"
                  }`}
                >
                  {saranFeedback.text}
                </div>
              )}

              {/* Collapsible New Suggestion Form */}
              {showSaranForm && (
                <form
                  onSubmit={handleSubmitSaran}
                  className="pt-3 border-t border-zinc-200 space-y-3"
                >
                  {/* Hidden honeypot for bot protection */}
                  <input
                    type="text"
                    name="website"
                    value={saranHoneypot}
                    onChange={(e) => setSaranHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    className="hidden"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1">
                        Kategori Saran
                      </label>
                      <select
                        value={saranCategory}
                        onChange={(e) =>
                          setSaranCategory(e.target.value as PublicCategory)
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF9F7] border border-zinc-200 focus:border-zinc-900 focus:outline-none text-sm"
                      >
                        <option value="Fitur Baru">Fitur Baru</option>
                        <option value="Rute & Stasiun">Rute &amp; Stasiun</option>
                        <option value="Tampilan / UX">Tampilan / UX</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-zinc-700 mb-1">
                        Nama Tampilan (opsional)
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={saranAuthor}
                        onChange={(e) => setSaranAuthor(e.target.value)}
                        placeholder="Komuter"
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF9F7] border border-zinc-200 focus:border-zinc-900 focus:outline-none text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">
                      Judul Saran
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={saranTitle}
                      onChange={(e) => setSaranTitle(e.target.value)}
                      placeholder="Contoh: Tambah estimasi jadwal KRL pertama & terakhir per stasiun"
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF9F7] border border-zinc-200 focus:border-zinc-900 focus:outline-none text-sm"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-zinc-700">
                        Detail Saran
                      </label>
                      <span className="text-[11px] text-zinc-400 tabular-nums">
                        {saranBody.length}/600
                      </span>
                    </div>
                    <textarea
                      required
                      rows={3}
                      maxLength={600}
                      value={saranBody}
                      onChange={(e) => setSaranBody(e.target.value)}
                      placeholder="Ceritakan singkat kenapa fitur/saran ini akan membantu perjalanan komuter..."
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF9F7] border border-zinc-200 focus:border-zinc-900 focus:outline-none text-sm resize-y"
                    />
                  </div>

                  {saranModerationWarning && (
                    <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-950 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>{saranModerationWarning}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSaranForm(false)}
                      className="px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-bold text-zinc-600 hover:bg-zinc-100"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={submittingSaran || Boolean(saranModerationWarning)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-bold transition"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {submittingSaran ? "Mengirim..." : "Terbitkan Saran"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Sort & Category Filters */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {["Semua", "Fitur Baru", "Rute & Stasiun", "Tampilan / UX"].map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFilterCat(cat)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                        filterCat === cat
                          ? "bg-zinc-900 text-white border-zinc-900"
                          : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-400"
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <div className="inline-flex bg-white border border-zinc-200 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => setSortBy("popular")}
                    className={`px-2.5 py-1 rounded-md text-[11.5px] font-bold transition ${
                      sortBy === "popular"
                        ? "bg-zinc-900 text-white"
                        : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    Terpopuler
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortBy("latest")}
                    className={`px-2.5 py-1 rounded-md text-[11.5px] font-bold transition ${
                      sortBy === "latest"
                        ? "bg-zinc-900 text-white"
                        : "text-zinc-600 hover:text-zinc-900"
                    }`}
                  >
                    Terbaru
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => fetchPublicPosts(sortBy, filterCat)}
                  disabled={loadingPosts}
                  className="p-1.5 rounded-lg bg-white border border-zinc-200 hover:border-zinc-900 text-zinc-700 disabled:opacity-50"
                  title="Muat ulang papan saran"
                  aria-label="Muat ulang papan saran"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      loadingPosts ? "animate-spin" : ""
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Posts List */}
            {postsError && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
                {postsError}
              </div>
            )}

            {loadingPosts && !postsLoaded ? (
              <div className="bg-white rounded-2xl border border-zinc-200 p-6 text-center text-sm text-zinc-500">
                Memuat papan saran komunitas...
              </div>
            ) : posts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center space-y-2.5">
                <p className="text-sm font-bold text-zinc-800">
                  Belum ada saran pada kategori ini.
                </p>
                <p className="text-xs text-zinc-500">
                  Jadilah komuter pertama yang membagikan ide untuk JaboTransit!
                </p>
                <button
                  type="button"
                  onClick={() => setShowSaranForm(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 text-white text-xs font-bold"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  Tulis Saran Pertama
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {posts.map((post) => {
                  const hasVoted = upvotedIds.includes(post.id);
                  return (
                    <article
                      key={post.id}
                      className="bg-white rounded-2xl border border-zinc-200 p-4 flex items-start gap-3.5"
                    >
                      <button
                        type="button"
                        disabled={hasVoted || upvotingId === post.id}
                        onClick={() => handleUpvote(post.id)}
                        className={`flex flex-col items-center justify-center min-w-[54px] py-2 px-2 rounded-xl border transition shrink-0 ${
                          hasVoted
                            ? "bg-zinc-900 border-zinc-900 text-white"
                            : "bg-[#FAF9F7] border-zinc-200 text-zinc-800 hover:border-zinc-900"
                        }`}
                        title={
                          hasVoted
                            ? "Anda sudah mendukung saran ini"
                            : "Dukung saran ini"
                        }
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span className="text-xs font-extrabold tabular-nums mt-0.5">
                          {post.upvote_count}
                        </span>
                      </button>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-[#F6F5F1] border border-zinc-200 text-zinc-700">
                            {post.category}
                          </span>
                          <span
                            className={`text-[10.5px] font-bold px-2 py-0.5 rounded border ${statusBadgeClass(
                              post.status
                            )}`}
                          >
                            {post.status}
                          </span>
                        </div>

                        <h3 className="text-sm sm:text-[15px] font-extrabold text-zinc-950 leading-snug">
                          {post.title}
                        </h3>
                        <p className="text-[13px] text-zinc-600 leading-relaxed whitespace-pre-line">
                          {post.body}
                        </p>

                        {post.admin_reply && (
                          <div className="mt-2 rounded-xl bg-emerald-50/70 border border-emerald-200 p-2.5 text-xs text-emerald-950">
                            <span className="font-extrabold">
                              Tanggapan Pengembang:{" "}
                            </span>
                            {post.admin_reply}
                          </div>
                        )}

                        <div className="text-[11px] text-zinc-400 pt-0.5">
                          Oleh{" "}
                          <span className="font-semibold text-zinc-600">
                            {post.author_name}
                          </span>{" "}
                          · {formatRelativeTime(post.created_at, nowMs)}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ==================== TAB 4: KELUHAN & LAPOR DATA (PRIVAT) ==================== */}
        {activeTab === "keluhan" && (
          <section className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-600 bg-[#F6F5F1] border border-zinc-200 px-2.5 py-0.5 rounded-full">
                <Lock className="w-3 h-3 text-zinc-700" />
                Privat — hanya dibaca pengembang
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-zinc-950">
                Laporkan Data Kurang, Bug, atau Keluhan
              </h2>
              <p className="text-xs sm:text-[13px] text-zinc-600 leading-relaxed">
                Menemukan stasiun/halte yang terlewat, estimasi tarif kurang
                tepat, atau kendala tampilan di HP Anda? Kirim detailnya di sini
                agar segera kami perbaiki.
              </p>
            </div>

            {complaintFeedback && (
              <div
                className={`rounded-xl px-4 py-3 text-xs sm:text-[13px] font-semibold border space-y-1 ${
                  complaintFeedback.type === "ok"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                    : "bg-rose-50 border-rose-200 text-rose-900"
                }`}
              >
                <div>{complaintFeedback.text}</div>
                {complaintFeedback.refCode && (
                  <div className="text-[11px] font-mono text-emerald-800">
                    Kode referensi: #{complaintFeedback.refCode}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmitComplaint} className="space-y-3.5">
              {/* Hidden honeypot for bot protection */}
              <input
                type="text"
                name="website"
                value={complaintHoneypot}
                onChange={(e) => setComplaintHoneypot(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                  Jenis Laporan
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: "data_salah",
                        label: "Data Kurang / Salah",
                        desc: "Stasiun, halte, rute, tarif",
                      },
                      {
                        id: "bug",
                        label: "Bug / Error",
                        desc: "Tampilan rusak atau macet",
                      },
                      {
                        id: "keluhan",
                        label: "Keluhan Umum",
                        desc: "Kendala atau masukan lain",
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setComplaintType(opt.id)}
                      className={`text-left p-3 rounded-xl border transition ${
                        complaintType === opt.id
                          ? "bg-zinc-900 text-white border-zinc-900"
                          : "bg-[#FAF9F7] text-zinc-800 border-zinc-200 hover:border-zinc-400"
                      }`}
                    >
                      <div className="text-xs font-extrabold">{opt.label}</div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          complaintType === opt.id
                            ? "text-zinc-300"
                            : "text-zinc-500"
                        }`}
                      >
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  Ringkasan Kendala / Data
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={complaintTitle}
                  onChange={(e) => setComplaintTitle(e.target.value)}
                  placeholder="Contoh: Halte Transjakarta X belum muncul di rute koridor Y"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F7] border border-zinc-200 focus:border-zinc-900 focus:outline-none text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-zinc-700">
                    Detail Lengkap
                  </label>
                  <span className="text-[11px] text-zinc-400 tabular-nums">
                    {complaintBody.length}/600
                  </span>
                </div>
                <textarea
                  required
                  rows={4}
                  maxLength={600}
                  value={complaintBody}
                  onChange={(e) => setComplaintBody(e.target.value)}
                  placeholder="Sebutkan rute asal → tujuan, nama stasiun/halte, atau jenis HP/browser jika melaporkan bug..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F7] border border-zinc-200 focus:border-zinc-900 focus:outline-none text-sm resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-700 mb-1">
                  Nama / Inisial (opsional)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={complaintAuthor}
                  onChange={(e) => setComplaintAuthor(e.target.value)}
                  placeholder="Komuter"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F7] border border-zinc-200 focus:border-zinc-900 focus:outline-none text-sm"
                />
              </div>

              {complaintModerationWarning && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-950 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{complaintModerationWarning}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  submittingComplaint || Boolean(complaintModerationWarning)
                }
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold transition"
              >
                <Send className="w-4 h-4" />
                {submittingComplaint
                  ? "Mengirim Laporan..."
                  : "Kirim Laporan Privat"}
              </button>
            </form>
          </section>
        )}
      </main>

      {/* Voluntary Support Banner (Saweria) */}
      <div className="max-w-3xl mx-auto px-4 mt-8">
        <div className="rounded-2xl border border-amber-200 bg-amber-50/75 px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-amber-950">
              <Coffee className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Dukung JaboTransit Tetap Gratis &amp; Bebas Iklan</span>
            </div>
            <p className="text-[11.5px] text-amber-950/80 leading-relaxed">
              Merasa terbantu di perjalanan? Traktir kopi developer lewat Saweria untuk bantu pemeliharaan data rute &amp; fitur baru.
            </p>
          </div>
          <a
            href="https://saweria.co/mosyahi"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shadow-sm shrink-0 transition"
          >
            <Coffee className="w-3.5 h-3.5" />
            <span>Saweria</span>
            <ExternalLink className="w-3 h-3 opacity-85" />
          </a>
        </div>
      </div>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-zinc-200 bg-white mt-6">
        <div className="max-w-3xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
          <span>© 2026 Moch Syarif Hidayat · JaboTransit Jabodetabek</span>
          <div className="flex items-center gap-4 flex-wrap justify-center">
            <a
              href="https://saweria.co/mosyahi"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-amber-800 hover:underline"
            >
              Dukung (Saweria)
            </a>
            <Link
              href="/jalur"
              className="font-bold text-zinc-700 hover:underline"
            >
              Daftar Jalur
            </Link>
            <Link
              href="/tujuan"
              className="font-bold text-zinc-700 hover:underline"
            >
              Tujuan Populer
            </Link>
            <Link
              href="/"
              className="font-bold text-zinc-800 hover:underline"
            >
              Kembali ke Peta
            </Link>
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
}
