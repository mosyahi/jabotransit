import { getLinesForStation, STATION_MAP } from "./transitData";

export interface StationDepartureItem {
  lineId: string;
  lineCode: string;
  color: string;
  destination: string;
  etaMinutes: number;
  departureClock: string;
  isNightAmari: boolean;
}

function parseClockMin(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

function formatWibClock(totalMin: number): string {
  const wrapped = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function getWibNowMinutes(date: Date): number {
  // Convert to UTC+7 (WIB) reliably regardless of user's device timezone
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60_000;
  const wib = new Date(utcMs + 7 * 3600_000);
  return wib.getHours() * 60 + wib.getMinutes();
}

function hashSeed(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

/**
 * Computes realistic schedule-based next departures from any station/halte
 * based on official operating hours, peak/off-peak headway & direction terminals.
 */
export function getNextDeparturesForStation(
  stationId: string,
  now: Date = new Date(),
  limit = 6
): StationDepartureItem[] {
  const lines = getLinesForStation(stationId);
  if (lines.length === 0) return [];

  const nowMin = getWibNowMinutes(now);
  const isPeak =
    (nowMin >= 6 * 60 + 30 && nowMin <= 9 * 60 + 30) ||
    (nowMin >= 16 * 60 + 30 && nowMin <= 20 * 60);
  const isNight = nowMin >= 22 * 60 || nowMin < 5 * 60;

  const items: StationDepartureItem[] = [];

  for (const line of lines) {
    const idx = line.stops.findIndex((s) => s.stationId === stationId);
    if (idx === -1) continue;

    const is24h =
      line.operatingHours.includes("24 Jam") ||
      line.lastDeparture.includes("24:00");
    const firstMin = parseClockMin(line.firstDeparture);
    const lastMin = is24h ? 1440 : parseClockMin(line.lastDeparture);

    if (!is24h && (nowMin < firstMin - 15 || nowMin > lastMin + 10)) {
      continue;
    }

    const headway = Math.max(
      3,
      isNight && is24h
        ? Math.min(20, Math.round(line.headwayMinutes * 2.2))
        : isPeak
        ? line.peakHeadwayMinutes
        : line.headwayMinutes
    );

    const forwardDest =
      STATION_MAP[line.stops[line.stops.length - 1].stationId]?.name ?? "";
    const reverseDest = STATION_MAP[line.stops[0].stationId]?.name ?? "";

    const dirs: Array<{ dest: string; key: string }> = [];
    if (idx < line.stops.length - 1 && forwardDest) {
      dirs.push({ dest: forwardDest, key: `${line.id}:fwd:${stationId}` });
    }
    if (idx > 0 && reverseDest) {
      dirs.push({ dest: reverseDest, key: `${line.id}:rev:${stationId}` });
    }

    for (const d of dirs) {
      const phase = hashSeed(d.key) % headway;
      const offset = (headway - ((nowMin + phase) % headway)) % headway;
      const eta = offset === 0 ? 1 : offset;
      const shortDest = d.dest
        .replace(/^Stasiun\s+/i, "")
        .replace(/^Halte TJ\s+/i, "")
        .replace(/^Halte Transjabodetabek\s+/i, "")
        .replace(/^Halte Mikrotrans\s+/i, "")
        .replace(/^MRT\s+/i, "")
        .replace(/^LRTJ?\s+/i, "");

      items.push({
        lineId: line.id,
        lineCode: line.code,
        color: line.color,
        destination: shortDest,
        etaMinutes: eta,
        departureClock: formatWibClock(nowMin + eta),
        isNightAmari: isNight && is24h,
      });
    }
  }

  items.sort((a, b) => a.etaMinutes - b.etaMinutes);
  return items.slice(0, limit);
}
