import {
  buildLineCoordinates,
  MODE_META,
  STATION_MAP,
  TRANSIT_LINES,
} from "./transitData";
import { getTimeScheduleContext, isLineOperatingAt } from "./routing";
import { TransitLine, TransitMode } from "./types";

export interface RealFleetSpec {
  carCount: number;
  carLengthM: number;
  carWidthM: number;
  carHeightM: number;
  gapM: number;
  lowerColor: string;
  stripeColor: string;
  roofColor: string;
  noseColor: string;
  acColor: string;
  glassColor: string;
  fleetLabel: string;
}

/**
 * Authentic real-world Jabodetabek rolling stock & bus dimensions and liveries:
 * - KRL Commuter Line: 10-car SF10 stainless silver + iconic crimson-red front & stripe
 * - MRT Jakarta (Ratangga): 6-car white + deep navy-blue cab & aqua stripe
 * - LRT Jabodebek (INKA): 6-car metallic silver-white + deep indigo/crimson livery
 * - LRT Jakarta (Hyundai Rotem): 2-car crisp white + bright orange-red roof/stripe
 * - KA Bandara (Railink): 6-car white + orange & violet stripe
 * - Transjakarta BRT: 12m single bus (iconic electric blue/green & white roof)
 * - Transjabodetabek: 12m regional bus (warm orange & white)
 * - Mikrotrans JakLingko: 4.8m compact AC angkot van (teal/blue & white)
 */
export const REAL_FLEET_SPECS: Record<TransitMode, RealFleetSpec> = {
  krl: {
    carCount: 10,
    carLengthM: 19.5,
    carWidthM: 2.95,
    carHeightM: 3.75,
    gapM: 1.1,
    lowerColor: "#94A3B8",
    stripeColor: "#DC2626",
    roofColor: "#CBD5E1",
    noseColor: "#DC2626",
    acColor: "#64748B",
    glassColor: "#1E293B",
    fleetLabel: "KRL Commuter (SF10 · 10 Gerbong)",
  },
  mrt: {
    carCount: 6,
    carLengthM: 19.5,
    carWidthM: 2.9,
    carHeightM: 3.65,
    gapM: 1.0,
    lowerColor: "#E2E8F0",
    stripeColor: "#0EA5E9",
    roofColor: "#F8FAFC",
    noseColor: "#0C4A6E",
    acColor: "#94A3B8",
    glassColor: "#0F172A",
    fleetLabel: "MRT Ratangga (6 Gerbong)",
  },
  lrt_jabodebek: {
    carCount: 6,
    carLengthM: 17.5,
    carWidthM: 2.65,
    carHeightM: 3.55,
    gapM: 0.9,
    lowerColor: "#CBD5E1",
    stripeColor: "#BE123C",
    roofColor: "#F1F5F9",
    noseColor: "#3730A3",
    acColor: "#64748B",
    glassColor: "#0F172A",
    fleetLabel: "LRT Jabodebek (6 Gerbong)",
  },
  lrt_jakarta: {
    carCount: 2,
    carLengthM: 18.0,
    carWidthM: 2.65,
    carHeightM: 3.55,
    gapM: 0.9,
    lowerColor: "#F1F5F9",
    stripeColor: "#EA580C",
    roofColor: "#FFFFFF",
    noseColor: "#EA580C",
    acColor: "#94A3B8",
    glassColor: "#1E293B",
    fleetLabel: "LRT Jakarta (2 Gerbong)",
  },
  ka_bandara: {
    carCount: 6,
    carLengthM: 19.5,
    carWidthM: 2.95,
    carHeightM: 3.7,
    gapM: 1.1,
    lowerColor: "#F1F5F9",
    stripeColor: "#F97316",
    roofColor: "#FFFFFF",
    noseColor: "#6D28D9",
    acColor: "#94A3B8",
    glassColor: "#1E293B",
    fleetLabel: "KA Bandara Soetta (6 Gerbong)",
  },
  transjakarta: {
    carCount: 1,
    carLengthM: 12.0,
    carWidthM: 2.55,
    carHeightM: 3.25,
    gapM: 0,
    lowerColor: "#0284C7",
    stripeColor: "#0369A1",
    roofColor: "#F8FAFC",
    noseColor: "#0284C7",
    acColor: "#CBD5E1",
    glassColor: "#0F172A",
    fleetLabel: "Bus Transjakarta BRT (12 m)",
  },
  transjabodetabek: {
    carCount: 1,
    carLengthM: 12.0,
    carWidthM: 2.55,
    carHeightM: 3.25,
    gapM: 0,
    lowerColor: "#C2410C",
    stripeColor: "#EA580C",
    roofColor: "#FFF7ED",
    noseColor: "#9A3412",
    acColor: "#D6D3D1",
    glassColor: "#1C1917",
    fleetLabel: "Bus Transjabodetabek (12 m)",
  },
  jaklingko: {
    carCount: 1,
    carLengthM: 4.9,
    carWidthM: 1.85,
    carHeightM: 2.0,
    gapM: 0,
    lowerColor: "#2563EB",
    stripeColor: "#0F766E",
    roofColor: "#F8FAFC",
    noseColor: "#1D4ED8",
    acColor: "#94A3B8",
    glassColor: "#0F172A",
    fleetLabel: "Mikrotrans JakLingko (AC)",
  },
};

export interface SimulatedVehicle {
  id: string;
  lineId: string;
  lineCode: string;
  lineName: string;
  mode: TransitMode;
  color: string;
  isRail: boolean;
  carCount: number;
  fleetLabel: string;
  lng: number;
  lat: number;
  bearing: number;
  direction: "forward" | "reverse";
  destinationName: string;
  nextStopName: string;
  etaNextStopMin: number;
  /** True when stopped briefly at a station/halte for boarding & alighting */
  isDwelling: boolean;
  /** Station/halte ID & name while dwelling (null while cruising) */
  currentStopId: string | null;
  currentStopName: string | null;
  /** Following station/halte after the current dwell stop (for PA voice announcement) */
  afterNextStopName: string | null;
  /** Live normalized speed 0.0 (full stop at station) → 1.0 (cruising speed) */
  speedRatio: number;
  /** Track reference & exact meter position for multi-car 3D curve placement */
  trackIndex: number;
  headDistMeters: number;
  variantIndex: number;
}

export interface IndexedLineTrack {
  line: TransitLine;
  coords: [number, number][];
  cumDistMeters: number[];
  totalMeters: number;
  totalMinutes: number;
  stopFractions: Array<{
    stationId: string;
    name: string;
    /** Exact geometric position along polyline (0..1) */
    frac: number;
    /** Scheduled cumulative time ratio (0..1) */
    timeFrac: number;
  }>;
  isRail: boolean;
}

// Accurate metric scale factors at Jabodetabek latitude (~-6.2 deg)
export const METERS_PER_DEG_LAT = 111132;
export const METERS_PER_DEG_LNG = 110480;

function segmentMeters(a: [number, number], b: [number, number]): number {
  const dx = (b[0] - a[0]) * METERS_PER_DEG_LNG;
  const dy = (b[1] - a[1]) * METERS_PER_DEG_LAT;
  return Math.hypot(dx, dy);
}

function calcBearingDeg(a: [number, number], b: [number, number]): number {
  const dx = (b[0] - a[0]) * METERS_PER_DEG_LNG;
  const dy = (b[1] - a[1]) * METERS_PER_DEG_LAT;
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

/**
 * Gentle Chaikin corner-rounding pass so railway & road turns become silky mathematical
 * splines without drifting off real OSM tracks/streets (caps cut distance to <= 22m).
 */
function smoothPolylineCorners(
  pts: [number, number][],
  passes = 2
): [number, number][] {
  if (pts.length < 3) return pts;
  let current = pts;
  for (let p = 0; p < passes; p++) {
    const next: [number, number][] = [current[0]];
    for (let i = 1; i < current.length - 1; i++) {
      const a = current[i - 1];
      const b = current[i];
      const c = current[i + 1];
      const lenAB = segmentMeters(a, b);
      const lenBC = segmentMeters(b, c);
      if (lenAB < 2 || lenBC < 2) {
        next.push(b);
        continue;
      }
      // Check turn angle; skip nearly-collinear points to keep vertex count lightweight
      const b1 = calcBearingDeg(a, b);
      const b2 = calcBearingDeg(b, c);
      const turn = Math.abs((((b2 - b1 + 540) % 360) - 180));
      if (turn < 4.5) {
        next.push(b);
        continue;
      }
      const cutAB = Math.min(0.28, 20 / lenAB);
      const cutBC = Math.min(0.28, 20 / lenBC);
      next.push([
        b[0] + (a[0] - b[0]) * cutAB,
        b[1] + (a[1] - b[1]) * cutAB,
      ]);
      next.push([
        b[0] + (c[0] - b[0]) * cutBC,
        b[1] + (c[1] - b[1]) * cutBC,
      ]);
    }
    next.push(current[current.length - 1]);
    current = next;
  }
  return current;
}

/**
 * Pre-indexes every transit corridor in exact meters for O(log N) 60fps multi-car interpolation.
 */
export function buildSimulationTracks(
  precomputedCoords?: Record<string, [number, number][]>
): IndexedLineTrack[] {
  const tracks: IndexedLineTrack[] = [];

  for (const line of TRANSIT_LINES) {
    const rawCoords = precomputedCoords?.[line.id] ?? buildLineCoordinates(line);
    if (rawCoords.length < 2) continue;
    const coords = smoothPolylineCorners(rawCoords, 2);

    const cumDistMeters: number[] = [0];
    let acc = 0;
    for (let i = 1; i < coords.length; i++) {
      acc += segmentMeters(coords[i - 1], coords[i]);
      cumDistMeters.push(acc);
    }
    if (acc <= 50) continue;

    const totalMinutes = Math.max(
      12,
      line.stops.reduce((s, st, i) => s + (i > 0 ? st.minutesFromPrev : 0), 0)
    );

    let minCursor = 0;
    const stopFractions: Array<{
      stationId: string;
      name: string;
      frac: number;
      timeFrac: number;
    }> = [];
    let searchStartSeg = 0;
    let lastDistM = 0;
    for (let i = 0; i < line.stops.length; i++) {
      if (i > 0) minCursor += line.stops[i].minutesFromPrev;
      const st = STATION_MAP[line.stops[i].stationId];
      if (!st) continue;
      const timeFrac = Math.min(1, Math.max(0, minCursor / totalMinutes));

      let geomDistM: number;
      if (i === 0) {
        geomDistM = 0;
      } else if (i === line.stops.length - 1) {
        geomDistM = acc;
      } else {
        // Project station coordinates monotonically onto the sanitized track polyline
        let bestDistSq = Infinity;
        let bestAlongM = lastDistM;
        let bestSeg = searchStartSeg;
        for (let s = searchStartSeg; s < coords.length - 1; s++) {
          const ax = coords[s][0];
          const ay = coords[s][1];
          const bx = coords[s + 1][0];
          const by = coords[s + 1][1];
          const abx = (bx - ax) * METERS_PER_DEG_LNG;
          const aby = (by - ay) * METERS_PER_DEG_LAT;
          const lenSq = abx * abx + aby * aby;
          const apx = (st.lng - ax) * METERS_PER_DEG_LNG;
          const apy = (st.lat - ay) * METERS_PER_DEG_LAT;
          const t =
            lenSq > 1e-4 ? Math.max(0, Math.min(1, (apx * abx + apy * aby) / lenSq)) : 0;
          const dx = apx - abx * t;
          const dy = apy - aby * t;
          const dSq = dx * dx + dy * dy;
          const candAlong = cumDistMeters[s] + Math.sqrt(lenSq) * t;
          if (candAlong >= lastDistM - 5 && dSq < bestDistSq) {
            bestDistSq = dSq;
            bestAlongM = Math.max(lastDistM, candAlong);
            bestSeg = s;
          }
        }
        // Fallback smoothly if station pin was unusually far (> 450m)
        if (bestDistSq > 450 * 450) {
          geomDistM = Math.max(lastDistM + 5, timeFrac * acc);
        } else {
          geomDistM = Math.min(acc, bestAlongM);
          searchStartSeg = bestSeg;
        }
      }
      lastDistM = geomDistM;

      stopFractions.push({
        stationId: st.id,
        name: st.name,
        frac: Math.min(1, Math.max(0, geomDistM / acc)),
        timeFrac,
      });
    }

    tracks.push({
      line,
      coords,
      cumDistMeters,
      totalMeters: acc,
      totalMinutes,
      stopFractions,
      isRail: MODE_META[line.mode].isRail,
    });
  }

  return tracks;
}

export function sampleTrackPointAtMeters(
  track: IndexedLineTrack,
  distMeters: number
): [number, number] {
  const clamped = Math.min(track.totalMeters, Math.max(0, distMeters));
  let lo = 0;
  let hi = track.cumDistMeters.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (track.cumDistMeters[mid] <= clamped) lo = mid;
    else hi = mid;
  }
  const d0 = track.cumDistMeters[lo];
  const d1 = track.cumDistMeters[hi];
  const segLen = Math.max(1e-6, d1 - d0);
  const t = Math.min(1, Math.max(0, (clamped - d0) / segLen));
  const p0 = track.coords[lo];
  const p1 = track.coords[hi];
  return [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t];
}

/**
 * True two-bogie articulated vehicle placement along a smoothed track spline:
 * Samples front & rear bogie positions at (center ± halfSpan) so multi-car trains
 * and buses bend smoothly degree-by-degree through curves with ZERO sudden snapping!
 */
export function sampleArticulatedSpan(
  track: IndexedLineTrack,
  centerDistMeters: number,
  halfSpanMeters: number,
  reverse: boolean
): { lng: number; lat: number; bearing: number } {
  const frontDist = reverse
    ? centerDistMeters - halfSpanMeters
    : centerDistMeters + halfSpanMeters;
  const rearDist = reverse
    ? centerDistMeters + halfSpanMeters
    : centerDistMeters - halfSpanMeters;

  const front = sampleTrackPointAtMeters(track, frontDist);
  const rear = sampleTrackPointAtMeters(track, rearDist);
  const lng = (front[0] + rear[0]) * 0.5;
  const lat = (front[1] + rear[1]) * 0.5;
  const bearing = calcBearingDeg(rear, front);
  return { lng, lat, bearing };
}

export function sampleTrackAtMeters(
  track: IndexedLineTrack,
  distMeters: number,
  reverse: boolean
): { lng: number; lat: number; bearing: number } {
  const center = sampleTrackPointAtMeters(track, distMeters);
  const span = track.isRail ? 14 : 9;
  const front = sampleTrackPointAtMeters(
    track,
    reverse ? distMeters - span : distMeters + span
  );
  const rear = sampleTrackPointAtMeters(
    track,
    reverse ? distMeters + span : distMeters - span
  );
  const bearing = calcBearingDeg(rear, front);
  return { lng: center[0], lat: center[1], bearing };
}

/**
 * Generates exact 60fps schedule-interpolated vehicle states across all operating visible corridors.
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

    const spec = REAL_FLEET_SPECS[line.mode];
    const effectiveHeadwayMin = timeCtx.isNightAmari
      ? Math.max(line.headwayMinutes, 18)
      : timeCtx.isPeakHour
      ? line.peakHeadwayMinutes
      : line.headwayMinutes;

    const rawCount = Math.max(
      1,
      Math.round(track.totalMinutes / Math.max(4, effectiveHeadwayMin))
    );
    const perDirection = Math.min(track.isRail ? 3 : 2, rawCount);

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
        const rawTimeFrac = elapsed / tripSeconds;

        // Build ordered stop sequence for this direction and evaluate realistic
        // station dwell (full stop) + smooth accel/cruise/decel curve between stops!
        const nStops = track.stopFractions.length;
        let frac = reverse ? 1 - rawTimeFrac : rawTimeFrac;
        let isDwelling = false;
        let currentStopId: string | null = null;
        let currentStopName: string | null = null;
        let nextStopName = reverse ? firstStop.name : lastStop.name;
        let afterNextStopName: string | null = null;
        let etaNextStopMin = 1;
        let speedRatio = 1;

        if (nStops >= 2) {
          // Find active segment in direction order using timeFrac
          const getStop = (k: number) =>
            reverse ? track.stopFractions[nStops - 1 - k] : track.stopFractions[k];
          const getT = (k: number) =>
            reverse ? 1 - getStop(k).timeFrac : getStop(k).timeFrac;

          let segIdx = 0;
          for (let k = 0; k < nStops - 1; k++) {
            if (rawTimeFrac <= getT(k + 1) + 1e-6 || k === nStops - 2) {
              segIdx = k;
              break;
            }
          }

          const stopA = getStop(segIdx);
          const stopB = getStop(segIdx + 1);
          const tA = getT(segIdx);
          const tB = getT(segIdx + 1);
          const spanT = Math.max(1e-4, tB - tA);
          const segProgress = Math.max(0, Math.min(1, (rawTimeFrac - tA) / spanT));

          // Dwell window (~22% of leg, capped to 18-32s at 1× so even at 15× it pauses ~1.6-2.2s cleanly!)
          const legRealSec = spanT * tripSeconds;
          const targetDwellSec = Math.min(28, Math.max(16, legRealSec * 0.22));
          const dwellShare = Math.min(0.32, Math.max(0.14, targetDwellSec / Math.max(20, legRealSec)));

          if (segProgress < dwellShare) {
            // Stopped cleanly at Stop A!
            frac = stopA.frac;
            isDwelling = true;
            currentStopId = stopA.stationId;
            currentStopName = stopA.name;
            nextStopName = stopB.name;
            afterNextStopName = stopB.name;
            etaNextStopMin = Math.max(1, Math.round((tB - rawTimeFrac) * track.totalMinutes));
            speedRatio = 0;
          } else {
            // Smooth accel (first 15%) -> cruise (middle 70%) -> smooth decel (last 15%)!
            const u = Math.max(0, Math.min(1, (segProgress - dwellShare) / (1 - dwellShare)));
            const ramp = 0.15;
            const norm = 1 - ramp; // area of trapezoid with ramps of width `ramp`
            let posT: number;
            if (u < ramp) {
              const r = u / ramp;
              posT = (0.5 * ramp * r * r) / norm;
              speedRatio = r;
            } else if (u > 1 - ramp) {
              const r = (1 - u) / ramp;
              posT = 1 - (0.5 * ramp * r * r) / norm;
              speedRatio = r;
            } else {
              posT = (0.5 * ramp + (u - ramp)) / norm;
              speedRatio = 1;
            }
            frac = stopA.frac + (stopB.frac - stopA.frac) * posT;
            nextStopName = stopB.name;
            afterNextStopName =
              segIdx + 2 < nStops ? getStop(segIdx + 2).name : null;
            etaNextStopMin = Math.max(
              1,
              Math.round((tB - rawTimeFrac) * track.totalMinutes)
            );
          }
        }

        const headDistMeters = frac * track.totalMeters;
        const { lng, lat, bearing } = sampleTrackAtMeters(
          track,
          headDistMeters,
          reverse
        );

        vehicles.push({
          id: `${line.id}-${direction}-${v}`,
          lineId: line.id,
          lineCode: line.code,
          lineName: line.name,
          mode: line.mode,
          color: line.color,
          isRail: track.isRail,
          carCount: spec.carCount,
          fleetLabel: spec.fleetLabel,
          lng,
          lat,
          bearing,
          direction,
          destinationName: reverse ? firstStop.name : lastStop.name,
          nextStopName,
          etaNextStopMin,
          isDwelling,
          currentStopId,
          currentStopName,
          afterNextStopName,
          speedRatio,
          trackIndex: tIdx,
          headDistMeters,
          variantIndex: (tIdx + v + dirIdx) % 3,
        });
      }
    }
  }

  resolveFleetCollisions(tracks, vehicles);
  return vehicles;
}

const ELEVATED_LINE_IDS = new Set([
  "lrtjkt-1",
  "lrtjbd-cibubur",
  "lrtjbd-bekasi",
  "tj-kor13",
]);

function approxVehicleElevated(v: SimulatedVehicle, track: IndexedLineTrack): boolean {
  if (ELEVATED_LINE_IDS.has(v.lineId)) return true;
  if (v.lineId === "mrt-ns" && track.totalMeters > 0) {
    return v.headDistMeters / track.totalMeters <= 0.51;
  }
  return false;
}

function headingDiffDeg(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * Lightweight O(N) spatial anti-collision & safe-headway solver:
 * - Prevents same-direction trains on shared trunks (e.g. LRT Bekasi & Cibubur on Dukuh Atas–Cawang,
 *   or KRL lines through Manggarai/Sudirman) from overlapping/clipping into each other.
 * - Prevents same-direction buses on shared streets and perpendicular intersection-crossing buses
 *   from colliding by smoothly yielding the trailing/lower-priority vehicle back along its track.
 */
function resolveFleetCollisions(
  tracks: IndexedLineTrack[],
  vehicles: SimulatedVehicle[]
): void {
  if (vehicles.length < 2) return;
  const CELL_SCALE = 550; // ~200m buckets

  for (let pass = 0; pass < 2; pass++) {
    const grid = new Map<string, number[]>();
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      const gx = Math.floor(v.lng * CELL_SCALE);
      const gy = Math.floor(v.lat * CELL_SCALE);
      const key = `${gx}:${gy}`;
      let arr = grid.get(key);
      if (!arr) {
        arr = [];
        grid.set(key, arr);
      }
      arr.push(i);
    }

    for (let i = 0; i < vehicles.length; i++) {
      const a = vehicles[i];
      const trackA = tracks[a.trackIndex];
      if (!trackA) continue;
      const elevA = approxVehicleElevated(a, trackA);
      const gx = Math.floor(a.lng * CELL_SCALE);
      const gy = Math.floor(a.lat * CELL_SCALE);

      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const bucket = grid.get(`${gx + dx}:${gy + dy}`);
          if (!bucket) continue;
          for (let bi = 0; bi < bucket.length; bi++) {
            const j = bucket[bi];
            if (j <= i) continue;
            const b = vehicles[j];
            if (a.isRail !== b.isRail) continue;
            const trackB = tracks[b.trackIndex];
            if (!trackB) continue;
            if (elevA !== approxVehicleElevated(b, trackB)) continue;

            const dLngM = (b.lng - a.lng) * METERS_PER_DEG_LNG;
            const dLatM = (b.lat - a.lat) * METERS_PER_DEG_LAT;
            const distM = Math.hypot(dLngM, dLatM);
            const hDiff = headingDiffDeg(a.bearing, b.bearing);

            // Opposing traffic (headingDiff > 138°) passes cleanly on separate parallel lanes!
            if (hDiff > 138) continue;

            if (hDiff <= 42) {
              // Same-direction headway check (full train length + safety buffer, or 30m for buses)
              const specA = REAL_FLEET_SPECS[a.mode];
              const specB = REAL_FLEET_SPECS[b.mode];
              const lenA = a.isRail
                ? specA.carCount * (specA.carLengthM + specA.gapM) * 1.15
                : specA.carLengthM * 1.45;
              const lenB = b.isRail
                ? specB.carCount * (specB.carLengthM + specB.gapM) * 1.15
                : specB.carLengthM * 1.45;
              const minSepM = a.isRail
                ? Math.min(185, Math.max(lenA, lenB) + 22)
                : Math.max(28, Math.max(lenA, lenB) + 12);

              if (distM >= minSepM) continue;

              // Determine which vehicle is trailing using dot product along heading
              const radA = (a.bearing * Math.PI) / 180;
              const fwdA = dLngM * Math.sin(radA) + dLatM * Math.cos(radA);
              // If fwdA > 0, B is ahead of A -> yield A backward; else B is behind A -> yield B backward
              const trailing = fwdA > 0 ? a : b;
              const tTrack = fwdA > 0 ? trackA : trackB;
              const deficit = minSepM - distM + 2;
              const nextDist =
                trailing.direction === "reverse"
                  ? Math.min(tTrack.totalMeters - 2, trailing.headDistMeters + deficit)
                  : Math.max(2, trailing.headDistMeters - deficit);

              trailing.headDistMeters = nextDist;
              const s = sampleTrackAtMeters(
                tTrack,
                nextDist,
                trailing.direction === "reverse"
              );
              trailing.lng = s.lng;
              trailing.lat = s.lat;
              trailing.bearing = s.bearing;
            } else if (!a.isRail && distM < 19) {
              // Perpendicular road intersection: yield bus B smoothly behind the junction!
              const deficit = 21 - distM;
              const nextDist =
                b.direction === "reverse"
                  ? Math.min(trackB.totalMeters - 2, b.headDistMeters + deficit)
                  : Math.max(2, b.headDistMeters - deficit);
              b.headDistMeters = nextDist;
              const s = sampleTrackAtMeters(
                trackB,
                nextDist,
                b.direction === "reverse"
              );
              b.lng = s.lng;
              b.lat = s.lat;
              b.bearing = s.bearing;
            }
          }
        }
      }
    }
  }
}

export function vehiclesToGeoJson(
  vehicles: SimulatedVehicle[],
  bounds?: ViewportBounds | null
): GeoJSON.FeatureCollection {
  const pad = 0.012;
  const features: GeoJSON.Feature[] = [];
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (
      bounds &&
      (v.lng < bounds.west - pad ||
        v.lng > bounds.east + pad ||
        v.lat < bounds.south - pad ||
        v.lat > bounds.north + pad)
    ) {
      continue;
    }
    features.push({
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
        carCount: v.carCount,
        iconName: `veh-${v.mode}`,
        bearing: v.bearing,
        destinationName: v.destinationName,
        nextStopName: v.nextStopName,
        etaNextStopMin: v.etaNextStopMin,
      },
    });
  }
  return {
    type: "FeatureCollection",
    features,
  };
}

/**
 * Builds a rotated rectangular GeoJSON polygon centered at (lng, lat) with exact metric
 * offsets (forwardOffsetM along heading, halfLenM, halfWidthM).
 */
function makeRotatedBox(
  centerLng: number,
  centerLat: number,
  sinB: number,
  cosB: number,
  forwardOffsetM: number,
  halfLenM: number,
  halfWidthM: number,
  base: number,
  height: number,
  color: string,
  vehicleId: string
): GeoJSON.Feature {
  const f1 = forwardOffsetM + halfLenM;
  const f0 = forwardOffsetM - halfLenM;
  const r = halfWidthM;

  // East (x) = f * sinB + side * cosB; North (y) = f * cosB - side * sinB
  const pt = (fwd: number, side: number): [number, number] => [
    centerLng + (fwd * sinB + side * cosB) / METERS_PER_DEG_LNG,
    centerLat + (fwd * cosB - side * sinB) / METERS_PER_DEG_LAT,
  ];

  const c0 = pt(f1, -r);
  const c1 = pt(f1, r);
  const c2 = pt(f0, r);
  const c3 = pt(f0, -r);

  return {
    type: "Feature",
    properties: {
      base,
      height,
      color,
      vid: vehicleId,
    },
    geometry: {
      type: "Polygon",
      coordinates: [[c0, c1, c2, c3, c0]],
    },
  };
}

export interface ViewportBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

/**
 * Builds native GPU-extruded 3D multi-part vehicle models (with authentic car counts,
 * curve-following carriages, liveries, glass bands, noses & roof AC pods!) strictly
 * culled to the current viewport so MapLibre renders them at a buttery 60 FPS.
 */
export function buildVehicles3DGeoJson(
  tracks: IndexedLineTrack[],
  vehicles: SimulatedVehicle[],
  bounds: ViewportBounds | null
): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  const pad = 0.007; // ~750m padding so long 10-car trains enter smoothly at screen edges

  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (
      bounds &&
      (v.lng < bounds.west - pad ||
        v.lng > bounds.east + pad ||
        v.lat < bounds.south - pad ||
        v.lat > bounds.north + pad)
    ) {
      continue;
    }

    const track = tracks[v.trackIndex];
    if (!track) continue;

    const spec = REAL_FLEET_SPECS[v.mode];
    const reverse = v.direction === "reverse";
    // Subtle 3D readability boost so 10-car trains & 12m buses read crisply next to 3D buildings at zoom 14.5-16.5
    const lenScale = v.isRail ? 1.0 : 1.35;
    const widthScale = v.isRail ? 1.55 : 1.45;
    const heightScale = v.isRail ? 1.5 : 1.45;

    const carLen = spec.carLengthM * lenScale;
    const pitchM = carLen + spec.gapM;
    const halfLen = carLen / 2;
    const halfW = (spec.carWidthM * widthScale) / 2;
    const carH = spec.carHeightM * heightScale;

    // Authentic EV green & electric blue variety on Transjakarta buses (just like real Jakarta streets!)
    const isTjEvGreen = v.mode === "transjakarta" && v.variantIndex === 0;
    const lowerColor = isTjEvGreen ? "#15803D" : spec.lowerColor;
    const noseColor = isTjEvGreen ? "#166534" : spec.noseColor;
    const stripeColor = isTjEvGreen ? "#16A34A" : spec.stripeColor;

    // Offset opposite directions (~3.1m right-hand lane) so opposing 10-car trains/buses pass cleanly!
    const lateralLaneShiftM = v.isRail ? 3.1 : 2.6;

    for (let c = 0; c < spec.carCount; c++) {
      // Each carriage follows the exact curve of the rail behind the lead car
      const carCenterDist = reverse
        ? v.headDistMeters + halfLen + c * pitchM
        : v.headDistMeters - halfLen - c * pitchM;

      if (carCenterDist < 0 || carCenterDist > track.totalMeters) continue;

      const sample = sampleTrackAtMeters(track, carCenterDist, reverse);
      const rad = (sample.bearing * Math.PI) / 180;
      const sinB = Math.sin(rad);
      const cosB = Math.cos(rad);

      // Apply clean right-side lateral offset perpendicular to heading
      const clng = sample.lng + (lateralLaneShiftM * cosB) / METERS_PER_DEG_LNG;
      const clat = sample.lat - (lateralLaneShiftM * sinB) / METERS_PER_DEG_LAT;

      // 1. Undercarriage / Bogies (dark shadow base)
      features.push(
        makeRotatedBox(
          clng,
          clat,
          sinB,
          cosB,
          0,
          halfLen * 0.92,
          halfW * 0.84,
          0.0,
          0.55,
          "#1E293B",
          v.id
        )
      );

      // 2. Main Lower Body
      features.push(
        makeRotatedBox(
          clng,
          clat,
          sinB,
          cosB,
          0,
          halfLen,
          halfW,
          0.55,
          carH * 0.44,
          lowerColor,
          v.id
        )
      );

      // 3. Signature Livery Waist Stripe (iconic KRL crimson, MRT aqua, LRT orange/crimson, TJ green/blue)
      features.push(
        makeRotatedBox(
          clng,
          clat,
          sinB,
          cosB,
          0,
          halfLen * 1.006,
          halfW * 1.025,
          carH * 0.42,
          carH * 0.54,
          stripeColor,
          v.id
        )
      );

      // 4. Panoramic Window Band (dark tinted glass)
      features.push(
        makeRotatedBox(
          clng,
          clat,
          sinB,
          cosB,
          0,
          halfLen * 0.99,
          halfW * 0.985,
          carH * 0.54,
          carH * 0.79,
          spec.glassColor,
          v.id
        )
      );

      // 5. Upper Body & Clean Roof Shell
      features.push(
        makeRotatedBox(
          clng,
          clat,
          sinB,
          cosB,
          0,
          halfLen,
          halfW,
          carH * 0.79,
          carH,
          spec.roofColor,
          v.id
        )
      );

      // 6. Roof Livery Accent Trim & AC / HVAC Units (signature aerial detail on trains & buses)
      if (v.isRail) {
        // Bold upper roof-line livery stripe so KRL crimson / MRT sky / LRT orange pops from aerial 3D view
        features.push(
          makeRotatedBox(
            clng,
            clat,
            sinB,
            cosB,
            0,
            halfLen * 0.96,
            halfW * 1.015,
            carH * 0.84,
            carH * 0.92,
            stripeColor,
            v.id
          ),
          makeRotatedBox(
            clng,
            clat,
            sinB,
            cosB,
            halfLen * 0.36,
            2.4,
            halfW * 0.54,
            carH,
            carH + 0.45,
            spec.acColor,
            v.id
          ),
          makeRotatedBox(
            clng,
            clat,
            sinB,
            cosB,
            -halfLen * 0.36,
            2.4,
            halfW * 0.54,
            carH,
            carH + 0.45,
            spec.acColor,
            v.id
          )
        );
      } else if (v.mode !== "jaklingko") {
        // Bus roof AC pod + subtle longitudinal livery stripe on white roof (like real Transjakarta EV!)
        features.push(
          makeRotatedBox(
            clng,
            clat,
            sinB,
            cosB,
            0,
            halfLen * 0.78,
            halfW * 0.22,
            carH,
            carH + 0.14,
            stripeColor,
            v.id
          ),
          makeRotatedBox(
            clng,
            clat,
            sinB,
            cosB,
            -0.6,
            3.0,
            halfW * 0.58,
            carH + 0.14,
            carH + 0.52,
            spec.acColor,
            v.id
          )
        );
      }

      // 7. Distinct Cab Nose Face + Dark Windshield + Headlights on Lead Car (c === 0) & Rail Tail Car
      if (c === 0) {
        features.push(
          makeRotatedBox(
            clng,
            clat,
            sinB,
            cosB,
            halfLen - 0.5,
            0.7,
            halfW * 1.015,
            0.55,
            carH * 0.98,
            noseColor,
            v.id
          ),
          // Panoramic front cab windshield
          makeRotatedBox(
            clng,
            clat,
            sinB,
            cosB,
            halfLen + 0.16,
            0.14,
            halfW * 0.84,
            carH * 0.52,
            carH * 0.84,
            "#090D16",
            v.id
          ),
          // Warm LED headlight bar
          makeRotatedBox(
            clng,
            clat,
            sinB,
            cosB,
            halfLen + 0.18,
            0.12,
            halfW * 0.74,
            carH * 0.22,
            carH * 0.34,
            "#FEF08A",
            v.id
          )
        );
      }
      if (v.isRail && c === spec.carCount - 1 && spec.carCount > 1) {
        features.push(
          makeRotatedBox(
            clng,
            clat,
            sinB,
            cosB,
            -(halfLen - 0.5),
            0.7,
            halfW * 1.015,
            0.55,
            carH * 0.98,
            noseColor,
            v.id
          ),
          makeRotatedBox(
            clng,
            clat,
            sinB,
            cosB,
            -(halfLen + 0.16),
            0.14,
            halfW * 0.84,
            carH * 0.52,
            carH * 0.84,
            "#090D16",
            v.id
          )
        );
      }
    }
  }

  return {
    type: "FeatureCollection",
    features,
  };
}

export interface VehicleStopTimelineItem {
  stationId: string;
  name: string;
  etaMinutes: number;
  status: "passed" | "next" | "upcoming";
}

export function getVehicleStopTimeline(
  tracks: IndexedLineTrack[],
  vehicle: SimulatedVehicle
): VehicleStopTimelineItem[] {
  const track = tracks[vehicle.trackIndex];
  if (!track || track.stopFractions.length === 0) return [];
  const frac =
    track.totalMeters > 0
      ? Math.min(1, Math.max(0, vehicle.headDistMeters / track.totalMeters))
      : 0;
  const reverse = vehicle.direction === "reverse";
  const ordered = reverse
    ? [...track.stopFractions].reverse()
    : track.stopFractions;

  let markedNext = false;
  return ordered.map((st) => {
    const deltaFrac = reverse ? frac - st.frac : st.frac - frac;
    if (deltaFrac < -0.004) {
      return {
        stationId: st.stationId,
        name: st.name,
        etaMinutes: 0,
        status: "passed" as const,
      };
    }
    const etaMinutes = Math.max(
      1,
      Math.round(Math.max(0, deltaFrac) * track.totalMinutes)
    );
    if (!markedNext) {
      markedNext = true;
      return {
        stationId: st.stationId,
        name: st.name,
        etaMinutes,
        status: "next" as const,
      };
    }
    return {
      stationId: st.stationId,
      name: st.name,
      etaMinutes,
      status: "upcoming" as const,
    };
  });
}

export function getPaymentMethodsForMode(mode: TransitMode): string[] {
  switch (mode) {
    case "krl":
    case "lrt_jabodebek":
      return ["KMT", "e-Money", "Flazz", "TapCash", "Brizzi"];
    case "ka_bandara":
      return ["Access by KAI", "QRIS", "KMT"];
    case "mrt":
    case "lrt_jakarta":
    case "transjakarta":
    case "transjabodetabek":
    case "jaklingko":
      return ["e-Money", "Flazz", "TapCash", "Brizzi", "JakLingko"];
  }
}
