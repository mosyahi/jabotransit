"use client";

import React, { useEffect, useState } from "react";
import { Users } from "lucide-react";

interface PresenceData {
  onlineNow: number;
  totalVisits: number;
  uniqueVisitors: number;
}

const VISITOR_ID_KEY = "jt_vid_v1";
const VISITOR_COUNTED_KEY = "jt_vid_counted_v1";
const SESSION_COUNTED_KEY = "jt_session_v1";
const HEARTBEAT_MS = 90_000;

// Module-level shared store so Desktop & Mobile badge instances share ONE single network heartbeat!
let sharedPresence: PresenceData | null = null;
let heartbeatStarted = false;
let lastPingAt = 0;
const listeners = new Set<(data: PresenceData) => void>();

function getOrCreateVisitorId(): string {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(VISITOR_ID_KEY, generated);
    return generated;
  } catch {
    return `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
}

async function sendPresencePing(initial = false) {
  if (typeof window === "undefined") return;
  if (!initial && document.hidden) return;

  const now = Date.now();
  if (!initial && now - lastPingAt < 45_000) return;
  lastPingAt = now;

  const visitorId = getOrCreateVisitorId();
  let isNewVisit = false;
  let isUnique = false;

  if (initial) {
    try {
      if (!sessionStorage.getItem(SESSION_COUNTED_KEY)) {
        isNewVisit = true;
      }
      if (!localStorage.getItem(VISITOR_COUNTED_KEY)) {
        isUnique = true;
      }
    } catch {
      // ignore private browsing storage errors
    }
  }

  try {
    const res = await fetch("/api/presence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId, isNewVisit, isUnique }),
      keepalive: true,
    });
    if (!res.ok) return;
    const json = (await res.json()) as Partial<PresenceData>;
    if (typeof json.onlineNow === "number" && typeof json.totalVisits === "number") {
      if (isNewVisit) {
        try {
          sessionStorage.setItem(SESSION_COUNTED_KEY, "1");
        } catch {
          // ignore
        }
      }
      if (isUnique) {
        try {
          localStorage.setItem(VISITOR_COUNTED_KEY, "1");
        } catch {
          // ignore
        }
      }
      sharedPresence = {
        onlineNow: json.onlineNow,
        totalVisits: json.totalVisits,
        uniqueVisitors:
          typeof json.uniqueVisitors === "number"
            ? json.uniqueVisitors
            : json.totalVisits,
      };
      listeners.forEach((fn) => fn(sharedPresence!));
    }
  } catch {
    // silently ignore offline/network errors
  }
}

function ensureSharedHeartbeat() {
  if (heartbeatStarted || typeof window === "undefined") return;
  heartbeatStarted = true;

  // Defer initial ping by 1500ms so first paint / LCP has zero network contention
  setTimeout(() => {
    void sendPresencePing(true);
  }, 1500);

  setInterval(() => {
    if (!document.hidden) {
      void sendPresencePing(false);
    }
  }, HEARTBEAT_MS);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - lastPingAt >= 60_000) {
      void sendPresencePing(false);
    }
  });
}

function formatCompactId(num: number): string {
  return num.toLocaleString("id-ID");
}

interface LiveVisitorBadgeProps {
  compact?: boolean;
  variant?: "pill" | "card" | "strip";
}

export default function LiveVisitorBadge({
  compact = false,
  variant = "pill",
}: LiveVisitorBadgeProps) {
  const [data, setData] = useState<PresenceData | null>(sharedPresence);

  useEffect(() => {
    const handler = (next: PresenceData) => setData(next);
    listeners.add(handler);
    if (sharedPresence) setData(sharedPresence);
    ensureSharedHeartbeat();
    return () => {
      listeners.delete(handler);
    };
  }, []);

  if (variant === "strip") {
    return (
      <div className="grid grid-cols-3 gap-1.5 pt-2.5 border-t border-zinc-100 tabular-nums">
        <div className="rounded-lg bg-emerald-50/80 border border-emerald-200/80 px-2 py-1.5">
          <div className="flex items-center gap-1 text-[9.5px] font-bold text-emerald-800">
            <span className="relative flex h-1.5 w-1.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
            </span>
            <span className="truncate">Online</span>
          </div>
          <div className="text-sm font-extrabold text-emerald-950 leading-tight mt-0.5">
            {data ? formatCompactId(data.onlineNow) : "—"}
          </div>
        </div>
        <div className="rounded-lg bg-[#F6F5F1] border border-zinc-200/90 px-2 py-1.5">
          <div className="text-[9.5px] font-semibold text-zinc-500 truncate">
            Total Akses
          </div>
          <div className="text-sm font-extrabold text-zinc-900 leading-tight mt-0.5">
            {data ? formatCompactId(data.totalVisits) : "—"}
          </div>
        </div>
        <div className="rounded-lg bg-[#F6F5F1] border border-zinc-200/90 px-2 py-1.5">
          <div className="text-[9.5px] font-semibold text-zinc-500 truncate">
            Pengguna Unik
          </div>
          <div className="text-sm font-extrabold text-zinc-900 leading-tight mt-0.5">
            {data ? formatCompactId(data.uniqueVisitors) : "—"}
          </div>
        </div>
      </div>
    );
  }

  if (variant === "card") {
    return (
      <div className="bg-white rounded-xl border border-zinc-200 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <span className="text-xs font-extrabold text-zinc-900">
              Pengunjung Aktif &amp; Rekap Akses
            </span>
          </div>
          <span className="text-[10px] font-semibold text-zinc-500">
            Live DB
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-zinc-100 tabular-nums">
          <div className="rounded-lg bg-emerald-50/80 border border-emerald-200/80 px-2.5 py-2">
            <div className="text-[10px] font-semibold text-emerald-800">
              Online Sekarang
            </div>
            <div className="text-base font-extrabold text-emerald-950 mt-0.5">
              {data ? formatCompactId(data.onlineNow) : "—"}
            </div>
          </div>
          <div className="rounded-lg bg-[#F6F5F1] border border-zinc-200 px-2.5 py-2">
            <div className="text-[10px] font-semibold text-zinc-500">
              Total Kunjungan
            </div>
            <div className="text-base font-extrabold text-zinc-900 mt-0.5">
              {data ? formatCompactId(data.totalVisits) : "—"}
            </div>
          </div>
          <div className="rounded-lg bg-[#F6F5F1] border border-zinc-200 px-2.5 py-2">
            <div className="text-[10px] font-semibold text-zinc-500">
              Pengguna Unik
            </div>
            <div className="text-base font-extrabold text-zinc-900 mt-0.5">
              {data ? formatCompactId(data.uniqueVisitors) : "—"}
            </div>
          </div>
        </div>

        <p className="text-[10.5px] text-zinc-500 leading-relaxed">
          Tercatat otomatis secara anonim di database (tanpa login &amp; tanpa data pribadi).
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <span
        className="inline-flex items-center gap-1 text-[10.5px] text-zinc-600 tabular-nums"
        aria-live="polite"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/60" />
        <span>Live…</span>
      </span>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-[#F6F5F1] text-zinc-700 tabular-nums ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[10.5px]"
      }`}
      title={`Sedang online sekarang: ${formatCompactId(
        data.onlineNow
      )} orang | Total kunjungan tercatat: ${formatCompactId(
        data.totalVisits
      )} kali | Total pengguna unik: ${formatCompactId(
        data.uniqueVisitors
      )} orang`}
      aria-live="polite"
    >
      <span className="relative flex h-2 w-2 shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
      </span>
      <span className="font-bold text-zinc-900">
        {formatCompactId(data.onlineNow)} online
      </span>
      <span className="text-zinc-300">·</span>
      <span className="inline-flex items-center gap-1 text-zinc-600 font-medium">
        <Users className="w-3 h-3 text-zinc-500 shrink-0" />
        <span>
          {formatCompactId(data.totalVisits)}
          {compact ? "" : " akses"}
        </span>
      </span>
    </div>
  );
}
