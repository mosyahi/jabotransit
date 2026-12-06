"use client";

import React, { useEffect, useState } from "react";
import { Download, WifiOff } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Registers the lightweight offline Service Worker and provides a clean, unobtrusive
 * 1-tap Install button (when browser allows PWA install) + Offline underground banner.
 */
export default function PwaInstallControl({
  onSwitchToSchematic,
}: {
  onSwitchToSchematic?: () => void;
}) {
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    setIsOffline(!navigator.onLine);

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    // Register lightweight offline Service Worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignore in unsupported/restricted environments
      });
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstallPrompt(null);
      }
    } catch {
      setInstallPrompt(null);
    }
  };

  if (!isOffline && !installPrompt) return null;

  return (
    <div className="space-y-1.5">
      {isOffline && (
        <div className="rounded-lg bg-zinc-900 text-white px-3 py-2 text-[11px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate font-semibold">
              Mode Offline — Rute &amp; Skematik Rel tetap jalan
            </span>
          </div>
          {onSwitchToSchematic && (
            <button
              type="button"
              onClick={onSwitchToSchematic}
              className="px-2 py-0.5 rounded bg-white text-zinc-900 font-bold text-[10px] shrink-0"
            >
              Buka Skematik
            </button>
          )}
        </div>
      )}

      {installPrompt && (
        <button
          type="button"
          onClick={handleInstall}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F6F5F1] border border-zinc-300 hover:border-zinc-900 text-[11px] font-bold text-zinc-900 transition"
        >
          <span className="inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5 text-zinc-700" />
            Install JaboTransit ke Layar Utama (Bisa Offline)
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-white">
            Install
          </span>
        </button>
      )}
    </div>
  );
}
