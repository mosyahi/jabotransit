import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { LiveTripProvider } from "@/contexts/LiveTripContext";
import { SITE_URL } from "@/lib/siteConfig";
import { STATIONS } from "@/lib/transitData";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "JaboTransit",
  title: {
    default: "JaboTransit — Peta Rute KRL, MRT, LRT & Transjakarta",
    template: "%s | JaboTransit",
  },
  description:
    "Peta & perencana rute transum Jabodetabek (KRL, MRT, LRT, Transjakarta, Transjabodetabek, KA Bandara, Mikrotrans) lengkap tarif JakLingko, alarm GPS & info live.",
  keywords: [
    "JaboTransit",
    "peta KRL Jabodetabek 2026",
    "rute KRL Commuter Line",
    "peta MRT Jakarta",
    "rute LRT Jabodebek",
    "rute LRT Jakarta",
    "peta Transjakarta koridor 1-14",
    "rute Mikrotrans JakLingko",
    "Transjabodetabek",
    "KA Bandara Soekarno-Hatta",
    "transportasi umum Jabodetabek",
    "tarif integrasi JakLingko",
  ],
  authors: [{ name: "Moch Syarif Hidayat", url: "https://github.com/mosyahi" }],
  creator: "Moch Syarif Hidayat",
  publisher: "JaboTransit",
  category: "travel",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: {
    google:
      process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
      "qutjlk4KQG5MpHOMmePJ50xRx3O0G-jmyYihtMNr-_8",
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon", sizes: "96x96", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/icon",
    apple: [{ url: "/apple-icon", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "JaboTransit",
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: SITE_URL,
    siteName: "JaboTransit",
    title: "JaboTransit — Peta Rute KRL, MRT, LRT & Transjakarta",
    description:
      "Cek rute door-to-door 8 moda transum Jabodetabek (KRL, MRT, LRT, Transjakarta, Transjabodetabek, KA Bandara, Mikrotrans) lengkap estimasi tarif JakLingko, alarm GPS & cuaca live.",
  },
  twitter: {
    card: "summary_large_image",
    title: "JaboTransit — Peta Rute KRL, MRT, LRT & Transjakarta",
    description:
      "Peta & perencana rute 8 moda transum Jabodetabek lengkap peta skematik rel, tarif integrasi JakLingko, alarm GPS, dan info live komunitas.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#18181B",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "JaboTransit",
      alternateName: [
        "Jabo Transit",
        "Peta Transum Jabodetabek",
        "JaboTransit Jabodetabek",
      ],
      description:
        "Peta interaktif dan perencana rute transportasi umum Jabodetabek (KRL, MRT, LRT, Transjakarta, Transjabodetabek, KA Bandara, dan Mikrotrans).",
      inLanguage: "id-ID",
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: "JaboTransit",
      url: SITE_URL,
      applicationCategory: "TravelApplication",
      operatingSystem: "Web, Android, iOS",
      inLanguage: "id-ID",
      isAccessibleForFree: true,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "IDR",
      },
      author: {
        "@type": "Person",
        name: "Moch Syarif Hidayat",
        url: "https://github.com/mosyahi",
      },
      featureList: [
        "Rute door-to-door 8 moda transportasi umum Jabodetabek",
        `${STATIONS.length} stasiun & halte inti serta 7.045 titik GTFS resmi Transjakarta`,
        "Rute multi-titik singgah (A sampai E) dengan tautan berbagi",
        "Peta Skematik Rel SVG 100% lokal dengan pinch-to-zoom",
        "Mode Mulai Jalan dengan alarm GPS sebelum stasiun tujuan",
        "Estimasi tarif integrasi JakLingko & jadwal jam sibuk",
        "Laporan kondisi lapangan & cuaca Jabodetabek real-time",
        "PWA offline yang dapat dipasang ke layar utama HP",
      ],
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakarta.variable}>
      <body className="antialiased selection:bg-zinc-900 selection:text-white">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <LiveTripProvider>{children}</LiveTripProvider>
        <Analytics />
      </body>
    </html>
  );
}
