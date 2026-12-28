import { APP_VERSION } from "./appVersion";
import { haversineKm } from "./routing";
import { Station, TransitMode } from "./types";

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
  boardCoords: [number, number]; // [lng, lat]
  alightCoords: [number, number]; // [lng, lat]
  boardWalkMeters: number;
  alightWalkMeters: number;
  rideDistanceKm: number;
  rideMinutes: number;
  waitMinutes: number;
  estimatedMinutes: number;
  fare: number;
  stopNames: string[];
  segmentCoords: [number, number][];
}

export interface GtfsStationBridge extends GtfsFeederMatch {
  station: Station;
}

export interface GtfsStopSearchResult {
  stopIndex: number;
  name: string;
  lat: number;
  lng: number;
  routeCodes: string[];
  primaryCategory: GtfsCategory;
  categoryLabel: string;
  badgeColor: string;
  routeCount: number;
}

let cachedGtfs: GtfsNetworkData | null = null;
let inflightPromise: Promise<GtfsNetworkData | null> | null = null;

/**
 * Ensures bright-yellow or near-white GTFS route hex colors stay crisp and readable
 * both on white badge text and on light map tiles.
 */
function ensureReadableGtfsColor(hex: string | undefined, cat: GtfsCategory): string {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) {
    return GTFS_CATEGORY_META[cat].color;
  }
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  // Relative luminance (0..255); if too light for white text (e.g. #FFFF00), use rich amber/category color
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  if (luminance > 178) {
    return cat === "transjabodetabek" ? "#B45309" : GTFS_CATEGORY_META[cat].color;
  }
  return hex;
}

export async function loadGtfsNetwork(): Promise<GtfsNetworkData | null> {
  if (cachedGtfs) return cachedGtfs;
  if (inflightPromise) return inflightPromise;

  inflightPromise = fetch(`/data/tj-gtfs-network.json?v=${APP_VERSION}`)
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as GtfsNetworkData;
      if (!data || !Array.isArray(data.routes) || !Array.isArray(data.stops)) {
        return null;
      }
      for (let i = 0; i < data.routes.length; i++) {
        const r = data.routes[i];
        r.color = ensureReadableGtfsColor(r.color, r.cat);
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

export function isGtfsCategoryAllowed(
  cat: GtfsCategory,
  allowedModes: Set<TransitMode>
): boolean {
  switch (cat) {
    case "non_brt":
    case "brt":
      return allowedModes.has("transjakarta");
    case "transjabodetabek":
      return (
        allowedModes.has("transjabodetabek") ||
        allowedModes.has("transjakarta")
      );
    case "mikrotrans":
      return allowedModes.has("jaklingko");
    case "royaltrans":
    case "wisata":
      return false;
  }
}

export function gtfsCategoryToMode(cat: GtfsCategory): TransitMode {
  if (cat === "mikrotrans") return "jaklingko";
  if (cat === "transjabodetabek") return "transjabodetabek";
  return "transjakarta";
}

/**
 * Slices the real road/highway geometry (`route.path`) between boarding and alighting stops
 * so express Non-BRT routes (like 7C/7R/7T/7U along Tol Jagorawi) draw real road curves.
 */
function sliceGtfsRoutePath(
  route: GtfsRouteItem,
  boardLat: number,
  boardLng: number,
  alightLat: number,
  alightLng: number,
  fallbackStopCoords: [number, number][]
): [number, number][] {
  const path = route.path;
  if (!path || path.length < 2) {
    return fallbackStopCoords;
  }

  let bestFromIdx = 0;
  let bestFromDist = Infinity;
  let bestToIdx = 0;
  let bestToDist = Infinity;

  for (let i = 0; i < path.length; i++) {
    const [pLng, pLat] = path[i];
    const df = haversineKm(boardLat, boardLng, pLat, pLng);
    if (df < bestFromDist) {
      bestFromDist = df;
      bestFromIdx = i;
    }
    const dt = haversineKm(alightLat, alightLng, pLat, pLng);
    if (dt < bestToDist) {
      bestToDist = dt;
      bestToIdx = i;
    }
  }

  if (bestFromIdx === bestToIdx || bestFromDist > 1.8 || bestToDist > 1.8) {
    return fallbackStopCoords;
  }

  const lo = Math.min(bestFromIdx, bestToIdx);
  const hi = Math.max(bestFromIdx, bestToIdx);
  const sliced = path.slice(lo, hi + 1);
  if (bestFromIdx > bestToIdx) sliced.reverse();

  return [[boardLng, boardLat], ...sliced, [alightLng, alightLat]];
}

function estimateSegmentRideMinutes(
  cat: GtfsCategory,
  rideKm: number
): number {
  if (cat === "mikrotrans") {
    return Math.max(4, Math.round(rideKm * 3.8));
  }
  // Long Non-BRT / Transjabodetabek express corridors (e.g. 7C/7R/7T/7U via Tol Jagorawi) travel faster (~30 km/h)
  if (rideKm >= 7) {
    return Math.max(12, Math.round(rideKm * 2.15 + 4));
  }
  return Math.max(4, Math.round(rideKm * 3.1));
}

function buildFeederMatchFromIndices(
  network: GtfsNetworkData,
  route: GtfsRouteItem,
  fromIdx: number,
  toIdx: number,
  dFromKm: number,
  dToKm: number,
  isMorningPromo: boolean,
  isDki2027Fare = false
): GtfsFeederMatch {
  const lo = Math.min(fromIdx, toIdx);
  const hi = Math.max(fromIdx, toIdx);
  const segStopIndices = route.stops.slice(lo, hi + 1);
  if (fromIdx > toIdx) segStopIndices.reverse();

  const resolvedSeg = segStopIndices
    .map((idx) => network.stops[idx])
    .filter(Boolean);

  const boardStop = resolvedSeg[0] ?? network.stops[route.stops[fromIdx]];
  const alightStop =
    resolvedSeg[resolvedSeg.length - 1] ?? network.stops[route.stops[toIdx]];

  const fallbackCoords: [number, number][] = resolvedSeg.map(([, lat, lng]) => [
    lng,
    lat,
  ]);
  const segmentCoords = sliceGtfsRoutePath(
    route,
    boardStop[1],
    boardStop[2],
    alightStop[1],
    alightStop[2],
    fallbackCoords
  );

  let rideKm = 0;
  for (let i = 1; i < segmentCoords.length; i++) {
    rideKm +=
      haversineKm(
        segmentCoords[i - 1][1],
        segmentCoords[i - 1][0],
        segmentCoords[i][1],
        segmentCoords[i][0]
      ) * 1.08;
  }
  rideKm = Math.max(0.4, Math.round(rideKm * 10) / 10);

  const boardWalkMeters = Math.round(dFromKm * 1200);
  const alightWalkMeters = Math.round(dToKm * 1200);
  const walkMin = Math.round((boardWalkMeters + alightWalkMeters) / 75);
  const waitMinutes = Math.max(3, Math.round(route.headway * 0.5));
  const rideMinutes = estimateSegmentRideMinutes(route.cat, rideKm);
  const estimatedMinutes = walkMin + waitMinutes + rideMinutes;

  const fare = isDki2027Fare
    ? route.cat === "mikrotrans"
      ? 2000
      : route.cat === "transjabodetabek"
      ? Math.min(10000, Math.max(5000, Math.round((2500 + rideKm * 250) / 500) * 500))
      : route.cat === "brt" || route.cat === "non_brt"
      ? 5000
      : route.fare
    : route.cat === "mikrotrans"
    ? 0
    : isMorningPromo
    ? 2000
    : route.fare;

  // Deduplicate consecutive identical stop names for clean display
  const stopNames: string[] = [];
  for (const s of resolvedSeg) {
    if (stopNames[stopNames.length - 1] !== s[0]) {
      stopNames.push(s[0]);
    }
  }

  return {
    route,
    boardStopName: boardStop[0],
    alightStopName: alightStop[0],
    boardCoords: [boardStop[2], boardStop[1]],
    alightCoords: [alightStop[2], alightStop[1]],
    boardWalkMeters,
    alightWalkMeters,
    rideDistanceKm: rideKm,
    rideMinutes,
    waitMinutes,
    estimatedMinutes,
    fare,
    stopNames,
    segmentCoords,
  };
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
  isMorningPromo = false,
  allowedModes?: Set<TransitMode>,
  isDki2027Fare = false
): GtfsFeederMatch | null {
  if (!network) return null;

  const MAX_WALK_KM = 0.85;
  let best: GtfsFeederMatch | null = null;
  let bestScore = Infinity;

  for (const route of network.routes) {
    if (allowedModes) {
      if (!isGtfsCategoryAllowed(route.cat, allowedModes)) continue;
    } else if (
      route.cat !== "mikrotrans" &&
      route.cat !== "non_brt" &&
      route.cat !== "transjabodetabek" &&
      route.cat !== "brt"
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

    const match = buildFeederMatchFromIndices(
      network,
      route,
      closestFromIdx,
      closestToIdx,
      closestFromKm,
      closestToKm,
      isMorningPromo,
      isDki2027Fare
    );

    const score =
      match.estimatedMinutes +
      (closestFromKm + closestToKm) * 18 +
      (route.cat === "mikrotrans" ? -4 : route.cat === "non_brt" ? -2 : 0);

    if (score < bestScore) {
      bestScore = score;
      best = match;
    }
  }

  return best;
}

/**
 * Discovers ALL reachable core transit hub stations bridged by official GTFS Non-BRT,
 * Transjabodetabek, BRT, or Mikrotrans routes passing near `lat, lng` (even if the hub
 * station is 10–25 km away, like Non-BRT 7C Cibubur -> Cawang Cililitan / Cawang Sentral!).
 */
export function findGtfsStationBridges(
  network: GtfsNetworkData | null,
  lat: number,
  lng: number,
  stage: "first_mile" | "last_mile",
  allowedModes: Set<TransitMode>,
  candidateStations: Station[],
  isMorningPromo = false,
  maxStations = 10,
  isDki2027Fare = false
): GtfsStationBridge[] {
  if (!network || candidateStations.length === 0) return [];

  const MAX_USER_WALK_KM = 0.95;
  const bestByStation = new Map<
    string,
    { bridge: GtfsStationBridge; score: number }
  >();

  for (const route of network.routes) {
    if (!isGtfsCategoryAllowed(route.cat, allowedModes)) continue;

    // 1. Check if this route passes near the user's origin/destination point
    let userStopIdx = -1;
    let userStopKm = MAX_USER_WALK_KM;

    for (let i = 0; i < route.stops.length; i++) {
      const st = network.stops[route.stops[i]];
      if (!st) continue;
      const d = haversineKm(lat, lng, st[1], st[2]);
      if (d < userStopKm) {
        userStopKm = d;
        userStopIdx = i;
      }
    }

    if (userStopIdx === -1) continue;

    // 2. Scan which core stations this route reaches (e.g. 7C -> Cawang Cililitan & Cawang Sentral)
    const hubSnapKm = route.cat === "mikrotrans" ? 0.65 : 0.98;

    for (const coreSt of candidateStations) {
      let bestCoreStopIdx = -1;
      let bestCoreStopKm = hubSnapKm;

      for (let i = 0; i < route.stops.length; i++) {
        if (i === userStopIdx) continue;
        const st = network.stops[route.stops[i]];
        if (!st) continue;
        // Fast bounding-box pre-filter (~1.1 km)
        if (
          Math.abs(st[1] - coreSt.lat) > 0.011 ||
          Math.abs(st[2] - coreSt.lng) > 0.011
        ) {
          continue;
        }
        const d = haversineKm(coreSt.lat, coreSt.lng, st[1], st[2]);
        if (d < bestCoreStopKm) {
          bestCoreStopKm = d;
          bestCoreStopIdx = i;
        }
      }

      if (bestCoreStopIdx === -1) continue;

      const fromIdx = stage === "first_mile" ? userStopIdx : bestCoreStopIdx;
      const toIdx = stage === "first_mile" ? bestCoreStopIdx : userStopIdx;
      const dFrom = stage === "first_mile" ? userStopKm : bestCoreStopKm;
      const dTo = stage === "first_mile" ? bestCoreStopKm : userStopKm;

      const match = buildFeederMatchFromIndices(
        network,
        route,
        fromIdx,
        toIdx,
        dFrom,
        dTo,
        isMorningPromo,
        isDki2027Fare
      );

      // Ignore trivial micro-hops where walking directly is already faster
      if (match.rideDistanceKm < 0.7) continue;

      const catBonus =
        route.cat === "non_brt"
          ? -3
          : route.cat === "mikrotrans"
          ? -4
          : route.cat === "transjabodetabek"
          ? -2
          : 0;
      const score = match.estimatedMinutes + (dFrom + dTo) * 16 + catBonus;

      const existing = bestByStation.get(coreSt.id);
      if (!existing || score < existing.score) {
        bestByStation.set(coreSt.id, {
          bridge: { ...match, station: coreSt },
          score,
        });
      }
    }
  }

  return Array.from(bestByStation.values())
    .sort((a, b) => a.score - b.score)
    .slice(0, maxStations)
    .map((item) => item.bridge);
}

/**
 * Finds direct single-bus official GTFS Non-BRT / Transjabodetabek / Mikrotrans / BRT routes
 * connecting origin directly to destination with 0 transit (e.g. 7C Cibubur -> Cawang Cililitan,
 * 7R Cibubur -> Semanggi/Pluit, 7U Cibubur -> Matraman/Ancol, 7V Cibubur -> Kampung Rambutan).
 */
export function findDirectGtfsMatches(
  network: GtfsNetworkData | null,
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  allowedModes: Set<TransitMode>,
  isMorningPromo = false,
  limit = 2,
  isDki2027Fare = false
): GtfsFeederMatch[] {
  if (!network) return [];

  const straightKm = haversineKm(fromLat, fromLng, toLat, toLng);
  if (straightKm < 0.65) return [];

  const MAX_WALK_KM = 0.95;
  const matches: Array<{ match: GtfsFeederMatch; score: number }> = [];

  for (const route of network.routes) {
    if (!isGtfsCategoryAllowed(route.cat, allowedModes)) continue;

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

    const match = buildFeederMatchFromIndices(
      network,
      route,
      closestFromIdx,
      closestToIdx,
      closestFromKm,
      closestToKm,
      isMorningPromo,
      isDki2027Fare
    );

    if (match.rideDistanceKm < 0.7) continue;

    const score =
      match.estimatedMinutes +
      (closestFromKm + closestToKm) * 18 +
      (route.cat === "non_brt" ? -3 : route.cat === "mikrotrans" ? -2 : 0);

    matches.push({ match, score });
  }

  return matches
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((m) => m.match);
}

interface IndexedGtfsStop {
  stopIndex: number;
  name: string;
  nameLower: string;
  lat: number;
  lng: number;
  routeCodes: string[];
  searchBlob: string;
  primaryCategory: GtfsCategory;
  routeCount: number;
}

const stopSearchIndexCache = new WeakMap<GtfsNetworkData, IndexedGtfsStop[]>();

const CATEGORY_PRIORITY: Record<GtfsCategory, number> = {
  non_brt: 1,
  transjabodetabek: 2,
  brt: 3,
  mikrotrans: 4,
  royaltrans: 5,
  wisata: 6,
};

function getOrBuildStopSearchIndex(
  network: GtfsNetworkData
): IndexedGtfsStop[] {
  const existing = stopSearchIndexCache.get(network);
  if (existing) return existing;

  const stopRoutes = new Map<
    number,
    { codeRank: Map<string, number>; bestCat: GtfsCategory; bestRank: number }
  >();

  for (const route of network.routes) {
    const rank = CATEGORY_PRIORITY[route.cat] ?? 9;
    for (let i = 0; i < route.stops.length; i++) {
      const stopIdx = route.stops[i];
      let entry = stopRoutes.get(stopIdx);
      if (!entry) {
        entry = {
          codeRank: new Map<string, number>(),
          bestCat: route.cat,
          bestRank: rank,
        };
        stopRoutes.set(stopIdx, entry);
      }
      const prevRank = entry.codeRank.get(route.code);
      if (prevRank === undefined || rank < prevRank) {
        entry.codeRank.set(route.code, rank);
      }
      if (rank < entry.bestRank) {
        entry.bestRank = rank;
        entry.bestCat = route.cat;
      }
    }
  }

  const indexed: IndexedGtfsStop[] = [];
  for (let i = 0; i < network.stops.length; i++) {
    const st = network.stops[i];
    const meta = stopRoutes.get(i);
    if (!st || !meta || meta.codeRank.size === 0) continue;

    // Put Non-BRT / Transjabo / BRT / Mikrotrans codes first (e.g. 7C, 7R, 7T before Royaltrans 1K, 1T)
    const codes = Array.from(meta.codeRank.entries())
      .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
      .map(([code]) => code);
    const nameLower = st[0].toLowerCase();
    indexed.push({
      stopIndex: i,
      name: st[0],
      nameLower,
      lat: st[1],
      lng: st[2],
      routeCodes: codes,
      searchBlob: `${nameLower} ${codes.join(" ").toLowerCase()}`,
      primaryCategory: meta.bestCat,
      routeCount: codes.length,
    });
  }

  // Sort high-connectivity Non-BRT / hub stops first so searches like "cibubur" surface Cibubur Junction immediately!
  indexed.sort((a, b) => {
    const rankDiff =
      (CATEGORY_PRIORITY[a.primaryCategory] ?? 9) -
      (CATEGORY_PRIORITY[b.primaryCategory] ?? 9);
    if (b.routeCount !== a.routeCount) return b.routeCount - a.routeCount;
    return rankDiff;
  });

  stopSearchIndexCache.set(network, indexed);
  return indexed;
}

/**
 * Fast client-side search over all 7,045 official Transjakarta GTFS bus stops
 * (supports stop names like "Cibubur Junction", "Buperta" AND route codes like "7C", "7R", "7P").
 */
export function searchGtfsStops(
  network: GtfsNetworkData | null,
  rawQuery: string,
  limit = 6
): GtfsStopSearchResult[] {
  if (!network) return [];
  const trimmed = rawQuery.trim().toLowerCase();
  if (trimmed.length < 2) return [];

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  const index = getOrBuildStopSearchIndex(network);

  const scored: Array<{ item: IndexedGtfsStop; score: number }> = [];
  const seenNameCoord = new Set<string>();

  for (let i = 0; i < index.length; i++) {
    const item = index[i];
    let matched = true;
    for (let t = 0; t < tokens.length; t++) {
      if (!item.searchBlob.includes(tokens[t])) {
        matched = false;
        break;
      }
    }
    if (!matched) continue;

    // Deduplicate nearly identical opposite-side stops with the same name
    const dedupKey = `${item.nameLower}@${item.lat.toFixed(3)},${item.lng.toFixed(3)}`;
    if (seenNameCoord.has(dedupKey)) continue;
    seenNameCoord.add(dedupKey);

    let score = 100 - Math.min(40, item.routeCount * 5);
    if (item.nameLower === trimmed) score -= 50;
    else if (item.nameLower.startsWith(trimmed)) score -= 28;
    else if (item.routeCodes.some((c) => c.toLowerCase() === trimmed)) {
      score -= 32;
    }
    if (item.primaryCategory === "non_brt") score -= 8;
    else if (item.primaryCategory === "transjabodetabek") score -= 6;

    scored.push({ item, score });
    if (scored.length >= 60) break;
  }

  return scored
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map(({ item }) => {
      const catMeta = GTFS_CATEGORY_META[item.primaryCategory];
      return {
        stopIndex: item.stopIndex,
        name: item.name,
        lat: item.lat,
        lng: item.lng,
        routeCodes: item.routeCodes,
        primaryCategory: item.primaryCategory,
        categoryLabel: catMeta.shortLabel,
        badgeColor: catMeta.color,
        routeCount: item.routeCount,
      };
    });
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
