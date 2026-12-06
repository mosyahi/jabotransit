/**
 * Skrip sinkronisasi & kompilasi GTFS statis resmi Transjakarta & Mikrotrans JakLingko
 * Sumber resmi (CC BY 4.0): https://gtfs.transjakarta.co.id/files/file_gtfs.zip
 *
 * Cara pakai:
 *   npm run sync:gtfs           -> Unduh ulang dari gtfs.transjakarta.co.id & kompilasi
 *   npm run sync:gtfs -- --local -> Kompilasi ulang dari data/gtfs-raw yang sudah ada
 *
 * Output:
 *   data/gtfs-raw/file_gtfs.zip         (diabaikan oleh .gitignore)
 *   data/gtfs-summary.json              (ringkasan statistik)
 *   public/data/tj-gtfs-network.json    (JSON ringan terkompresi untuk lazy-load di web)
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";

const GTFS_URL = "https://gtfs.transjakarta.co.id/files/file_gtfs.zip";
const DATA_DIR = path.join(process.cwd(), "data");
const RAW_DIR = path.join(DATA_DIR, "gtfs-raw");
const ZIP_PATH = path.join(RAW_DIR, "file_gtfs.zip");
const PUBLIC_DATA_DIR = path.join(process.cwd(), "public", "data");
const OUT_NETWORK_PATH = path.join(PUBLIC_DATA_DIR, "tj-gtfs-network.json");

function parseCsvLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function readGtfsTable(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const lines = fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? "";
    });
    return obj;
  });
}

// Ramer-Douglas-Peucker polyline simplification
function perpDistance(pt, lineStart, lineEnd) {
  const [x, y] = pt;
  const [x1, y1] = lineStart;
  const [x2, y2] = lineEnd;
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(x - x1, y - y1);
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

function simplifyPolyline(points, epsilon = 0.00038) {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let maxIdx = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = perpDistance(points[i], points[0], points[points.length - 1]);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }
  if (maxDist > epsilon) {
    const left = simplifyPolyline(points.slice(0, maxIdx + 1), epsilon);
    const right = simplifyPolyline(points.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[points.length - 1]];
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

function classifyRoute(code, desc) {
  const c = code.toUpperCase();
  const d = (desc || "").toLowerCase();
  if (c.startsWith("JAK") || d.includes("mikrotrans")) {
    return { category: "mikrotrans", fare: 0, fareLabel: "Rp 0 (Gratis — tap kartu)" };
  }
  if (c.startsWith("BW") || d.includes("wisata")) {
    return { category: "wisata", fare: 0, fareLabel: "Rp 0 (Bus Wisata Gratis)" };
  }
  if (d.includes("royaltrans")) {
    return { category: "royaltrans", fare: 20000, fareLabel: "Rp 20.000 – Rp 35.000" };
  }
  if (d === "brt" || /^([1-9]|1[0-4])$/.test(c)) {
    return { category: "brt", fare: 3500, fareLabel: "Rp 3.500 flat (Rp 2.000 pagi)" };
  }
  if (/^(B|D|P|S|T|SH)\d+/i.test(c) || d.includes("transjabodetabek")) {
    return { category: "transjabodetabek", fare: 3500, fareLabel: "Rp 3.500 flat (Transjabodetabek)" };
  }
  return { category: "non_brt", fare: 3500, fareLabel: "Rp 3.500 flat (Integrasi TJ)" };
}

function formatHHMM(hms) {
  if (!hms) return null;
  const m = hms.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const hh = Number(m[1]) % 24;
  return `${String(hh).padStart(2, "0")}:${m[2]}`;
}

async function main() {
  const useLocal = process.argv.includes("--local");
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.mkdirSync(PUBLIC_DATA_DIR, { recursive: true });

  if (!useLocal || !fs.existsSync(path.join(RAW_DIR, "routes.txt"))) {
    console.log(`Mengunduh GTFS resmi Transjakarta dari ${GTFS_URL} ...`);
    const res = await fetch(GTFS_URL);
    if (!res.ok) {
      throw new Error(`Gagal mengunduh GTFS: HTTP ${res.status}`);
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(ZIP_PATH, buffer);
    console.log(`Tersimpan ${(buffer.length / 1024 / 1024).toFixed(2)} MB -> ${ZIP_PATH}`);

    console.log("Mengekstrak arsip GTFS...");
    if (process.platform === "win32") {
      execFileSync(
        "powershell",
        [
          "-NoProfile",
          "-Command",
          "Expand-Archive",
          "-Force",
          "-LiteralPath",
          ZIP_PATH,
          "-DestinationPath",
          RAW_DIR,
        ],
        { stdio: "inherit" }
      );
    } else {
      execFileSync("unzip", ["-o", ZIP_PATH, "-d", RAW_DIR], {
        stdio: "inherit",
      });
    }
  } else {
    console.log("Menggunakan file GTFS lokal di data/gtfs-raw ...");
  }

  console.log("Membaca tabel GTFS...");
  const routes = readGtfsTable(path.join(RAW_DIR, "routes.txt"));
  const trips = readGtfsTable(path.join(RAW_DIR, "trips.txt"));
  const stops = readGtfsTable(path.join(RAW_DIR, "stops.txt"));
  const stopTimes = readGtfsTable(path.join(RAW_DIR, "stop_times.txt"));
  const shapes = readGtfsTable(path.join(RAW_DIR, "shapes.txt"));
  const frequencies = readGtfsTable(path.join(RAW_DIR, "frequencies.txt"));

  // Index stops by stop_id
  const stopById = new Map();
  for (const s of stops) {
    const lat = Number(s.stop_lat);
    const lng = Number(s.stop_lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    stopById.set(s.stop_id, {
      id: s.stop_id,
      name: s.stop_name || s.stop_id,
      lat: round4(lat),
      lng: round4(lng),
    });
  }

  // Index stop_times by trip_id
  const stopTimesByTrip = new Map();
  for (const st of stopTimes) {
    let arr = stopTimesByTrip.get(st.trip_id);
    if (!arr) {
      arr = [];
      stopTimesByTrip.set(st.trip_id, arr);
    }
    arr.push({
      seq: Number(st.stop_sequence || 0),
      stopId: st.stop_id,
    });
  }
  for (const arr of stopTimesByTrip.values()) {
    arr.sort((a, b) => a.seq - b.seq);
  }

  // Index shapes by shape_id
  const shapesById = new Map();
  for (const pt of shapes) {
    const lat = Number(pt.shape_pt_lat);
    const lng = Number(pt.shape_pt_lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    let arr = shapesById.get(pt.shape_id);
    if (!arr) {
      arr = [];
      shapesById.set(pt.shape_id, arr);
    }
    arr.push({
      seq: Number(pt.shape_pt_sequence || 0),
      lng,
      lat,
    });
  }

  // Index frequencies by trip_id
  const freqByTrip = new Map();
  for (const fr of frequencies) {
    const hw = Math.round(Number(fr.headway_secs || 0) / 60);
    if (!freqByTrip.has(fr.trip_id)) {
      freqByTrip.set(fr.trip_id, {
        headway: hw > 0 ? hw : 10,
        start: formatHHMM(fr.start_time),
        end: formatHHMM(fr.end_time),
      });
    }
  }

  // Group trips by route_id
  const tripsByRoute = new Map();
  for (const t of trips) {
    let arr = tripsByRoute.get(t.route_id);
    if (!arr) {
      arr = [];
      tripsByRoute.set(t.route_id, arr);
    }
    arr.push(t);
  }

  // Shared compact stop pool: [name, lat, lng]
  const usedStops = [];
  const stopKeyToIdx = new Map();
  const internStop = (stopObj) => {
    const key = `${stopObj.name}|${stopObj.lat}|${stopObj.lng}`;
    let idx = stopKeyToIdx.get(key);
    if (idx === undefined) {
      idx = usedStops.length;
      usedStops.push([stopObj.name, stopObj.lat, stopObj.lng]);
      stopKeyToIdx.set(key, idx);
    }
    return idx;
  };

  const compiledRoutes = [];
  const categoryCounts = {};

  for (const r of routes) {
    const code = (r.route_short_name || r.route_id || "").trim();
    const name = (r.route_long_name || code).trim();
    if (!code) continue;

    const routeTrips = tripsByRoute.get(r.route_id) ?? [];
    if (routeTrips.length === 0) continue;

    // Pick best representative trip (prefer SH service_id & most stops)
    let bestTrip = null;
    let bestScore = -1;
    for (const t of routeTrips) {
      const sts = stopTimesByTrip.get(t.trip_id) ?? [];
      if (sts.length < 2) continue;
      const shBonus = t.service_id === "SH" ? 200 : 0;
      const dirBonus = t.direction_id === "0" ? 20 : 0;
      const score = sts.length + shBonus + dirBonus;
      if (score > bestScore) {
        bestScore = score;
        bestTrip = t;
      }
    }
    if (!bestTrip) continue;

    const rawStopSeq = stopTimesByTrip.get(bestTrip.trip_id) ?? [];
    const stopIndices = [];
    let lastStopName = "";
    for (const item of rawStopSeq) {
      const stObj = stopById.get(item.stopId);
      if (!stObj) continue;
      if (stObj.name === lastStopName) continue;
      lastStopName = stObj.name;
      stopIndices.push(internStop(stObj));
    }
    if (stopIndices.length < 2) continue;

    // Build simplified polyline from shape_id (fallback to stop coordinates)
    let coords = [];
    const rawShape = bestTrip.shape_id ? shapesById.get(bestTrip.shape_id) : null;
    if (rawShape && rawShape.length >= 2) {
      rawShape.sort((a, b) => a.seq - b.seq);
      const pts = rawShape.map((p) => [p.lng, p.lat]);
      const simplified = simplifyPolyline(pts, 0.00042);
      coords = simplified.map(([lng, lat]) => [round4(lng), round4(lat)]);
    } else {
      coords = stopIndices.map((idx) => [usedStops[idx][2], usedStops[idx][1]]);
    }

    const cls = classifyRoute(code, r.route_desc);
    categoryCounts[cls.category] = (categoryCounts[cls.category] ?? 0) + 1;

    const rawHex = (r.route_color || "").replace(/^#/, "").trim();
    const color =
      /^[0-9a-fA-F]{6}$/.test(rawHex) && rawHex.toUpperCase() !== "FFFFFF"
        ? `#${rawHex}`
        : cls.category === "mikrotrans"
        ? "#0F766E"
        : "#0369A1";

    const freq = freqByTrip.get(bestTrip.trip_id);
    const operatingHours =
      freq?.start && freq?.end
        ? `${freq.start} – ${freq.end} WIB`
        : "05:00 – 22:00 WIB";

    compiledRoutes.push({
      id: `gtfs-${r.route_id}`,
      code,
      name,
      desc: r.route_desc || "Transjakarta",
      cat: cls.category,
      color,
      fare: cls.fare,
      fareLabel: cls.fareLabel,
      headway: freq?.headway ?? (cls.category === "mikrotrans" ? 8 : 10),
      hours: operatingHours,
      stops: stopIndices,
      path: coords,
    });
  }

  // Sort neatly: Mikrotrans JAK-01..JAK-120, then BRT, Non-BRT, Transjabodetabek, etc.
  compiledRoutes.sort((a, b) => a.code.localeCompare(b.code, "id", { numeric: true }));

  const networkPayload = {
    source: "PT Transportasi Jakarta Official Static GTFS (CC BY 4.0)",
    sourceUrl: GTFS_URL,
    updatedAt: new Date().toISOString(),
    stats: {
      totalRoutes: compiledRoutes.length,
      totalStops: usedStops.length,
      byCategory: categoryCounts,
    },
    stops: usedStops,
    routes: compiledRoutes,
  };

  const jsonStr = JSON.stringify(networkPayload);
  fs.writeFileSync(OUT_NETWORK_PATH, jsonStr, "utf8");

  const gzSize = zlib.gzipSync(Buffer.from(jsonStr, "utf8")).length;
  console.log(
    `Kompilasi selesai! ${compiledRoutes.length} rute & ${usedStops.length} halte unik`
  );
  console.log(
    `Ukuran file: ${(jsonStr.length / 1024).toFixed(1)} KB raw | ${(
      gzSize / 1024
    ).toFixed(1)} KB gzipped -> ${OUT_NETWORK_PATH}`
  );
  console.log("Per kategori:", categoryCounts);

  const summary = {
    fetchedAt: networkPayload.updatedAt,
    source: GTFS_URL,
    counts: networkPayload.stats,
  };
  fs.writeFileSync(
    path.join(DATA_DIR, "gtfs-summary.json"),
    JSON.stringify(summary, null, 2),
    "utf8"
  );
}

main().catch((err) => {
  console.error("Gagal sinkronisasi GTFS:", err.message);
  process.exit(1);
});
