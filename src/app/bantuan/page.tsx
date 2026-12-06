import type { Metadata } from "next";
import HelpCenterClient from "@/components/HelpCenterClient";

export const metadata: Metadata = {
  title: "Panduan, FAQ & Saran Komunitas — JaboTransit",
  description:
    "Panduan lengkap cara memakai JaboTransit, pertanyaan yang sering diajukan (FAQ), papan saran komunitas global, dan formulir lapor data/keluhan.",
};

export default function BantuanPage() {
  return <HelpCenterClient />;
}
