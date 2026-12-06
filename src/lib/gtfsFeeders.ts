import { haversineKm } from "./routing";

export type GtfsCategory =
  | "mikrotrans"
  | "non_brt"
  | "brt"
  | "transjabodetabek"
  | "royaltrans"
  | "wisata";

export interface GtfsRouteItem {
  id: string;
  code: string;
  name: string;
  desc: string;
  cat: GtfsCategory;
  color: string;
  fare: number;
  fareLabel: string;
  headway: number;
  hours: string;
  stops: number[]; // indices into GtfsNetworkData.stops
  path: [number, number][]; // [lng, lat][]
}

export interface GtfsNetworkData {
  source: string;
  sourceUrl: string;
  updatedAt: string;
  stats: {
    totalRoutes: number;
    totalStops: number;
    byCategory: Partial<Record<GtfsCategory, number>>;
  };
  /** Compact tuples: [stopName, lat, lng] */
  stops: [string, number, number][];
  routes: GtfsRouteItem[];
}

export interface GtfsFeederMatch {
  route: GtfsRouteItem;
  boardStopName: string;
  alightStopName: string;
  boardWalkMeters: number;
  alightWalkMeters: number;
  rideDistanceKm: number;
  estimatedMinutes: number;
  fare: number;
  segmentCoords: [number, number][];
}

let cachedGtfs: GtfsNetworkData | null = null;
let inflightPromise: Promise<GtfsNetworkData | null> | null = null;

export async function loadGtfsNetwork(): Promise<GtfsNetworkData | null> {
  if (cachedGtfs) return cachedGtfs;
  if (inflightPromise) return inflightPromise;

  inflightPromise = fetch("/data/tj-gtfs-network.json")
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as GtfsNetworkData;
      if (!data || !Array.isArray(data.routes) || !Array.isArray(data.stops)) {
        return null;
      }
      cachedGtfs = data;
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function getResolvedGtfsStops(
  network: GtfsNetworkData,
  route: GtfsRouteItem
): Array<{ name: string; lat: number; lng: number }> {
  return route.stops
    .map((idx) => network.stops[idx])
    .filter(Boolean)
    .map(([name, lat, lng]) => ({ name, lat, lng }));
}

/**
 * Find the best official Mikrotrans (JAK, Rp 0) or Non-BRT Transjakarta feeder
 * connecting an arbitrary point (fromLat, fromLng) to a target station (toLat, toLng).
 */
export function findGtfsFeederMatch(
  network: GtfsNetworkData | null,
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  isMorningPromo = false
): GtfsFeederMatch | null {
  if (!network) return null;

  const MAX_WALK_KM = 0.65;
  let best: GtfsFeederMatch | null = null;
  let bestScore = Infinity;

  for (const route of network.routes) {
    if (
      route.cat !== "mikrotrans" &&
      route.cat !== "non_brt" &&
      route.cat !== "transjabodetabek"
    ) {
      continue;
    }

    let closestFromIdx = -1;
    let closestFromKm = MAX_WALK_KM;
    let closestToIdx = -1;
    let closestToKm = MAX_WALK_KM;

    for (let i = 0; i < route.stops.length; i++) {
      const st = network.stops[route.stops[i]];
      if (!st) continue;
      const [, lat, lng] = st;

      const dFrom = haversineKm(fromLat, fromLng, lat, lng);
      if (dFrom < closestFromKm) {
        closestFromKm = dFrom;
        closestFromIdx = i;
      }
      const dTo = haversineKm(toLat, toLng, lat, lng);
      if (dTo < closestToKm) {
        closestToKm = dTo;
        closestToIdx = i;
      }
    }

    if (
      closestFromIdx === -1 ||
      closestToIdx === -1 ||
      closestFromIdx === closestToIdx
    ) {
      continue;
    }

    const lo = Math.min(closestFromIdx, closestToIdx);
    const hi = Math.max(closestFromIdx, closestToIdx);
    const segStops = route.stops.slice(lo, hi + 1);
    if (closestFromIdx > closestToIdx) segStops.reverse();

    const segmentCoords: [number, number][] = segStops
      .map((idx) => network.stops[idx])
      .filter(Boolean)
      .map(([, lat, lng]) => [lng, lat]);

    let rideKm = 0;
    for (let i = 1; i < segmentCoords.length; i++) {
      rideKm +=
        haversineKm(
          segmentCoords[i - 1][1],
          segmentCoords[i - 1][0],
          segmentCoords[i][1],
          segmentCoords[i][0]
        ) * 1.15;
    }
    rideKm = Math.max(0.4, Math.round(rideKm * 10) / 10);

    const boardWalkMeters = Math.round(closestFromKm * 1200);
    const alightWalkMeters = Math.round(closestToKm * 1200);
    const walkMin = Math.round((boardWalkMeters + alightWalkMeters) / 75);
    const waitMin = Math.max(3, Math.round(route.headway * 0.5));
    const rideMin = Math.max(4, Math.round(rideKm * 3.6));
    const estimatedMinutes = walkMin + waitMin + rideMin;

    const fare =
      route.cat === "mikrotrans"
        ? 0
        : isMorningPromo
        ? 2000
        : route.fare;

    // Prefer Mikrotrans (free!) and shorter walk + ride time
    const score =
      estimatedMinutes +
      (closestFromKm + closestToKm) * 18 +
      (route.cat === "mikrotrans" ? -4 : 0);

    if (score < bestScore) {
      bestScore = score;
      const boardStop = network.stops[route.stops[closestFromIdx]];
      const alightStop = network.stops[route.stops[closestToIdx]];
      best = {
        route,
        boardStopName: boardStop[0],
        alightStopName: alightStop[0],
        boardWalkMeters,
        alightWalkMeters,
        rideDistanceKm: rideKm,
        estimatedMinutes,
        fare,
        segmentCoords,
      };
    }
  }

  return best;
}

export const GTFS_CATEGORY_META: Record<
  GtfsCategory,
  { label: string; shortLabel: string; color: string }
> = {
  mikrotrans: {
    label: "Mikrotrans (JAK)",
    shortLabel: "Mikrotrans",
    color: "#0F766E",
  },
  non_brt: {
    label: "Non-BRT / Feeder",
    shortLabel: "Non-BRT",
    color: "#0369A1",
  },
  brt: {
    label: "BRT & Sub-Koridor",
    shortLabel: "BRT",
    color: "#B91C1C",
  },
  transjabodetabek: {
    label: "Transjabodetabek",
    shortLabel: "Transjabo",
    color: "#B45309",
  },
  royaltrans: {
    label: "Royaltrans (Premium)",
    shortLabel: "Royaltrans",
    color: "#4338CA",
  },
  wisata: {
    label: "Bus Wisata (Gratis)",
    shortLabel: "Wisata",
    color: "#BE185D",
  },
};
