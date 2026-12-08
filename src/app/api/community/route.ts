import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseAdminClient,
  getSupabaseServerClient,
} from "@/lib/supabase";
import { moderateUserText } from "@/lib/contentModeration";

const COMMUNITY_CATEGORIES = [
  "Fitur Baru",
  "Rute & Stasiun",
  "Tampilan / UX",
  "Data Kurang / Salah",
  "Bug / Error",
  "Lainnya",
] as const;

type CommunityCategory = (typeof COMMUNITY_CATEGORIES)[number];

const COMMUNITY_POST_TYPES = [
  "saran",
  "keluhan",
  "data_salah",
  "bug",
] as const;

type CommunityPostType = (typeof COMMUNITY_POST_TYPES)[number];

interface PublicCommunityPost {
  id: string;
  post_type: CommunityPostType;
  category: CommunityCategory;
  title: string;
  body: string;
  author_name: string;
  status: "Ditinjau" | "Direncanakan" | "Selesai";
  admin_reply: string | null;
  upvote_count: number;
  created_at: string;
}

const POST_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const UPVOTE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const postBuckets = new Map<string, number[]>();
const upvoteBuckets = new Map<string, number[]>();

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

function isRateLimited(
  bucketMap: Map<string, number[]>,
  ip: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const prev = (bucketMap.get(ip) ?? []).filter((t) => now - t < windowMs);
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

export async function GET(request: NextRequest) {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({
      mode: "local",
      posts: [],
    });
  }

  const sort = request.nextUrl.searchParams.get("sort") === "latest"
    ? "latest"
    : "popular";
  const category = request.nextUrl.searchParams.get("category") ?? "";

  try {
    let query = supabase
      .from("community_posts")
      .select(
        "id, post_type, category, title, body, author_name, status, admin_reply, upvote_count, created_at"
      )
      .eq("visibility", "public")
      .eq("is_hidden", false);

    if (
      category &&
      COMMUNITY_CATEGORIES.includes(category as CommunityCategory)
    ) {
      query = query.eq("category", category);
    }

    if (sort === "latest") {
      query = query.order("created_at", { ascending: false });
    } else {
      query = query
        .order("upvote_count", { ascending: false })
        .order("created_at", { ascending: false });
    }

    const { data, error } = await query.limit(40);

    if (error) {
      return NextResponse.json(
        {
          mode: "error",
          error: "Papan saran sedang memuat ulang. Coba lagi sebentar.",
          posts: [],
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        mode: "supabase",
        posts: (data ?? []) as PublicCommunityPost[],
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch {
    return NextResponse.json({
      mode: "error",
      error: "Koneksi ke server saran sedang gangguan.",
      posts: [],
    });
  }
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Konfigurasi write server Supabase belum tersedia." },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  // Invisible honeypot field to silently reject automated bots
  if (typeof body.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json(
      { ok: true, referenceCode: "OK-0000" },
      { status: 201 }
    );
  }

  const ip = getClientIp(request);
  if (isRateLimited(postBuckets, ip, 3, POST_WINDOW_MS)) {
    return NextResponse.json(
      {
        error:
          "Batas kirim tercapai (maks. 3 kiriman per 15 menit). Tunggu sebentar ya.",
      },
      { status: 429 }
    );
  }

  const postType = sanitizeText(body.postType, 20) as CommunityPostType;
  const visibility =
    body.visibility === "private" || postType !== "saran"
      ? "private"
      : "public";
  const category = sanitizeText(body.category, 30) as CommunityCategory;
  const title = sanitizeText(body.title, 100);
  const content = sanitizeText(body.body, 600);
  const authorName = sanitizeText(body.authorName, 40) || "Komuter";

  if (!COMMUNITY_POST_TYPES.includes(postType)) {
    return NextResponse.json(
      { error: "Jenis kiriman tidak valid." },
      { status: 400 }
    );
  }
  if (!COMMUNITY_CATEGORIES.includes(category)) {
    return NextResponse.json(
      { error: "Pilih kategori yang tersedia." },
      { status: 400 }
    );
  }
  if (title.length < 4) {
    return NextResponse.json(
      { error: "Judul minimal 4 karakter agar mudah dipahami." },
      { status: 400 }
    );
  }
  if (content.length < 10) {
    return NextResponse.json(
      { error: "Isi saran/keluhan minimal 10 karakter agar jelas." },
      { status: 400 }
    );
  }

  // Strict profanity, slur, and spam/link moderation on every text field
  const modTitle = moderateUserText(title);
  if (!modTitle.ok) {
    return NextResponse.json({ error: modTitle.message }, { status: 400 });
  }
  const modContent = moderateUserText(content);
  if (!modContent.ok) {
    return NextResponse.json({ error: modContent.message }, { status: 400 });
  }
  const modAuthor = moderateUserText(authorName);
  if (!modAuthor.ok) {
    return NextResponse.json(
      { error: "Nama tampilan mengandung kata yang tidak diperbolehkan." },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  // Do not chain .select() so write-only private rows pass RLS cleanly
  const { error } = await supabase.from("community_posts").insert({
    id,
    post_type: postType,
    visibility,
    category,
    title,
    body: content,
    author_name: authorName,
    status: "Ditinjau",
    admin_reply: null,
    upvote_count: 1,
    is_hidden: false,
  });

  if (error) {
    return NextResponse.json(
      { error: "Gagal menyimpan kiriman. Coba lagi beberapa saat." },
      { status: 500 }
    );
  }

  const referenceCode = id.slice(0, 8).toUpperCase();

  return NextResponse.json(
    {
      ok: true,
      visibility,
      referenceCode,
      post:
        visibility === "public"
          ? ({
              id,
              post_type: postType,
              category,
              title,
              body: content,
              author_name: authorName,
              status: "Ditinjau",
              admin_reply: null,
              upvote_count: 1,
              created_at: createdAt,
            } satisfies PublicCommunityPost)
          : null,
    },
    { status: 201 }
  );
}

export async function PATCH(request: NextRequest) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Konfigurasi write server Supabase belum tersedia." },
      { status: 503 }
    );
  }

  const ip = getClientIp(request);
  if (isRateLimited(upvoteBuckets, ip, 20, UPVOTE_WINDOW_MS)) {
    return NextResponse.json(
      { error: "Terlalu banyak dukungan dalam waktu singkat. Coba lagi nanti." },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json(
      { error: "ID saran tidak valid." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase.rpc("upvote_community_post", {
    target_id: id,
  });

  if (error || typeof data !== "number" || data <= 0) {
    return NextResponse.json(
      { error: "Gagal mencatat dukungan. Saran mungkin sudah tidak tersedia." },
      { status: 404 }
    );
  }

  return NextResponse.json({ id, upvote_count: data });
}
