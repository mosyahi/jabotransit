import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase";

const VISITOR_ID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

// Lightweight per-visitor in-memory cooldown so accidental double-mounts or bots
// never hammer Postgres (returns cached snapshot if pinged again within 40s).
const COOLDOWN_MS = 40_000;
const lastPingByVisitor = new Map<string, number>();

interface PresenceSnapshot {
  onlineNow: number;
  totalVisits: number;
  uniqueVisitors: number;
  updatedAt: number;
}

let cachedSnapshot: PresenceSnapshot | null = null;

function pruneCooldownMap(now: number) {
  if (lastPingByVisitor.size < 2000) return;
  for (const [k, ts] of lastPingByVisitor.entries()) {
    if (now - ts > COOLDOWN_MS * 2) {
      lastPingByVisitor.delete(k);
    }
  }
}

export async function GET() {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json(
      {
        mode: "local",
        onlineNow: 1,
        totalVisits: 1,
        uniqueVisitors: 1,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30",
        },
      }
    );
  }

  try {
    const { data, error } = await supabase.rpc("get_presence_stats");
    if (error || !Array.isArray(data) || data.length === 0) {
      return NextResponse.json({
        mode: "fallback",
        onlineNow: cachedSnapshot?.onlineNow ?? 1,
        totalVisits: cachedSnapshot?.totalVisits ?? 1,
        uniqueVisitors: cachedSnapshot?.uniqueVisitors ?? 1,
      });
    }

    const row = data[0] as {
      online_now?: number;
      total_visits?: number | string;
      unique_visitors?: number | string;
    };

    const snapshot: PresenceSnapshot = {
      onlineNow: Math.max(1, Number(row.online_now ?? 1)),
      totalVisits: Math.max(1, Number(row.total_visits ?? 1)),
      uniqueVisitors: Math.max(1, Number(row.unique_visitors ?? 1)),
      updatedAt: Date.now(),
    };
    cachedSnapshot = snapshot;

    return NextResponse.json(
      {
        mode: "supabase",
        onlineNow: snapshot.onlineNow,
        totalVisits: snapshot.totalVisits,
        uniqueVisitors: snapshot.uniqueVisitors,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30",
        },
      }
    );
  } catch {
    return NextResponse.json({
      mode: "error",
      onlineNow: cachedSnapshot?.onlineNow ?? 1,
      totalVisits: cachedSnapshot?.totalVisits ?? 1,
      uniqueVisitors: cachedSnapshot?.uniqueVisitors ?? 1,
    });
  }
}

export async function POST(request: NextRequest) {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    return NextResponse.json({
      mode: "local",
      onlineNow: 1,
      totalVisits: 1,
      uniqueVisitors: 1,
    });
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

  const visitorId =
    typeof body.visitorId === "string" ? body.visitorId.trim() : "";
  if (!VISITOR_ID_REGEX.test(visitorId)) {
    return NextResponse.json(
      { error: "visitorId tidak valid." },
      { status: 400 }
    );
  }

  const isNewVisit = body.isNewVisit === true;
  const isUnique = body.isUnique === true;
  const now = Date.now();
  pruneCooldownMap(now);

  const prevPing = lastPingByVisitor.get(visitorId);
  if (
    prevPing &&
    now - prevPing < COOLDOWN_MS &&
    !isNewVisit &&
    !isUnique &&
    cachedSnapshot
  ) {
    return NextResponse.json({
      mode: "cached",
      onlineNow: cachedSnapshot.onlineNow,
      totalVisits: cachedSnapshot.totalVisits,
      uniqueVisitors: cachedSnapshot.uniqueVisitors,
    });
  }

  lastPingByVisitor.set(visitorId, now);

  try {
    const { data, error } = await supabase.rpc("ping_visitor", {
      p_visitor_id: visitorId,
      p_is_new_visit: isNewVisit,
      p_is_unique: isUnique,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      return NextResponse.json({
        mode: "fallback",
        onlineNow: cachedSnapshot?.onlineNow ?? 1,
        totalVisits: cachedSnapshot?.totalVisits ?? 1,
        uniqueVisitors: cachedSnapshot?.uniqueVisitors ?? 1,
      });
    }

    const row = data[0] as {
      online_now?: number;
      total_visits?: number | string;
      unique_visitors?: number | string;
    };

    const snapshot: PresenceSnapshot = {
      onlineNow: Math.max(1, Number(row.online_now ?? 1)),
      totalVisits: Math.max(1, Number(row.total_visits ?? 1)),
      uniqueVisitors: Math.max(1, Number(row.unique_visitors ?? 1)),
      updatedAt: now,
    };
    cachedSnapshot = snapshot;

    return NextResponse.json({
      mode: "supabase",
      onlineNow: snapshot.onlineNow,
      totalVisits: snapshot.totalVisits,
      uniqueVisitors: snapshot.uniqueVisitors,
    });
  } catch {
    return NextResponse.json({
      mode: "error",
      onlineNow: cachedSnapshot?.onlineNow ?? 1,
      totalVisits: cachedSnapshot?.totalVisits ?? 1,
      uniqueVisitors: cachedSnapshot?.uniqueVisitors ?? 1,
    });
  }
}
