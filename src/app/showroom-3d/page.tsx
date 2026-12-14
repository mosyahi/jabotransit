import type { Metadata } from "next";
import Showroom3DClient from "@/components/Showroom3DClient";

export const metadata: Metadata = {
  title: "Showroom Desain 3D Armada Jakarta · JaboTransit",
  description:
    "Pratinjau interaktif 360° desain model 3D armada asli Jakarta (KRL, Transjakarta, JakLingko, MRT, LRT, KA Bandara) dan aset lingkungan organik JaboTransit.",
  robots: { index: false, follow: false },
};

export default function Showroom3DPage() {
  return <Showroom3DClient />;
}
