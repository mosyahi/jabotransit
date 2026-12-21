"use client";

import type { MutableRefObject } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { LocationPoint, RecentTrip } from "@/lib/types";

export interface UseTransitFavoritesParams {
  originPoint: LocationPoint | null;
  destPoint: LocationPoint | null;
  viaPoints: LocationPoint[];
  hasEmptyWaypoint: boolean;
  hasHydratedRef: MutableRefObject<boolean>;
}

function isValidPoint(p: unknown): p is LocationPoint {
  if (!p || typeof p !== "object") return false;
  const obj = p as Record<string, unknown>;
  return (
    typeof obj.name === "string" &&
    obj.name.length > 0 &&
    typeof obj.lat === "number" &&
    Number.isFinite(obj.lat) &&
    typeof obj.lng === "number" &&
    Number.isFinite(obj.lng)
  );
}

/**
 * Manages persisted Rumah/Kantor/Kampus slots, recent searches, and bookmarked Favorite Trips
 * stored cleanly in localStorage with strict shape validation (zero login required).
 */
export function useTransitFavorites({
  originPoint,
  destPoint,
  viaPoints,
  hasEmptyWaypoint,
  hasHydratedRef,
}: UseTransitFavoritesParams) {
  const [savedPlaces, setSavedPlaces] = useState<
    Partial<Record<"home" | "work" | "campus", LocationPoint>>
  >({});
  const [savingSlot, setSavingSlot] = useState<
    "home" | "work" | "campus" | null
  >(null);
  const [recentTrips, setRecentTrips] = useState<RecentTrip[]>([]);
  const [favoriteTrips, setFavoriteTrips] = useState<RecentTrip[]>([]);

  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem("jabotran_saved_places_v1");
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (parsed && typeof parsed === "object") {
          const clean: Partial<
            Record<"home" | "work" | "campus", LocationPoint>
          > = {};
          for (const slot of ["home", "work", "campus"] as const) {
            if (isValidPoint(parsed[slot])) clean[slot] = parsed[slot];
          }
          setSavedPlaces(clean);
        }
      }
      const recentRaw = localStorage.getItem("jabotran_recent_trips_v1");
      if (recentRaw) {
        const parsed = JSON.parse(recentRaw);
        if (Array.isArray(parsed)) {
          setRecentTrips(
            parsed.filter(
              (r) =>
                r &&
                typeof r.id === "string" &&
                isValidPoint(r.origin) &&
                isValidPoint(r.dest)
            )
          );
        }
      }
      const favRaw = localStorage.getItem("jabotran_favorite_trips_v1");
      if (favRaw) {
        const parsed = JSON.parse(favRaw);
        if (Array.isArray(parsed)) {
          setFavoriteTrips(
            parsed.filter(
              (r) =>
                r &&
                typeof r.id === "string" &&
                isValidPoint(r.origin) &&
                isValidPoint(r.dest)
            )
          );
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (
      !hasHydratedRef.current ||
      !originPoint ||
      !destPoint ||
      hasEmptyWaypoint
    ) {
      return;
    }
    if (
      viaPoints.length === 0 &&
      originPoint.stationId === "lrtjkt-boulevard-utara" &&
      destPoint.stationId === "krl-manggarai"
    ) {
      return;
    }
    const id = [
      originPoint.stationId ?? originPoint.name,
      ...viaPoints.map((v) => v.stationId ?? v.name),
      destPoint.stationId ?? destPoint.name,
    ].join("__");
    setRecentTrips((prev) => {
      const filtered = prev.filter((item) => item.id !== id);
      const next: RecentTrip[] = [
        {
          id,
          origin: originPoint,
          dest: destPoint,
          via: viaPoints.length > 0 ? viaPoints : undefined,
          timestamp: Date.now(),
        },
        ...filtered,
      ].slice(0, 5);
      try {
        localStorage.setItem("jabotran_recent_trips_v1", JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, [originPoint, destPoint, viaPoints, hasEmptyWaypoint, hasHydratedRef]);

  const savePlaceToSlot = useCallback(
    (slot: "home" | "work" | "campus", point: LocationPoint | null) => {
      if (!point) return;
      setSavedPlaces((prev) => {
        const next = { ...prev, [slot]: point };
        try {
          localStorage.setItem("jabotran_saved_places_v1", JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setSavingSlot(null);
    },
    []
  );

  const removeSavedSlot = useCallback((slot: "home" | "work" | "campus") => {
    setSavedPlaces((prev) => {
      const next = { ...prev };
      delete next[slot];
      try {
        localStorage.setItem("jabotran_saved_places_v1", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearRecentTrips = useCallback(() => {
    setRecentTrips([]);
    try {
      localStorage.removeItem("jabotran_recent_trips_v1");
    } catch {
      // ignore
    }
  }, []);

  const currentTripFavKey = useMemo(() => {
    if (!originPoint || !destPoint) return null;
    const pts = [originPoint, ...viaPoints, destPoint];
    return pts
      .map(
        (p) =>
          p.stationId ??
          `${p.name}:${p.lat.toFixed(3)},${p.lng.toFixed(3)}`
      )
      .join("->");
  }, [originPoint, viaPoints, destPoint]);

  const isCurrentTripFavorite = Boolean(
    currentTripFavKey && favoriteTrips.some((f) => f.id === currentTripFavKey)
  );

  const toggleFavoriteTrip = useCallback(() => {
    if (!originPoint || !destPoint || !currentTripFavKey) return;
    setFavoriteTrips((prev) => {
      const exists = prev.some((f) => f.id === currentTripFavKey);
      const next = exists
        ? prev.filter((f) => f.id !== currentTripFavKey)
        : [
            {
              id: currentTripFavKey,
              origin: originPoint,
              dest: destPoint,
              via: viaPoints.length > 0 ? viaPoints : undefined,
              timestamp: Date.now(),
            },
            ...prev,
          ].slice(0, 8);
      try {
        localStorage.setItem("jabotran_favorite_trips_v1", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, [originPoint, destPoint, viaPoints, currentTripFavKey]);

  const removeFavoriteTrip = useCallback((id: string) => {
    setFavoriteTrips((prev) => {
      const next = prev.filter((f) => f.id !== id);
      try {
        localStorage.setItem("jabotran_favorite_trips_v1", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return {
    savedPlaces,
    savingSlot,
    setSavingSlot,
    recentTrips,
    favoriteTrips,
    savePlaceToSlot,
    removeSavedSlot,
    clearRecentTrips,
    isCurrentTripFavorite,
    toggleFavoriteTrip,
    removeFavoriteTrip,
  };
}
