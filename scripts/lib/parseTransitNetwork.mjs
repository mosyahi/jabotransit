import fs from "node:fs";
import path from "node:path";

const DOMAIN_FILES = [
  "mrt.ts",
  "krl.ts",
  "lrt.ts",
  "transjakarta.ts",
  "transjabodetabek.ts",
];

/**
 * Pure Node ESM parser for modular transit data files under `src/lib/transit/`.
 * Avoids any ts-node/build dependency so CLI validation and shape scripts stay instant.
 */
export function parseTransitNetwork(rootDir = process.cwd()) {
  const transitDir = path.join(rootDir, "src", "lib", "transit");
  const stations = [];
  const lines = [];

  for (const file of DOMAIN_FILES) {
    const filePath = path.join(transitDir, file);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing domain transit file: ${filePath}`);
    }
    const src = fs.readFileSync(filePath, "utf8");
    const stStart = src.search(/export const [A-Z_]+_STATIONS\s*:\s*Station\[\]\s*=\s*\[/);
    const lnStart = src.search(/export const [A-Z_]+_LINES\s*:\s*TransitLine\[\]\s*=\s*\[/);
    if (stStart < 0 || lnStart < 0) {
      throw new Error(`Could not locate STATIONS/LINES exports in ${file}`);
    }

    const stBlock = src.slice(stStart, lnStart);
    const lnBlock = src.slice(lnStart);

    // Split station objects by top-level `\n  {`
    const stChunks = stBlock.split(/\r?\n  \{\r?\n/);
    for (const chunk of stChunks.slice(1)) {
      const id = (chunk.match(/^\s*id:\s*"([^"]+)"/) || [])[1];
      const name = (chunk.match(/name:\s*"([^"]+)"/) || [])[1] ?? "";
      const latMatch = chunk.match(/lat:\s*(-?\d+(?:\.\d+)?)/);
      const lngMatch = chunk.match(/lng:\s*(-?\d+(?:\.\d+)?)/);
      if (!id || !latMatch || !lngMatch) continue;

      const aliasesMatch = chunk.match(/aliases:\s*\[([\s\S]*?)\]/);
      const aliases = [];
      if (aliasesMatch) {
        const strRegex = /"([^"]+)"/g;
        let am;
        while ((am = strRegex.exec(aliasesMatch[1]))) {
          aliases.push(am[1]);
        }
      }

      stations.push({
        id,
        name,
        lat: Number(latMatch[1]),
        lng: Number(lngMatch[1]),
        aliases,
        sourceFile: file,
      });
    }

    // Split line objects by top-level `\n  {`
    const lnChunks = lnBlock.split(/\r?\n  \{\r?\n/);
    for (const chunk of lnChunks.slice(1)) {
      const id = (chunk.match(/^\s*id:\s*"([^"]+)"/) || [])[1];
      const code = (chunk.match(/code:\s*"([^"]+)"/) || [])[1] ?? "";
      const mode = (chunk.match(/mode:\s*"([^"]+)"/) || [])[1] ?? "";
      if (!id) continue;

      const stopsMatch = chunk.match(/stops:\s*\[([\s\S]*?)\]\s*,?\s*\r?\n  \}/);
      const stops = [];
      if (stopsMatch) {
        const stopItemRegex =
          /\{\s*stationId:\s*"([^"]+)"(?:[^}]*?via:\s*(\[[\s\S]*?\]))?[^}]*\}/g;
        let sm;
        while ((sm = stopItemRegex.exec(stopsMatch[1]))) {
          const via = [];
          if (sm[2]) {
            const pairRegex = /\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/g;
            let pm;
            while ((pm = pairRegex.exec(sm[2]))) {
              via.push([Number(pm[1]), Number(pm[2])]);
            }
          }
          stops.push({ stationId: sm[1], via });
        }
      }

      lines.push({
        id,
        code,
        mode,
        stops,
        sourceFile: file,
      });
    }
  }

  // Parse transfers.ts
  const transfersPath = path.join(transitDir, "transfers.ts");
  if (!fs.existsSync(transfersPath)) {
    throw new Error(`Missing transfers file: ${transfersPath}`);
  }
  const tfSrc = fs.readFileSync(transfersPath, "utf8");
  const transfers = [];
  const tfRegex = /fromStationId:\s*"([^"]+)"[\s\S]*?toStationId:\s*"([^"]+)"/g;
  let tm;
  while ((tm = tfRegex.exec(tfSrc))) {
    transfers.push({ fromStationId: tm[1], toStationId: tm[2] });
  }

  const stationMap = Object.fromEntries(stations.map((s) => [s.id, s]));
  return { stations, stationMap, lines, transfers };
}
