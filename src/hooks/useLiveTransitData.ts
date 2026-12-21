"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GtfsNetworkData, loadGtfsNetwork } from "@/lib/gtfsFeeders";
import { LiveReportItem } from "@/lib/liveReportMatcher";
import { LiveStatusPayload, LocationPoint } from "@/lib/types";

export interface UseLiveTransitDataParams {
  userGps: { lat: number; lng: number } | null;
  mapCenter: { lat: number; lng: number };
  linesCatalogTab: "core" | "gtfs" | "nearby";
  waypoints: Array<LocationPoint | null>;
}

/**
 * Encapsulates live operational status (/api/live-info), community reports (/api/reports),
 * periodic WIB clock ticker, local weather station matching (14 Jabodetabek+ regions),
 * and smart lazy-loading of the official 241-route GTFS network JSON.
 */
export function useLiveTransitData({
  userGps,
  mapCenter,
  linesCatalogTab,
  waypoints,
}: UseLiveTransitDataParams) {
  const [liveStatus, setLiveStatus] = useState<LiveStatusPayload | null>(null);
  const [liveReports, setLiveReports] = useState<LiveReportItem[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [now, setNow] = useState<Date | null>(null);
  const [gtfsNetwork, setGtfsNetwork] = useState<GtfsNetworkData | null>(null);
  const [gtfsLoading, setGtfsLoading] = useState(false);

  const activeLocalWeather = useMemo(() => {
    const list = liveStatus?.weather;
    if (!list || list.length === 0) return null;
    const refPt = userGps ?? mapCenter;
    let best = list[0];
    let bestDistSq = Infinity;
    for (const w of list) {
      if (typeof w.lat !== "number" || typeof w.lng !== "number") continue;
      const dSq =
        (w.lat - refPt.lat) * (w.lat - refPt.lat) +
        (w.lng - refPt.lng) * (w.lng - refPt.lng);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = w;
      }
    }
    return best;
  }, [liveStatus, userGps, mapCenter]);

  const fetchLiveStatus = useCallback(async () => {
    setLiveLoading(true);
    try {
      const [statusRes, reportsRes] = await Promise.all([
        fetch("/api/live-info"),
        fetch("/api/reports"),
      ]);
      if (statusRes.ok) {
        const data: LiveStatusPayload = await statusRes.json();
        setLiveStatus(data);
      }
      if (reportsRes.ok) {
        const repData = await reportsRes.json();
        if (repData.mode === "supabase" && Array.isArray(repData.reports)) {
          setLiveReports(repData.reports);
        } else {
          try {
            const localSaved = localStorage.getItem("jabotran_reports_v2");
            if (localSaved) {
              const parsed = JSON.parse(localSaved);
              if (Array.isArray(parsed)) setLiveReports(parsed);
            }
          } catch {
            // ignore storage errors
          }
        }
      }
    } catch {
      // keep existing state on network error
    } finally {
      setLiveLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setNow(new Date());
    const initialFetchTimer = window.setTimeout(() => {
      if (!cancelled) void fetchLiveStatus();
    }, 1200);
    const clockTimer = setInterval(() => setNow(new Date()), 60_000);
    const liveTimer = setInterval(fetchLiveStatus, 300_000);
    return () => {
      cancelled = true;
      window.clearTimeout(initialFetchTimer);
      clearInterval(clockTimer);
      clearInterval(liveTimer);
    };
  }, [fetchLiveStatus]);

  const gtfsRequestedRef = useRef(false);
  const ensureGtfsLoaded = useCallback(() => {
    if (gtfsRequestedRef.current) return;
    gtfsRequestedRef.current = true;
    setGtfsLoading(true);
    loadGtfsNetwork()
      .then((data) => {
        if (data) setGtfsNetwork(data);
      })
      .finally(() => setGtfsLoading(false));
  }, []);

  const hasOffStationWaypoint = useMemo(
    () => waypoints.some((pt) => pt !== null && pt.kind !== "station"),
    [waypoints]
  );

  useEffect(() => {
    if (
      linesCatalogTab === "gtfs" ||
      linesCatalogTab === "nearby" ||
      hasOffStationWaypoint
    ) {
      ensureGtfsLoaded();
      return;
    }
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(() => ensureGtfsLoaded(), {
        timeout: 2500,
      });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(ensureGtfsLoaded, 1600);
    return () => window.clearTimeout(timer);
  }, [linesCatalogTab, hasOffStationWaypoint, ensureGtfsLoaded]);

  const nowMs = now ? now.getTime() : null;

  return {
    liveStatus,
    liveReports,
    liveLoading,
    fetchLiveStatus,
    now,
    nowMs,
    gtfsNetwork,
    gtfsLoading,
    ensureGtfsLoaded,
    activeLocalWeather,
  };
}
