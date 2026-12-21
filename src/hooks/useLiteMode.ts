"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const LITE_MODE_STORAGE_KEY = "jabotran_lite_mode_v1";

interface NavigatorConnectionLike {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

function getNavigatorConnection(): NavigatorConnectionLike | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as Navigator & {
    connection?: NavigatorConnectionLike;
  };
  return nav.connection ?? null;
}

function detectSlowNetwork(): string | null {
  const conn = getNavigatorConnection();
  if (!conn) return null;
  if (conn.saveData) return "Hemat Data HP aktif";
  if (
    conn.effectiveType &&
    ["slow-2g", "2g", "3g"].includes(conn.effectiveType)
  ) {
    return `Sinyal ${conn.effectiveType.toUpperCase()} terdeteksi`;
  }
  return null;
}

export interface UseLiteModeCallbacks {
  onEnterLite: () => void;
  onExitLite: (for3D: boolean) => void;
}

/**
 * Manages manual & network-aware Data Saver / Auto-Lite 2D mode.
 * Persists explicit user overrides to localStorage and listens to navigator.connection changes.
 */
export function useLiteMode(callbacks: UseLiteModeCallbacks) {
  const [liteMode, setLiteMode] = useState(false);
  const [liteAutoReason, setLiteAutoReason] = useState<string | null>(null);
  const liteModeRef = useRef(false);
  liteModeRef.current = liteMode;

  const callbacksRef = useRef(callbacks);
  callbacksRef.current = callbacks;

  useEffect(() => {
    let savedPref: string | null = null;
    try {
      savedPref = window.localStorage.getItem(LITE_MODE_STORAGE_KEY);
    } catch {
      savedPref = null;
    }

    const applyLite = (reason: string | null) => {
      setLiteMode(true);
      setLiteAutoReason(reason);
      callbacksRef.current.onEnterLite();
    };

    if (savedPref === "on") {
      applyLite(null);
      return;
    }

    if (savedPref === "off") {
      callbacksRef.current.onExitLite(false);
      return;
    }

    const slowReason = detectSlowNetwork();
    if (slowReason) {
      applyLite(slowReason);
    } else {
      callbacksRef.current.onExitLite(false);
    }

    const conn = getNavigatorConnection();
    const handleConnChange = () => {
      try {
        if (window.localStorage.getItem(LITE_MODE_STORAGE_KEY)) return;
      } catch {
        // ignore storage errors
      }
      const nextSlow = detectSlowNetwork();
      if (nextSlow) {
        applyLite(nextSlow);
      }
    };
    conn?.addEventListener?.("change", handleConnChange);
    return () => {
      conn?.removeEventListener?.("change", handleConnChange);
    };
  }, []);

  const toggleLiteMode = useCallback((nextVal?: boolean) => {
    const target = typeof nextVal === "boolean" ? nextVal : !liteModeRef.current;
    try {
      window.localStorage.setItem(LITE_MODE_STORAGE_KEY, target ? "on" : "off");
    } catch {
      // ignore storage restrictions
    }
    setLiteMode(target);
    setLiteAutoReason(null);
    if (target) {
      callbacksRef.current.onEnterLite();
    } else {
      callbacksRef.current.onExitLite(false);
    }
  }, []);

  const exitLiteFor3D = useCallback(() => {
    if (!liteModeRef.current) return;
    try {
      window.localStorage.setItem(LITE_MODE_STORAGE_KEY, "off");
    } catch {
      // ignore storage errors
    }
    setLiteMode(false);
    setLiteAutoReason(null);
    callbacksRef.current.onExitLite(true);
  }, []);

  return {
    liteMode,
    liteAutoReason,
    liteModeRef,
    toggleLiteMode,
    exitLiteFor3D,
  };
}
