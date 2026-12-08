import { NextResponse } from "next/server";
import {
  MODE_META,
  MODE_ORDER,
  STATIONS,
  TRANSFER_LINKS,
  TRANSIT_LINES,
} from "@/lib/transitData";
import { POPULAR_DESTINATIONS } from "@/lib/popularDestinations";

/**
 * 100% static build-time JSON dataset API for mobile apps (Flutter/React Native)
 * and open-source contributors. Zero runtime Vercel Function CPU/invocations!
 */
export const dynamic = "force-static";

export function GET() {
  const payload = {
    name: "JaboTransit Public Transit Network API",
    version: "1.0.0",
    license: "MIT",
    source: "https://github.com/mosyahi/jabotransit",
    stats: {
      modes: MODE_ORDER.length,
      coreStations: STATIONS.length,
      coreLines: TRANSIT_LINES.length,
      transferLinks: TRANSFER_LINKS.length,
      popularDestinations: POPULAR_DESTINATIONS.length,
    },
    endpoints: {
      network: "https://jabotransit.vercel.app/api/v1/network",
      gtfsTransjakarta: "https://jabotransit.vercel.app/data/tj-gtfs-network.json",
      roadShapes: "https://jabotransit.vercel.app/data/core-road-shapes.json",
      liveInfo: "https://jabotransit.vercel.app/api/live-info",
      liveReportsReadOnly: "https://jabotransit.vercel.app/api/reports",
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
  };

  return NextResponse.json(payload, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
