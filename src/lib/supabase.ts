import { createClient, SupabaseClient } from "@supabase/supabase-js";

export const REPORT_CATEGORIES = [
  "Kepadatan",
  "Hujan / Genangan",
  "Fasilitas",
  "Pengalihan",
  "Lancar",
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export const REPORT_AREAS = [
  "Stasiun Manggarai",
  "TOD Dukuh Atas",
  "Hub CSW / ASEAN",
  "Stasiun Tanah Abang",
  "Stasiun Cawang / Cikoko",
  "LRTJ Kelapa Gading – Manggarai",
  "Stasiun Bekasi",
  "Stasiun Bogor",
  "Stasiun Depok Baru / UI",
  "Stasiun Rawa Buntu / BSD",
  "Stasiun Jatake",
  "Koridor 1 (Sudirman – Thamrin)",
  "Koridor 13 (Ciledug – Tendean)",
  "Bandara Soekarno-Hatta",
  "Area Jabodetabek Lainnya",
] as const;

export interface TransitReportRow {
  id: string;
  area: string;
  category: ReportCategory;
  message: string;
  reporter_name: string;
  confirm_count: number;
  created_at: string;
}

function isValidSupabaseUrl(url?: string): url is string {
  if (!url) return false;
  return /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url.trim()) ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(url.trim()) ||
    url.trim().startsWith("https://");
}

export function getPublicSupabaseConfig(): {
  url: string;
  anonKey: string;
} | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!isValidSupabaseUrl(url) || !anonKey) {
    return null;
  }
  return { url, anonKey };
}

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (browserClient) return browserClient;
  const cfg = getPublicSupabaseConfig();
  if (!cfg) return null;

  browserClient = createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return browserClient;
}

export function getSupabaseServerClient(): SupabaseClient | null {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.SUPABASE_URL?.trim();
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim();

  if (!isValidSupabaseUrl(url) || !anonKey) {
    return null;
  }

  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Server-only admin client using SUPABASE_SERVICE_ROLE_KEY (never exposed to browser).
 * Required for all write operations (POST/PATCH) so anon clients cannot bypass
 * API rate limits, honeypots, and profanity moderation via direct REST calls.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (typeof window !== "undefined") return null;

  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim();

  if (!isValidSupabaseUrl(url) || !serviceKey) {
    return null;
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function formatRelativeTimeId(isoDate: string, nowMs = Date.now()): string {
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
