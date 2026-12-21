import { Station, TransferLink, TransitLine } from "../types";
import { MODE_META } from "./modes";
import { LINE_MAP, STATION_MAP, TRANSIT_LINES } from "./network";
import { TRANSFER_LINKS } from "./transfers";

export type CoreRoadShapesMap = Record<
  string,
  Record<string, [number, number][]>
>;

let activeRoadShapes: CoreRoadShapesMap | null = null;

export function setCoreRoadShapes(shapes: CoreRoadShapesMap): void {
  activeRoadShapes = shapes;
}

export function hasCoreRoadShapes(): boolean {
  return activeRoadShapes !== null;
}

function getSegmentVia(
  lineId: string,
  stopIndex: number,
  fallbackVia?: [number, number][]
): [number, number][] | undefined {
  const snapped = activeRoadShapes?.[lineId]?.[String(stopIndex)];
  if (snapped && snapped.length > 0) return snapped;
  return fallbackVia;
}

function coordDistM(a: [number, number], b: [number, number]): number {
  const dy = (b[1] - a[1]) * 111320;
  const dx = (b[0] - a[0]) * 110500;
  return Math.hypot(dx, dy);
}

function turnAngleDeg(
  a: [number, number],
  b: [number, number],
  c: [number, number]
): number {
  const v1x = a[0] - b[0];
  const v1y = a[1] - b[1];
  const v2x = c[0] - b[0];
  const v2y = c[1] - b[1];
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 < 1e-6 || m2 < 1e-6) return 180;
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

function coordBearingDeg(a: [number, number], b: [number, number]): number {
  const dx = (b[0] - a[0]) * 110500;
  const dy = (b[1] - a[1]) * 111320;
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

function headingTurnDeg(
  a: [number, number],
  b: [number, number],
  c: [number, number]
): number {
  const b1 = coordBearingDeg(a, b);
  const b2 = coordBearingDeg(b, c);
  return Math.abs(((b2 - b1 + 540) % 360) - 180);
}

/**
 * Eliminates off-axis station-pin backtracking spikes, tiny perpendicular terminal stubs,
 * and 2-vertex sideways Z-jogs (such as carriageway jumps at MRT Istora Mandiri) across
 * every rail and bus corridor so both rendered tracks and articulated 3D trains glide smoothly.
 */
function sanitizeCorridorPolyline(
  raw: [number, number][],
  isRail: boolean
): [number, number][] {
  let pts: [number, number][] = [];
  for (const p of raw) {
    if (pts.length === 0 || coordDistM(pts[pts.length - 1], p) >= 1.2) {
      pts.push(p);
    }
  }
  if (pts.length < 3) return pts;

  for (let pass = 0; pass < 6; pass++) {
    let changed = false;

    // Pass A: Remove single-vertex backtracking / sideways spikes & tiny perpendicular stubs
    const out: [number, number][] = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = out[out.length - 1];
      const b = pts[i];
      const c = pts[i + 1];
      const d1 = coordDistM(a, b);
      const d2 = coordDistM(b, c);
      if (d1 < 0.8 || d2 < 0.8) {
        changed = true;
        continue;
      }
      const dDirect = coordDistM(a, c);
      const turn = headingTurnDeg(a, b, c);
      const minLeg = Math.min(d1, d2);

      const isBacktrack =
        turn > (isRail ? 95 : 132) &&
        minLeg < (isRail ? 235 : 320) &&
        dDirect < Math.max(d1, d2) * 1.18;

      const isShortDetour =
        turn > (isRail ? 45 : 115) &&
        minLeg < (isRail ? 120 : 60) &&
        dDirect < (d1 + d2) * 0.97;

      const isTinyStub =
        turn > (isRail ? 48 : 85) && minLeg < (isRail ? 32 : 18);

      if (isBacktrack || isShortDetour || isTinyStub) {
        changed = true;
        continue;
      }
      out.push(b);
    }
    out.push(pts[pts.length - 1]);
    pts = out;

    // Pass B: Smooth 2-vertex sideways Z-jogs (e.g. abrupt lateral lane jump at a station)
    if (pts.length >= 4) {
      const out2: [number, number][] = [pts[0]];
      let idx = 1;
      while (idx < pts.length - 2) {
        const a = out2[out2.length - 1];
        const b = pts[idx];
        const c = pts[idx + 1];
        const d = pts[idx + 2];
        const dBC = coordDistM(b, c);
        const dAB = coordDistM(a, b);
        const dCD = coordDistM(c, d);
        if (dBC < (isRail ? 95 : 42) && dAB > 12 && dCD > 12) {
          const t1 = headingTurnDeg(a, b, c);
          const t2 = headingTurnDeg(b, c, d);
          const overallAlign = Math.abs(
            ((coordBearingDeg(c, d) - coordBearingDeg(a, b) + 540) % 360) - 180
          );
          if (
            t1 > (isRail ? 36 : 75) &&
            t2 > (isRail ? 36 : 75) &&
            overallAlign < 42
          ) {
            const pull = Math.min(95, dAB * 0.45);
            const push = Math.min(95, dCD * 0.45);
            const nb: [number, number] = [
              b[0] + ((a[0] - b[0]) * pull) / dAB,
              b[1] + ((a[1] - b[1]) * pull) / dAB,
            ];
            const nc: [number, number] = [
              c[0] + ((d[0] - c[0]) * push) / dCD,
              c[1] + ((d[1] - c[1]) * push) / dCD,
            ];
            out2.push(nb, nc);
            idx += 2;
            changed = true;
            continue;
          }
        }
        out2.push(b);
        idx++;
      }
      while (idx < pts.length) {
        out2.push(pts[idx]);
        idx++;
      }
      pts = out2;
    }

    if (!changed) break;
  }

  return pts;
}

/**
 * Prevents bus/Mikrotrans/rail corridors from jutting sideways off a continuous
 * highway or rail centerline toward a slightly offset station/hub pin.
 */
function shouldSkipSidewaysHubPin(
  isRail: boolean,
  inPt: [number, number] | undefined,
  stPt: [number, number],
  outPt: [number, number] | undefined
): boolean {
  if (!inPt || !outPt) return false;
  const d1 = coordDistM(inPt, stPt);
  const d2 = coordDistM(stPt, outPt);
  const dDirect = coordDistM(inPt, outPt);
  if (isRail) {
    const turn = headingTurnDeg(inPt, stPt, outPt);
    return turn > 38 && Math.min(d1, d2) < 180 && dDirect < (d1 + d2) * 0.985;
  }
  if (Math.min(d1, d2) < 75) {
    const turn = headingTurnDeg(inPt, stPt, outPt);
    return turn > 85 && dDirect < (d1 + d2) * 0.96;
  }
  const ang = turnAngleDeg(inPt, stPt, outPt);
  return ang < 48 && dDirect < Math.max(d1, d2) * 1.15;
}

export function buildLineCoordinates(line: TransitLine): [number, number][] {
  const isRail = MODE_META[line.mode].isRail;
  const coords: [number, number][] = [];
  for (let i = 0; i < line.stops.length; i++) {
    const stop = line.stops[i];
    const st = STATION_MAP[stop.stationId];
    if (!st) continue;
    if (i > 0) {
      const via = getSegmentVia(line.id, i, stop.via);
      if (via && via.length > 0) coords.push(...via);
    }
    const stPt: [number, number] = [st.lng, st.lat];
    const nextVia =
      i < line.stops.length - 1
        ? getSegmentVia(line.id, i + 1, line.stops[i + 1].via)
        : undefined;
    const nextSt =
      i < line.stops.length - 1
        ? STATION_MAP[line.stops[i + 1].stationId]
        : undefined;
    const outPt: [number, number] | undefined =
      nextVia && nextVia.length > 0
        ? nextVia[0]
        : nextSt
        ? [nextSt.lng, nextSt.lat]
        : undefined;
    const inPt = coords.length > 0 ? coords[coords.length - 1] : undefined;
    // For road/bus corridors, avoid pulling a diagonal chord off-road onto a rail station roof/track at terminal stops
    const skipTerminalOffroadPin =
      !isRail &&
      ((i === 0 &&
        nextVia &&
        nextVia.length > 0 &&
        coordDistM(stPt, nextVia[0]) > 14 &&
        coordDistM(stPt, nextVia[0]) < 280) ||
        (i === line.stops.length - 1 &&
          inPt !== undefined &&
          coordDistM(inPt, stPt) > 14 &&
          coordDistM(inPt, stPt) < 280));
    if (
      !skipTerminalOffroadPin &&
      !shouldSkipSidewaysHubPin(isRail, inPt, stPt, outPt)
    ) {
      coords.push(stPt);
    }
  }
  return sanitizeCorridorPolyline(coords, isRail);
}

export function buildSegmentCoordinates(
  lineId: string,
  stationIds: string[]
): [number, number][] {
  const line = LINE_MAP[lineId];
  if (!line || stationIds.length < 2) {
    return stationIds
      .map((id) => STATION_MAP[id])
      .filter(Boolean)
      .map((s) => [s.lng, s.lat]);
  }

  const startIdx = line.stops.findIndex((s) => s.stationId === stationIds[0]);
  const endIdx = line.stops.findIndex(
    (s) => s.stationId === stationIds[stationIds.length - 1]
  );
  if (startIdx === -1 || endIdx === -1) {
    return stationIds
      .map((id) => STATION_MAP[id])
      .filter(Boolean)
      .map((s) => [s.lng, s.lat]);
  }

  const isRail = MODE_META[line.mode].isRail;
  const coords: [number, number][] = [];
  if (endIdx >= startIdx) {
    for (let i = startIdx; i <= endIdx; i++) {
      const stop = line.stops[i];
      const st = STATION_MAP[stop.stationId];
      if (!st) continue;
      if (i > startIdx) {
        const via = getSegmentVia(line.id, i, stop.via);
        if (via && via.length > 0) coords.push(...via);
      }
      const stPt: [number, number] = [st.lng, st.lat];
      const isMiddle = i > startIdx && i < endIdx;
      const nextVia = isMiddle
        ? getSegmentVia(line.id, i + 1, line.stops[i + 1].via)
        : undefined;
      const nextSt = isMiddle ? STATION_MAP[line.stops[i + 1].stationId] : undefined;
      const outPt: [number, number] | undefined =
        nextVia && nextVia.length > 0
          ? nextVia[0]
          : nextSt
          ? [nextSt.lng, nextSt.lat]
          : undefined;
      const inPt = coords.length > 0 ? coords[coords.length - 1] : undefined;
      const startVia =
        i === startIdx && startIdx < endIdx
          ? getSegmentVia(line.id, i + 1, line.stops[i + 1].via)
          : undefined;
      const skipEndPin =
        !isRail &&
        ((i === startIdx &&
          startVia &&
          startVia.length > 0 &&
          coordDistM(stPt, startVia[0]) > 14 &&
          coordDistM(stPt, startVia[0]) < 280) ||
          (i === endIdx &&
            inPt !== undefined &&
            coordDistM(inPt, stPt) > 14 &&
            coordDistM(inPt, stPt) < 280));
      if (
        !skipEndPin &&
        (!isMiddle || !shouldSkipSidewaysHubPin(isRail, inPt, stPt, outPt))
      ) {
        coords.push(stPt);
      }
    }
  } else {
    for (let i = startIdx; i >= endIdx; i--) {
      const stop = line.stops[i];
      const st = STATION_MAP[stop.stationId];
      if (!st) continue;
      if (i < startIdx) {
        const prevStop = line.stops[i + 1];
        const via = getSegmentVia(line.id, i + 1, prevStop.via);
        if (via && via.length > 0) {
          coords.push(...[...via].reverse());
        }
      }
      const stPt: [number, number] = [st.lng, st.lat];
      const isMiddle = i < startIdx && i > endIdx;
      const nextVia = isMiddle
        ? getSegmentVia(line.id, i, line.stops[i].via)
        : undefined;
      const nextSt = isMiddle ? STATION_MAP[line.stops[i - 1].stationId] : undefined;
      const outPt: [number, number] | undefined =
        nextVia && nextVia.length > 0
          ? nextVia[nextVia.length - 1]
          : nextSt
          ? [nextSt.lng, nextSt.lat]
          : undefined;
      const inPt = coords.length > 0 ? coords[coords.length - 1] : undefined;
      const startViaRev =
        i === startIdx && startIdx > endIdx
          ? getSegmentVia(line.id, i, line.stops[i].via)
          : undefined;
      const skipEndPinRev =
        !isRail &&
        ((i === startIdx &&
          startViaRev &&
          startViaRev.length > 0 &&
          coordDistM(stPt, startViaRev[startViaRev.length - 1]) > 14 &&
          coordDistM(stPt, startViaRev[startViaRev.length - 1]) < 280) ||
          (i === endIdx &&
            inPt !== undefined &&
            coordDistM(inPt, stPt) > 14 &&
            coordDistM(inPt, stPt) < 280));
      if (
        !skipEndPinRev &&
        (!isMiddle || !shouldSkipSidewaysHubPin(isRail, inPt, stPt, outPt))
      ) {
        coords.push(stPt);
      }
    }
  }
  return sanitizeCorridorPolyline(coords, isRail);
}

export function getLinesForStation(stationId: string): TransitLine[] {
  return TRANSIT_LINES.filter((line) =>
    line.stops.some((stop) => stop.stationId === stationId)
  );
}

export function getTransfersForStation(stationId: string): Array<{
  targetStation: Station;
  link: TransferLink;
}> {
  const results: Array<{ targetStation: Station; link: TransferLink }> = [];
  for (const link of TRANSFER_LINKS) {
    if (link.fromStationId === stationId && STATION_MAP[link.toStationId]) {
      results.push({ targetStation: STATION_MAP[link.toStationId], link });
    } else if (
      link.toStationId === stationId &&
      STATION_MAP[link.fromStationId]
    ) {
      results.push({
        targetStation: STATION_MAP[link.fromStationId],
        link: {
          ...link,
          fromStationId: link.toStationId,
          toStationId: link.fromStationId,
        },
      });
    }
  }
  return results;
}

