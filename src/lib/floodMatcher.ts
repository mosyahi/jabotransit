import { STATIONS } from "./transitData";
import { LiveFloodPoint, RouteOption } from "./types";

export interface MatchedRouteFlood {
  flood: LiveFloodPoint;
  stationName: string;
  distanceMeters: number;
}

function approxDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dy = (lat2 - lat1) * 111_320;
  const dx = (lng2 - lng1) * 110_600;
  return Math.round(Math.hypot(dx, dy));
}

function floodSeverityRank(severity: LiveFloodPoint["severity"]): number {
  if (severity === "tinggi") return 1;
  if (severity === "sedang") return 2;
  return 3;
}

/**
 * Matches active flood points (<= 650m) against stations and access points along a route.
 */
export function matchFloodsToRoute(
  route: RouteOption,
  floods: LiveFloodPoint[] | undefined,
  maxDistanceMeters = 650
): MatchedRouteFlood[] {
  if (!floods || floods.length === 0) return [];

  const checkPoints: Array<{ name: string; lat: number; lng: number }> = [];
  const seenStationIds = new Set<string>();

  for (const leg of route.legs) {
    if (leg.type === "ride") {
      for (const sid of leg.stationIds) {
        if (seenStationIds.has(sid)) continue;
        seenStationIds.add(sid);
        const st = STATIONS.find((s) => s.id === sid);
        if (st) {
          checkPoints.push({ name: st.name, lat: st.lat, lng: st.lng });
        }
      }
    } else if (leg.type === "transfer") {
      for (const sid of [leg.fromStationId, leg.toStationId]) {
        if (seenStationIds.has(sid)) continue;
        seenStationIds.add(sid);
        const st = STATIONS.find((s) => s.id === sid);
        if (st) {
          checkPoints.push({ name: st.name, lat: st.lat, lng: st.lng });
        }
      }
    } else if (leg.type === "access") {
      checkPoints.push({
        name: leg.fromName,
        lat: leg.fromCoords[1],
        lng: leg.fromCoords[0],
      });
      checkPoints.push({
        name: leg.toName,
        lat: leg.toCoords[1],
        lng: leg.toCoords[0],
      });
    }
  }

  if (checkPoints.length === 0) return [];

  const bestByFloodId = new Map<string, MatchedRouteFlood>();
  for (const flood of floods) {
    for (const pt of checkPoints) {
      const dist = approxDistanceMeters(pt.lat, pt.lng, flood.lat, flood.lng);
      if (dist > maxDistanceMeters) continue;
      const existing = bestByFloodId.get(flood.id);
      if (!existing || dist < existing.distanceMeters) {
        bestByFloodId.set(flood.id, {
          flood,
          stationName: pt.name,
          distanceMeters: dist,
        });
      }
    }
  }

  return Array.from(bestByFloodId.values())
    .sort((a, b) => {
      const sevDiff =
        floodSeverityRank(a.flood.severity) -
        floodSeverityRank(b.flood.severity);
      if (sevDiff !== 0) return sevDiff;
      return a.distanceMeters - b.distanceMeters;
    })
    .slice(0, 3);
}
