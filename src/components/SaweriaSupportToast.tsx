"use client";

import React, { useEffect, useRef, useState } from "react";
import { Coffee, ExternalLink, X } from "lucide-react";

const SAWERIA_URL = "https://saweria.co/mosyahi";
const DISMISS_STORAGE_KEY = "jt_saweria_nudge_ts_v1";
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // Max 1 nudge every 7 days
const AUTO_SHOW_DELAY_MS = 35_000; // Wait 35s of real usage before gentle nudge
const AUTO_HIDE_MS = 12_000; // Auto-dismiss cleanly after 12s if untouched

function isWithinCooldown(): boolean {
  try {
    const raw = localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < COOLDOWN_MS;
  } catch {
    return false;
  }
}

function markNudgeSeen() {
  try {
    localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
  } catch {
    // ignore storage restrictions
  }
}

export default function SaweriaSupportToast() {
  const [visible, setVisible] = useState(false);
  const [reason, setReason] = useState<"timer" | "gratitude">("timer");
  const hoveringRef = useRef(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shownOnceRef = useRef(false);

  const scheduleAutoHide = () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (!hoveringRef.current) {
        setVisible(false);
      }
    }, AUTO_HIDE_MS);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isWithinCooldown()) return;

    const triggerToast = (source: "timer" | "gratitude") => {
      if (shownOnceRef.current || isWithinCooldown()) return;
      if (document.hidden) return;
      shownOnceRef.current = true;
      markNudgeSeen();
      setReason(source);
      setVisible(true);
      scheduleAutoHide();
    };

    const delayTimer = setTimeout(() => {
      triggerToast("timer");
    }, AUTO_SHOW_DELAY_MS);

    const handleGratitude = () => {
      // Short 1.1s pause after user copies/shares route so it feels natural
      setTimeout(() => triggerToast("gratitude"), 1100);
    };

    window.addEventListener("jabotran:gratitude", handleGratitude);

    return () => {
      clearTimeout(delayTimer);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      window.removeEventListener("jabotran:gratitude", handleGratitude);
    };
  }, []);

  if (!visible) return null;

  return (
    <aside
      role="status"
      aria-live="polite"
      onMouseEnter={() => {
        hoveringRef.current = true;
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      }}
      onMouseLeave={() => {
        hoveringRef.current = false;
        scheduleAutoHide();
      }}
      className="jt-toast-in fixed bottom-[116px] left-3 right-3 md:left-auto md:bottom-28 md:right-4 z-50 md:w-[320px] rounded-2xl bg-white/98 backdrop-blur border border-amber-300 shadow-xl p-3.5 space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0">
            <Coffee className="w-4 h-4 text-amber-800 jt-coffee-wiggle" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="text-xs font-extrabold text-zinc-900 leading-snug">
              {reason === "gratitude"
                ? "Semoga lancar di jalan!"
                : "Kebantu sama JaboTransit?"}
            </div>
            <p className="text-[11px] text-zinc-600 leading-relaxed">
              Web ini 100% gratis &amp; bebas iklan. Kalau terbantu, boleh
              traktir kopi untuk bantu server &amp; update data rute.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="Tutup pesan dukungan"
          className="p-1 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 shrink-0 transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <a
          href={SAWERIA_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setVisible(false)}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11.5px] font-extrabold shadow-sm transition"
        >
          <Coffee className="w-3.5 h-3.5" />
          <span>Traktir via Saweria</span>
          <ExternalLink className="w-3 h-3 opacity-85" />
        </a>
        <button
          type="button"
          onClick={() => setVisible(false)}
          className="px-3 py-2 rounded-xl bg-[#F6F5F1] hover:bg-zinc-200/70 border border-zinc-200 text-[11px] font-bold text-zinc-700 transition shrink-0"
        >
          Nanti dulu
        </button>
      </div>
    </aside>
  );
}
