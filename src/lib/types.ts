export type TransitMode =
  | "krl"
  | "mrt"
  | "lrt_jabodebek"
  | "lrt_jakarta"
  | "transjakarta"
  | "transjabodetabek"
  | "ka_bandara"
  | "jaklingko";

export interface ModeMeta {
  id: TransitMode;
  label: string;
  shortLabel: string;
  color: string;
  tintBg: string;
  tintText: string;
  operator: string;
  operatingHours: string;
  headwayText: string;
  peakHeadway: string;
  fareSummary: string;
  fareDetail: string;
  acceptedCards: string[];
  jaklingkoIntegrated: boolean;
  isRail: boolean;
}

export type StationFacility =
  | "Toilet"
  | "Mushola"
  | "Lift / Eskalator"
  | "Parkir Motor"
  | "Parkir Mobil"
  | "Minimarket"
  | "Akses Mall"
  | "Jalur Sepeda";

export interface Station {
  id: string;
  name: string;
  lat: number;
  lng: number;
  modes: TransitMode[];
  area: string;
  aliases?: string[];
  isHub?: boolean;
  hubName?: string;
  gateTips?: string;
  facilities?: StationFacility[];
  peakNote?: string;
  isNew2026?: boolean;
}

export interface LineStop {
  stationId: string;
  minutesFromPrev: number;
  via?: [number, number][];
}

export interface TransitLine {
  id: string;
  code: string;
  name: string;
  mode: TransitMode;
  color: string;
  headwayMinutes: number;
  peakHeadwayMinutes: number;
  firstDeparture: string;
  lastDeparture: string;
  operatingHours: string;
  description: string;
  fareNote: string;
  mapOffset?: number;
  isUpdated2026?: boolean;
  stops: LineStop[];
}

export interface TransferLink {
  fromStationId: string;
  toStationId: string;
  walkMinutes: number;
  distanceMeters: number;
  facility: string;
  covered: boolean;
  instructions: string;
}

export interface LocationPoint {
  kind: "station" | "custom" | "gps";
  stationId?: string;
  name: string;
  subtitle?: string;
  lat: number;
  lng: number;
}

export type RoutePriority = "fastest" | "cheapest" | "least_transfers";

export interface AccessLeg {
  type: "access";
  stage: "first_mile" | "last_mile";
  transportType: "walk" | "ojol_or_angkot" | "ojol" | "gtfs_feeder";
  transportLabel: string;
  feederCode?: string;
  feederColor?: string;
  pathCoords?: [number, number][];
  fromName: string;
  toName: string;
  fromCoords: [number, number]; // [lng, lat]
  toCoords: [number, number]; // [lng, lat]
  stationId: string;
  distanceKm: number;
  distanceMeters: number;
  minutes: number;
  estimatedFare: number;
  guidance: string;
}

export interface RideLeg {
  type: "ride";
  lineId: string;
  lineCode: string;
  lineName: string;
  mode: TransitMode;
  color: string;
  fromStationId: string;
  fromStationName: string;
  toStationId: string;
  toStationName: string;
  directionLabel: string;
  stationIds: string[];
  stopNames?: string[];
  stopCount: number;
  distanceKm: number;
  rideMinutes: number;
  waitMinutes: number;
  headwayMinutes: number;
  fare: number;
  coordinates: [number, number][];
}

export interface TransferLeg {
  type: "transfer";
  fromStationId: string;
  fromStationName: string;
  toStationId: string;
  toStationName: string;
  walkMinutes: number;
  distanceMeters: number;
  facility: string;
  covered: boolean;
  instructions: string;
}

export interface WaypointLeg {
  type: "waypoint";
  stageIndex: number;
  badge: string;
  pointName: string;
  stationId?: string;
  nextBadge: string;
  nextPointName: string;
}

export type RouteLeg = AccessLeg | RideLeg | TransferLeg | WaypointLeg;

export interface FareBreakdownItem {
  mode: TransitMode | "access";
  label: string;
  amount: number;
  note?: string;
}

export interface SpecialFareEventInfo {
  id: string;
  title: string;
  badge: string;
  detail: string;
  promoFare: number;
  dateRangeLabel: string;
  eligibleModes: TransitMode[];
  isActiveNow: boolean;
}

export interface FareBreakdown {
  transitNormalTotal: number;
  transitFinalTotal: number;
  accessEstimatedTotal: number;
  normalTotal: number;
  finalTotal: number;
  roundTripTotal: number;
  monthlyWorkdaysTotal: number;
  estimatedTaxiComparison: number;
  isJaklingkoIntegrated: boolean;
  integrationSavings: number;
  integrationNote?: string;
  specialFareEvent?: SpecialFareEventInfo | null;
  items: FareBreakdownItem[];
  cardsRecommended: string[];
}

export interface RouteOption {
  id: string;
  label: string;
  tag: string;
  legs: RouteLeg[];
  totalMinutes: number;
  totalRideMinutes: number;
  totalWaitMinutes: number;
  totalWalkMinutes: number;
  totalAccessMinutes: number;
  totalDistanceKm: number;
  totalWalkMeters: number;
  totalStops: number;
  transferCount: number;
  fare: FareBreakdown;
  modesUsed: TransitMode[];
  timeContextNote?: string;
  isNightAmariMode?: boolean;
  isMorningPromo?: boolean;
  isComfortCoveredMode?: boolean;
  waypointCount?: number;
}

export interface SavedPlace {
  slot: "home" | "work" | "campus";
  point: LocationPoint;
}

export interface RecentTrip {
  id: string;
  origin: LocationPoint;
  dest: LocationPoint;
  via?: LocationPoint[];
  timestamp: number;
}

export interface LiveWeatherCity {
  city: string;
  area?: string;
  lat?: number;
  lng?: number;
  tempC: number;
  feelsLikeC?: number;
  humidityPct?: number;
  rainMm?: number;
  cloudPct?: number;
  weatherCode: number;
  conditionLabel: string;
  isRain: boolean;
  windKmh: number;
}

export interface LiveUpdateItem {
  id: string;
  category: "baru" | "operasional" | "tarif" | "proyek";
  title: string;
  summary: string;
  dateLabel: string;
  affectedModes: TransitMode[];
  focusStationId?: string;
}

export interface LiveFloodPoint {
  id: string;
  area: string;
  city: string;
  lat: number;
  lng: number;
  depthCm: number | null;
  severity: "waspada" | "sedang" | "tinggi";
  description: string;
  createdAt: string;
  source: "petabencana" | "warga";
  sourceLabel: string;
  nearestStationId?: string | null;
  nearestStationName?: string | null;
  distanceToStationMeters?: number | null;
}

export interface LiveFloodSummary {
  activeCount: number;
  maxDepthCm: number | null;
  sourceLabel: string;
}

export interface LiveStatusPayload {
  updatedAt: string;
  wibTime: string;
  wibHour?: number;
  servicePeriod: "pagi_promo" | "sibuk_pagi" | "normal" | "sibuk_sore" | "malam_amari";
  servicePeriodLabel: string;
  servicePeriodDetail: string;
  crowdLevel?: "rendah" | "sedang" | "padat";
  specialFareEvent?: SpecialFareEventInfo | null;
  activeTariffHint?: string;
  isTjMorningPromo: boolean;
  weather: LiveWeatherCity[];
  rainWarning?: string;
  floods?: LiveFloodPoint[];
  floodSummary?: LiveFloodSummary;
  updates: LiveUpdateItem[];
}
