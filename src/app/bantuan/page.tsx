import type { Metadata } from "next";
import HelpCenterClient from "@/components/HelpCenterClient";

export const metadata: Metadata = {
  title: "Panduan, FAQ & Saran Komunitas",
  description:
    "Panduan lengkap cara memakai JaboTransit (alarm GPS, peta skematik, rute multi-titik, install PWA), FAQ tarif JakLingko, papan saran komunitas & lapor data.",
  alternates: {
    canonical: "/bantuan",
  },
  openGraph: {
    title: "Panduan, FAQ & Saran Komunitas | JaboTransit",
    description:
      "Pelajari cara menggunakan JaboTransit, baca FAQ seputar KRL/MRT/LRT/Transjakarta & tarif JakLingko, atau kirim saran fitur baru.",
    url: "https://jabotransit.vercel.app/bantuan",
  },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "Apakah JaboTransit benar-benar gratis dan perlu login akun?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Gratis 100% tanpa iklan dan tidak perlu login akun. Anda bisa langsung mencari rute, memakai alarm GPS, maupun membaca panduan tanpa mendaftar.",
      },
    },
    {
      "@type": "Question",
      name: "Bagaimana cara kerja tarif integrasi JakLingko dan Mikrotrans Rp 0?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Untuk perpindahan antar moda Transjakarta, MRT, dan LRT Jakarta dengan kartu uang elektronik/aplikasi JakLingko dalam batas waktu integrasi, sistem menampilkan estimasi tarif integrasi maksimal Rp 10.000. Angkot Mikrotrans (JAK) bertarif Rp 0 (wajib tap kartu uang elektronik).",
      },
    },
    {
      "@type": "Question",
      name: "Apakah JaboTransit bisa dipakai saat sinyal hilang di bawah tanah MRT?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Bisa. Setelah halaman pernah dibuka sekali atau dipasang sebagai PWA ke layar utama HP, antarmuka utama, perhitungan rute lokal, dan Peta Skematik Rel tetap bisa digunakan secara offline.",
      },
    },
    {
      "@type": "Question",
      name: "Apakah lokasi GPS pengguna direkam atau dikirim ke server?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Tidak. Koordinat GPS hanya diproses langsung di perangkat browser pengguna untuk mencari stasiun terdekat dan membunyikan alarm tujuan tanpa disimpan di server.",
      },
    },
  ],
};

export default function BantuanPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <HelpCenterClient />
    </>
  );
}
