import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import {
  MODE_META,
  MODE_ORDER,
  STATIONS,
  TRANSFER_LINKS,
  TRANSIT_LINES,
} from "@/lib/transitData";
import { POPULAR_DESTINATIONS } from "@/lib/popularDestinations";
import { SITE_URL } from "@/lib/siteConfig";
import { APP_VERSION } from "@/lib/appVersion";
import { PARK_AND_RIDE_MAP } from "@/lib/parkAndRide";
import {
  SPECIAL_FARE_ELIGIBLE_MODES,
  SPECIAL_FARE_RULES,
} from "@/lib/specialFareEvents";

/**
 * 100% static build-time JSON dataset API for mobile apps (Flutter/React Native)
 * and open-source contributors. Zero runtime Vercel Function CPU/invocations!
 */
export const dynamic = "force-static";

interface GtfsMetaStats {
  gtfsRoutes: number;
  gtfsStops: number;
  gtfsUpdatedAt: string | null;
}

function readGtfsMetaStats(): GtfsMetaStats {
  try {
    const filePath = path.join(
      process.cwd(),
      "public",
      "data",
      "tj-gtfs-network.json"
    );
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as {
      updatedAt?: string;
      routes?: unknown[];
      stops?: unknown[];
    };
    return {
      gtfsRoutes: Array.isArray(parsed.routes) ? parsed.routes.length : 241,
      gtfsStops: Array.isArray(parsed.stops) ? parsed.stops.length : 7045,
      gtfsUpdatedAt:
        typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return {
      gtfsRoutes: 241,
      gtfsStops: 7045,
      gtfsUpdatedAt: null,
    };
  }
}

const RETIRED_STATIONS = [
  {
    id: "krl-karet",
    name: "Stasiun Karet",
    effectiveDate: "2026-09-01",
    replacedByStationId: "kab-bni-city",
    note: "Mulai 1 September 2026 operasional penumpang Stasiun Karet diintegrasikan ke Stasiun BNI City / Sudirman Baru.",
  },
];

export function GET() {
  const gtfsMeta = readGtfsMetaStats();
  const parkAndRide = Object.values(PARK_AND_RIDE_MAP);

  const payload = {
    name: "JaboTransit Public Transit Network API",
    version: "1.1.0",
    appVersion: `v${APP_VERSION}`,
    baseUrl: SITE_URL,
    generatedAt: new Date().toISOString(),
    license: "MIT",
    source: "https://github.com/mosyahi/jabotransit",
    stats: {
      modes: MODE_ORDER.length,
      coreStations: STATIONS.length,
      coreLines: TRANSIT_LINES.length,
      transferLinks: TRANSFER_LINKS.length,
      popularDestinations: POPULAR_DESTINATIONS.length,
      parkAndRideHubs: parkAndRide.length,
      specialFareEvents: SPECIAL_FARE_RULES.length,
      gtfsRoutes: gtfsMeta.gtfsRoutes,
      gtfsStops: gtfsMeta.gtfsStops,
      gtfsUpdatedAt: gtfsMeta.gtfsUpdatedAt,
    },
    endpoints: {
      network: `${SITE_URL}/api/v1/network`,
      gtfsTransjakarta: `${SITE_URL}/data/tj-gtfs-network.json`,
      roadShapes: `${SITE_URL}/data/core-road-shapes.json`,
      liveInfo: `${SITE_URL}/api/live-info`,
      liveReports: `${SITE_URL}/api/reports`,
      liveReportsReadOnly: `${SITE_URL}/api/reports`,
      geocode: `${SITE_URL}/api/geocode`,
      roadPath: `${SITE_URL}/api/road-path`,
      communitySuggestions: `${SITE_URL}/api/community`,
      presence: `${SITE_URL}/api/presence`,
    },
    modes: MODE_ORDER.map((id) => MODE_META[id]),
    stations: STATIONS,
    lines: TRANSIT_LINES.map((line) => ({
      id: line.id,
      code: line.code,
      name: line.name,
      mode: line.mode,
      color: line.color,
      headwayMinutes: line.headwayMinutes,
      peakHeadwayMinutes: line.peakHeadwayMinutes,
      firstDeparture: line.firstDeparture,
      lastDeparture: line.lastDeparture,
      operatingHours: line.operatingHours,
      description: line.description,
      fareNote: line.fareNote,
      isUpdated2026: Boolean(line.isUpdated2026),
      stops: line.stops.map((s) => ({
        stationId: s.stationId,
        minutesFromPrev: s.minutesFromPrev,
      })),
    })),
    transferLinks: TRANSFER_LINKS,
    popularDestinations: POPULAR_DESTINATIONS,
    parkAndRide,
    specialFareEvents: {
      eligibleModes: SPECIAL_FARE_ELIGIBLE_MODES,
      rules: SPECIAL_FARE_RULES,
    },
    retiredStations: RETIRED_STATIONS,
  };

  return NextResponse.json(payload, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
