import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "JaboTransit — Panduan Transportasi Umum Jabodetabek",
    short_name: "JaboTransit",
    description:
      "Peta interaktif, diagram skematik rel, panduan rute multi-titik, estimasi tarif, jadwal AMARI, dan 241 rute resmi Transjakarta & Mikrotrans untuk Jabodetabek.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F6F5F1",
    theme_color: "#18181B",
    lang: "id",
    categories: ["navigation", "travel", "utilities"],
    icons: [
      {
        src: "/icon",
        sizes: "96x96",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
