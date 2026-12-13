#!/usr/bin/env node
/**
 * Fetches real OpenStreetMap railway tracks (KRL, MRT, LRT Jabodebek, LRT Jakarta, KA Bandara)
 * across Jabodetabek via Overpass API, runs shortest-path routing along the exact OSM rail graph
 * between every consecutive station pair in src/lib/transitData.ts, optionally snaps off-track
 * rail stations onto their exact OSM rail centerline, and saves a compact static file:
 *   public/data/core-rail-shapes.json
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const ROOT = process.cwd();
const TRANSIT_DATA_PATH = path.join(ROOT, "src", "lib", "transitData.ts");
const OUT_PATH = path.join(ROOT, "public", "data", "core-rail-shapes.json");
const CACHE_OSM_PATH = path.join(ROOT, "data", "osm-rail-jabodetabek.json");

const RAIL_MODES = new Set([
  "krl",
  "mrt",
  "lrt_jabodebek",
  "lrt_jakarta",
  "ka_bandara",
]);

function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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

function simplifyRDP(points, eps = 0.00005) {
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

async function fetchOsmRailData() {
  if (fs.existsSync(CACHE_OSM_PATH)) {
    console.log("Using cached data/osm-rail-jabodetabek.json");
    return JSON.parse(fs.readFileSync(CACHE_OSM_PATH, "utf8"));
  }

  // Single Overpass query fetching all rail, subway, light_rail, and monorail ways across Greater Jabodetabek + Rangkasbitung
  const query = `[out:json][timeout:60];
(
  way["railway"~"^(rail|light_rail|subway|construction)$"]["service"!~"^(yard|siding|spur)$"](-6.65,106.20,-6.08,107.25);
);
(._;>;);
out body;`;

  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
  ];

  for (const endpoint of endpoints) {
    console.log(`Fetching Jabodetabek railway geometry from ${endpoint} ...`);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "JaboTransit-RailShapeBuilder/1.0",
        },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (!res.ok) {
        console.warn(`  ${endpoint} returned HTTP ${res.status}`);
        continue;
      }
      const data = await res.json();
      if (data && Array.isArray(data.elements) && data.elements.length > 100) {
        fs.mkdirSync(path.dirname(CACHE_OSM_PATH), { recursive: true });
        fs.writeFileSync(CACHE_OSM_PATH, JSON.stringify(data), "utf8");
        console.log(`  Downloaded ${data.elements.length} OSM elements.`);
        return data;
      }
    } catch (err) {
      console.warn(`  Failed ${endpoint}:`, err.message);
    }
  }
  throw new Error("Could not fetch OSM railway data from Overpass API.");
}

function parseStationsAndRailLines(src) {
  const stations = {};
  const stStart = src.indexOf("export const STATIONS");
  const linesStart = src.indexOf("export const TRANSIT_LINES");
  const stBlock = src.slice(stStart, linesStart);

  const stRegex =
    /id:\s*"([^"]+)"[\s\S]*?lat:\s*(-?\d+\.\d+),\s*lng:\s*(-?\d+\.\d+)/g;
  let m;
  while ((m = stRegex.exec(stBlock))) {
    stations[m[1]] = { id: m[1], lat: Number(m[2]), lng: Number(m[3]) };
  }

  const linesEnd = src.indexOf("export const TRANSFER_LINKS", linesStart);
  const linesBlock = src.slice(linesStart, linesEnd);
  const chunks = linesBlock.split(/\r?\n  \{\r?\n    id:/);

  const railLines = [];
  for (const chunk of chunks.slice(1)) {
    const id = (chunk.match(/^\s*"([^"]+)"/) || [])[1];
    const mode = (chunk.match(/mode:\s*"([^"]+)"/) || [])[1];
    if (!id || !RAIL_MODES.has(mode)) continue;

    const stopsMatch = chunk.match(/stops:\s*\[([\s\S]*?)\]\s*,?\s*\r?\n  \}/);
    if (!stopsMatch) continue;

    const stops = [];
    const stopItemRegex = /\{\s*stationId:\s*"([^"]+)"[^}]*\}/g;
    let sm;
    while ((sm = stopItemRegex.exec(stopsMatch[1]))) {
      stops.push({ stationId: sm[1] });
    }
    if (stops.length >= 2) {
      railLines.push({ id, mode, stops });
    }
  }
  return { stations, railLines };
}

/**
 * Builds separate rail graphs by railway type (heavy rail vs subway vs light_rail)
 * so KRL doesn't accidentally hop onto an adjacent LRT viaduct or vice versa!
 */
function buildRailGraph(elements, modeFilterFn) {
  const nodes = new Map();
  for (const el of elements) {
    if (el.type === "node") {
      nodes.set(el.id, [el.lon, el.lat]);
    }
  }

  const adj = new Map();
  const activeNodes = [];
  const addedNodes = new Set();

  const addEdge = (u, v, dist) => {
    let list = adj.get(u);
    if (!list) {
      list = [];
      adj.set(u, list);
    }
    list.push({ to: v, dist });
  };

  for (const el of elements) {
    if (el.type !== "way" || !Array.isArray(el.nodes) || el.nodes.length < 2) {
      continue;
    }
    if (!modeFilterFn(el.tags || {})) continue;

    for (let i = 0; i < el.nodes.length; i++) {
      const nid = el.nodes[i];
      if (!nodes.has(nid)) continue;
      if (!addedNodes.has(nid)) {
        addedNodes.add(nid);
        activeNodes.push(nid);
      }
      if (i > 0) {
        const prev = el.nodes[i - 1];
        const a = nodes.get(prev);
        const b = nodes.get(nid);
        if (!a || !b) continue;
        const d = haversineM(a[1], a[0], b[1], b[0]);
        addEdge(prev, nid, d);
        addEdge(nid, prev, d);
      }
    }
  }

  // Stitch tiny OSM track gaps (< 35m between endpoints/parallel tracks at junctions) via spatial grid
  const CELL = 0.0005; // ~55m
  const grid = new Map();
  for (const nid of activeNodes) {
    const [lng, lat] = nodes.get(nid);
    const gx = Math.floor(lng / CELL);
    const gy = Math.floor(lat / CELL);
    const key = `${gx},${gy}`;
    let bucket = grid.get(key);
    if (!bucket) {
      bucket = [];
      grid.set(key, bucket);
    }
    bucket.push(nid);
  }

  // Only bridge dead-end / low-degree nodes or station transfer points to nearby parallel track (< 42m)
  for (const nid of activeNodes) {
    const deg = adj.get(nid)?.length ?? 0;
    if (deg > 2) continue;
    const [lng, lat] = nodes.get(nid);
    const gx = Math.floor(lng / CELL);
    const gy = Math.floor(lat / CELL);
    const existingNeighbors = new Set((adj.get(nid) || []).map((e) => e.to));

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const bucket = grid.get(`${gx + dx},${gy + dy}`);
        if (!bucket) continue;
        for (const other of bucket) {
          if (other === nid || existingNeighbors.has(other)) continue;
          const [olng, olat] = nodes.get(other);
          const d = haversineM(lat, lng, olat, olng);
          if (d <= 42) {
            // Slight penalty so real connected track is always preferred over parallel-track crossover
            addEdge(nid, other, d + 12);
            addEdge(other, nid, d + 12);
          }
        }
      }
    }
  }

  return { nodes, adj, activeNodes };
}

function findNearestNodes(graph, lat, lng, maxDistM = 450, limit = 5) {
  const cands = [];
  for (const nid of graph.activeNodes) {
    const [nlng, nlat] = graph.nodes.get(nid);
    if (Math.abs(nlat - lat) > 0.006 || Math.abs(nlng - lng) > 0.006) continue;
    const d = haversineM(lat, lng, nlat, nlng);
    if (d <= maxDistM) {
      cands.push({ nid, dist: d });
    }
  }
  cands.sort((a, b) => a.dist - b.dist);
  return cands.slice(0, limit);
}

// Fast binary min-heap for Dijkstra over ~15,000 rail nodes
class MinHeap {
  constructor() {
    this.a = [];
  }
  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].cost <= a[i].cost) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    if (a.length === 0) return null;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      const n = a.length;
      while (true) {
        let l = (i << 1) + 1;
        let r = l + 1;
        let s = i;
        if (l < n && a[l].cost < a[s].cost) s = l;
        if (r < n && a[r].cost < a[s].cost) s = r;
        if (s === i) break;
        [a[i], a[s]] = [a[s], a[i]];
        i = s;
      }
    }
    return top;
  }
  get size() {
    return this.a.length;
  }
}

function routeOnRailGraph(graph, fromLat, fromLng, toLat, toLng) {
  const straightM = haversineM(fromLat, fromLng, toLat, toLng);
  if (straightM < 60) return [];

  const starts = findNearestNodes(graph, fromLat, fromLng, 450, 6);
  const goals = findNearestNodes(graph, toLat, toLng, 450, 6);
  if (starts.length === 0 || goals.length === 0) return null;

  const goalSet = new Map(goals.map((g) => [g.nid, g.dist]));
  const maxSearchDist = Math.max(straightM * 2.1 + 1200, 3000);

  const dist = new Map();
  const prev = new Map();
  const heap = new MinHeap();

  for (const s of starts) {
    dist.set(s.nid, s.dist * 1.5);
    heap.push({ nid: s.nid, cost: s.dist * 1.5 });
  }

  let bestGoal = null;
  let bestTotal = Infinity;

  while (heap.size > 0) {
    const cur = heap.pop();
    if (cur.cost > (dist.get(cur.nid) ?? Infinity)) continue;
    if (cur.cost > bestTotal || cur.cost > maxSearchDist) continue;

    if (goalSet.has(cur.nid)) {
      const total = cur.cost + goalSet.get(cur.nid) * 1.5;
      if (total < bestTotal) {
        bestTotal = total;
        bestGoal = cur.nid;
      }
      continue;
    }

    const edges = graph.adj.get(cur.nid);
    if (!edges) continue;
    for (const e of edges) {
      const nextCost = cur.cost + e.dist;
      if (nextCost < (dist.get(e.to) ?? Infinity) && nextCost <= maxSearchDist) {
        dist.set(e.to, nextCost);
        prev.set(e.to, cur.nid);
        heap.push({ nid: e.to, cost: nextCost });
      }
    }
  }

  if (bestGoal === null) return null;

  const pathCoords = [];
  let cursor = bestGoal;
  while (cursor !== undefined) {
    pathCoords.push(graph.nodes.get(cursor));
    cursor = prev.get(cursor);
  }
  pathCoords.reverse();

  // Compute polyline length sanity check
  let polyM = 0;
  for (let i = 1; i < pathCoords.length; i++) {
    polyM += haversineM(
      pathCoords[i - 1][1],
      pathCoords[i - 1][0],
      pathCoords[i][1],
      pathCoords[i][0]
    );
  }
  if (polyM > straightM * 2.1 && polyM - straightM > 1500) return null;

  const full = [[fromLng, fromLat], ...pathCoords, [toLng, toLat]];
  const simp = simplifyRDP(full, 0.000045).map(roundCoord);
  if (simp.length <= 2) return [];
  return simp.slice(1, -1);
}

async function main() {
  const src = fs.readFileSync(TRANSIT_DATA_PATH, "utf8");
  const { stations, railLines } = parseStationsAndRailLines(src);
  const osm = await fetchOsmRailData();

  const heavyRailGraph = buildRailGraph(
    osm.elements,
    (tags) => tags.railway === "rail"
  );
  const mrtGraph = buildRailGraph(
    osm.elements,
    (tags) =>
      tags.railway === "subway" ||
      tags.railway === "light_rail" ||
      (tags.railway === "construction" && tags.construction === "subway")
  );
  const lrtGraph = buildRailGraph(
    osm.elements,
    (tags) =>
      tags.railway === "light_rail" ||
      tags.railway === "monorail" ||
      (tags.railway === "construction" && tags.construction === "light_rail")
  );
  const allRailGraph = buildRailGraph(osm.elements, () => true);

  console.log(
    `OSM Rail graphs ready -> heavy: ${heavyRailGraph.activeNodes.length} nodes | mrt: ${mrtGraph.activeNodes.length} | lrt: ${lrtGraph.activeNodes.length}`
  );

  // Step A: Snap off-track rail stations (> 18m and < 350m from OSM rail centerline) directly onto the real track!
  const graphForMode = (mode) => {
    if (mode === "krl" || mode === "ka_bandara") return heavyRailGraph;
    if (mode === "mrt") return mrtGraph;
    return lrtGraph;
  };

  const stationMode = {};
  for (const line of railLines) {
    for (const s of line.stops) {
      if (!stationMode[s.stationId]) stationMode[s.stationId] = line.mode;
    }
  }

  let updatedSrc = src;
  const stStart = src.indexOf("export const STATIONS");
  const linesStart = src.indexOf("export const TRANSIT_LINES");
  let stBlock = src.slice(stStart, linesStart);
  let snappedCount = 0;

  for (const [stId, mode] of Object.entries(stationMode)) {
    const st = stations[stId];
    if (!st) continue;
    const g = graphForMode(mode);
    const nearest = findNearestNodes(g, st.lat, st.lng, 320, 1)[0];
    if (nearest && nearest.dist > 16) {
      const [nlng, nlat] = g.nodes.get(nearest.nid);
      const rLat = Math.round(nlat * 1e5) / 1e5;
      const rLng = Math.round(nlng * 1e5) / 1e5;
      const re = new RegExp(
        `(id:\\s*"${stId}",\\s*name:\\s*"[^"]+",\\s*lat:\\s*)-?\\d+\\.\\d+(,\\s*lng:\\s*)-?\\d+\\.\\d+`
      );
      if (re.test(stBlock)) {
        stBlock = stBlock.replace(re, `$1${rLat}$2${rLng}`);
        st.lat = rLat;
        st.lng = rLng;
        snappedCount++;
        console.log(
          `  Snapped rail station ${stId.padEnd(26)} (${mode.padEnd(13)}) moved ${Math.round(nearest.dist)}m`
        );
      }
    }
  }

  if (snappedCount > 0) {
    updatedSrc = src.slice(0, stStart) + stBlock + src.slice(linesStart);
    fs.writeFileSync(TRANSIT_DATA_PATH, updatedSrc, "utf8");
    console.log(`Snapped ${snappedCount} rail stations onto exact OSM tracks.\n`);
  }

  // Step B: Route every consecutive station pair on all 12 rail lines
  const result = {};
  let matched = 0;
  let total = 0;
  let fallback = 0;

  for (const line of railLines) {
    const g = graphForMode(line.mode);
    const segMap = {};
    let lineOk = 0;

    for (let i = 1; i < line.stops.length; i++) {
      total++;
      const a = stations[line.stops[i - 1].stationId];
      const b = stations[line.stops[i].stationId];
      if (!a || !b) continue;

      let mid = routeOnRailGraph(g, a.lat, a.lng, b.lat, b.lng);
      if (mid === null) {
        mid = routeOnRailGraph(allRailGraph, a.lat, a.lng, b.lat, b.lng);
      }
      if (mid && mid.length > 0) {
        segMap[String(i)] = mid;
        matched++;
        lineOk++;
      } else if (mid && mid.length === 0) {
        matched++;
        lineOk++;
      } else {
        fallback++;
      }
    }

    result[line.id] = segMap;
    console.log(
      `  ✓ ${line.id.padEnd(24)} | OSM rail exact: ${lineOk}/${line.stops.length - 1}`
    );
  }

  const json = JSON.stringify(result);
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, json, "utf8");
  const gz = zlib.gzipSync(Buffer.from(json, "utf8"));

  console.log("\nDone!");
  console.log(`OSM rail matched: ${matched}/${total} | fallback: ${fallback}`);
  console.log(
    `Output: public/data/core-rail-shapes.json -> ${(json.length / 1024).toFixed(1)} KB raw / ${(gz.length / 1024).toFixed(1)} KB gzipped`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
