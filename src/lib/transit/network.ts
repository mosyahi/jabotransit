import { Station, TransitLine } from "../types";
import { MRT_LINES, MRT_STATIONS } from "./mrt";
import { KRL_LINES, KRL_STATIONS } from "./krl";
import { LRT_LINES, LRT_STATIONS } from "./lrt";
import { TRANSJAKARTA_LINES, TRANSJAKARTA_STATIONS } from "./transjakarta";
import { TRANSJABODETABEK_LINES, TRANSJABODETABEK_STATIONS } from "./transjabodetabek";

export const STATIONS: Station[] = [
  ...MRT_STATIONS,
  ...KRL_STATIONS,
  ...LRT_STATIONS,
  ...TRANSJAKARTA_STATIONS,
  ...TRANSJABODETABEK_STATIONS,
];

export const TRANSIT_LINES: TransitLine[] = [
  ...MRT_LINES,
  ...KRL_LINES,
  ...LRT_LINES,
  ...TRANSJAKARTA_LINES,
  ...TRANSJABODETABEK_LINES,
];

export const STATION_MAP: Record<string, Station> = Object.fromEntries(
  STATIONS.map((s) => [s.id, s])
);

export const LINE_MAP: Record<string, TransitLine> = Object.fromEntries(
  TRANSIT_LINES.map((l) => [l.id, l])
);
