import crypto from "crypto";
import type { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

const localBuckets = new Map<string, number[]>();

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

export function hashRateLimitIp(ip: string): string {
  const salt =
    process.env.RATE_LIMIT_SALT ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.slice(0, 16) ||
    "jabotran-rl-v1";
  return crypto
    .createHash("sha256")
    .update(`${salt}:${ip}`)
    .digest("hex")
    .slice(0, 32);
}

function isLocalRateLimited(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const prev = (localBuckets.get(bucketKey) ?? []).filter(
    (t) => now - t < windowMs
  );
  if (prev.length >= maxRequests) {
    localBuckets.set(bucketKey, prev);
    return true;
  }
  prev.push(now);
  localBuckets.set(bucketKey, prev);
  return false;
}

/**
 * Serverless-safe distributed rate limiter backed by Supabase RPC `check_rate_limit`.
 * Falls back to in-memory sliding window when running without Supabase or if RPC fails.
 * Returns `true` when the request should be blocked (HTTP 429).
 */
export async function checkApiRateLimit(
  supabase: SupabaseClient | null,
  scope: string,
  ip: string,
  maxRequests: number,
  windowMs: number
): Promise<boolean> {
  const bucketKey = `${scope}:${hashRateLimitIp(ip)}`;
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc("check_rate_limit", {
        p_bucket_key: bucketKey,
        p_max_requests: maxRequests,
        p_window_seconds: Math.max(1, Math.ceil(windowMs / 1000)),
      });
      if (!error && typeof data === "boolean") {
        return data;
      }
    } catch {
      // Fallback to in-memory limiter if Supabase RPC is unreachable
    }
  }
  return isLocalRateLimited(bucketKey, maxRequests, windowMs);
}
