#!/usr/bin/env node
/**
 * Build real-street road geometries for all non-rail core corridors
 * (Transjakarta BRT 1-14, Transjabodetabek, Mikrotrans) in src/lib/transitData.ts.
 *
 * Priority #1: Official Transjakarta GTFS shapes.txt (data/gtfs-raw/) — hugs the
 *              exact busway carriageways (e.g. Jl. Jenderal Sudirman, Thamrin, Gatot Subroto)
 *              with zero one-way car detours!
 * Priority #2: OpenStreetMap OSRM driving route (only for new 2026 corridors or segments
 *              not yet present in GTFS), with strict detour sanity checks.
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const ROOT = process.cwd();
const TRANSIT_DATA_PATH = path.join(ROOT, "src", "lib", "transitData.ts");
const GTFS_DIR = path.join(ROOT, "data", "gtfs-raw");
const OUT_PATH = path.join(ROOT, "public", "data", "core-road-shapes.json");

const ROAD_MODES = new Set(["transjakarta", "transjabodetabek", "jaklingko"]);

const CORE_TO_GTFS_CODE = {
  "tj-kor1": "1",
  "tj-kor2": "2",
  "tj-kor3": "3",
  "tj-kor4": "4",
  "tj-kor5": "5",
  "tj-kor6": "6",
  "tj-kor7": "7",
  "tj-kor8": "8",
  "tj-kor9": "9",
  "tj-kor10": "10",
  "tj-kor11": "11",
  "tj-kor12": "12",
  "tj-kor13": "13",
  "tj-kor14": "14",
  "tjabo-p11": "P11",
  "tjabo-b11": "B11",
  "tjabo-b41": "B41",
  "tjabo-d11": "D11",
  "tjabo-d21": "D21",
  "tjabo-d41": "D41",
  "tjabo-s11": "S11",
  "tjabo-s21": "S21",
  "tjabo-s61": "S61",
  "tjabo-t31": "T31",
  "tjabo-t11": "T11",
  "tjabo-sh1": "SH1",
  "jak-45": "JAK.45",
  "jak-36": "JAK.36",
  "jak-86": "JAK.86",
  "jak-53": "JAK.53",
  "jak-01": "JAK.01",
};

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function polylineKm(coords) {
  let km = 0;
  for (let i = 1; i < coords.length; i++) {
    km += haversineKm(coords[i - 1][1], coords[i - 1][0], coords[i][1], coords[i][0]);
  }
  return km;
}

function perpDist(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(
    0,
    Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))
  );
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function simplifyRDP(points, eps = 0.0001) {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let idx = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpDist(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      idx = i;
    }
  }
  if (maxDist > eps) {
    const left = simplifyRDP(points.slice(0, idx + 1), eps);
    const right = simplifyRDP(points.slice(idx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

function roundCoord(c) {
  return [Math.round(c[0] * 1e5) / 1e5, Math.round(c[1] * 1e5) / 1e5];
}

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function loadGtfsShapesByCode() {
  const routesPath = path.join(GTFS_DIR, "routes.txt");
  const tripsPath = path.join(GTFS_DIR, "trips.txt");
  const shapesPath = path.join(GTFS_DIR, "shapes.txt");
  if (!fs.existsSync(routesPath) || !fs.existsSync(tripsPath) || !fs.existsSync(shapesPath)) {
    return new Map();
  }

  const targetCodes = new Set(Object.values(CORE_TO_GTFS_CODE));

  // 1. route_id -> short_name (only target codes)
  const routeIdToCode = new Map();
  const routeLines = fs.readFileSync(routesPath, "utf8").split(/\r?\n/);
  const rHdr = parseCsvLine(routeLines[0]);
  const rIdIdx = rHdr.indexOf("route_id");
  const rShortIdx = rHdr.indexOf("route_short_name");
  for (let i = 1; i < routeLines.length; i++) {
    if (!routeLines[i]) continue;
    const cols = parseCsvLine(routeLines[i]);
    const code = (cols[rShortIdx] || "").trim();
    if (targetCodes.has(code)) {
      routeIdToCode.set(cols[rIdIdx], code);
    }
  }

  // 2. code -> Set<shape_id>
  const codeToShapeIds = new Map();
  const neededShapeIds = new Set();
  const tripLines = fs.readFileSync(tripsPath, "utf8").split(/\r?\n/);
  const tHdr = parseCsvLine(tripLines[0]);
  const tRouteIdx = tHdr.indexOf("route_id");
  const tShapeIdx = tHdr.indexOf("shape_id");
  for (let i = 1; i < tripLines.length; i++) {
    if (!tripLines[i]) continue;
    const cols = parseCsvLine(tripLines[i]);
    const code = routeIdToCode.get(cols[tRouteIdx]);
    const shapeId = (cols[tShapeIdx] || "").trim();
    if (code && shapeId) {
      if (!codeToShapeIds.has(code)) codeToShapeIds.set(code, new Set());
      codeToShapeIds.get(code).add(shapeId);
      neededShapeIds.add(shapeId);
    }
  }

  // 3. Load only needed shapes
  const shapePointsMap = new Map();
  const shapeLines = fs.readFileSync(shapesPath, "utf8").split(/\r?\n/);
  const sHdr = parseCsvLine(shapeLines[0]);
  const sIdIdx = sHdr.indexOf("shape_id");
  const sLatIdx = sHdr.indexOf("shape_pt_lat");
  const sLngIdx = sHdr.indexOf("shape_pt_lon");
  const sSeqIdx = sHdr.indexOf("shape_pt_sequence");
  for (let i = 1; i < shapeLines.length; i++) {
    if (!shapeLines[i]) continue;
    const cols = parseCsvLine(shapeLines[i]);
    const sid = cols[sIdIdx];
    if (!neededShapeIds.has(sid)) continue;
    if (!shapePointsMap.has(sid)) shapePointsMap.set(sid, []);
    shapePointsMap.get(sid).push({
      seq: Number(cols[sSeqIdx]),
      lng: Number(cols[sLngIdx]),
      lat: Number(cols[sLatIdx]),
    });
  }

  const result = new Map();
  for (const [code, sids] of codeToShapeIds.entries()) {
    const arr = [];
    for (const sid of sids) {
      const pts = shapePointsMap.get(sid);
      if (!pts || pts.length < 4) continue;
      pts.sort((a, b) => a.seq - b.seq);
      arr.push(pts.map((p) => [p.lng, p.lat]));
    }
    result.set(code, arr);
  }
  return result;
}

function sliceFromGtfsShapes(shapes, fromLngLat, toLngLat) {
  if (!shapes || shapes.length === 0) return null;
  const straight = haversineKm(fromLngLat[1], fromLngLat[0], toLngLat[1], toLngLat[0]);
  if (straight < 0.08) return [];

  let bestSlice = null;
  let bestScore = Infinity;

  for (const shape of shapes) {
    // Collect all local near-matches (within 0.45 km) so loops don't pick the wrong return pass
    const candA = [];
    const candB = [];
    for (let i = 0; i < shape.length; i++) {
      const [lng, lat] = shape[i];
      const dA = haversineKm(fromLngLat[1], fromLngLat[0], lat, lng);
      if (dA <= 0.5) candA.push({ idx: i, dist: dA });
      const dB = haversineKm(toLngLat[1], toLngLat[0], lat, lng);
      if (dB <= 0.5) candB.push({ idx: i, dist: dB });
    }
    if (candA.length === 0 || candB.length === 0) continue;

    // Pick local minimum clusters (thin to best per 15-point window)
    const thin = (list) => {
      const kept = [];
      for (const item of list) {
        const last = kept[kept.length - 1];
        if (!last || item.idx - last.idx > 15) {
          kept.push(item);
        } else if (item.dist < last.dist) {
          kept[kept.length - 1] = item;
        }
      }
      return kept;
    };

    const aMins = thin(candA);
    const bMins = thin(candB);

    for (const a of aMins) {
      for (const b of bMins) {
        if (Math.abs(b.idx - a.idx) < 2) continue;
        const slice =
          b.idx > a.idx
            ? shape.slice(a.idx, b.idx + 1)
            : shape.slice(b.idx, a.idx + 1).reverse();
        const km = polylineKm(slice);
        if (km > straight * 1.95 && km - straight > 0.9) continue;
        // Reject GTFS slices that leave a huge straight-line jump (> 220m) from station to road
        if (a.dist > 0.22 || b.dist > 0.22) continue;
        const score = km + (a.dist + b.dist) * 3.0;
        if (score < bestScore) {
          bestScore = score;
          bestSlice = slice;
        }
      }
    }
  }

  if (!bestSlice) return null;
  const full = [fromLngLat, ...bestSlice, toLngLat];
  const simplified = simplifyRDP(full, 0.000055).map(roundCoord);
  if (simplified.length <= 2) return [];
  return simplified.slice(1, -1);
}

function parseStationsAndRoadLines(src) {
  const stations = {};
  const stStart = src.indexOf("export const STATIONS");
  const linesStart = src.indexOf("export const TRANSIT_LINES");
  const stBlock = src.slice(stStart, linesStart);

  const stRegex =
    /id:\s*"([^"]+)"[\s\S]*?lat:\s*(-?\d+\.\d+),\s*lng:\s*(-?\d+\.\d+)/g;
  let m;
  while ((m = stRegex.exec(stBlock))) {
    stations[m[1]] = { lat: Number(m[2]), lng: Number(m[3]) };
  }

  const linesEnd = src.indexOf("export const TRANSFER_LINKS", linesStart);
  const linesBlock = src.slice(linesStart, linesEnd);
  const chunks = linesBlock.split(/\r?\n  \{\r?\n    id:/);

  const roadLines = [];
  for (const chunk of chunks.slice(1)) {
    const id = (chunk.match(/^\s*"([^"]+)"/) || [])[1];
    const mode = (chunk.match(/mode:\s*"([^"]+)"/) || [])[1];
    if (!id || !ROAD_MODES.has(mode)) continue;

    const stopsMatch = chunk.match(/stops:\s*\[([\s\S]*?)\]\s*,?\s*\r?\n  \}/);
    if (!stopsMatch) continue;

    const stops = [];
    const stopItemRegex =
      /\{\s*stationId:\s*"([^"]+)"(?:[^}]*?via:\s*(\[[\s\S]*?\]))?[^}]*\}/g;
    let sm;
    while ((sm = stopItemRegex.exec(stopsMatch[1]))) {
      let via = [];
      if (sm[2]) {
        const pairRegex = /\[\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*\]/g;
        let pm;
        while ((pm = pairRegex.exec(sm[2]))) {
          via.push([Number(pm[1]), Number(pm[2])]);
        }
      }
      stops.push({ stationId: sm[1], via });
    }
    if (stops.length >= 2) {
      roadLines.push({ id, mode, stops });
    }
  }
  return { stations, roadLines };
}

async function fetchOsrmSegment(waypointsLngLat) {
  const coordStr = waypointsLngLat.map(([lng, lat]) => `${lng},${lat}`).join(";");
  const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&continue_straight=true`;
  const res = await fetch(url, {
    headers: { "User-Agent": "JaboTransit-RoadShapeBuilder/2.0" },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const coords = data?.routes?.[0]?.geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  return coords;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function routeSegmentOsrm(fromLngLat, viaList, toLngLat) {
  const straight = haversineKm(fromLngLat[1], fromLngLat[0], toLngLat[1], toLngLat[0]);
  if (straight < 0.08) return [];

  let bestCoords = null;
  let bestKm = Infinity;

  try {
    const fwd = await fetchOsrmSegment([fromLngLat, ...viaList, toLngLat]);
    if (fwd) {
      bestCoords = fwd;
      bestKm = polylineKm(fwd);
    }
  } catch {
    // ignore
  }

  if (!bestCoords || bestKm > straight * 1.55) {
    await sleep(160);
    try {
      const rev = await fetchOsrmSegment([
        toLngLat,
        ...[...viaList].reverse(),
        fromLngLat,
      ]);
      if (rev) {
        const revKm = polylineKm(rev);
        if (revKm < bestKm) {
          bestCoords = [...rev].reverse();
          bestKm = revKm;
        }
      }
    } catch {
      // ignore
    }
  }

  if (!bestCoords || (bestKm > straight * 2.75 && bestKm - straight > 2.5)) {
    return null;
  }

  const simplified = simplifyRDP(bestCoords, 0.000065).map(roundCoord);
  if (simplified.length <= 2) return [];
  return simplified.slice(1, -1);
}

async function main() {
  const src = fs.readFileSync(TRANSIT_DATA_PATH, "utf8");
  const { stations, roadLines } = parseStationsAndRoadLines(src);
  const gtfsShapesByCode = loadGtfsShapesByCode();

  console.log(
    `Loaded ${gtfsShapesByCode.size} official GTFS route shape groups; processing ${roadLines.length} road corridors...`
  );

  const result = {};
  let gtfsCount = 0;
  let osrmCount = 0;
  let fallbackCount = 0;

  for (const line of roadLines) {
    const gtfsCode = CORE_TO_GTFS_CODE[line.id];
    const gtfsShapes = gtfsCode ? gtfsShapesByCode.get(gtfsCode) : null;
    const segMap = {};
    let lineGtfs = 0;
    let lineOsrm = 0;

    for (let i = 1; i < line.stops.length; i++) {
      const a = stations[line.stops[i - 1].stationId];
      const b = stations[line.stops[i].stationId];
      if (!a || !b) continue;

      const fromLngLat = [a.lng, a.lat];
      const toLngLat = [b.lng, b.lat];

      // Priority 1: Official Transjakarta GTFS shapes.txt
      const gtfsMiddle = sliceFromGtfsShapes(gtfsShapes, fromLngLat, toLngLat);
      if (gtfsMiddle && gtfsMiddle.length > 0) {
        segMap[String(i)] = gtfsMiddle;
        gtfsCount++;
        lineGtfs++;
        continue;
      }

      // Priority 2: OSRM fallback
      const via = line.stops[i].via ?? [];
      const osrmMiddle = await routeSegmentOsrm(fromLngLat, via, toLngLat);
      if (osrmMiddle && osrmMiddle.length > 0) {
        segMap[String(i)] = osrmMiddle;
        osrmCount++;
        lineOsrm++;
      } else {
        fallbackCount++;
      }
      await sleep(140);
    }

    result[line.id] = segMap;
    console.log(
      `  ✓ ${line.id.padEnd(18)} | GTFS: ${lineGtfs}, OSRM: ${lineOsrm}, total segs: ${line.stops.length - 1}`
    );
  }

  const json = JSON.stringify(result);
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, json, "utf8");
  const gz = zlib.gzipSync(Buffer.from(json, "utf8"));

  console.log("\nDone!");
  console.log(
    `GTFS busway-exact: ${gtfsCount} | OSRM real-road: ${osrmCount} | fallback: ${fallbackCount}`
  );
  console.log(
    `Output: public/data/core-road-shapes.json -> ${(json.length / 1024).toFixed(1)} KB raw / ${(gz.length / 1024).toFixed(1)} KB gzipped`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
