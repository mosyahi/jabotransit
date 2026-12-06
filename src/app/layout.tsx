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
  title: "JaboTransit — Peta & Panduan Transportasi Umum Jabodetabek",
  description:
    "Panduan rute multimoda KRL Commuter Line, MRT Jakarta, LRT Jabodebek, LRT Jakarta, Transjakarta, KA Bandara, dan Mikrotrans JakLingko lengkap dengan jarak, waktu tempuh, dan estimasi tarif.",
  manifest: "/manifest.json",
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
