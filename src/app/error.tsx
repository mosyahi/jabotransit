"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw, TrainFront } from "lucide-react";

async function clearAllCachesAndReload() {
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
    }
  } catch {
    // ignore SW errors
  }

  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
    }
  } catch {
    // ignore cache errors
  }

  // Force fresh HTML fetch from network instead of cached page shell
  const url = new URL(window.location.href);
  url.searchParams.set("_v", String(Date.now()));
  window.location.replace(url.toString());
}

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [reloading, setReloading] = useState(false);

  // Automatically recover once if a stale deployment chunk caused ChunkLoadError
  useEffect(() => {
    const msg = String(error?.message ?? "");
    const isChunkErr =
      error?.name === "ChunkLoadError" ||
      msg.includes("Loading chunk") ||
      msg.includes("Failed to fetch dynamically imported module") ||
      msg.includes("Importing a module script failed");
    if (!isChunkErr) return;

    try {
      const key = "jabotran_chunk_reload_ts";
      const last = Number(sessionStorage.getItem(key) ?? "0");
      if (Date.now() - last > 15_000) {
        sessionStorage.setItem(key, String(Date.now()));
        void clearAllCachesAndReload();
      }
    } catch {
      // ignore storage restrictions
    }
  }, [error]);

  const handleHardRefresh = async () => {
    setReloading(true);
    await clearAllCachesAndReload();
  };

  const detailText = error?.message
    ? `${error.name ? `${error.name}: ` : ""}${error.message}`.slice(0, 180)
    : null;

  return (
    <div className="min-h-screen w-full bg-[#F6F5F1] text-zinc-900 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-zinc-200 rounded-2xl p-6 shadow-sm space-y-4 text-center">
        <div className="w-11 h-11 rounded-xl bg-zinc-900 text-white flex items-center justify-center mx-auto">
          <TrainFront className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-base font-extrabold text-zinc-900">
            JaboTransit baru saja diperbarui
          </h1>
          <p className="text-xs text-zinc-600 leading-relaxed">
            Terjadi gangguan sementara saat memuat tampilan (biasanya karena
            cache versi lama setelah pembaruan). Klik tombol di bawah untuk
            membersihkan cache dan memuat versi terbaru.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={reset}
            disabled={reloading}
            className="px-4 py-2 rounded-xl bg-[#F6F5F1] border border-zinc-300 hover:border-zinc-900 text-xs font-bold text-zinc-800 transition disabled:opacity-50"
          >
            Coba Lagi
          </button>
          <button
            type="button"
            onClick={handleHardRefresh}
            disabled={reloading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold transition disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${reloading ? "animate-spin" : ""}`} />
            {reloading ? "Membersihkan Cache…" : "Muat Ulang Versi Terbaru"}
          </button>
        </div>
        {detailText && (
          <details className="pt-2 border-t border-zinc-100 text-left">
            <summary className="text-[10.5px] font-semibold text-zinc-400 cursor-pointer hover:text-zinc-600">
              Detail teknis
            </summary>
            <p className="mt-1 text-[10.5px] font-mono text-zinc-500 break-words bg-[#F6F5F1] p-2 rounded-lg">
              {detailText}
            </p>
          </details>
        )}
      </div>
    </div>
  );
}
