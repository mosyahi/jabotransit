import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://jabotransit.vercel.app"),
  title: "JaboTransit — Peta & Panduan Transportasi Umum Jabodetabek",
  description:
    "Peta & panduan rute door-to-door 8 moda Jabodetabek (KRL, MRT, LRT Jabodebek, LRT Jakarta sampai Manggarai, Transjakarta 1–14, Transjabodetabek, KA Bandara, Mikrotrans) lengkap dengan jarak, waktu, tarif integrasi JakLingko, dan cuaca live.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "JaboTransit",
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "https://jabotransit.vercel.app",
    siteName: "JaboTransit",
    title: "JaboTransit — Peta & Panduan Transum Jabodetabek",
    description:
      "Cek rute KRL, MRT, LRT, Transjakarta, Transjabodetabek, sampai KA Bandara dari lokasi Anda — lengkap dengan jarak, waktu tempuh, estimasi tarif JakLingko, dan cuaca live.",
  },
  twitter: {
    card: "summary_large_image",
    title: "JaboTransit — Peta & Panduan Transum Jabodetabek",
    description:
      "Peta terpadu 8 moda transum Jabodetabek lengkap dengan rute door-to-door, estimasi tarif & jarak, panduan transit, dan cuaca real-time.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#18181B",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakarta.variable}>
      <body className="antialiased selection:bg-zinc-900 selection:text-white">
        {children}
      </body>
    </html>
  );
}
