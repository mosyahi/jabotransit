"use client";

import React, { useEffect, useState } from "react";
import { Download, WifiOff } from "lucide-react";
import { APP_VERSION } from "@/lib/appVersion";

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

    // Proactive version-based cache purge so returning users immediately get the newest release
    try {
      const prevVer = localStorage.getItem("jabotran_app_version");
      if (prevVer && prevVer !== APP_VERSION && "caches" in window) {
        caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((k) => !k.includes(APP_VERSION))
                .map((k) => caches.delete(k))
            )
          )
          .catch(() => {});
      }
      localStorage.setItem("jabotran_app_version", APP_VERSION);
    } catch {
      // ignore storage errors
    }

    // Register lightweight offline Service Worker with updateViaCache: "none"
    // and auto-activate new builds cleanly without trapping users in stale caches.
    let swReg: ServiceWorkerRegistration | null = null;
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        swReg?.update().catch(() => {});
      }
    };
    const handleControllerChange = () => {
      try {
        const reloadKey = `jabotran_sw_reloaded_${APP_VERSION}`;
        if (!sessionStorage.getItem(reloadKey)) {
          sessionStorage.setItem(reloadKey, "1");
          window.location.reload();
        }
      } catch {
        // ignore
      }
    };

    if ("serviceWorker" in navigator) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      if (hadController) {
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          handleControllerChange
        );
      }
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => {
          swReg = reg;
          reg.update().catch(() => {});
          if (reg.waiting) {
            reg.waiting.postMessage({ type: "SKIP_WAITING" });
          }
          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (
                installing.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                installing.postMessage({ type: "SKIP_WAITING" });
              }
            });
          });
        })
        .catch(() => {
          // ignore in unsupported/restricted environments
        });
      document.addEventListener("visibilitychange", handleVisibility);
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      document.removeEventListener("visibilitychange", handleVisibility);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener(
          "controllerchange",
          handleControllerChange
        );
      }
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
