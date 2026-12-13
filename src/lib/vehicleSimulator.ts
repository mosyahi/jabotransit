import {
  buildLineCoordinates,
  MODE_META,
  STATION_MAP,
  TRANSIT_LINES,
} from "./transitData";
import { getTimeScheduleContext, isLineOperatingAt } from "./routing";
import { TransitLine, TransitMode } from "./types";

export interface SimulatedVehicle {
  id: string;
  lineId: string;
  lineCode: string;
  lineName: string;
  mode: TransitMode;
  color: string;
  isRail: boolean;
  lng: number;
  lat: number;
  bearing: number;
  direction: "forward" | "reverse";
  destinationName: string;
  nextStopName: string;
  etaNextStopMin: number;
}

interface IndexedLineTrack {
  line: TransitLine;
  coords: [number, number][];
  cumDist: number[]; // cumulative planar-weighted distance along coords
  totalDist: number;
  totalMinutes: number;
  stopFractions: Array<{ stationId: string; name: string; frac: number }>;
  isRail: boolean;
}

function quickDist(a: [number, number], b: [number, number]): number {
  const dx = (b[0] - a[0]) * 0.994; // cos(-6.2 deg)
  const dy = b[1] - a[1];
  return Math.hypot(dx, dy);
}

function calcBearingDeg(a: [number, number], b: [number, number]): number {
  const dLng = ((b[0] - a[0]) * Math.PI) / 180;
  const lat1 = (a[1] * Math.PI) / 180;
  const lat2 = (b[1] * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * Pre-indexes line polylines for O(log N) vehicle interpolation with zero GC pressure.
 */
export function buildSimulationTracks(
  precomputedCoords?: Record<string, [number, number][]>
): IndexedLineTrack[] {
  const tracks: IndexedLineTrack[] = [];

  for (const line of TRANSIT_LINES) {
    const coords = precomputedCoords?.[line.id] ?? buildLineCoordinates(line);
    if (coords.length < 2) continue;

    const cumDist: number[] = [0];
    let acc = 0;
    for (let i = 1; i < coords.length; i++) {
      acc += quickDist(coords[i - 1], coords[i]);
      cumDist.push(acc);
    }
    if (acc <= 0) continue;

    const totalMinutes = Math.max(
      12,
      line.stops.reduce((s, st, i) => s + (i > 0 ? st.minutesFromPrev : 0), 0)
    );

    // Map each stop to its approximate fractional progress along the route
    let minCursor = 0;
    const stopFractions: Array<{ stationId: string; name: string; frac: number }> = [];
    for (let i = 0; i < line.stops.length; i++) {
      if (i > 0) minCursor += line.stops[i].minutesFromPrev;
      const st = STATION_MAP[line.stops[i].stationId];
      if (!st) continue;
      stopFractions.push({
        stationId: st.id,
        name: st.name,
        frac: Math.min(1, Math.max(0, minCursor / totalMinutes)),
      });
    }

    tracks.push({
      line,
      coords,
      cumDist,
      totalDist: acc,
      totalMinutes,
      stopFractions,
      isRail: MODE_META[line.mode].isRail,
    });
  }

  return tracks;
}

function sampleTrackAtFraction(
  track: IndexedLineTrack,
  fraction: number,
  reverse: boolean
): { lng: number; lat: number; bearing: number } {
  const clamped = Math.min(1, Math.max(0, fraction));
  const targetDist = clamped * track.totalDist;

  // Binary search segment
  let lo = 0;
  let hi = track.cumDist.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (track.cumDist[mid] <= targetDist) lo = mid;
    else hi = mid;
  }

  const d0 = track.cumDist[lo];
  const d1 = track.cumDist[hi];
  const segLen = Math.max(1e-9, d1 - d0);
  const t = Math.min(1, Math.max(0, (targetDist - d0) / segLen));

  const p0 = track.coords[lo];
  const p1 = track.coords[hi];
  const lng = p0[0] + (p1[0] - p0[0]) * t;
  const lat = p0[1] + (p1[1] - p0[1]) * t;

  const bearing = reverse ? calcBearingDeg(p1, p0) : calcBearingDeg(p0, p1);
  return { lng, lat, bearing };
}

/**
 * Generates schedule-interpolated vehicle positions for all currently operating visible corridors.
 * Lightweight & deterministic from simTimeMs (zero API calls, zero server cost).
 */
export function computeSimulatedVehicles(
  tracks: IndexedLineTrack[],
  visibleModes: TransitMode[],
  simTimeMs: number
): SimulatedVehicle[] {
  const visibleSet = new Set(visibleModes);
  const simDate = new Date(simTimeMs);
  const timeCtx = getTimeScheduleContext(simDate);
  const secondsOfDay =
    simDate.getHours() * 3600 +
    simDate.getMinutes() * 60 +
    simDate.getSeconds() +
    simDate.getMilliseconds() / 1000;

  const vehicles: SimulatedVehicle[] = [];

  for (let tIdx = 0; tIdx < tracks.length; tIdx++) {
    const track = tracks[tIdx];
    const { line } = track;
    if (!visibleSet.has(line.mode)) continue;
    if (!isLineOperatingAt(line, timeCtx)) continue;

    const effectiveHeadwayMin = timeCtx.isNightAmari
      ? Math.max(line.headwayMinutes, 18)
      : timeCtx.isPeakHour
      ? line.peakHeadwayMinutes
      : line.headwayMinutes;

    // Number of active vehicles per direction based on trip duration / headway (capped to keep GPU silky smooth)
    const rawCount = Math.max(
      1,
      Math.round(track.totalMinutes / Math.max(4, effectiveHeadwayMin))
    );
    const perDirection = Math.min(track.isRail ? 4 : 3, rawCount);

    const tripSeconds = track.totalMinutes * 60;
    const phaseOffsetSec = (tIdx * 137) % tripSeconds;

    const firstStop = track.stopFractions[0];
    const lastStop = track.stopFractions[track.stopFractions.length - 1];
    if (!firstStop || !lastStop) continue;

    for (let dirIdx = 0; dirIdx < 2; dirIdx++) {
      const reverse = dirIdx === 1;
      const direction = reverse ? "reverse" : "forward";

      for (let v = 0; v < perDirection; v++) {
        const slotOffset = (v / perDirection) * tripSeconds;
        const dirShift = reverse ? tripSeconds * 0.37 : 0;
        const elapsed =
          (((secondsOfDay + phaseOffsetSec + slotOffset + dirShift) %
            tripSeconds) +
            tripSeconds) %
          tripSeconds;
        const rawFrac = elapsed / tripSeconds;
        const frac = reverse ? 1 - rawFrac : rawFrac;

        const { lng, lat, bearing } = sampleTrackAtFraction(
          track,
          frac,
          reverse
        );

        // Determine next stop & ETA in minutes
        let nextStopName = reverse ? firstStop.name : lastStop.name;
        let etaNextStopMin = 1;

        if (!reverse) {
          for (let s = 0; s < track.stopFractions.length; s++) {
            if (track.stopFractions[s].frac >= frac - 0.002) {
              nextStopName = track.stopFractions[s].name;
              etaNextStopMin = Math.max(
                1,
                Math.round(
                  (track.stopFractions[s].frac - frac) * track.totalMinutes
                )
              );
              break;
            }
          }
        } else {
          for (let s = track.stopFractions.length - 1; s >= 0; s--) {
            if (track.stopFractions[s].frac <= frac + 0.002) {
              nextStopName = track.stopFractions[s].name;
              etaNextStopMin = Math.max(
                1,
                Math.round(
                  (frac - track.stopFractions[s].frac) * track.totalMinutes
                )
              );
              break;
            }
          }
        }

        vehicles.push({
          id: `${line.id}-${direction}-${v}`,
          lineId: line.id,
          lineCode: line.code,
          lineName: line.name,
          mode: line.mode,
          color: line.color,
          isRail: track.isRail,
          lng,
          lat,
          bearing,
          direction,
          destinationName: reverse ? firstStop.name : lastStop.name,
          nextStopName,
          etaNextStopMin,
        });
      }
    }
  }

  return vehicles;
}

export function vehiclesToGeoJson(
  vehicles: SimulatedVehicle[]
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: vehicles.map((v) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [v.lng, v.lat],
      },
      properties: {
        id: v.id,
        lineId: v.lineId,
        lineCode: v.lineCode,
        lineName: v.lineName,
        mode: v.mode,
        color: v.color,
        isRail: v.isRail ? 1 : 0,
        iconName: `veh-${v.mode}`,
        bearing: v.bearing,
        destinationName: v.destinationName,
        nextStopName: v.nextStopName,
        etaNextStopMin: v.etaNextStopMin,
      },
    })),
  };
}
