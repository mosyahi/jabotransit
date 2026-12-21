import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/siteConfig";
import { TRANSIT_LINES } from "@/lib/transitData";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const corePages: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/jalur`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/tujuan`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/bantuan`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/showroom-3d`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ];

  const corridorPages: MetadataRoute.Sitemap = TRANSIT_LINES.map((line) => ({
    url: `${SITE_URL}/jalur/${line.id}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority:
      line.mode === "krl" ||
      line.mode === "mrt" ||
      line.mode === "lrt_jabodebek" ||
      line.mode === "lrt_jakarta" ||
      line.mode === "transjakarta"
        ? 0.85
        : 0.75,
  }));

  return [...corePages, ...corridorPages];
}
