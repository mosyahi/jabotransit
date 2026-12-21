#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseTransitNetwork } from "./lib/parseTransitNetwork.mjs";

const CLOSED_STATION_IDS = ["krl-karet"];
const LAT_MIN = -6.8;
const LAT_MAX = -5.85;
const LNG_MIN = 105.8;
const LNG_MAX = 107.6;

function main() {
  const rootDir = process.cwd();
  const { stations, stationMap, lines, transfers } = parseTransitNetwork(rootDir);
  const shapesPath = path.join(rootDir, "public", "data", "core-road-shapes.json");
  const shapes = fs.existsSync(shapesPath)
    ? JSON.parse(fs.readFileSync(shapesPath, "utf8"))
    : {};

  const errors = [];
  const warnings = [];

  // 1. Duplicate station IDs & coordinate bounds
  const seenStations = new Set();
  for (const st of stations) {
    if (seenStations.has(st.id)) {
      errors.push(`Duplicate station ID "${st.id}" (${st.sourceFile})`);
    }
    seenStations.add(st.id);

    if (
      !Number.isFinite(st.lat) ||
      !Number.isFinite(st.lng) ||
      st.lat < LAT_MIN ||
      st.lat > LAT_MAX ||
      st.lng < LNG_MIN ||
      st.lng > LNG_MAX
    ) {
      errors.push(
        `Station "${st.id}" (${st.sourceFile}) has out-of-range coords (${st.lat}, ${st.lng})`
      );
    }
  }

  // 2. Duplicate line IDs & broken stop references
  const seenLines = new Set();
  const usedStations = new Set();
  for (const line of lines) {
    if (seenLines.has(line.id)) {
      errors.push(`Duplicate line ID "${line.id}" (${line.sourceFile})`);
    }
    seenLines.add(line.id);

    if (line.stops.length < 2) {
      errors.push(
        `Line "${line.id}" (${line.sourceFile}) has fewer than 2 stops (${line.stops.length})`
      );
    }

    for (const stop of line.stops) {
      if (!stationMap[stop.stationId]) {
        errors.push(
          `Broken stop ref: line "${line.id}" references missing station "${stop.stationId}"`
        );
      }
      usedStations.add(stop.stationId);
    }
  }

  // 3. Broken transfer references
  for (const tf of transfers) {
    if (!stationMap[tf.fromStationId]) {
      errors.push(`Broken transfer fromStationId "${tf.fromStationId}"`);
    }
    if (!stationMap[tf.toStationId]) {
      errors.push(`Broken transfer toStationId "${tf.toStationId}"`);
    }
    if (tf.fromStationId === tf.toStationId) {
      errors.push(`Self-referencing transfer on "${tf.fromStationId}"`);
    }
    usedStations.add(tf.fromStationId);
    usedStations.add(tf.toStationId);
  }

  // 4. Orphan stations (must belong to at least one line stop)
  const stopStations = new Set();
  for (const line of lines) {
    for (const stop of line.stops) stopStations.add(stop.stationId);
  }
  for (const st of stations) {
    if (!stopStations.has(st.id)) {
      errors.push(`Orphan station "${st.id}" (${st.sourceFile}) is not in any line.stops`);
    }
  }

  // 5. Closed/retired stations must not be active; BNI City must carry Karet alias
  for (const closedId of CLOSED_STATION_IDS) {
    if (stationMap[closedId]) {
      errors.push(`Retired station "${closedId}" still exists in STATIONS`);
    }
    for (const line of lines) {
      if (line.stops.some((s) => s.stationId === closedId)) {
        errors.push(`Retired station "${closedId}" still active in line "${line.id}"`);
      }
    }
  }
  const bniCity = stationMap["kab-bni-city"];
  if (!bniCity || !bniCity.aliases.some((a) => /stasiun karet/i.test(a))) {
    errors.push(`"kab-bni-city" must exist and include "Stasiun Karet" in aliases`);
  }

  // 6. core-road-shapes.json coverage & segment index bounds
  for (const line of lines) {
    const segMap = shapes[line.id];
    if (!segMap || typeof segMap !== "object") {
      warnings.push(`Line "${line.id}" has no entry in public/data/core-road-shapes.json`);
      continue;
    }
    const maxSeg = line.stops.length - 1;
    for (const key of Object.keys(segMap)) {
      const idx = Number(key);
      if (!Number.isInteger(idx) || idx < 1 || idx > maxSeg) {
        errors.push(
          `Shape index out of bounds: core-road-shapes.json["${line.id}"]["${key}"] (max=${maxSeg})`
        );
      }
    }
  }

  console.log(
    `[validate:data] ${stations.length} stations | ${lines.length} lines | ${transfers.length} transfers | ${Object.keys(shapes).length} shape groups`
  );
  if (warnings.length > 0) {
    for (const w of warnings) console.warn(`  WARN: ${w}`);
  }
  if (errors.length > 0) {
    console.error(`[validate:data] FAILED with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  ERROR: ${e}`);
    process.exit(1);
  }
  console.log("[validate:data] OK — 0 errors.");
}

main();
