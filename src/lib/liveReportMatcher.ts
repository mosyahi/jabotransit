import { STATION_MAP } from "./transitData";
import { RouteLeg, RouteOption } from "./types";

export type LiveReportCategory =
  | "Kepadatan"
  | "Hujan / Genangan"
  | "Fasilitas"
  | "Pengalihan"
  | "Lancar";

export interface LiveReportItem {
  id: string;
  area: string;
  category: LiveReportCategory;
  message: string;
  reporter_name: string;
  confirm_count: number;
  created_at: string;
}

export interface MatchedRouteAlert {
  report: LiveReportItem;
  matchedPlace: string;
  isAdverse: boolean;
  severityRank: number; // lower = more urgent
}

const AREA_MATCH_RULES: Record<
  string,
  { stationIds?: string[]; lineIds?: string[]; stationPrefix?: string[] }
> = {
  "Stasiun Manggarai": {
    stationIds: ["krl-manggarai", "tj-manggarai"],
  },
  "TOD Dukuh Atas": {
    stationIds: [
      "krl-sudirman",
      "kab-bni-city",
      "mrt-dukuh-atas",
      "lrtjbd-dukuh-atas",
      "tj-dukuh-atas",
    ],
  },
  "Hub CSW / ASEAN": {
    stationIds: ["mrt-asean", "tj-csw", "tj-blok-m", "mrt-blok-m"],
  },
  "Stasiun Tanah Abang": {
    stationIds: ["krl-tanah-abang", "tj-tanah-abang"],
  },
  "Stasiun Cawang / Cikoko": {
    stationIds: [
      "krl-cawang",
      "lrtjbd-cikoko",
      "lrtjbd-cawang",
      "tj-cawang-uk",
    ],
  },
  "LRTJ Kelapa Gading – Manggarai": {
    lineIds: ["lrtjkt-1"],
    stationPrefix: ["lrtjkt-"],
  },
  "Stasiun Bekasi": {
    stationIds: ["krl-bekasi", "lrtjbd-bekasi-barat"],
  },
  "Stasiun Bogor": {
    stationIds: ["krl-bogor", "tjabo-bogor"],
  },
  "Stasiun Depok Baru / UI": {
    stationIds: ["krl-depok-baru", "krl-ui", "krl-pondok-cina", "krl-depok"],
  },
  "Stasiun Rawa Buntu / BSD": {
    stationIds: ["krl-rawa-buntu", "krl-serpong", "krl-cisauk", "tjabo-bsd"],
  },
  "Stasiun Jatake": {
    stationIds: ["krl-jatake"],
  },
  "Koridor 1 (Sudirman – Thamrin)": {
    lineIds: ["tj-kor1"],
    stationIds: [
      "tj-blok-m",
      "tj-csw",
      "tj-senayan",
      "tj-semanggi",
      "tj-dukuh-atas",
      "tj-bundaran-hi",
      "tj-monas",
      "tj-harmoni",
      "tj-kota",
    ],
  },
  "Koridor 13 (Ciledug – Tendean)": {
    lineIds: ["tj-kor13"],
    stationIds: ["tj-puri-beta", "tj-csw", "tj-tendean"],
  },
  "Bandara Soekarno-Hatta": {
    lineIds: ["ka-bandara-soetta", "tjabo-sh1"],
    stationIds: ["kab-soetta"],
  },
};

function getSeverityRank(category: LiveReportCategory): number {
  switch (category) {
    case "Pengalihan":
      return 1;
    case "Hujan / Genangan":
      return 2;
    case "Kepadatan":
      return 3;
    case "Fasilitas":
      return 4;
    case "Lancar":
      return 5;
  }
}

export function isAdverseCategory(category: LiveReportCategory): boolean {
  return category !== "Lancar";
}

function collectStationsAndLinesFromLegs(legs: RouteLeg[]): {
  stationIds: Set<string>;
  lineIds: Set<string>;
  stationKeywords: string[];
} {
  const stationIds = new Set<string>();
  const lineIds = new Set<string>();

  for (const leg of legs) {
    if (leg.type === "ride") {
      lineIds.add(leg.lineId);
      leg.stationIds.forEach((id) => stationIds.add(id));
    } else if (leg.type === "transfer") {
      stationIds.add(leg.fromStationId);
      stationIds.add(leg.toStationId);
    } else if (leg.type === "access") {
      stationIds.add(leg.stationId);
    } else if (leg.type === "waypoint" && leg.stationId) {
      stationIds.add(leg.stationId);
    }
  }

  const stationKeywords: string[] = [];
  for (const id of stationIds) {
    const st = STATION_MAP[id];
    if (!st) continue;
    const clean = st.name
      .replace(
        /^(Stasiun|Halte TJ|Halte Transjabodetabek|Halte Mikrotrans|MRT|LRTJ|LRT)\s+/i,
        ""
      )
      .split("(")[0]
      .trim()
      .toLowerCase();
    if (clean.length >= 4) {
      stationKeywords.push(clean);
    }
  }

  return { stationIds, lineIds, stationKeywords };
}

function matchReportAgainstSet(
  report: LiveReportItem,
  stationIds: Set<string>,
  lineIds: Set<string>,
  stationKeywords: string[]
): string | null {
  const rule = AREA_MATCH_RULES[report.area];
  if (rule) {
    if (rule.lineIds?.some((lid) => lineIds.has(lid))) {
      return report.area;
    }
    if (rule.stationIds?.some((sid) => stationIds.has(sid))) {
      return report.area;
    }
    if (rule.stationPrefix) {
      for (const sid of stationIds) {
        if (rule.stationPrefix.some((p) => sid.startsWith(p))) {
          return report.area;
        }
      }
    }
    return null;
  }

  // Fallback keyword match for "Area Jabodetabek Lainnya" or custom area names
  const hay = `${report.area} ${report.message}`.toLowerCase();
  for (const kw of stationKeywords) {
    if (hay.includes(kw)) {
      return report.area;
    }
  }
  return null;
}

/**
 * Matches fresh community reports (within the last 6 hours) against any RouteOption,
 * sorted with the most urgent & freshest reports first.
 */
export function matchLiveReportsToRoute(
  route: RouteOption,
  reports: LiveReportItem[],
  nowMs: number | null
): MatchedRouteAlert[] {
  if (!reports || reports.length === 0) return [];
  const refMs = nowMs ?? Date.now();
  const MAX_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours fresh window

  const { stationIds, lineIds, stationKeywords } =
    collectStationsAndLinesFromLegs(route.legs);

  const matched: MatchedRouteAlert[] = [];

  for (const rep of reports) {
    const ts = Date.parse(rep.created_at);
    if (!Number.isFinite(ts)) continue;
    const ageMs = refMs - ts;
    if (ageMs < -60_000 || ageMs > MAX_AGE_MS) continue;

    const place = matchReportAgainstSet(
      rep,
      stationIds,
      lineIds,
      stationKeywords
    );
    if (!place) continue;

    matched.push({
      report: rep,
      matchedPlace: place,
      isAdverse: isAdverseCategory(rep.category),
      severityRank: getSeverityRank(rep.category),
    });
  }

  matched.sort((a, b) => {
    if (a.severityRank !== b.severityRank) {
      return a.severityRank - b.severityRank;
    }
    return Date.parse(b.report.created_at) - Date.parse(a.report.created_at);
  });

  return matched.slice(0, 3);
}

/**
 * Matches fresh community reports to a single active step (for LiveTripNavigator).
 */
export function matchLiveReportsToLeg(
  leg: RouteLeg,
  reports: LiveReportItem[],
  nowMs: number | null
): MatchedRouteAlert[] {
  if (!reports || reports.length === 0) return [];
  const refMs = nowMs ?? Date.now();
  const MAX_AGE_MS = 6 * 60 * 60 * 1000;
  const { stationIds, lineIds, stationKeywords } =
    collectStationsAndLinesFromLegs([leg]);

  const matched: MatchedRouteAlert[] = [];
  for (const rep of reports) {
    const ts = Date.parse(rep.created_at);
    if (!Number.isFinite(ts) || refMs - ts > MAX_AGE_MS) continue;
    const place = matchReportAgainstSet(
      rep,
      stationIds,
      lineIds,
      stationKeywords
    );
    if (!place) continue;
    matched.push({
      report: rep,
      matchedPlace: place,
      isAdverse: isAdverseCategory(rep.category),
      severityRank: getSeverityRank(rep.category),
    });
  }

  matched.sort((a, b) => a.severityRank - b.severityRank);
  return matched.slice(0, 1);
}

export function formatReportAgeId(
  isoDate: string,
  nowMs: number | null
): string {
  if (nowMs === null) return "Baru saja";
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return "Baru saja";
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60_000));
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  return `${diffHour} jam lalu`;
}
