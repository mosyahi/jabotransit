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
  stopFractions: Array<{ stationId: string; name: string; frac: number }>;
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
 * Pre-indexes every transit corridor in exact meters for O(log N) 60fps multi-car interpolation.
 */
export function buildSimulationTracks(
  precomputedCoords?: Record<string, [number, number][]>
): IndexedLineTrack[] {
  const tracks: IndexedLineTrack[] = [];

  for (const line of TRANSIT_LINES) {
    const coords = precomputedCoords?.[line.id] ?? buildLineCoordinates(line);
    if (coords.length < 2) continue;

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
    }> = [];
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
      cumDistMeters,
      totalMeters: acc,
      totalMinutes,
      stopFractions,
      isRail: MODE_META[line.mode].isRail,
    });
  }

  return tracks;
}

export function sampleTrackAtMeters(
  track: IndexedLineTrack,
  distMeters: number,
  reverse: boolean
): { lng: number; lat: number; bearing: number } {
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
  const lng = p0[0] + (p1[0] - p0[0]) * t;
  const lat = p0[1] + (p1[1] - p0[1]) * t;

  // Slightly smooth bearing across sharp polyline joints using lookahead ~18m
  const bearing = reverse ? calcBearingDeg(p1, p0) : calcBearingDeg(p0, p1);
  return { lng, lat, bearing };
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
        const rawFrac = elapsed / tripSeconds;
        const frac = reverse ? 1 - rawFrac : rawFrac;
        const headDistMeters = frac * track.totalMeters;

        const { lng, lat, bearing } = sampleTrackAtMeters(
          track,
          headDistMeters,
          reverse
        );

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
          carCount: spec.carCount,
          fleetLabel: spec.fleetLabel,
          lng,
          lat,
          bearing,
          direction,
          destinationName: reverse ? firstStop.name : lastStop.name,
          nextStopName,
          etaNextStopMin,
          trackIndex: tIdx,
          headDistMeters,
          variantIndex: (tIdx + v + dirIdx) % 3,
        });
      }
    }
  }

  return vehicles;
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
