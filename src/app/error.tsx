"use client";

import React, { useEffect } from "react";
import { RefreshCw, TrainFront } from "lucide-react";

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // Automatically recover once if a stale deployment chunk caused ChunkLoadError
  useEffect(() => {
    const msg = String(error?.message ?? "");
    const isChunkErr =
      error?.name === "ChunkLoadError" ||
      msg.includes("Loading chunk") ||
      msg.includes("Failed to fetch dynamically imported module");
    if (!isChunkErr) return;

    try {
      const key = "jabotran_chunk_reload_ts";
      const last = Number(sessionStorage.getItem(key) ?? "0");
      if (Date.now() - last > 15_000) {
        sessionStorage.setItem(key, String(Date.now()));
        if ("caches" in window) {
          caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
        }
        window.location.reload();
      }
    } catch {
      // ignore storage restrictions
    }
  }, [error]);

  const handleHardRefresh = () => {
    try {
      if ("caches" in window) {
        caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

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
            cache versi lama setelah pembaruan). Muat ulang halaman untuk
            melanjutkan.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={reset}
            className="px-4 py-2 rounded-xl bg-[#F6F5F1] border border-zinc-300 hover:border-zinc-900 text-xs font-bold text-zinc-800 transition"
          >
            Coba Lagi
          </button>
          <button
            type="button"
            onClick={handleHardRefresh}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Muat Ulang Versi Terbaru
          </button>
        </div>
      </div>
    </div>
  );
}
