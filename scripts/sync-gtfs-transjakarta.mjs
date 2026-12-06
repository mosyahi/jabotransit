/**
 * Skrip sinkronisasi GTFS statis resmi Transjakarta & Mikrotrans JakLingko
 * Sumber resmi (CC BY 4.0): https://gtfs.transjakarta.co.id/files/file_gtfs.zip
 *
 * Cara pakai:
 *   npm run sync:gtfs
 *
 * Output:
 *   data/gtfs-raw/file_gtfs.zip
 *   data/gtfs-summary.json (ringkasan rute BRT, Non-BRT, dan Mikrotrans JAK)
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const GTFS_URL = "https://gtfs.transjakarta.co.id/files/file_gtfs.zip";
const DATA_DIR = path.join(process.cwd(), "data");
const RAW_DIR = path.join(DATA_DIR, "gtfs-raw");
const ZIP_PATH = path.join(RAW_DIR, "file_gtfs.zip");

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

async function main() {
  fs.mkdirSync(RAW_DIR, { recursive: true });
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

  const routes = readGtfsTable(path.join(RAW_DIR, "routes.txt"));
  const stops = readGtfsTable(path.join(RAW_DIR, "stops.txt"));

  const mikrotrans = routes.filter((r) =>
    (r.route_short_name || r.route_id || "").toUpperCase().startsWith("JAK")
  );
  const brt = routes.filter((r) =>
    /^[0-9]+[A-Z]?$/i.test((r.route_short_name || "").trim())
  );

  const summary = {
    fetchedAt: new Date().toISOString(),
    source: GTFS_URL,
    counts: {
      totalRoutes: routes.length,
      totalStops: stops.length,
      brtAndFeederRoutes: brt.length,
      mikrotransJakRoutes: mikrotrans.length,
    },
    sampleMikrotrans: mikrotrans.slice(0, 15).map((r) => ({
      code: r.route_short_name,
      name: r.route_long_name,
      color: r.route_color ? `#${r.route_color}` : "#0D9488",
    })),
  };

  const outPath = path.join(DATA_DIR, "gtfs-summary.json");
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2), "utf8");
  console.log("Selesai! Ringkasan tersimpan di:", outPath);
  console.log(summary.counts);
}

main().catch((err) => {
  console.error("Gagal sinkronisasi GTFS:", err.message);
  process.exit(1);
});
