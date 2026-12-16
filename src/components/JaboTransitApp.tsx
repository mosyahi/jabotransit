"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpDown,
  Banknote,
  Bookmark,
  BookOpen,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  CloudLightning,
  CloudRain,
  Coffee,
  CreditCard,
  ExternalLink,
  Flame,
  Footprints,
  GraduationCap,
  HelpCircle,
  History,
  Home,
  Info,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Menu,
  Moon,
  Navigation,
  Network,
  ParkingSquare,
  Plus,
  Radio,
  RefreshCw,
  Repeat,
  Route as RouteIcon,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  TrainFront,
  Trash2,
  Umbrella,
  Users,
  Wind,
  X,
} from "lucide-react";
import {
  getLinesForStation,
  getTransfersForStation,
  MODE_META,
  MODE_ORDER,
  STATION_MAP,
  STATIONS,
  TRANSIT_LINES,
} from "@/lib/transitData";
import {
  findMultiStopTransitRoutes,
  findNearestStations,
  stationToLocationPoint,
  WAYPOINT_BADGES,
} from "@/lib/routing";
import {
  LiveStatusPayload,
  LocationPoint,
  RecentTrip,
  RoutePriority,
  TransitMode,
} from "@/lib/types";
import StationSearchInput from "./StationSearchInput";
import RouteDetailCard from "./RouteDetailCard";
import PwaInstallControl from "./PwaInstallControl";
import LiveVisitorBadge from "./LiveVisitorBadge";
import SaweriaSupportToast from "./SaweriaSupportToast";
const WELCOME_GUIDE_STORAGE_KEY = "jabotran_welcome_guide_seen_v34";
const WelcomeGuideModal = dynamic(() => import("./WelcomeGuideModal"), {
  ssr: false,
});
import {
  getResolvedGtfsStops,
  GtfsNetworkData,
  GtfsRouteItem,
  loadGtfsNetwork,
} from "@/lib/gtfsFeeders";
import {
  LiveReportItem,
  matchLiveReportsToRoute,
} from "@/lib/liveReportMatcher";
import {
  DESTINATION_CATEGORY_LABELS,
  DestinationCategory,
  POPULAR_DESTINATIONS,
  destinationToLocationPoint,
} from "@/lib/popularDestinations";
import { getParkAndRideInfo } from "@/lib/parkAndRide";
import { APP_VERSION, APP_VERSION_SHORT } from "@/lib/appVersion";
import { getNextDeparturesForStation } from "@/lib/departureBoard";

const LiveTripNavigator = dynamic(() => import("./LiveTripNavigator"), {
  ssr: false,
});

const MeetInMiddlePanel = dynamic(() => import("./MeetInMiddlePanel"), {
  ssr: false,
  loading: () => (
    <div className="rounded-xl bg-white border border-zinc-200 p-4 text-center text-xs text-zinc-500">
      Memuat kalkulator titik temu...
    </div>
  ),
});

const NearbyStopsPanel = dynamic(() => import("./NearbyStopsPanel"), {
  ssr: false,
  loading: () => (
    <div className="rounded-xl bg-white border border-zinc-200 p-4 text-center text-xs text-zinc-500">
      Memuat daftar stasiun &amp; halte sekitar...
    </div>
  ),
});

const TransitMap = dynamic(() => import("./TransitMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#F6F5F1] text-zinc-500 text-sm">
      Memuat peta jaringan Jabodetabek...
    </div>
  ),
});

const SchematicRailMap = dynamic(() => import("./SchematicRailMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#FAF9F7] text-zinc-500 text-sm">
      Memuat diagram skematik rel...
    </div>
  ),
});

import type { LiveSubTab } from "./LiveDashboardPanel";

const LiveDashboardPanel = dynamic(() => import("./LiveDashboardPanel"), {
  ssr: false,
  loading: () => (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 text-xs text-zinc-500">
      Memuat pusat informasi live Jabodetabek...
    </div>
  ),
});

const GtfsLinesExplorer = dynamic(() => import("./GtfsLinesExplorer"), {
  ssr: false,
  loading: () => (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 text-xs text-zinc-500">
      Memuat direktori 241 rute GTFS Transjakarta...
    </div>
  ),
});

type SidebarTab = "route" | "lines" | "live" | "info";
type MobileSheetState = "peek" | "half" | "full";

const POPULAR_TRIPS: Array<{
  fromName: string;
  toName: string;
  from: string;
  to: string;
  hint: string;
  isNew?: boolean;
}> = [
  {
    fromName: "Kelapa Gading",
    toName: "Manggarai",
    from: "lrtjkt-boulevard-utara",
    to: "krl-manggarai",
    hint: "LRT Jakarta Fase 1B (Baru)",
    isNew: true,
  },
  {
    fromName: "PIK 2",
    toName: "Blok M",
    from: "tjabo-pik2",
    to: "mrt-blok-m",
    hint: "Transjabodetabek T31",
    isNew: true,
  },
  {
    fromName: "Bogor",
    toName: "Bandara Soetta",
    from: "krl-bogor",
    to: "kab-soetta",
    hint: "KRL + KA Bandara",
  },
  {
    fromName: "Jatake BSD",
    toName: "SCBD",
    from: "krl-jatake",
    to: "mrt-istora",
    hint: "Stasiun Baru + Skywalk",
    isNew: true,
  },
  {
    fromName: "Bekasi Barat",
    toName: "Sudirman",
    from: "lrtjbd-bekasi-barat",
    to: "mrt-dukuh-atas",
    hint: "LRT Jabodebek + JPM",
  },
  {
    fromName: "UI Depok",
    toName: "Whoosh Halim",
    from: "krl-ui",
    to: "lrtjbd-halim",
    hint: "KRL + LRT via Cawang",
  },
];

const GITHUB_PROFILE_URL = "https://github.com/mosyahi";
const GITHUB_REPO_URL = "https://github.com/mosyahi/jabotransit";
const GITHUB_DOCS_URL = "https://github.com/mosyahi/jabotransit#readme";
const SAWERIA_URL = "https://saweria.co/mosyahi";

function GitHubIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 0.297C5.37 0.297 0 5.67 0 12.297c0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.757-1.333-1.757-1.089-.745.083-.729.083-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297 24 5.67 18.627.297 12 .297z" />
    </svg>
  );
}

function WeatherIcon({
  code,
  className = "w-4 h-4",
}: {
  code: number;
  className?: string;
}) {
  if (code >= 95) return <CloudLightning className={className} />;
  if (code >= 51) return <CloudRain className={className} />;
  if (code >= 2) return <Cloud className={className} />;
  return <Sun className={className} />;
}

export default function JaboTransitApp() {
  const [activeTab, setActiveTab] = useState<SidebarTab>("route");
  const [mobileSheet, setMobileSheet] = useState<MobileSheetState>("peek");
  const [dragHeightPx, setDragHeightPx] = useState<number | null>(null);
  const dragStartRef = useRef<{
    startY: number;
    startHeight: number;
    startTime: number;
  } | null>(null);
  const sheetRef = useRef<HTMLElement | null>(null);

  const [visibleModes, setVisibleModes] = useState<TransitMode[]>([
    ...MODE_ORDER,
  ]);
  const [destFilterCat, setDestFilterCat] = useState<
    "semua" | DestinationCategory
  >("semua");
  const sidebarScrollRef = useRef<HTMLDivElement | null>(null);
  const [mapViewMode, setMapViewMode] = useState<"geo" | "schematic">("geo");
  const [hasOpenedSchematic, setHasOpenedSchematic] = useState(false);
  const [hasSelectedVehicle, setHasSelectedVehicle] = useState(false);
  const [hasMapOverlay, setHasMapOverlay] = useState(false);
  const [openAnalysisNonce, setOpenAnalysisNonce] = useState(0);
  const [openLayersNonce, setOpenLayersNonce] = useState(0);
  const [clearOverlaysNonce, setClearOverlaysNonce] = useState(0);
  const [clearVehicleNonce, setClearVehicleNonce] = useState(0);
  const [showRouteOptions, setShowRouteOptions] = useState(false);
  const [stationDragY, setStationDragY] = useState(0);
  const stationDragRef = useRef<{ startY: number; startTime: number } | null>(
    null
  );
  const [waypoints, setWaypoints] = useState<Array<LocationPoint | null>>([
    null,
    null,
  ]);
  const originPoint = waypoints[0] ?? null;
  const destPoint = waypoints[waypoints.length - 1] ?? null;
  const viaPoints = useMemo(
    () =>
      waypoints
        .slice(1, -1)
        .filter((pt): pt is LocationPoint => pt !== null),
    [waypoints]
  );

  const setOriginPoint = useCallback((pt: LocationPoint | null) => {
    setWaypoints((prev) => [pt, ...prev.slice(1)]);
  }, []);

  const setDestPoint = useCallback((pt: LocationPoint | null) => {
    setWaypoints((prev) => [...prev.slice(0, -1), pt]);
  }, []);

  const setWaypointAt = useCallback((idx: number, pt: LocationPoint | null) => {
    setWaypoints((prev) => prev.map((item, i) => (i === idx ? pt : item)));
  }, []);

  const addWaypoint = useCallback(() => {
    setWaypoints((prev) => {
      if (prev.length >= 5) return prev;
      return [...prev, null];
    });
    setSelectedRouteIndex(0);
  }, []);

  const removeWaypoint = useCallback((idx: number) => {
    setWaypoints((prev) => {
      if (prev.length <= 2) return prev;
      return prev.filter((_, i) => i !== idx);
    });
    setSelectedRouteIndex(0);
  }, []);

  const [priority, setPriority] = useState<RoutePriority>("fastest");
  const [preferCovered, setPreferCovered] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);

  const [userGps, setUserGps] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [gpsLoadingTarget, setGpsLoadingTarget] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [mapPickTarget, setMapPickTarget] = useState<number | null>(null);

  // Live clock + custom departure time planning (AMARI night / morning promo)
  const [now, setNow] = useState<Date | null>(null);
  const [timeMode, setTimeMode] = useState<"now" | "custom">("now");
  const [customTimeStr, setCustomTimeStr] = useState<string>("06:00");
  const [liveStatus, setLiveStatus] = useState<LiveStatusPayload | null>(null);
  const [liveReports, setLiveReports] = useState<LiveReportItem[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);

  // Saved routine places (Rumah / Kantor / Kampus) & recent route history
  const [savedPlaces, setSavedPlaces] = useState<
    Partial<Record<"home" | "work" | "campus", LocationPoint>>
  >({});
  const [savingSlot, setSavingSlot] = useState<
    "home" | "work" | "campus" | null
  >(null);
  const [recentTrips, setRecentTrips] = useState<RecentTrip[]>([]);
  const [favoriteTrips, setFavoriteTrips] = useState<RecentTrip[]>([]);
  const [showWelcomeGuide, setShowWelcomeGuide] = useState(false);
  const hasHydratedRef = useRef(false);

  // Show comprehensive Quick Guide once for first-time visitors (skip if opened from a shared route link)
  useEffect(() => {
    try {
      const seen = window.localStorage.getItem(WELCOME_GUIDE_STORAGE_KEY);
      const params = new URLSearchParams(window.location.search);
      const isDeepLink =
        params.has("from") || params.has("to") || params.has("station");
      if (!seen && !isDeepLink) {
        const timer = window.setTimeout(() => setShowWelcomeGuide(true), 550);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // ignore storage restriction
    }
  }, []);

  const handleCloseWelcomeGuide = useCallback(() => {
    setShowWelcomeGuide(false);
    try {
      window.localStorage.setItem(WELCOME_GUIDE_STORAGE_KEY, "1");
    } catch {
      // ignore storage restriction
    }
  }, []);

  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [lineModeFilter, setLineModeFilter] = useState<TransitMode | "all">(
    "all"
  );
  const [linesCatalogTab, setLinesCatalogTab] = useState<
    "core" | "gtfs" | "nearby"
  >("core");
  const [routeToolMode, setRouteToolMode] = useState<"planner" | "meet">(
    "planner"
  );
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({
    lat: -6.2088,
    lng: 106.8456,
  });
  const [gtfsNetwork, setGtfsNetwork] = useState<GtfsNetworkData | null>(null);
  const [gtfsLoading, setGtfsLoading] = useState(false);
  const [selectedGtfsRoute, setSelectedGtfsRoute] =
    useState<GtfsRouteItem | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(
    null
  );
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    ts: number;
  } | null>(null);

  // Pick the nearest of our 14 Jabodetabek+ weather stations to the user's GPS or active map viewport!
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
    setNow(new Date());
    fetchLiveStatus();
    const clockTimer = setInterval(() => setNow(new Date()), 60_000);
    const liveTimer = setInterval(fetchLiveStatus, 300_000);

    // Load persisted local data (saved places, recent trips) with strict shape validation
    const isValidPoint = (p: unknown): p is LocationPoint => {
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
    };

    try {
      const savedPl = localStorage.getItem("jabotran_saved_places_v1");
      if (savedPl) {
        const parsedPl = JSON.parse(savedPl);
        if (parsedPl && typeof parsedPl === "object") {
          const cleanPl: Partial<
            Record<"home" | "work" | "campus", LocationPoint>
          > = {};
          (["home", "work", "campus"] as const).forEach((slot) => {
            if (isValidPoint(parsedPl[slot])) cleanPl[slot] = parsedPl[slot];
          });
          setSavedPlaces(cleanPl);
        }
      }
      const savedRec = localStorage.getItem("jabotran_recent_trips_v1");
      if (savedRec) {
        const parsedRec = JSON.parse(savedRec);
        if (Array.isArray(parsedRec)) {
          const cleanRec = parsedRec
            .filter(
              (item): item is RecentTrip =>
                Boolean(item) &&
                typeof item.id === "string" &&
                isValidPoint(item.origin) &&
                isValidPoint(item.dest)
            )
            .map((item) => ({
              ...item,
              via: Array.isArray(item.via)
                ? item.via.filter(isValidPoint)
                : undefined,
            }))
            .slice(0, 5);
          setRecentTrips(cleanRec);
        }
      }
      const savedFav = localStorage.getItem("jabotran_favorite_trips_v1");
      if (savedFav) {
        const parsedFav = JSON.parse(savedFav);
        if (Array.isArray(parsedFav)) {
          const cleanFav = parsedFav
            .filter(
              (item): item is RecentTrip =>
                Boolean(item) &&
                typeof item.id === "string" &&
                isValidPoint(item.origin) &&
                isValidPoint(item.dest)
            )
            .map((item) => ({
              ...item,
              via: Array.isArray(item.via)
                ? item.via.filter(isValidPoint)
                : undefined,
            }))
            .slice(0, 8);
          setFavoriteTrips(cleanFav);
        }
      }
    } catch {
      // ignore storage errors
    }

    // Hydrate shareable deep-link URL query parameters (?from=...&to=...&p=...&time=...)
    try {
      const params = new URLSearchParams(window.location.search);
      const parseCoordPoint = (
        stationParam: string | null,
        latParam: string | null,
        lngParam: string | null,
        nameParam: string | null
      ): LocationPoint | null => {
        if (stationParam && STATION_MAP[stationParam]) {
          return stationToLocationPoint(stationParam);
        }
        if (latParam !== null && lngParam !== null) {
          const lat = Number(latParam);
          const lng = Number(lngParam);
          if (
            Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            lat >= -11 &&
            lat <= 6 &&
            lng >= 95 &&
            lng <= 141
          ) {
            return {
              kind: "custom",
              name: (nameParam || "Titik Peta").slice(0, 80),
              subtitle: "Jabodetabek",
              lat,
              lng,
            };
          }
        }
        return null;
      };

      const urlOrigin = parseCoordPoint(
        params.get("from"),
        params.get("fromLat"),
        params.get("fromLng"),
        params.get("fromName")
      );
      const urlDest = parseCoordPoint(
        params.get("to"),
        params.get("toLat"),
        params.get("toLng"),
        params.get("toName")
      );

      // Parse optional multi-stop ?via=s:id|g:lat,lng,name
      const parsedVia: LocationPoint[] = [];
      const viaRaw = params.get("via");
      if (viaRaw) {
        viaRaw
          .split("|")
          .slice(0, 3)
          .forEach((token) => {
            if (token.startsWith("s:")) {
              const st = stationToLocationPoint(token.slice(2));
              if (st) parsedVia.push(st);
            } else if (token.startsWith("g:")) {
              const parts = token.slice(2).split(",");
              if (parts.length >= 2) {
                const lat = Number(parts[0]);
                const lng = Number(parts[1]);
                if (
                  Number.isFinite(lat) &&
                  Number.isFinite(lng) &&
                  lat >= -11 &&
                  lat <= 6 &&
                  lng >= 95 &&
                  lng <= 141
                ) {
                  let label = "Titik Singgah";
                  try {
                    if (parts[2]) {
                      label = decodeURIComponent(parts.slice(2).join(",")).slice(
                        0,
                        80
                      );
                    }
                  } catch {
                    // keep fallback
                  }
                  parsedVia.push({
                    kind: "custom",
                    name: label,
                    subtitle: "Jabodetabek",
                    lat,
                    lng,
                  });
                }
              }
            }
          });
      }

      if (urlOrigin || urlDest || parsedVia.length > 0) {
        setWaypoints((prev) => [
          urlOrigin ?? prev[0],
          ...parsedVia,
          urlDest ?? prev[prev.length - 1],
        ]);
      }

      const urlP = params.get("p");
      if (
        urlP === "fastest" ||
        urlP === "cheapest" ||
        urlP === "least_transfers"
      ) {
        setPriority(urlP);
      }

      const urlTime = params.get("time");
      if (urlTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(urlTime)) {
        setTimeMode("custom");
        setCustomTimeStr(urlTime);
      }
    } catch {
      // ignore malformed URL params
    }

    hasHydratedRef.current = true;

    return () => {
      clearInterval(clockTimer);
      clearInterval(liveTimer);
    };
  }, [fetchLiveStatus]);

  // Smart on-demand + idle lazy-load of 241 official Transjakarta & Mikrotrans GTFS routes (155 KB gzipped)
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
      const idleId = win.requestIdleCallback(() => ensureGtfsLoaded(), {
        timeout: 2500,
      });
      return () => win.cancelIdleCallback?.(idleId);
    }
    const timer = setTimeout(() => ensureGtfsLoaded(), 2200);
    return () => clearTimeout(timer);
  }, [linesCatalogTab, hasOffStationWaypoint, ensureGtfsLoaded]);

  const effectiveDepartureDate = useMemo<Date | null>(() => {
    if (timeMode === "custom" && /^([01]\d|2[0-3]):[0-5]\d$/.test(customTimeStr)) {
      const [hh, mm] = customTimeStr.split(":").map(Number);
      const d = new Date(2026, 0, 1, hh, mm, 0, 0);
      return d;
    }
    return now;
  }, [timeMode, customTimeStr, now]);

  const hasEmptyWaypoint = useMemo(
    () => waypoints.some((pt) => pt === null),
    [waypoints]
  );

  const routes = useMemo(() => {
    if (hasEmptyWaypoint) return [];
    const filled = waypoints.filter((pt): pt is LocationPoint => pt !== null);
    if (filled.length < 2) return [];
    return findMultiStopTransitRoutes(
      filled,
      visibleModes,
      priority,
      effectiveDepartureDate,
      true,
      gtfsNetwork,
      preferCovered
    );
  }, [
    waypoints,
    hasEmptyWaypoint,
    visibleModes,
    priority,
    effectiveDepartureDate,
    gtfsNetwork,
    preferCovered,
  ]);

  const nowMs = now ? now.getTime() : null;

  // Match fresh live community reports against each route option (client-only after mount -> 0 hydration mismatch)
  const routeLiveAlerts = useMemo(() => {
    if (nowMs === null || liveReports.length === 0) {
      return routes.map(() => []);
    }
    return routes.map((route) =>
      matchLiveReportsToRoute(route, liveReports, nowMs)
    );
  }, [routes, liveReports, nowMs]);

  const [liveSubTabReq, setLiveSubTabReq] = useState<{
    tab: LiveSubTab;
    openForm?: boolean;
    nonce: number;
  } | null>(null);

  const handleOpenLiveReports = useCallback(() => {
    setActiveTab("live");
    setLiveSubTabReq({ tab: "laporan", openForm: false, nonce: Date.now() });
    setMobileSheet("half");
  }, []);

  const selectedGtfsOverlay = useMemo(() => {
    if (activeTab !== "lines" || !selectedGtfsRoute || !gtfsNetwork) {
      return null;
    }
    return {
      route: selectedGtfsRoute,
      stops: getResolvedGtfsStops(gtfsNetwork, selectedGtfsRoute),
    };
  }, [activeTab, selectedGtfsRoute, gtfsNetwork]);

  // Auto-save valid route searches to recent history (skip default initial trip)
  useEffect(() => {
    if (!hasHydratedRef.current || hasEmptyWaypoint || !originPoint || !destPoint) {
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
  }, [originPoint, destPoint, viaPoints, hasEmptyWaypoint]);

  const savePlaceToSlot = (
    slot: "home" | "work" | "campus",
    point: LocationPoint | null
  ) => {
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
  };

  const removeSavedSlot = (slot: "home" | "work" | "campus") => {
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
  };

  const clearRecentTrips = () => {
    setRecentTrips([]);
    try {
      localStorage.removeItem("jabotran_recent_trips_v1");
    } catch {
      // ignore
    }
  };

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

  const removeFavoriteTrip = (id: string) => {
    setFavoriteTrips((prev) => {
      const next = prev.filter((f) => f.id !== id);
      try {
        localStorage.setItem("jabotran_favorite_trips_v1", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const activeRoute =
    activeTab === "route" && routes.length > 0
      ? routes[Math.min(selectedRouteIndex, routes.length - 1)]
      : null;

  const nearestFromGps = useMemo(() => {
    if (!userGps) return [];
    return findNearestStations(userGps.lat, userGps.lng, visibleModes, 4);
  }, [userGps, visibleModes]);

  const toggleMode = (mode: TransitMode) => {
    setVisibleModes((prev) => {
      if (prev.includes(mode)) {
        if (prev.length === 1) return prev;
        return prev.filter((m) => m !== mode);
      }
      return [...prev, mode];
    });
  };

  const handleSwap = useCallback(() => {
    setWaypoints((prev) => [...prev].reverse());
    setSelectedRouteIndex(0);
  }, []);

  const handleRequestGps = useCallback(
    (targetIdx: number) => {
      setGpsError(null);
      if (!navigator.geolocation) {
        setGpsError(
          "Browser tidak mendukung GPS. Gunakan tombol Pilih di Peta atau ketik alamat."
        );
        return;
      }
      setGpsLoadingTarget(targetIdx);
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setUserGps({ lat, lng });

          let name = "Lokasi Saya (GPS)";
          let subtitle = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
          try {
            const res = await fetch(`/api/geocode?lat=${lat}&lng=${lng}`);
            if (res.ok) {
              const data = await res.json();
              if (data.name) name = `Lokasi Saya (${data.name})`;
              if (data.subtitle) subtitle = data.subtitle;
            }
          } catch {
            // fallback name
          }

          const point: LocationPoint = {
            kind: "gps",
            name,
            subtitle,
            lat,
            lng,
          };
          setWaypointAt(targetIdx, point);
          setSelectedRouteIndex(0);
          setFocusTarget({ lat, lng, zoom: 13.8, ts: Date.now() });
          setGpsLoadingTarget(null);
        },
        () => {
          setGpsError(
            "Izin lokasi ditolak atau GPS tidak tersedia. Anda tetap bisa ketik alamat bebas atau klik Pilih di Peta."
          );
          setGpsLoadingTarget(null);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    },
    [setWaypointAt]
  );

  const handlePickMapPoint = useCallback(
    async (lat: number, lng: number) => {
      const targetIdx = mapPickTarget;
      setMapPickTarget(null);
      if (targetIdx === null) return;

      let name = `Titik Peta (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
      let subtitle = "Jabodetabek";
      try {
        const res = await fetch(`/api/geocode?lat=${lat}&lng=${lng}`);
        if (res.ok) {
          const data = await res.json();
          if (data.name) name = data.name;
          if (data.subtitle) subtitle = data.subtitle;
        }
      } catch {
        // keep coordinate label
      }

      const point: LocationPoint = {
        kind: "custom",
        name,
        subtitle,
        lat,
        lng,
      };
      setWaypointAt(targetIdx, point);
      setSelectedRouteIndex(0);
      setActiveTab("route");
      setMobileSheet("half");
    },
    [mapPickTarget, setWaypointAt]
  );

  const handleFocusStation = useCallback((stationId: string, openCard = true) => {
    const st = STATION_MAP[stationId];
    if (!st) return;
    if (openCard) setSelectedStationId(stationId);
    setFocusTarget({ lat: st.lat, lng: st.lng, zoom: 14.2, ts: Date.now() });
    setMobileSheet("peek");
  }, []);

  const handleSelectStationFromMap = useCallback((id: string) => {
    setClearVehicleNonce((n) => n + 1);
    setSelectedStationId(id);
    setMobileSheet("peek");
  }, []);

  const handleVehicleSelectChange = useCallback((hasVehicle: boolean) => {
    setHasSelectedVehicle(hasVehicle);
    if (hasVehicle) {
      setSelectedStationId(null);
      setIsNavigating(false);
    }
  }, []);

  const handleOverlayStateChange = useCallback((hasOverlay: boolean) => {
    setHasMapOverlay(hasOverlay);
    if (hasOverlay) {
      setSelectedStationId(null);
      setIsNavigating(false);
      setMobileSheet("peek");
    }
  }, []);

  const handleResetModes = useCallback(() => {
    setVisibleModes([...MODE_ORDER]);
  }, []);

  const handleMobileGpsFocus = useCallback(() => {
    handleRequestGps(0);
  }, [handleRequestGps]);

  const handleSelectLineFromMap = useCallback((lineId: string) => {
    setSelectedLineId(lineId);
    setActiveTab("lines");
    setLineModeFilter("all");
    setMobileSheet("half");
  }, []);

  const handleCancelMapPick = useCallback(() => setMapPickTarget(null), []);
  const handleSwitchToGeoMap = useCallback(() => setMapViewMode("geo"), []);

  const handleStartNavigation = useCallback(() => {
    setSelectedStationId(null);
    setIsNavigating(true);
    setMobileSheet("peek");
  }, []);

  const handleCloseNavigation = useCallback(() => {
    setIsNavigating(false);
  }, []);

  const handleSwitchToSchematic = useCallback(() => {
    setMapPickTarget(null);
    setHasOpenedSchematic(true);
    setMapViewMode("schematic");
  }, []);

  const handlePresetTrip = (from: string, to: string) => {
    setVisibleModes([...MODE_ORDER]);
    setWaypoints([stationToLocationPoint(from), stationToLocationPoint(to)]);
    setSelectedRouteIndex(0);
    setSelectedLineId(null);
    setActiveTab("route");
  };

  const mapPickLabel = useMemo(() => {
    if (mapPickTarget === null) return null;
    const badge = WAYPOINT_BADGES[mapPickTarget] ?? String(mapPickTarget + 1);
    if (mapPickTarget === 0) return `Asal (${badge})`;
    if (mapPickTarget === waypoints.length - 1) return `Tujuan (${badge})`;
    return `Singgah (${badge})`;
  }, [mapPickTarget, waypoints.length]);

  const selectedStation = selectedStationId
    ? STATION_MAP[selectedStationId] ?? null
    : null;
  const selectedStationLines = useMemo(
    () => (selectedStationId ? getLinesForStation(selectedStationId) : []),
    [selectedStationId]
  );
  const selectedStationTransfers = useMemo(
    () => (selectedStationId ? getTransfersForStation(selectedStationId) : []),
    [selectedStationId]
  );
  const selectedStationParking = useMemo(
    () => getParkAndRideInfo(selectedStationId),
    [selectedStationId]
  );
  const selectedStationDepartures = useMemo(
    () =>
      selectedStationId && now
        ? getNextDeparturesForStation(selectedStationId, now, 6)
        : [],
    [selectedStationId, now]
  );

  const filteredLines = useMemo(() => {
    if (lineModeFilter === "all") return TRANSIT_LINES;
    return TRANSIT_LINES.filter((l) => l.mode === lineModeFilter);
  }, [lineModeFilter]);

  const majorHubs = useMemo(() => {
    const seen = new Set<string>();
    return STATIONS.filter((s) => {
      if (!s.isHub || !s.hubName) return false;
      if (seen.has(s.hubName)) return false;
      seen.add(s.hubName);
      return true;
    });
  }, []);

  const mobileSheetHeightClass =
    mobileSheet === "peek"
      ? "h-auto"
      : mobileSheet === "half"
      ? "h-[52dvh]"
      : "h-[84dvh]";

  const handleSheetPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (typeof window === "undefined" || window.innerWidth >= 768) return;
    // Ignore drags starting on direct action buttons
    if ((e.target as HTMLElement).closest("button")) return;
    const rect = sheetRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      startY: e.clientY,
      startHeight: rect.height,
      startTime: Date.now(),
    };
    setDragHeightPx(rect.height);
  };

  const handleSheetPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const deltaY = dragStartRef.current.startY - e.clientY;
    const maxH = Math.round(window.innerHeight * 0.86);
    const nextH = Math.max(52, Math.min(maxH, dragStartRef.current.startHeight + deltaY));
    setDragHeightPx(nextH);
  };

  const handleSheetPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const { startY, startTime } = dragStartRef.current;
    const deltaY = e.clientY - startY; // positive = dragged downward
    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = deltaY / elapsed; // px per ms
    const finalH = dragHeightPx ?? dragStartRef.current.startHeight;
    const vh = window.innerHeight;

    dragStartRef.current = null;
    setDragHeightPx(null);

    // Quick flick down -> collapse directly
    if (velocity > 0.45 || deltaY > 140) {
      if (mobileSheet === "full" && deltaY < 260 && velocity < 0.85) {
        setMobileSheet("half");
      } else {
        setMobileSheet("peek");
      }
      return;
    }

    // Quick flick up -> expand
    if (velocity < -0.45 || deltaY < -140) {
      if (mobileSheet === "peek" && deltaY > -260 && velocity > -0.85) {
        setMobileSheet("half");
      } else {
        setMobileSheet("full");
      }
      return;
    }

    // Otherwise snap to nearest detent
    if (finalH < vh * 0.24) {
      setMobileSheet("peek");
    } else if (finalH < vh * 0.68) {
      setMobileSheet("half");
    } else {
      setMobileSheet("full");
    }
  };

  return (
    <div className="relative flex flex-col md:flex-row h-screen supports-[height:100dvh]:h-[100dvh] w-screen overflow-hidden bg-[#F6F5F1]">
      {/* Desktop Left Sidebar / Mobile Swipeable Bottom Sheet (Mutual Exclusion: hides when Station/Vehicle/Analisis/Layer is active) */}
      <aside
        ref={sheetRef}
        style={
          dragHeightPx !== null ? { height: `${dragHeightPx}px` } : undefined
        }
        className={`${
          selectedStation || isNavigating || hasSelectedVehicle || hasMapOverlay
            ? "hidden md:flex"
            : "flex"
        } fixed md:static bottom-[56px] md:bottom-0 left-0 right-0 z-40 md:w-[360px] lg:w-[410px] md:h-full ${
          dragHeightPx === null ? mobileSheetHeightClass : ""
        } md:max-h-none bg-white border-t md:border-t-0 md:border-r border-zinc-200 rounded-t-3xl md:rounded-none flex-col shadow-2xl md:shadow-none ${
          dragHeightPx === null ? "transition-[height] duration-300 ease-out" : ""
        }`}
      >
        {/* Mobile Swipeable Handle Bar: compact quick-shortcuts strip when peeked, clean bar when open */}
        <div
          onPointerDown={handleSheetPointerDown}
          onPointerMove={handleSheetPointerMove}
          onPointerUp={handleSheetPointerUp}
          onPointerCancel={handleSheetPointerUp}
          className="md:hidden w-full pt-2 pb-2.5 px-3.5 flex flex-col items-center justify-center shrink-0 border-b border-zinc-100 select-none touch-none cursor-grab active:cursor-grabbing"
        >
          <span className="w-10 h-1 rounded-full bg-zinc-300 mb-2" />
          {mobileSheet === "peek" ? (
            <div className="w-full space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-extrabold text-zinc-900">
                  Tujuan Cepat (1-Klik)
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <LiveVisitorBadge compact />
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("route");
                      setMobileSheet("half");
                    }}
                    className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-zinc-900 text-white text-[10.5px] font-bold"
                  >
                    <ChevronUp className="w-3 h-3" />
                    Rute
                  </button>
                </div>
              </div>
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {savedPlaces.home && (
                  <button
                    type="button"
                    onClick={() => {
                      setDestPoint(savedPlaces.home!);
                      setActiveTab("route");
                      setSelectedRouteIndex(0);
                      setMobileSheet("half");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-900 text-white text-[11px] font-bold shrink-0"
                  >
                    <Home className="w-3 h-3" />
                    Rumah
                  </button>
                )}
                {savedPlaces.work && (
                  <button
                    type="button"
                    onClick={() => {
                      setDestPoint(savedPlaces.work!);
                      setActiveTab("route");
                      setSelectedRouteIndex(0);
                      setMobileSheet("half");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-100 text-zinc-800 text-[11px] font-bold shrink-0"
                  >
                    <Briefcase className="w-3 h-3" />
                    Kantor
                  </button>
                )}
                {POPULAR_DESTINATIONS.slice(0, 5).map((dest) => (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => {
                      const pt = destinationToLocationPoint(dest);
                      setDestPoint(pt);
                      setActiveTab("route");
                      setSelectedRouteIndex(0);
                      setMobileSheet("half");
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F6F5F1] border border-zinc-200 text-zinc-800 text-[11px] font-bold shrink-0 active:scale-95 transition"
                  >
                    <MapPin className="w-3 h-3 text-red-600 shrink-0" />
                    <span>{dest.name.split(" / ")[0]}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="w-full flex items-center justify-between gap-2 text-[11px] font-bold text-zinc-800">
              <button
                type="button"
                onClick={() => setMobileSheet("peek")}
                className="inline-flex items-center gap-1.5 min-w-0 text-left"
              >
                <TrainFront className="w-3.5 h-3.5 text-zinc-900 shrink-0" />
                <span className="truncate">
                  {activeTab === "route"
                    ? "Cari Rute Multimoda"
                    : activeTab === "lines"
                    ? `Jalur & Stasiun (${TRANSIT_LINES.length})`
                    : activeTab === "live"
                    ? "Info Live & Cuaca"
                    : `Tarif & Hub · ${APP_VERSION_SHORT}`}
                </span>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                {mobileSheet !== "full" && (
                  <button
                    type="button"
                    onClick={() => setMobileSheet("full")}
                    className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-[#F6F5F1] border border-zinc-200 text-zinc-700 text-[10.5px] font-bold"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                    Penuh
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMobileSheet("peek")}
                  className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-[10.5px] font-bold"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                  Peta
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Desktop Brand Header */}
        <header className="hidden md:flex px-3.5 py-3 bg-white border-b border-zinc-200 items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-zinc-900 flex items-center justify-center text-white shrink-0">
              <TrainFront className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-[14.5px] font-extrabold tracking-tight text-zinc-900 leading-none truncate">
                  JaboTransit
                </h1>
                <Link
                  href="/bantuan"
                  title={`JaboTransit v${APP_VERSION} — Lihat panduan & riwayat pembaruan`}
                  className="text-[9.5px] font-extrabold tracking-wide px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 shrink-0 transition"
                >
                  {APP_VERSION_SHORT}
                </Link>
              </div>
              <p className="text-[10.5px] text-zinc-500 mt-0.5 whitespace-nowrap truncate">
                8 Moda · {STATIONS.length} Stasiun · {TRANSIT_LINES.length} Koridor
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {liveStatus && (
              <button
                type="button"
                onClick={() => setActiveTab("live")}
                className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-[11px] font-bold text-zinc-800 whitespace-nowrap shrink-0 transition"
                title="Lihat Info Live & Cuaca"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                <span className="tabular-nums">{liveStatus.wibTime}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowWelcomeGuide(true)}
              title="Buka Panduan Cepat Fitur JaboTransit"
              className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-zinc-800 shrink-0 transition"
              aria-label="Panduan Cepat JaboTransit"
            >
              <BookOpen className="w-4 h-4" />
            </button>
            <Link
              href="/bantuan"
              title="Panduan, FAQ, Papan Saran & Keluhan"
              className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-zinc-800 shrink-0 transition"
              aria-label="Pusat Bantuan & Saran"
            >
              <HelpCircle className="w-4 h-4" />
            </Link>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="Repositori & Dokumentasi GitHub JaboTransit"
              className="inline-flex items-center justify-center p-1.5 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-zinc-800 shrink-0 transition"
              aria-label="GitHub JaboTransit"
            >
              <GitHubIcon className="w-4 h-4" />
            </a>
          </div>
        </header>

        {/* Desktop 4-Tab Navigation */}
        <nav className="hidden md:grid grid-cols-4 bg-[#F6F5F1] border-b border-zinc-200 px-2.5 pt-2 gap-1 shrink-0">
          {(
            [
              { id: "route", label: "Rute", icon: RouteIcon },
              { id: "lines", label: "Jalur", icon: MapIcon },
              { id: "live", label: "Info Live", icon: Radio },
              { id: "info", label: "Tarif & Hub", icon: Info },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  if (id !== "lines") setSelectedLineId(null);
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold border-b-2 transition ${
                  active
                    ? "border-zinc-900 text-zinc-900 bg-white rounded-t-lg"
                    : "border-transparent text-zinc-500 hover:text-zinc-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Scrollable Content Area (hidden in mobile peek state so no half-cut content shows) */}
        <div
          ref={sidebarScrollRef}
          className={`${
            mobileSheet === "peek" ? "hidden md:block" : "block"
          } flex-1 overflow-y-auto p-3.5 md:p-4 space-y-3.5 bg-[#FAF9F7]`}
        >
          {/* ==================== TAB 1: FLEXIBLE ROUTE PLANNER ==================== */}
          {activeTab === "route" && (
            <>
              {/* PWA Install Prompt & Offline Underground Banner (hidden when online & not promptable) */}
              <PwaInstallControl onSwitchToSchematic={handleSwitchToSchematic} />

              {/* Live Service Status & Online Visitors Mini-Banner */}
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white border border-zinc-200 text-[11px]">
                <button
                  type="button"
                  onClick={() => setActiveTab("live")}
                  className="flex items-center gap-1.5 min-w-0 text-left hover:text-zinc-950 transition"
                  title="Lihat Info Live, Cuaca & Rekap Pengunjung"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
                  <span className="font-bold text-zinc-900 truncate">
                    {liveStatus ? liveStatus.servicePeriodLabel : "Operasional Aktif"}
                  </span>
                  {activeLocalWeather && (
                    <span
                      className="hidden sm:inline-flex items-center gap-1 text-zinc-500 shrink-0"
                      title={`${activeLocalWeather.city}: ${activeLocalWeather.conditionLabel}`}
                    >
                      <WeatherIcon
                        code={activeLocalWeather.weatherCode}
                        className="w-3.5 h-3.5"
                      />
                      {activeLocalWeather.tempC}°C
                    </span>
                  )}
                </button>
                <div className="shrink-0">
                  <LiveVisitorBadge compact />
                </div>
              </div>

              {/* Compact Sub-Mode Switcher: Cari Rute vs Titik Tengah Bertemu */}
              <div className="grid grid-cols-2 gap-1 bg-white border border-zinc-200 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => setRouteToolMode("planner")}
                  className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition ${
                    routeToolMode === "planner"
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  <RouteIcon className="w-3.5 h-3.5" />
                  <span>Cari Rute</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRouteToolMode("meet")}
                  className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition ${
                    routeToolMode === "meet"
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Titik Temu</span>
                </button>
              </div>

              {routeToolMode === "meet" ? (
                <MeetInMiddlePanel
                  departureTime={effectiveDepartureDate}
                  onFocusStation={(id) => handleFocusStation(id, true)}
                  onApplyRoute={(origin, destStationId) => {
                    const destPt = stationToLocationPoint(destStationId);
                    if (destPt) {
                      setWaypoints([origin, destPt]);
                      setSelectedRouteIndex(0);
                      setRouteToolMode("planner");
                      sidebarScrollRef.current?.scrollTo({
                        top: 0,
                        behavior: "smooth",
                      });
                    }
                  }}
                />
              ) : (
                <>
              {/* Flexible Multi-Stop Origin / Waypoints / Destination Card */}
              <div className="bg-white rounded-xl border border-zinc-200 p-3 space-y-2.5">
                <div className="flex items-start gap-2">
                  <div className="flex-1 space-y-2 min-w-0">
                    {waypoints.map((wp, idx) => {
                      const isFirst = idx === 0;
                      const isLast = idx === waypoints.length - 1;
                      const badge = WAYPOINT_BADGES[idx] ?? String(idx + 1);
                      const badgeColor = isFirst
                        ? "#15803D"
                        : isLast
                        ? "#B91C1C"
                        : "#0284C7";
                      const placeholder = isFirst
                        ? "Asal: stasiun, bus stop Non-BRT (7C), alamat..."
                        : isLast
                        ? "Tujuan: stasiun, bus stop Non-BRT, alamat..."
                        : `Singgah ${badge}: stasiun, bus stop, alamat...`;

                      return (
                        <div key={`wp-${idx}`} className="flex items-center gap-1.5">
                          <div className="flex-1 min-w-0">
                            <StationSearchInput
                              badgeText={badge}
                              badgeColor={badgeColor}
                              placeholder={placeholder}
                              value={wp}
                              onChange={(pt) => {
                                setWaypointAt(idx, pt);
                                setSelectedRouteIndex(0);
                              }}
                              onRequestGps={() => handleRequestGps(idx)}
                              onRequestMapPick={() => {
                                setMapViewMode("geo");
                                setMapPickTarget(idx);
                                setMobileSheet("peek");
                              }}
                              gpsLoading={gpsLoadingTarget === idx}
                              gtfsNetwork={gtfsNetwork}
                              onRequestGtfsLoad={ensureGtfsLoaded}
                            />
                          </div>
                          {waypoints.length > 2 && !isFirst && (
                            <button
                              type="button"
                              onClick={() => removeWaypoint(idx)}
                              title={`Hapus titik ${badge}`}
                              aria-label={`Hapus titik ${badge}`}
                              className="p-1.5 rounded-lg border border-zinc-200 bg-[#F6F5F1] hover:bg-red-50 hover:border-red-300 text-zinc-500 hover:text-red-700 transition shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={handleSwap}
                    title="Balik Urutan Rute"
                    className="p-2 mt-1 rounded-lg border border-zinc-200 bg-[#F6F5F1] hover:bg-zinc-200/70 text-zinc-700 transition shrink-0"
                  >
                    <ArrowUpDown className="w-4 h-4" />
                  </button>
                </div>

                {/* Quick Location, Map Pick, Multi-Stop & Progressive Disclosure Options Toggle */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleRequestGps(0)}
                    title="Gunakan lokasi GPS Anda saat ini sebagai titik berangkat (A)"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 hover:border-sky-600 font-bold text-sky-900 transition"
                  >
                    <LocateFixed className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                    <span>Lokasi Saya (A)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMapViewMode("geo");
                      setMapPickTarget(waypoints.length - 1);
                      setMobileSheet("peek");
                    }}
                    title="Klik langsung di peta untuk memilih titik tujuan"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 font-semibold text-zinc-700 hover:text-zinc-950 transition"
                  >
                    <MapPin className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span>Pilih di Peta</span>
                  </button>
                  {waypoints.length < 5 && (
                    <button
                      type="button"
                      onClick={addWaypoint}
                      title="Tambahkan titik singgah di tengah perjalanan"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 font-semibold text-zinc-700 hover:text-zinc-950 transition"
                    >
                      <Plus className="w-3 h-3 shrink-0" />
                      <span>
                        {WAYPOINT_BADGES[waypoints.length] ??
                          waypoints.length + 1}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowRouteOptions((v) => !v)}
                    aria-expanded={
                      showRouteOptions ||
                      Boolean(originPoint && destPoint) ||
                      timeMode === "custom" ||
                      preferCovered
                    }
                    className={`ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10.5px] font-bold transition ${
                      showRouteOptions ||
                      timeMode === "custom" ||
                      preferCovered ||
                      priority !== "fastest"
                        ? "bg-zinc-900 border-zinc-900 text-white"
                        : liveStatus?.rainWarning
                        ? "bg-amber-50 border-amber-300 text-amber-950"
                        : "bg-white border-zinc-200 text-zinc-600 hover:border-zinc-400 hover:text-zinc-900"
                    }`}
                    title="Atur jam berangkat, prioritas rute & jalur teduh"
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>
                      {priority === "cheapest"
                        ? "Termurah"
                        : priority === "least_transfers"
                        ? "Minim Transit"
                        : preferCovered
                        ? "Teduh"
                        : timeMode === "custom"
                        ? customTimeStr
                        : liveStatus?.rainWarning
                        ? "Opsi · Hujan"
                        : "Opsi"}
                    </span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform ${
                        showRouteOptions || Boolean(originPoint && destPoint)
                          ? "rotate-180"
                          : ""
                      }`}
                    />
                  </button>
                </div>

                {gpsError && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-2 text-[11px] text-amber-900 flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                    <span>{gpsError}</span>
                  </div>
                )}

                {/* Progressive Disclosure: Show Time, Priority & Covered options automatically when route is active OR user toggles Opsi */}
                {(showRouteOptions ||
                  Boolean(originPoint && destPoint) ||
                  timeMode === "custom" ||
                  preferCovered) && (
                  <>
                {/* Departure Time Planner (Now vs Scheduled / Morning Promo / AMARI Night) */}
                <div className="pt-2 border-t border-zinc-100 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center bg-[#F6F5F1] border border-zinc-200 rounded-lg p-0.5 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          setTimeMode("now");
                          setSelectedRouteIndex(0);
                        }}
                        className={`px-2 py-1 rounded-md transition ${
                          timeMode === "now"
                            ? "bg-white text-zinc-900 shadow-xs"
                            : "text-zinc-500 hover:text-zinc-800"
                        }`}
                      >
                        Berangkat Sekarang
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTimeMode("custom");
                          setSelectedRouteIndex(0);
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md transition ${
                          timeMode === "custom"
                            ? "bg-zinc-900 text-white"
                            : "text-zinc-500 hover:text-zinc-800"
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        Atur Jam
                      </button>
                    </div>

                    {timeMode === "custom" && (
                      <input
                        type="time"
                        value={customTimeStr}
                        onChange={(e) => {
                          setCustomTimeStr(e.target.value);
                          setSelectedRouteIndex(0);
                        }}
                        aria-label="Jam keberangkatan"
                        className="text-xs font-bold tabular-nums bg-[#F6F5F1] border border-zinc-300 rounded-lg px-2 py-1 text-zinc-900 focus:outline-none focus:border-zinc-900"
                      />
                    )}
                  </div>

                  {timeMode === "custom" && (
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          { time: "06:00", label: "06:00 Promo" },
                          { time: "08:00", label: "08:00 Sibuk" },
                          { time: "18:00", label: "18:00 Pulang" },
                          { time: "23:00", label: "23:00 AMARI" },
                        ] as const
                      ).map((preset) => (
                        <button
                          key={preset.time}
                          type="button"
                          onClick={() => {
                            setCustomTimeStr(preset.time);
                            setSelectedRouteIndex(0);
                          }}
                          className={`py-1 px-1 rounded-md text-[10px] font-bold border transition tabular-nums ${
                            customTimeStr === preset.time
                              ? "bg-zinc-900 text-white border-zinc-900"
                              : "bg-[#F6F5F1] text-zinc-700 border-zinc-200 hover:border-zinc-400"
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Priority Selector */}
                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-zinc-100">
                  {(
                    [
                      { id: "fastest", label: "Tercepat", icon: Clock },
                      { id: "cheapest", label: "Termurah", icon: Banknote },
                      {
                        id: "least_transfers",
                        label: "Minim Transit",
                        icon: Repeat,
                      },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => {
                    const active = priority === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setPriority(id);
                          setSelectedRouteIndex(0);
                        }}
                        className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-[11px] font-bold border transition ${
                          active
                            ? "bg-zinc-900 text-white border-zinc-900"
                            : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-900"
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* Comfort / Rain-Friendly Covered Route Filter (1-tap) */}
                <button
                  type="button"
                  onClick={() => {
                    setPreferCovered((v) => !v);
                    setSelectedRouteIndex(0);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition ${
                    preferCovered
                      ? "bg-sky-50 border-sky-400 text-sky-950"
                      : liveStatus?.rainWarning
                      ? "bg-amber-50/80 border-amber-300 text-amber-950 hover:border-amber-500"
                      : "bg-[#F6F5F1] border-zinc-200 text-zinc-700 hover:border-zinc-400"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    <Umbrella className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      Utamakan Jalur Teduh &amp; Minim Jalan
                    </span>
                  </span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${
                      preferCovered
                        ? "bg-sky-700 text-white"
                        : liveStatus?.rainWarning
                        ? "bg-amber-600 text-white"
                        : "bg-white border border-zinc-300 text-zinc-500"
                    }`}
                  >
                    {preferCovered
                      ? "Aktif"
                      : liveStatus?.rainWarning
                      ? "Hujan"
                      : "Nonaktif"}
                  </span>
                </button>
                  </>
                )}
              </div>

              {/* Active AMARI-Only Mode Banner */}
              {visibleModes.length === 1 &&
                visibleModes[0] === "transjakarta" && (
                  <div className="rounded-xl bg-zinc-900 text-white px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-bold min-w-0 truncate">
                      <Moon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="truncate">
                        Mode Bus Malam AMARI 24 Jam Aktif
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setVisibleModes([...MODE_ORDER]);
                        setSelectedRouteIndex(0);
                      }}
                      className="px-2 py-0.5 rounded-md bg-white text-zinc-900 font-bold text-[10.5px] shrink-0 hover:bg-zinc-100"
                    >
                      Semua Moda
                    </button>
                  </div>
                )}

              {/* Route Results — Only shown when A & B are filled (or multi-stop needs completion), keeping empty sidebar crisp & uncluttered */}
              {(!hasEmptyWaypoint && originPoint && destPoint) ||
              waypoints.length > 2 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                      Rekomendasi Perjalanan
                    </h2>
                    {routes.length > 0 && (
                      <span className="text-[11px] font-semibold text-zinc-700 bg-zinc-200/70 px-2 py-0.5 rounded">
                        {routes.length} pilihan
                      </span>
                    )}
                  </div>

                  {hasEmptyWaypoint || !originPoint || !destPoint ? (
                    <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-3.5 text-center text-xs text-zinc-500">
                      Lengkapi semua titik rute{" "}
                      <strong>
                        (
                        {waypoints
                          .map((_, i) => WAYPOINT_BADGES[i] ?? i + 1)
                          .join(" → ")}
                        )
                      </strong>{" "}
                      atau hapus titik kosong dengan tombol <strong>×</strong>.
                    </div>
                  ) : routes.length === 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 space-y-2">
                    <div className="font-bold flex items-center gap-1.5">
                      <Moon className="w-4 h-4 text-amber-800" />
                      Tidak ada koridor beroperasi untuk filter / jam ini.
                    </div>
                    <p className="text-[11px] text-amber-900 leading-relaxed">
                      Pada jam malam (22:00–05:00 WIB), hanya koridor AMARI 24
                      jam dan sebagian jalur rel yang aktif. Coba cari alternatif
                      bus AMARI 24 jam atau cek jadwal pagi.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setVisibleModes(["transjakarta"]);
                          setSelectedRouteIndex(0);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white font-semibold hover:bg-zinc-800"
                      >
                        Cari Bus AMARI 24 Jam
                      </button>
                      {timeMode === "custom" && (
                        <button
                          type="button"
                          onClick={() => setCustomTimeStr("08:00")}
                          className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-950 font-semibold hover:bg-amber-100"
                        >
                          Cek Jadwal 08:00 WIB
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setVisibleModes([...MODE_ORDER])}
                        className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-950 font-semibold hover:bg-amber-100"
                      >
                        Aktifkan Semua 8 Moda
                      </button>
                    </div>
                  </div>
                ) : (
                  routes.map((route, idx) => {
                    const alerts = routeLiveAlerts[idx] ?? [];
                    const hasAdverse = alerts.some((a) => a.isAdverse);
                    const cleanerIdx = hasAdverse
                      ? routes.findIndex(
                          (_, otherIdx) =>
                            otherIdx !== idx &&
                            !(routeLiveAlerts[otherIdx] ?? []).some(
                              (a) => a.isAdverse
                            )
                        )
                      : -1;
                    return (
                      <RouteDetailCard
                        key={route.id}
                        route={route}
                        departureTime={effectiveDepartureDate}
                        originPoint={originPoint}
                        destPoint={destPoint}
                        viaPoints={viaPoints}
                        priority={priority}
                        customTimeStr={
                          timeMode === "custom" ? customTimeStr : null
                        }
                        liveAlerts={alerts}
                        nowMs={nowMs}
                        cleanerAlternativeIdx={
                          cleanerIdx >= 0 ? cleanerIdx : null
                        }
                        isAmariOnlyMode={
                          visibleModes.length === 1 &&
                          visibleModes[0] === "transjakarta"
                        }
                        onSwitchToAmariOnly={() => {
                          setVisibleModes(["transjakarta"]);
                          setSelectedRouteIndex(0);
                        }}
                        isSelected={
                          idx ===
                          Math.min(selectedRouteIndex, routes.length - 1)
                        }
                        onSelect={() => setSelectedRouteIndex(idx)}
                        onSelectAlternative={(altIdx) =>
                          setSelectedRouteIndex(altIdx)
                        }
                        onOpenLiveReports={handleOpenLiveReports}
                        onFocusStation={handleFocusStation}
                        onStartNavigation={handleStartNavigation}
                        isFavorite={isCurrentTripFavorite}
                        onToggleFavorite={toggleFavoriteTrip}
                      />
                    );
                  })
                )}
              </div>
              ) : null}

              {/* Saved Favorite Routes (1-Click Bookmark Strip) */}
              {favoriteTrips.length > 0 && (
                <div className="bg-amber-50/55 rounded-xl border border-amber-200/80 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-900 inline-flex items-center gap-1">
                      <Bookmark className="w-3 h-3 fill-amber-500 text-amber-600" />
                      Rute Favorit Tersimpan ({favoriteTrips.length})
                    </span>
                  </div>
                  <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {favoriteTrips.map((item) => (
                      <div
                        key={item.id}
                        className="inline-flex items-center gap-1 shrink-0 pl-2.5 pr-1 py-1 rounded-xl bg-white border border-amber-200 hover:border-amber-500 text-[11px] font-bold text-zinc-800 transition shadow-2xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setWaypoints([
                              item.origin,
                              ...(item.via ?? []),
                              item.dest,
                            ]);
                            setSelectedRouteIndex(0);
                            sidebarScrollRef.current?.scrollTo({
                              top: 0,
                              behavior: "smooth",
                            });
                          }}
                          className="inline-flex items-center gap-1"
                        >
                          <span className="truncate max-w-[115px]">
                            {item.origin.name.replace(
                              /^(Stasiun|Halte TJ|MRT|LRTJ|LRT|Terminal)\s+/i,
                              ""
                            )}
                          </span>
                          {item.via && item.via.length > 0 && (
                            <span className="text-[9.5px] font-extrabold text-sky-700 bg-sky-50 px-1 rounded shrink-0">
                              +{item.via.length}
                            </span>
                          )}
                          <ArrowRight className="w-3 h-3 text-amber-600 shrink-0" />
                          <span className="truncate max-w-[115px]">
                            {item.dest.name.replace(
                              /^(Stasiun|Halte TJ|MRT|LRTJ|LRT|Terminal)\s+/i,
                              ""
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFavoriteTrip(item.id)}
                          aria-label="Hapus rute favorit"
                          title="Hapus dari favorit"
                          className="p-0.5 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50 transition"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Popular Destinations 1-Tap Shortcut (Konser, Wisata, Mall & Bandara) */}
              <div className="bg-white rounded-xl border border-zinc-200 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500 inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-zinc-700" />
                    Tujuan Populer (1-Klik)
                  </span>
                  <Link
                    href="/tujuan"
                    className="text-[10.5px] font-bold text-zinc-700 hover:text-zinc-950 hover:underline"
                  >
                    Panduan Lengkap →
                  </Link>
                </div>

                <div className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-0.5">
                  {(
                    ["semua", "konser", "wisata", "mall", "bandara"] as const
                  ).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setDestFilterCat(cat)}
                      className={`px-2 py-1 rounded-md text-[10.5px] font-bold whitespace-nowrap transition shrink-0 border ${
                        destFilterCat === cat
                          ? "bg-zinc-900 text-white border-zinc-900"
                          : "bg-[#F6F5F1] text-zinc-600 border-zinc-200 hover:border-zinc-400"
                      }`}
                    >
                      {DESTINATION_CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {POPULAR_DESTINATIONS.filter(
                    (d) =>
                      destFilterCat === "semua" || d.category === destFilterCat
                  )
                    .slice(0, destFilterCat === "semua" ? 6 : 8)
                    .map((dest) => {
                      const isActiveDest =
                        destPoint?.stationId === dest.stationId &&
                        destPoint?.name === dest.name;
                      return (
                        <button
                          key={dest.id}
                          type="button"
                          onClick={() => {
                            const pt = destinationToLocationPoint(dest);
                            setDestPoint(pt);
                            setSelectedRouteIndex(0);
                            sidebarScrollRef.current?.scrollTo({
                              top: 0,
                              behavior: "smooth",
                            });
                          }}
                          className={`text-left px-2.5 py-2 rounded-lg border text-[11px] transition ${
                            isActiveDest
                              ? "bg-zinc-900 border-zinc-900 text-white"
                              : "bg-[#FAF9F7] border-zinc-200 text-zinc-800 hover:border-zinc-900 hover:bg-white"
                          }`}
                          title={`Jadikan ${dest.name} sebagai Tujuan (B)`}
                        >
                          <div className="font-bold truncate">
                            {dest.shortName}
                          </div>
                          <div
                            className={`text-[10px] truncate mt-0.5 ${
                              isActiveDest ? "text-zinc-300" : "text-zinc-500"
                            }`}
                          >
                            {dest.recommendedModes[0]}
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Routine Commuter Shortcuts: Rumah / Kantor / Kampus */}
              <div className="bg-white rounded-xl border border-zinc-200 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500">
                    Lokasi Rutin (1-Klik)
                  </span>
                  {savedPlaces.home && savedPlaces.work && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setOriginPoint(savedPlaces.home!);
                          setDestPoint(savedPlaces.work!);
                          setSelectedRouteIndex(0);
                          sidebarScrollRef.current?.scrollTo({
                            top: 0,
                            behavior: "smooth",
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-900 text-white text-[10px] font-bold hover:bg-zinc-800"
                      >
                        Rumah <ArrowRight className="w-2.5 h-2.5" /> Kantor
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOriginPoint(savedPlaces.work!);
                          setDestPoint(savedPlaces.home!);
                          setSelectedRouteIndex(0);
                          sidebarScrollRef.current?.scrollTo({
                            top: 0,
                            behavior: "smooth",
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F6F5F1] border border-zinc-200 text-zinc-800 text-[10px] font-bold hover:border-zinc-900"
                      >
                        Pulang
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { slot: "home", label: "Rumah", icon: Home },
                      { slot: "work", label: "Kantor", icon: Briefcase },
                      { slot: "campus", label: "Kampus", icon: GraduationCap },
                    ] as const
                  ).map(({ slot, label, icon: Icon }) => {
                    const saved = savedPlaces[slot];
                    return (
                      <div
                        key={slot}
                        className={`rounded-lg border px-2 py-1.5 text-[11px] transition ${
                          saved
                            ? "bg-[#F6F5F1] border-zinc-300"
                            : "bg-white border-dashed border-zinc-300 hover:border-zinc-500"
                        }`}
                      >
                        {saved ? (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setDestPoint(saved);
                                  setSelectedRouteIndex(0);
                                  sidebarScrollRef.current?.scrollTo({
                                    top: 0,
                                    behavior: "smooth",
                                  });
                                }}
                                className="inline-flex items-center gap-1 font-bold text-zinc-900 truncate"
                                title={`Jadikan ${label} (${saved.name}) sebagai tujuan`}
                              >
                                <Icon className="w-3 h-3 shrink-0" />
                                <span className="truncate">{label}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => removeSavedSlot(slot)}
                                aria-label={`Hapus ${label}`}
                                className="text-zinc-400 hover:text-zinc-700"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setDestPoint(saved);
                                setSelectedRouteIndex(0);
                              }}
                              className="block w-full text-left text-[10px] text-zinc-600 truncate hover:text-zinc-950"
                            >
                              {saved.name}
                            </button>
                            <div className="flex gap-1 pt-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setOriginPoint(saved);
                                  setSelectedRouteIndex(0);
                                }}
                                className="flex-1 py-0.5 rounded bg-white border border-zinc-200 text-[9.5px] font-bold text-emerald-700 hover:border-emerald-700"
                              >
                                Asal A
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDestPoint(saved);
                                  setSelectedRouteIndex(0);
                                }}
                                className="flex-1 py-0.5 rounded bg-white border border-zinc-200 text-[9.5px] font-bold text-zinc-800 hover:border-zinc-900"
                              >
                                Tujuan B
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setSavingSlot(savingSlot === slot ? null : slot)
                            }
                            className="w-full inline-flex items-center justify-center py-0.5 gap-1 text-zinc-600 hover:text-zinc-900"
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="text-[10.5px] font-semibold truncate">
                              {label}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {savingSlot && (
                  <div className="rounded-lg bg-[#F6F5F1] border border-zinc-200 p-2 text-[11px] flex items-center justify-between gap-2">
                    <span className="text-zinc-700 font-medium truncate">
                      Simpan ke{" "}
                      <strong>
                        {savingSlot === "home"
                          ? "Rumah"
                          : savingSlot === "work"
                          ? "Kantor"
                          : "Kampus"}
                      </strong>
                      :
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={!originPoint}
                        onClick={() => savePlaceToSlot(savingSlot, originPoint)}
                        className="px-2 py-1 rounded bg-emerald-700 disabled:opacity-40 text-white text-[10px] font-bold"
                      >
                        Pakai Asal (A)
                      </button>
                      <button
                        type="button"
                        disabled={!destPoint}
                        onClick={() => savePlaceToSlot(savingSlot, destPoint)}
                        className="px-2 py-1 rounded bg-zinc-900 disabled:opacity-40 text-white text-[10px] font-bold"
                      >
                        Pakai Tujuan (B)
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Popular 2026 Routes (Sleek Horizontal Scroll) */}
              <div className="pb-1">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500">
                    Rute Populer &amp; Terbaru 2026
                  </span>
                  <span className="text-[10px] text-zinc-400 font-medium">
                    Geser →
                  </span>
                </div>
                <div className="no-scrollbar flex items-stretch gap-2 overflow-x-auto pb-1">
                  {POPULAR_TRIPS.map((trip) => {
                    const isActive =
                      viaPoints.length === 0 &&
                      originPoint?.stationId === trip.from &&
                      destPoint?.stationId === trip.to;
                    return (
                      <button
                        key={`${trip.from}-${trip.to}`}
                        type="button"
                        onClick={() => {
                          handlePresetTrip(trip.from, trip.to);
                          sidebarScrollRef.current?.scrollTo({
                            top: 0,
                            behavior: "smooth",
                          });
                        }}
                        className={`w-[192px] shrink-0 text-left px-2.5 py-2 rounded-xl border text-[11px] transition ${
                          isActive
                            ? "bg-zinc-900 border-zinc-900 text-white"
                            : "bg-white border-zinc-200 text-zinc-800 hover:border-zinc-400"
                        }`}
                      >
                        <div className="font-bold leading-snug flex items-center gap-1 truncate">
                          <span className="truncate">{trip.fromName}</span>
                          <ArrowRight className="w-3 h-3 shrink-0 opacity-70" />
                          <span className="truncate">{trip.toName}</span>
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 truncate ${
                            isActive ? "text-zinc-300" : "text-zinc-500"
                          }`}
                        >
                          {trip.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recent Route History (Sleek Horizontal Scroll) */}
              {recentTrips.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 inline-flex items-center gap-1">
                      <History className="w-3.5 h-3.5" />
                      Riwayat Pencarian
                    </span>
                    <button
                      type="button"
                      onClick={clearRecentTrips}
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-zinc-400 hover:text-zinc-700"
                    >
                      <Trash2 className="w-3 h-3" />
                      Hapus
                    </button>
                  </div>
                  <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                    {recentTrips.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setWaypoints([
                            item.origin,
                            ...(item.via ?? []),
                            item.dest,
                          ]);
                          setSelectedRouteIndex(0);
                          sidebarScrollRef.current?.scrollTo({
                            top: 0,
                            behavior: "smooth",
                          });
                        }}
                        className="inline-flex items-center gap-1 shrink-0 px-2.5 py-1.5 rounded-xl bg-white border border-zinc-200 hover:border-zinc-900 text-[11px] font-semibold text-zinc-700 transition"
                      >
                        <span className="truncate max-w-[115px]">
                          {item.origin.name.replace(
                            /^(Stasiun|Halte TJ|MRT|LRTJ|LRT)\s+/i,
                            ""
                          )}
                        </span>
                        {item.via && item.via.length > 0 && (
                          <span className="text-[10px] font-bold text-sky-700 bg-sky-50 px-1 rounded shrink-0">
                            +{item.via.length}
                          </span>
                        )}
                        <ArrowRight className="w-3 h-3 text-zinc-400 shrink-0" />
                        <span className="truncate max-w-[115px]">
                          {item.dest.name.replace(
                            /^(Stasiun|Halte TJ|MRT|LRTJ|LRT)\s+/i,
                            ""
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Nearest Stations from GPS (when GPS detected) */}
              {nearestFromGps.length > 0 && (
                <div className="bg-white rounded-xl border border-zinc-200 p-3 space-y-2">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                    <LocateFixed className="w-3.5 h-3.5 text-sky-700" />
                    Stasiun &amp; Halte Terdekat dari Anda
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {nearestFromGps.map(({ station, distanceKm }) => (
                      <button
                        key={station.id}
                        type="button"
                        onClick={() => handleFocusStation(station.id)}
                        className="text-left p-2 rounded-lg bg-[#F6F5F1] hover:bg-zinc-200/70 transition text-[11px]"
                      >
                        <div className="font-bold text-zinc-900 truncate">
                          {station.name}
                        </div>
                        <div className="text-[10px] text-zinc-500 tabular-nums">
                          ±{distanceKm.toFixed(1)} km | {station.area}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
                </>
              )}
            </>
          )}

          {/* ==================== TAB 2: ALL LINES EXPLORER ==================== */}
          {activeTab === "lines" && (
            <>
              {/* Catalog Switcher: Core 8-Mode Backbone vs Full 241 GTFS vs Nearby Map Stops */}
              <div className="grid grid-cols-3 gap-1 bg-white border border-zinc-200 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => {
                    setLinesCatalogTab("core");
                    setSelectedGtfsRoute(null);
                  }}
                  className={`py-1.5 px-1.5 rounded-lg text-[10.5px] font-bold transition ${
                    linesCatalogTab === "core"
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  Utama ({TRANSIT_LINES.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLinesCatalogTab("gtfs");
                    setSelectedLineId(null);
                  }}
                  className={`py-1.5 px-1.5 rounded-lg text-[10.5px] font-bold transition ${
                    linesCatalogTab === "gtfs"
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  GTFS ({gtfsNetwork?.stats.totalRoutes ?? 241})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLinesCatalogTab("nearby");
                    setSelectedLineId(null);
                    setSelectedGtfsRoute(null);
                  }}
                  className={`py-1.5 px-1.5 rounded-lg text-[10.5px] font-bold transition ${
                    linesCatalogTab === "nearby"
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  Sekitar Peta
                </button>
              </div>

              <Link
                href="/jalur"
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-zinc-200 hover:border-zinc-900 text-[11px] font-bold text-zinc-700 hover:text-zinc-950 transition"
              >
                <span>Buka Direktori Lengkap Jalur &amp; Stasiun 2026</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </Link>

              {linesCatalogTab === "nearby" ? (
                <NearbyStopsPanel
                  center={userGps ?? mapCenter}
                  gtfsNetwork={gtfsNetwork}
                  onFocusStation={(id) => handleFocusStation(id, true)}
                  onFocusCoords={(lat, lng, zoom) => {
                    setMapViewMode("geo");
                    setFocusTarget({ lat, lng, zoom: zoom ?? 16, ts: Date.now() });
                    setMobileSheet("peek");
                  }}
                  onSetDestination={(pt) => {
                    setDestPoint(pt);
                    setActiveTab("route");
                    setRouteToolMode("planner");
                    setSelectedRouteIndex(0);
                    setMobileSheet("half");
                  }}
                />
              ) : linesCatalogTab === "gtfs" ? (
                <GtfsLinesExplorer
                  gtfsNetwork={gtfsNetwork}
                  loading={gtfsLoading}
                  selectedGtfsId={selectedGtfsRoute?.id ?? null}
                  onSelectGtfsRoute={(route) => {
                    setSelectedGtfsRoute(route);
                    setSelectedLineId(null);
                    if (route) setMapViewMode("geo");
                  }}
                  onFlyToPoint={(lat, lng, zoom) => {
                    setMapViewMode("geo");
                    setFocusTarget({ lat, lng, zoom: zoom ?? 15, ts: Date.now() });
                    setMobileSheet("peek");
                  }}
                />
              ) : (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLineModeFilter("all")}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                        lineModeFilter === "all"
                          ? "bg-zinc-900 text-white border-zinc-900"
                          : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
                      }`}
                    >
                      Semua ({TRANSIT_LINES.length})
                    </button>
                    {MODE_ORDER.map((m) => {
                      const meta = MODE_META[m];
                      const active = lineModeFilter === m;
                      return (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setLineModeFilter(m)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                            active
                              ? "text-white border-transparent"
                              : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
                          }`}
                          style={
                            active ? { backgroundColor: meta.color } : undefined
                          }
                        >
                          {meta.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    {filteredLines.map((line) => {
                      const isOpen = selectedLineId === line.id;
                      const meta = MODE_META[line.mode];
                      return (
                        <div
                          key={line.id}
                          className={`rounded-xl border transition overflow-hidden ${
                            isOpen
                              ? "border-zinc-900 bg-white shadow-sm"
                              : "border-zinc-200 bg-white hover:border-zinc-300"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLineId(isOpen ? null : line.id);
                              setSelectedGtfsRoute(null);
                              if (!visibleModes.includes(line.mode)) {
                                setVisibleModes((prev) => [...prev, line.mode]);
                              }
                            }}
                            className="w-full text-left p-3 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className="text-[10.5px] font-extrabold px-2 py-0.5 rounded text-white shrink-0"
                                  style={{ backgroundColor: line.color }}
                                >
                                  {line.code}
                                </span>
                                <span className="text-xs font-bold text-zinc-900 truncate">
                                  {line.name}
                                </span>
                                {line.isUpdated2026 && (
                                  <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    Update 2026
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2">
                                {line.description}
                              </p>
                              <div className="flex items-center flex-wrap gap-2 mt-1.5 text-[10.5px] text-zinc-600 tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-zinc-400" />
                                  {line.firstDeparture}–{line.lastDeparture}
                                </span>
                                <span>|</span>
                                <span>
                                  Tiap {line.peakHeadwayMinutes}–{line.headwayMinutes}{" "}
                                  mnt
                                </span>
                                <span>|</span>
                                <span>{line.stops.length} titik</span>
                              </div>
                            </div>
                            <div className="text-zinc-400 pt-1 shrink-0">
                              {isOpen ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </div>
                          </button>

                          {isOpen && (
                            <div className="px-3.5 pb-3.5 pt-2.5 bg-[#F6F5F1] border-t border-zinc-200 space-y-2.5">
                              <div className="grid grid-cols-2 gap-2 text-[11px]">
                                <div className="bg-white rounded-lg p-2 border border-zinc-200">
                                  <div className="text-zinc-500 text-[10px]">
                                    Jam Operasional
                                  </div>
                                  <div className="font-bold text-zinc-900 tabular-nums">
                                    {line.operatingHours}
                                  </div>
                                </div>
                                <div className="bg-white rounded-lg p-2 border border-zinc-200">
                                  <div className="text-zinc-500 text-[10px]">
                                    Tarif Koridor
                                  </div>
                                  <div className="font-bold text-emerald-700">
                                    {line.fareNote}
                                  </div>
                                </div>
                              </div>

                              <div className="text-[11px] text-zinc-600">
                                Operator:{" "}
                                <span className="font-semibold text-zinc-900">
                                  {meta.operator}
                                </span>
                              </div>

                              <div className="bg-white rounded-lg border border-zinc-200 p-2 space-y-1 max-h-60 overflow-y-auto">
                                {line.stops.map((stop, idx) => {
                                  const st = STATION_MAP[stop.stationId];
                                  if (!st) return null;
                                  return (
                                    <button
                                      key={`${line.id}-${stop.stationId}-${idx}`}
                                      type="button"
                                      onClick={() => handleFocusStation(st.id)}
                                      className="w-full flex items-center justify-between gap-2 py-1.5 px-2 rounded-md hover:bg-[#F6F5F1] text-left group"
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span
                                          className="w-2.5 h-2.5 rounded-full shrink-0 border-2 border-white ring-1 ring-zinc-300"
                                          style={{ backgroundColor: line.color }}
                                        />
                                        <span className="text-xs font-medium text-zinc-800 group-hover:text-zinc-950 truncate">
                                          {st.name}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        {st.isNew2026 && (
                                          <span className="text-[9.5px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded">
                                            BARU
                                          </span>
                                        )}
                                        {stop.minutesFromPrev > 0 && (
                                          <span className="text-[10px] text-zinc-400 tabular-nums">
                                            +{stop.minutesFromPrev}m
                                          </span>
                                        )}
                                        {st.isHub && (
                                          <span className="text-[9.5px] font-bold bg-zinc-900 text-white px-1.5 py-0.5 rounded">
                                            HUB
                                          </span>
                                        )}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {/* ==================== TAB 3: REAL-TIME LIVE INFO & 2026 UPDATES ==================== */}
          {activeTab === "live" && (
            <LiveDashboardPanel
              liveStatus={liveStatus}
              liveLoading={liveLoading}
              onRefreshLive={fetchLiveStatus}
              onFocusStation={(id) => handleFocusStation(id, true)}
              onEnableCoveredRoutes={() => {
                setPreferCovered(true);
                setActiveTab("route");
                setShowRouteOptions(true);
                setSelectedRouteIndex(0);
              }}
              onSwitchToAmari={() => {
                setVisibleModes(["transjakarta"]);
                setActiveTab("route");
                setSelectedRouteIndex(0);
              }}
              preferCovered={preferCovered}
              requestedSubTab={liveSubTabReq}
            />
          )}

          {/* ==================== TAB 4: TARIFF & HUBS ==================== */}
          {activeTab === "info" && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setShowWelcomeGuide(true)}
                className="w-full flex items-center justify-between gap-2.5 rounded-xl bg-white hover:bg-[#FAF9F7] border border-zinc-200 hover:border-zinc-900 px-3.5 py-2.5 text-left transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#F5F4F0] border border-zinc-200/80 flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4 text-zinc-800" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-zinc-900">
                      Panduan Cepat Fitur (6 Slide)
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      Lihat ulang tur interaktif rute, 3D, teduh &amp; GPS
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              </button>

              <div className="rounded-xl bg-white border border-zinc-200 border-l-4 border-l-emerald-700 p-3.5">
                <div className="flex items-center gap-1.5 font-extrabold text-xs text-zinc-900">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  Skema Tarif Integrasi JakLingko (Maks Rp 10.000)
                </div>
                <p className="text-[11.5px] text-zinc-600 mt-1.5 leading-relaxed">
                  Berpindah minimal 2 moda di ekosistem{" "}
                  <strong className="text-zinc-900">
                    MRT Jakarta, LRT Jakarta (sampai Manggarai), Transjakarta,
                    Transjabodetabek, atau Mikrotrans
                  </strong>{" "}
                  dalam 3 jam memakai Aplikasi atau Kartu JakLingko dibatasi
                  maksimal <strong className="text-emerald-800">Rp 10.000</strong>.
                </p>
              </div>

              <div>
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
                  Hub Transit Antarmoda Utama
                </h2>
                <div className="space-y-2">
                  {majorHubs.map((hub) => (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => handleFocusStation(hub.id)}
                      className="w-full text-left p-3 rounded-xl border border-zinc-200 bg-white hover:border-zinc-900 transition"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-zinc-900">
                          {hub.hubName}
                        </span>
                        <span className="text-[10px] font-semibold text-zinc-600 bg-[#F6F5F1] border border-zinc-200 px-2 py-0.5 rounded">
                          {hub.area}
                        </span>
                      </div>
                      {hub.gateTips && (
                        <p className="text-[11px] text-zinc-600 mt-1 leading-relaxed">
                          {hub.gateTips}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-2">
                  Daftar Tarif, Jadwal & Kartu 8 Moda
                </h2>
                <div className="space-y-2.5">
                  {MODE_ORDER.map((m) => {
                    const meta = MODE_META[m];
                    return (
                      <div
                        key={m}
                        className="rounded-xl border border-zinc-200 bg-white p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-xs font-bold text-zinc-900">
                            <span
                              className="w-3 h-3 rounded-sm"
                              style={{ backgroundColor: meta.color }}
                            />
                            {meta.label}
                          </span>
                          {meta.jaklingkoIntegrated && (
                            <span className="text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded">
                              Integrasi JakLingko
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-emerald-700">
                          {meta.fareSummary}
                        </div>
                        <p className="text-[11px] text-zinc-600 leading-relaxed">
                          {meta.fareDetail}
                        </p>
                        <div className="text-[10.5px] text-zinc-500 pt-1 border-t border-zinc-100 tabular-nums">
                          <div>Jam layanan: {meta.operatingHours}</div>
                          <div>
                            Interval: {meta.headwayText} | Sibuk:{" "}
                            {meta.peakHeadway}
                          </div>
                        </div>
                        <div className="flex items-center flex-wrap gap-1 pt-1">
                          <CreditCard className="w-3 h-3 text-zinc-400 mr-0.5" />
                          {meta.acceptedCards.map((c) => (
                            <span
                              key={c}
                              className="text-[10px] bg-[#F6F5F1] border border-zinc-200 text-zinc-700 px-1.5 py-0.5 rounded"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              {/* Pusat Bantuan, FAQ & Papan Saran Card (Especially handy in Mobile Menu tab) */}
              <div className="rounded-xl border border-zinc-200 bg-white p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-zinc-900">
                    <HelpCircle className="w-4 h-4 text-emerald-700" />
                    Pusat Bantuan, FAQ &amp; Papan Saran
                  </div>
                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                    v{APP_VERSION}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-600 leading-relaxed">
                  Baca panduan lengkap, cek riwayat pembaruan, kirim saran rute
                  baru, atau laporkan bug langsung ke pengembang.
                </p>
                <Link
                  href="/bantuan"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11.5px] font-bold transition"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Buka Pusat Bantuan &amp; Saran</span>
                </Link>
              </div>

              {/* Support via Saweria Card */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
                    <Coffee className="w-4 h-4 text-amber-700" />
                    Dukung JaboTransit
                  </div>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-amber-900 border border-amber-200">
                    Gratis &amp; Tanpa Iklan
                  </span>
                </div>
                <p className="text-[11px] text-amber-950/85 leading-relaxed">
                  JaboTransit dikelola secara independen, 100% gratis, tanpa
                  login, dan bebas iklan. Jika aplikasi ini membantu perjalanan
                  Anda, Anda bisa ikut traktir kopi untuk dukung pengembangan &amp;
                  pemeliharaan data rute.
                </p>
                <a
                  href={SAWERIA_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11.5px] font-extrabold shadow-sm transition"
                >
                  <Coffee className="w-3.5 h-3.5" />
                  <span>Traktir Kopi via Saweria</span>
                  <ExternalLink className="w-3 h-3 opacity-85" />
                </a>
              </div>

              {/* Documentation & Open Source Card */}
              <div className="rounded-xl border border-zinc-200 bg-white p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-zinc-900">
                    <BookOpen className="w-4 h-4 text-zinc-700" />
                    Dokumentasi & Kode Sumber
                  </div>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#F6F5F1] text-zinc-700 border border-zinc-200">
                    Open Source
                  </span>
                </div>
                <p className="text-[11px] text-zinc-600 leading-relaxed">
                  JaboTransit dibangun menggunakan Next.js, MapLibre GL, data
                  peta OpenFreeMap/OpenStreetMap, cuaca Open-Meteo, serta
                  dukungan skrip sinkronisasi GTFS resmi Transjakarta (CC BY
                  4.0).
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold transition"
                  >
                    <GitHubIcon className="w-3.5 h-3.5" />
                    GitHub Repo
                  </a>
                  <a
                    href={GITHUB_DOCS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-[#F6F5F1] hover:bg-zinc-200/70 border border-zinc-200 text-zinc-800 text-[11px] font-bold transition"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Dokumentasi
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Clean Copyright, Saweria, Bantuan & GitHub Footer (visible on Desktop and inside Mobile sheet when expanded) */}
        <footer
          className={`${
            mobileSheet === "peek" ? "hidden md:flex" : "flex"
          } px-3.5 py-2 bg-white border-t border-zinc-200 items-center justify-between gap-2 text-[11px] text-zinc-500 shrink-0`}
        >
          <a
            href={GITHUB_PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-zinc-700 hover:text-zinc-950 hover:underline truncate transition"
            title="Buka profil GitHub Moch Syarif Hidayat"
          >
            <span className="truncate">
              © 2026 Moch Syarif Hidayat · v{APP_VERSION}
            </span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-70" />
          </a>
          <div className="flex items-center gap-1 shrink-0">
            <Link
              href="/showroom-3d"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200 hover:border-sky-600 text-sky-900 font-bold text-[10.5px] shrink-0 transition"
              title="Buka Showroom 3D interaktif 18 armada Jabodetabek"
            >
              <span>3D</span>
            </Link>
            <a
              href={SAWERIA_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-300 hover:bg-amber-100 hover:border-amber-500 text-amber-900 font-bold text-[10.5px] shrink-0 transition"
              title="Dukung JaboTransit lewat Saweria"
            >
              <Coffee className="w-3 h-3 text-amber-700" />
              <span>Saweria</span>
            </a>
            <Link
              href="/bantuan"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-zinc-700 hover:text-zinc-950 font-bold text-[10.5px] shrink-0 transition"
              title="Panduan, FAQ, Saran Komunitas & Keluhan"
            >
              <HelpCircle className="w-3 h-3" />
              <span>Bantuan</span>
            </Link>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-zinc-700 hover:text-zinc-950 font-bold text-[10.5px] shrink-0 transition"
              title="Dokumentasi & Repositori GitHub"
              aria-label="GitHub JaboTransit"
            >
              <GitHubIcon className="w-3 h-3" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </div>
        </footer>
      </aside>

      {/* Main Map Area */}
      <main className="relative flex-1 h-full w-full min-w-0">
        {/* Mobile (< md): Google-Maps-style Floating Search Pill + 1 Thin Chip Strip (replaces 14 cluttered buttons!) */}
        {mapViewMode === "geo" && !mapPickLabel && (
          <div className="md:hidden absolute top-2.5 left-2.5 right-2.5 z-20 space-y-1.5 pointer-events-none">
            <button
              type="button"
              onClick={() => {
                setClearVehicleNonce((n) => n + 1);
                setClearOverlaysNonce((n) => n + 1);
                setSelectedStationId(null);
                setActiveTab("route");
                setMobileSheet("full");
              }}
              className="pointer-events-auto w-full flex items-center gap-2.5 bg-white border border-zinc-200 rounded-2xl px-3 py-2 shadow-md text-left active:scale-[0.99] transition"
            >
              <span className="w-8 h-8 rounded-xl bg-zinc-900 text-white flex items-center justify-center shrink-0">
                <TrainFront className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-zinc-900 truncate">
                  {destPoint
                    ? `${originPoint?.name.split(",")[0] ?? "Lokasi"} → ${destPoint.name.split(",")[0]}`
                    : "Mau ke mana hari ini?"}
                </div>
                <div className="text-[10.5px] text-zinc-500 truncate">
                  Cari stasiun, halte 7C/Mikrotrans, GBK, PIK 2...
                </div>
              </div>
              <span className="px-1.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-extrabold shrink-0">
                {APP_VERSION_SHORT}
              </span>
              <Search className="w-4 h-4 text-zinc-400 shrink-0" />
            </button>

            <div className="no-scrollbar pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedStationId(null);
                  setOpenLayersNonce((n) => n + 1);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-zinc-200 shadow-xs text-[11px] font-bold text-zinc-800 shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span>
                  {visibleModes.length}/{MODE_ORDER.length} Moda
                </span>
                <ChevronDown className="w-3 h-3 text-zinc-500" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedStationId(null);
                  setOpenAnalysisNonce((n) => n + 1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-zinc-200 shadow-xs text-[11px] font-bold text-zinc-800 shrink-0"
              >
                <Flame className="w-3 h-3 text-orange-600 shrink-0" />
                <span>Analisis</span>
              </button>

              <button
                type="button"
                onClick={handleSwitchToSchematic}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-zinc-200 shadow-xs text-[11px] font-bold text-zinc-800 shrink-0"
              >
                <Network className="w-3 h-3 text-zinc-600 shrink-0" />
                <span>Skematik</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setClearOverlaysNonce((n) => n + 1);
                  setActiveTab("live");
                  setLiveSubTabReq({ tab: "cuaca", nonce: Date.now() });
                  setMobileSheet("half");
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-zinc-200 shadow-xs text-[11px] font-semibold text-zinc-700 shrink-0"
              >
                {activeLocalWeather && (
                  <WeatherIcon
                    code={activeLocalWeather.weatherCode}
                    className="w-3 h-3 text-zinc-600"
                  />
                )}
                <span>
                  {activeLocalWeather
                    ? `${activeLocalWeather.tempC}°C`
                    : "Live"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowWelcomeGuide(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-zinc-200 shadow-xs text-[11px] font-bold text-zinc-800 shrink-0"
                title="Buka Panduan Cepat Fitur JaboTransit"
              >
                <BookOpen className="w-3 h-3 text-emerald-700 shrink-0" />
                <span>Panduan</span>
              </button>
            </div>
          </div>
        )}

        {/* Mobile Schematic Back-to-Map Pill */}
        {mapViewMode === "schematic" && (
          <div className="md:hidden absolute top-3 left-3 z-20">
            <button
              type="button"
              onClick={() => setMapViewMode("geo")}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 text-white text-xs font-bold shadow-lg"
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Kembali ke Peta</span>
            </button>
          </div>
        )}

        {/* Desktop (>= md): Calm, High-Contrast Light Mode Filter Pill Bar (colored dots instead of heavy neon blocks) */}
        <div className="hidden md:block absolute top-3 left-4 right-[196px] z-20 pointer-events-none">
          <div className="no-scrollbar inline-flex flex-wrap items-center gap-1 bg-white border border-zinc-200 p-1 rounded-xl shadow-sm pointer-events-auto max-w-full">
            {visibleModes.length < MODE_ORDER.length && (
              <button
                type="button"
                onClick={handleResetModes}
                className="px-2 py-1 rounded-lg bg-zinc-900 text-white text-[11px] font-bold whitespace-nowrap transition shrink-0"
              >
                Semua ({MODE_ORDER.length})
              </button>
            )}
            {MODE_ORDER.map((m) => {
              const meta = MODE_META[m];
              const enabled = visibleModes.includes(m);
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => toggleMode(m)}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition border shrink-0 ${
                    enabled
                      ? "bg-white text-zinc-900 border-zinc-300 hover:border-zinc-900 shadow-2xs"
                      : "bg-zinc-50/70 text-zinc-400 border-transparent hover:text-zinc-600"
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{
                      backgroundColor: enabled ? meta.color : "#d4d4d8",
                    }}
                  />
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Map View Switcher (Peta | Skematik) */}
        <div className="hidden md:block absolute top-3 right-3 z-20">
          <div className="inline-flex items-center bg-white border border-zinc-200 rounded-xl p-1 shadow-sm gap-0.5">
            <button
              type="button"
              onClick={() => setMapViewMode("geo")}
              title="Peta Geografis Jalan & Halte"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                mapViewMode === "geo"
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Peta</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMapPickTarget(null);
                setHasOpenedSchematic(true);
                setMapViewMode("schematic");
              }}
              title="Diagram Skematik Rel Jabodetabek (SVG Ringan)"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                mapViewMode === "schematic"
                  ? "bg-zinc-900 text-white"
                  : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              <span>Skematik</span>
            </button>
          </div>
        </div>

        {/* Keep TransitMap mounted when switching to Skematik so WebGL context & tiles stay cached (0ms switch back) */}
        <div
          className={
            mapViewMode === "geo"
              ? "w-full h-full"
              : "invisible pointer-events-none absolute inset-0"
          }
          aria-hidden={mapViewMode !== "geo"}
        >
          <TransitMap
            visibleModes={visibleModes}
            selectedLineId={selectedLineId}
            selectedGtfsRoute={selectedGtfsOverlay}
            selectedRoute={activeRoute}
            selectedStationId={selectedStationId}
            waypoints={waypoints}
            userGps={userGps}
            mapPickLabel={mapPickLabel}
            focusTarget={focusTarget}
            onSelectStation={handleSelectStationFromMap}
            onSelectLine={handleSelectLineFromMap}
            onPickMapPoint={handlePickMapPoint}
            onCancelMapPick={handleCancelMapPick}
            onMapCenterChange={(c) => setMapCenter({ lat: c.lat, lng: c.lng })}
            onVehicleSelectChange={handleVehicleSelectChange}
            onOverlayStateChange={handleOverlayStateChange}
            onToggleMode={toggleMode}
            onResetModes={handleResetModes}
            onSwitchToSchematic={handleSwitchToSchematic}
            onRequestGps={handleMobileGpsFocus}
            openAnalysisNonce={openAnalysisNonce}
            openLayersNonce={openLayersNonce}
            clearOverlaysNonce={clearOverlaysNonce}
            clearVehicleNonce={clearVehicleNonce}
            weatherCode={
              activeLocalWeather?.isRain
                ? activeLocalWeather.weatherCode
                : activeLocalWeather
                ? 1
                : null
            }
            weatherLabel={
              activeLocalWeather
                ? `${activeLocalWeather.city} · ${activeLocalWeather.conditionLabel}`
                : null
            }
          />
        </div>

        {hasOpenedSchematic && (
          <div
            className={
              mapViewMode === "schematic"
                ? "w-full h-full"
                : "hidden"
            }
            aria-hidden={mapViewMode !== "schematic"}
          >
            <SchematicRailMap
              visibleModes={visibleModes}
              selectedLineId={selectedLineId}
              selectedRoute={activeRoute}
              selectedStationId={selectedStationId}
              waypoints={waypoints}
              onSelectStation={handleSelectStationFromMap}
              onSelectLine={handleSelectLineFromMap}
              onSwitchToGeoMap={handleSwitchToGeoMap}
            />
          </div>
        )}

        {/* Live Step-by-Step Trip Navigator + GPS Arrival Alarm (lazy-loaded on demand) */}
        {isNavigating && activeRoute && (
          <LiveTripNavigator
            route={activeRoute}
            departureTime={effectiveDepartureDate}
            liveReports={liveReports}
            nowMs={nowMs}
            onClose={handleCloseNavigation}
            onFocusStation={(id) => handleFocusStation(id, false)}
          />
        )}

        {/* Station Detail Card: crisp light bottom sheet with swipe-down to close on mobile */}
        {selectedStation && (
          <div
            style={
              stationDragY > 0
                ? { transform: `translateY(${stationDragY}px)` }
                : undefined
            }
            className={`fixed md:absolute bottom-[56px] md:bottom-4 right-0 md:right-14 left-0 md:left-auto md:w-[375px] max-h-[60dvh] md:max-h-none flex flex-col z-40 bg-white border-t md:border border-zinc-200 rounded-t-3xl md:rounded-2xl shadow-2xl md:shadow-xl overflow-hidden ${
              stationDragY === 0 ? "transition-transform duration-200 ease-out" : ""
            }`}
          >
            <div
              onPointerDown={(e) => {
                if (typeof window !== "undefined" && window.innerWidth >= 768)
                  return;
                if ((e.target as HTMLElement).closest("button")) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                stationDragRef.current = {
                  startY: e.clientY,
                  startTime: Date.now(),
                };
              }}
              onPointerMove={(e) => {
                if (!stationDragRef.current) return;
                const dy = Math.max(
                  0,
                  e.clientY - stationDragRef.current.startY
                );
                setStationDragY(dy);
              }}
              onPointerUp={(e) => {
                if (!stationDragRef.current) return;
                const dy = Math.max(
                  0,
                  e.clientY - stationDragRef.current.startY
                );
                const dt = Math.max(
                  1,
                  Date.now() - stationDragRef.current.startTime
                );
                const velocity = dy / dt;
                stationDragRef.current = null;
                setStationDragY(0);
                if (dy > 60 || velocity > 0.35) {
                  setSelectedStationId(null);
                }
              }}
              onPointerCancel={() => {
                stationDragRef.current = null;
                setStationDragY(0);
              }}
              className="px-3.5 pt-2.5 pb-3 bg-white border-b border-zinc-100 shrink-0 select-none touch-none md:touch-auto cursor-grab md:cursor-default active:cursor-grabbing"
            >
              <div className="md:hidden w-10 h-1 rounded-full bg-zinc-300 mx-auto mb-2" />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-[15px] font-extrabold text-zinc-950 leading-snug">
                      {selectedStation.name}
                    </h3>
                    {selectedStation.isHub && (
                      <span className="text-[9.5px] font-extrabold bg-zinc-100 border border-zinc-300 text-zinc-800 px-1.5 py-0.5 rounded">
                        HUB
                      </span>
                    )}
                    {selectedStation.isNew2026 && (
                      <span className="text-[9.5px] font-extrabold bg-emerald-50 border border-emerald-200 text-emerald-800 px-1.5 py-0.5 rounded">
                        BARU 2026
                      </span>
                    )}
                    {selectedStationParking && (
                      <span className="inline-flex items-center gap-0.5 text-[9.5px] font-extrabold bg-sky-50 border border-sky-200 text-sky-800 px-1.5 py-0.5 rounded">
                        <ParkingSquare className="w-2.5 h-2.5" />
                        PARK &amp; RIDE
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    {selectedStation.area}
                    {selectedStation.hubName
                      ? ` · ${selectedStation.hubName}`
                      : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedStationId(null)}
                  className="p-1.5 rounded-xl bg-[#F6F5F1] border border-zinc-200 text-zinc-600 hover:text-zinc-950 hover:border-zinc-400 shrink-0 transition"
                  aria-label="Tutup detail stasiun"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-3.5 space-y-3 flex-1 min-h-0 md:max-h-[42vh] overflow-y-auto overscroll-contain">
              {selectedStationDepartures.length > 0 && (
                <div className="rounded-xl bg-[#FAF9F7] border border-zinc-200 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-extrabold uppercase tracking-wider text-zinc-500 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-emerald-700" />
                      Keberangkatan Berikutnya
                    </span>
                    <span className="text-zinc-400 font-semibold tabular-nums">
                      Jadwal WIB
                    </span>
                  </div>
                  <div className="divide-y divide-zinc-200/70">
                    {selectedStationDepartures.map((dep, idx) => (
                      <button
                        key={`${dep.lineId}-${dep.destination}-${idx}`}
                        type="button"
                        onClick={() => {
                          setActiveTab("lines");
                          setSelectedLineId(dep.lineId);
                          setMobileSheet("half");
                        }}
                        className="w-full py-1.5 first:pt-0.5 last:pb-0 flex items-center justify-between gap-2 text-left hover:bg-white rounded-lg px-1.5 -mx-1.5 transition"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold text-white shrink-0 min-w-[44px] text-center shadow-2xs"
                            style={{ backgroundColor: dep.color }}
                          >
                            {dep.lineCode}
                          </span>
                          <span className="text-[12px] font-bold text-zinc-900 truncate">
                            {dep.destination}
                          </span>
                          {dep.isNightAmari && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                              AMARI
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                          <span className="text-[12px] font-extrabold text-emerald-700">
                            {dep.etaMinutes} mnt
                          </span>
                          <span className="text-[10.5px] font-medium text-zinc-400">
                            {dep.departureClock}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                  Koridor yang Melayani
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedStationLines.map((line) => (
                    <button
                      key={line.id}
                      type="button"
                      onClick={() => {
                        setActiveTab("lines");
                        setSelectedLineId(line.id);
                        setMobileSheet("half");
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded text-white hover:opacity-90 transition"
                      style={{ backgroundColor: line.color }}
                    >
                      {line.code} — {line.name.split("(")[0].trim()}
                    </button>
                  ))}
                </div>
              </div>

              {selectedStation.facilities &&
                selectedStation.facilities.length > 0 && (
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Fasilitas Tersedia
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {selectedStation.facilities.map((fac) => (
                        <span
                          key={fac}
                          className="text-[10.5px] font-medium bg-[#F6F5F1] border border-zinc-200 text-zinc-700 px-2 py-0.5 rounded"
                        >
                          {fac}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {selectedStationParking && (
                <div className="rounded-lg bg-sky-50/80 border border-sky-200 p-2.5 text-[11px] text-sky-950 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-extrabold text-sky-950 inline-flex items-center gap-1.5">
                      <ParkingSquare className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                      <span>Park &amp; Ride (Parkir Motor/Mobil)</span>
                    </div>
                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-white border border-sky-200 text-sky-800 shrink-0">
                      {selectedStationParking.overnight ? "Bisa Inap" : "Harian"}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-sky-900">
                    <span className="font-semibold">{selectedStationParking.operator}</span>
                    {" · "}
                    <span>{selectedStationParking.walkToGate}</span>
                  </div>
                  <div className="text-[10.5px] text-sky-900/90 leading-snug">
                    {selectedStationParking.location}
                  </div>
                  <div className="grid grid-cols-1 gap-1 pt-1 border-t border-sky-200/70 text-[10.5px]">
                    <div>
                      <span className="font-bold text-sky-950">Motor:</span>{" "}
                      {selectedStationParking.motorRate}
                    </div>
                    {selectedStationParking.carRate && (
                      <div>
                        <span className="font-bold text-sky-950">Mobil:</span>{" "}
                        {selectedStationParking.carRate}
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-sky-800 leading-relaxed pt-0.5">
                    Tips: {selectedStationParking.tip}
                  </p>
                </div>
              )}

              {selectedStation.peakNote && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-950 flex items-start gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Info Jam Sibuk: </span>
                    {selectedStation.peakNote}
                  </div>
                </div>
              )}

              {selectedStation.gateTips && (
                <div className="rounded-lg bg-[#F6F5F1] border border-zinc-200 p-2.5 text-[11px] text-zinc-800">
                  <div className="font-bold text-zinc-900 mb-0.5">
                    Panduan Pintu & Akses Lokal
                  </div>
                  <p className="leading-relaxed text-zinc-600">
                    {selectedStation.gateTips}
                  </p>
                </div>
              )}

              {selectedStationTransfers.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                    Terhubung Jalan Kaki ke
                  </div>
                  <div className="space-y-1.5">
                    {selectedStationTransfers.map(({ targetStation, link }) => (
                      <button
                        key={`${link.fromStationId}-${link.toStationId}`}
                        type="button"
                        onClick={() => handleFocusStation(targetStation.id)}
                        className="w-full text-left flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-zinc-200 hover:border-zinc-900 transition text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-zinc-900 truncate">
                            {targetStation.name}
                          </div>
                          <div className="text-[10.5px] text-zinc-500 flex items-center gap-1.5 truncate">
                            <span>via {link.facility}</span>
                            {link.covered && (
                              <span className="inline-flex items-center gap-0.5 text-emerald-700 font-semibold">
                                <Umbrella className="w-2.5 h-2.5" />
                                Teduh
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-zinc-700 tabular-nums shrink-0">
                          <Footprints className="w-3 h-3" />
                          {link.walkMinutes}m ({link.distanceMeters}m)
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

            </div>

            <div className="flex flex-wrap gap-2 p-3 bg-white border-t border-zinc-100 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setOriginPoint(stationToLocationPoint(selectedStation.id));
                  setActiveTab("route");
                  setSelectedRouteIndex(0);
                  setSelectedStationId(null);
                  setMobileSheet("half");
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition"
              >
                <Navigation className="w-3.5 h-3.5" />
                Asal (A)
              </button>
              {waypoints.length < 5 && (
                <button
                  type="button"
                  onClick={() => {
                    const pt = stationToLocationPoint(selectedStation.id);
                    if (pt) {
                      setWaypoints((prev) => [
                        ...prev.slice(0, -1),
                        pt,
                        prev[prev.length - 1],
                      ]);
                    }
                    setActiveTab("route");
                    setSelectedRouteIndex(0);
                    setSelectedStationId(null);
                    setMobileSheet("half");
                  }}
                  className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl bg-sky-50 border border-sky-200 hover:bg-sky-100 text-sky-900 text-xs font-bold transition"
                  title="Tambahkan sebagai titik singgah di tengah perjalanan"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Singgah
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setDestPoint(stationToLocationPoint(selectedStation.id));
                  setActiveTab("route");
                  setSelectedRouteIndex(0);
                  setSelectedStationId(null);
                  setMobileSheet("half");
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold transition"
              >
                <RouteIcon className="w-3.5 h-3.5" />
                Tujuan ({WAYPOINT_BADGES[waypoints.length - 1] ?? "B"})
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Gentle, dismissible Saweria Support Toast (max 1x / 7 days) */}
      <SaweriaSupportToast />

      {/* Mobile Fixed 5-Tab Bottom Navigation Bar (Ergonomic sweet spot: Peta, Jalur, Live, Tarif & direct Bantuan) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-[56px] z-50 bg-white border-t border-zinc-200 grid grid-cols-5 px-0.5">
        {(
          [
            { id: "route", label: "Peta", icon: MapIcon },
            { id: "lines", label: "Jalur", icon: RouteIcon },
            { id: "live", label: "Live", icon: Radio },
            { id: "info", label: "Tarif", icon: CreditCard },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setClearVehicleNonce((n) => n + 1);
                setClearOverlaysNonce((n) => n + 1);
                setSelectedStationId(null);
                setIsNavigating(false);
                if (id === "route") {
                  setActiveTab("route");
                  setMobileSheet((prev) =>
                    activeTab === "route" && prev !== "peek" ? "peek" : "half"
                  );
                } else {
                  setActiveTab(id);
                  if (mobileSheet === "peek") setMobileSheet("half");
                }
                if (id !== "lines") setSelectedLineId(null);
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition ${
                active ? "text-zinc-950" : "text-zinc-400"
              }`}
            >
              {active && (
                <span className="absolute top-0 left-3 right-3 h-[2.5px] rounded-b-full bg-zinc-900" />
              )}
              <Icon className={`w-4 h-4 ${active ? "stroke-[2.4]" : ""}`} />
              <span>{label}</span>
            </button>
          );
        })}

        <Link
          href="/bantuan"
          className="relative flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold text-emerald-700 hover:text-emerald-900 transition"
          title="Panduan, FAQ, Papan Saran & Lapor Bug"
        >
          <HelpCircle className="w-4 h-4 stroke-[2.2]" />
          <span>Bantuan</span>
        </Link>
      </nav>

      {showWelcomeGuide && (
        <WelcomeGuideModal
          open={showWelcomeGuide}
          onClose={handleCloseWelcomeGuide}
        />
      )}
    </div>
  );
}
