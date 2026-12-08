import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseAdminClient,
  getSupabaseServerClient,
  REPORT_CATEGORIES,
  ReportCategory,
} from "@/lib/supabase";
import { moderateUserText } from "@/lib/contentModeration";

// Lightweight per-IP sliding window rate limiter (anti-spam)
const WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const postBuckets = new Map<string, number[]>();
const confirmBuckets = new Map<string, number[]>();

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

function isRateLimited(
  bucketMap: Map<string, number[]>,
  ip: string,
  maxRequests: number
): boolean {
  const now = Date.now();
  const prev = (bucketMap.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (prev.length >= maxRequests) {
    bucketMap.set(ip, prev);
    return true;
  }
  prev.push(now);
  bucketMap.set(ip, prev);
  return false;
}

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET() {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({
      mode: "local",
      reports: [],
    });
  }

  try {
    const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from("transit_reports")
      .select("id, area, category, message, reporter_name, confirm_count, created_at")
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      return NextResponse.json(
        {
          mode: "error",
          error: "Gagal membaca tabel transit_reports. Pastikan schema.sql sudah dijalankan di Supabase.",
          reports: [],
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        mode: "supabase",
        reports: data ?? [],
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=10, stale-while-revalidate=20",
        },
      }
    );
  } catch {
    return NextResponse.json({
      mode: "error",
      error: "Koneksi ke Supabase sedang gangguan.",
      reports: [],
    });
  }
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Konfigurasi write server Supabase belum tersedia.", mode: "local" },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  if (isRateLimited(postBuckets, ip, 5)) {
    return NextResponse.json(
      { error: "Terlalu banyak laporan dalam 5 menit terakhir. Tunggu sebentar ya." },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({ mode: "supabase", ok: true }, { status: 201 });
  }

  const area = sanitizeText(body.area, 80);
  const category = sanitizeText(body.category, 30) as ReportCategory;
  const message = sanitizeText(body.message, 280);
  const reporterName = sanitizeText(body.reporterName, 40) || "Komuter";

  if (area.length < 2) {
    return NextResponse.json({ error: "Pilih lokasi/stasiun terlebih dahulu." }, { status: 400 });
  }
  if (!REPORT_CATEGORIES.includes(category)) {
    return NextResponse.json({ error: "Kategori laporan tidak valid." }, { status: 400 });
  }
  if (message.length < 6) {
    return NextResponse.json(
      { error: "Pesan laporan minimal 6 karakter agar jelas bagi pengguna lain." },
      { status: 400 }
    );
  }

  const modMsg = moderateUserText(message);
  if (!modMsg.ok) {
    return NextResponse.json({ error: modMsg.message }, { status: 400 });
  }
  const modName = moderateUserText(reporterName);
  if (!modName.ok) {
    return NextResponse.json(
      { error: "Nama pelapor mengandung kata yang tidak diperbolehkan." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("transit_reports")
    .insert({
      area,
      category,
      message,
      reporter_name: reporterName,
      confirm_count: 1,
    })
    .select("id, area, category, message, reporter_name, confirm_count, created_at")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Gagal menyimpan laporan ke Supabase. Pastikan schema.sql sudah dijalankan." },
      { status: 500 }
    );
  }

  return NextResponse.json({ mode: "supabase", report: data }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Konfigurasi write server Supabase belum tersedia.", mode: "local" },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  if (isRateLimited(confirmBuckets, ip, 20)) {
    return NextResponse.json(
      { error: "Batas konfirmasi sementara tercapai." },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "ID laporan tidak valid." }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("confirm_transit_report", {
    target_id: id,
  });

  if (error) {
    return NextResponse.json(
      { error: "Gagal mengonfirmasi laporan." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    id,
    confirm_count: typeof data === "number" ? data : 1,
  });
}
