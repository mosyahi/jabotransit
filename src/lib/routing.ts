import { SITE_URL } from "./siteConfig";
import {
  getActiveSpecialFareEvent,
  isModeEligibleForSpecialFare,
} from "./specialFareEvents";
import {
  buildSegmentCoordinates,
  LINE_MAP,
  MODE_META,
  STATION_MAP,
  STATIONS,
  TRANSFER_LINKS,
  TRANSIT_LINES,
} from "./transitData";
import {
  findDirectGtfsMatches,
  findGtfsFeederMatch,
  findGtfsStationBridges,
  gtfsCategoryToMode,
  GtfsFeederMatch,
  GtfsNetworkData,
} from "./gtfsFeeders";
import {
  AccessLeg,
  FareBreakdown,
  FareBreakdownItem,
  LocationPoint,
  RideLeg,
  RouteLeg,
  RouteOption,
  RoutePriority,
  SpecialFareEventInfo,
  Station,
  TransitLine,
  TransitMode,
} from "./types";

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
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

function calculatePolylineDistanceKm(coords: [number, number][]): number {
  let km = 0;
  for (let i = 1; i < coords.length; i++) {
    const [lng1, lat1] = coords[i - 1];
    const [lng2, lat2] = coords[i];
    km += haversineKm(lat1, lng1, lat2, lng2) * 1.12;
  }
  return Math.round(km * 10) / 10;
}

export interface TimeScheduleContext {
  hour: number;
  minute: number;
  totalMinutesOfDay: number;
  isMorningPromo: boolean; // 05:00 - 06:59 WIB (TJ Rp 2.000)
  isPeakHour: boolean; // 06:30 - 09:00 or 16:30 - 19:30
  isNightAmari: boolean; // 22:00 - 04:59 WIB
  specialFareEvent: SpecialFareEventInfo | null;
}

const WIB_CLOCK_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function getTimeScheduleContext(date?: Date | null): TimeScheduleContext {
  // Use deterministic neutral daytime (12:00 WIB) during SSR / initial hydration
  // so Vercel UTC servers and Indonesian WIB clients produce identical initial HTML (0 React #418 errors).
  if (!date) {
    return {
      hour: 12,
      minute: 0,
      totalMinutesOfDay: 12 * 60,
      isMorningPromo: false,
      isPeakHour: false,
      isNightAmari: false,
      specialFareEvent: null,
    };
  }
  const parts = WIB_CLOCK_FORMATTER.formatToParts(date);
  const hourPart = parts.find((p) => p.type === "hour")?.value ?? "12";
  const minutePart = parts.find((p) => p.type === "minute")?.value ?? "0";
  const hour = Number(hourPart) % 24;
  const minute = Number(minutePart);
  const totalMinutesOfDay = hour * 60 + minute;

  const isMorningPromo = hour >= 5 && hour < 7;
  const isPeakHour =
    (totalMinutesOfDay >= 390 && totalMinutesOfDay <= 540) || // 06:30 - 09:00
    (totalMinutesOfDay >= 990 && totalMinutesOfDay <= 1170); // 16:30 - 19:30
  const isNightAmari = hour >= 22 || hour < 5;
  const specialFareEvent = getActiveSpecialFareEvent(date);

  return {
    hour,
    minute,
    totalMinutesOfDay,
    isMorningPromo,
    isPeakHour,
    isNightAmari,
    specialFareEvent,
  };
}

function parseClockMinutes(clock: string): number {
  const match = clock.match(/(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isLine24HourAmari(line: TransitLine): boolean {
  return line.operatingHours.toLowerCase().includes("24 jam");
}

export function isLineOperatingAt(
  line: TransitLine,
  ctx: TimeScheduleContext
): boolean {
  if (isLine24HourAmari(line)) return true;

  const startMin = parseClockMinutes(line.firstDeparture);
  const endMin = parseClockMinutes(line.lastDeparture);
  const effectiveEnd = endMin === 0 ? 1440 : endMin;

  return ctx.totalMinutesOfDay >= startMin && ctx.totalMinutesOfDay <= effectiveEnd;
}

function getEffectiveHeadway(line: TransitLine, ctx: TimeScheduleContext): number {
  if (ctx.isNightAmari && isLine24HourAmari(line)) {
    return 15; // AMARI night headway ~15 min
  }
  if (ctx.isPeakHour) {
    return line.peakHeadwayMinutes;
  }
  return line.headwayMinutes;
}

export function findNearestStations(
  lat: number,
  lng: number,
  allowedModes: TransitMode[],
  limit = 6,
  operatingStationIds?: Set<string>
): Array<{ station: Station; distanceKm: number }> {
  const modeSet = new Set(allowedModes);
  return STATIONS.filter((s) => {
    const modeOk = s.modes.some((m) => modeSet.has(m));
    if (!modeOk) return false;
    if (operatingStationIds && !operatingStationIds.has(s.id)) return false;
    return true;
  })
    .map((station) => ({
      station,
      distanceKm:
        Math.round(haversineKm(lat, lng, station.lat, station.lng) * 1.22 * 10) /
        10,
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

function buildGtfsAccessLeg(
  stage: "first_mile" | "last_mile",
  point: LocationPoint,
  station: Station,
  match: GtfsFeederMatch
): AccessLeg {
  const isMikro = match.route.cat === "mikrotrans";
  const isNonBrt = match.route.cat === "non_brt";
  const isTransjabo = match.route.cat === "transjabodetabek";
  const label = isMikro
    ? `Mikrotrans ${match.route.code}`
    : isNonBrt
    ? `Transjakarta Non-BRT ${match.route.code}`
    : isTransjabo
    ? `Transjabodetabek ${match.route.code}`
    : `Transjakarta ${match.route.code}`;

  const fromCoords: [number, number] =
    stage === "first_mile"
      ? [point.lng, point.lat]
      : [station.lng, station.lat];
  const toCoords: [number, number] =
    stage === "first_mile"
      ? [station.lng, station.lat]
      : [point.lng, point.lat];

  const fareText = isMikro
    ? "Gratis Rp 0 — wajib tap kartu JakLingko/e-Money"
    : match.fare === 2000
    ? "Rp 2.000 (Promo Pagi 05:00–07:00 WIB)"
    : match.route.fareLabel;

  return {
    type: "access",
    stage,
    transportType: "gtfs_feeder",
    transportLabel: label,
    feederCode: match.route.code,
    feederColor: match.route.color,
    pathCoords: [fromCoords, ...match.segmentCoords, toCoords],
    fromName: stage === "first_mile" ? point.name : station.name,
    toName: stage === "first_mile" ? station.name : point.name,
    fromCoords,
    toCoords,
    stationId: station.id,
    distanceKm: match.rideDistanceKm,
    distanceMeters: Math.round(match.rideDistanceKm * 1000),
    minutes: match.estimatedMinutes,
    estimatedFare: match.fare,
    guidance: `Naik ${label} (${match.route.name}) dari halte ${match.boardStopName} (±${match.boardWalkMeters} m jalan) lalu turun di ${match.alightStopName} (${fareText}).`,
  };
}

function buildAccessLeg(
  stage: "first_mile" | "last_mile",
  point: LocationPoint,
  station: Station,
  ctx: TimeScheduleContext,
  gtfsNetwork?: GtfsNetworkData | null,
  allowedModes?: Set<TransitMode>
): AccessLeg {
  const straightKm = haversineKm(point.lat, point.lng, station.lat, station.lng);
  const roadKm = Math.max(0.1, Math.round(straightKm * 1.24 * 10) / 10);
  const meters = Math.round(roadKm * 1000);

  // If > 0.85 km and daytime, check if an official Mikrotrans (JAK) or Non-BRT feeder passes nearby!
  if (roadKm > 0.85 && !ctx.isNightAmari && gtfsNetwork) {
    const match =
      stage === "first_mile"
        ? findGtfsFeederMatch(
            gtfsNetwork,
            point.lat,
            point.lng,
            station.lat,
            station.lng,
            ctx.isMorningPromo,
            allowedModes
          )
        : findGtfsFeederMatch(
            gtfsNetwork,
            station.lat,
            station.lng,
            point.lat,
            point.lng,
            ctx.isMorningPromo,
            allowedModes
          );

    if (match) {
      return buildGtfsAccessLeg(stage, point, station, match);
    }
  }

  let transportType: AccessLeg["transportType"];
  let transportLabel: string;
  let minutes: number;
  let estimatedFare: number;
  let guidance: string;

  if (roadKm <= 1.0) {
    transportType = "walk";
    transportLabel = "Jalan Kaki";
    minutes = Math.max(2, Math.round(roadKm * 13));
    estimatedFare = 0;
    guidance =
      stage === "first_mile"
        ? `Berjalan kaki sekitar ${meters} m menuju ${station.name}.`
        : `Dari ${station.name}, berjalan kaki sekitar ${meters} m menuju ${point.name}.`;
  } else if (roadKm <= 3.5) {
    transportType = "ojol_or_angkot";
    transportLabel = "Ojek Online / Angkot";
    minutes = Math.max(6, Math.round(roadKm * 3.5 + 3));
    estimatedFare = Math.round((9000 + roadKm * 2500) / 1000) * 1000;
    guidance =
      stage === "first_mile"
        ? `Gunakan ojek online atau angkot/Mikrotrans lokal sejauh ${roadKm.toFixed(
            1
          )} km menuju ${station.name}.`
        : `Lanjutkan dengan ojek online atau angkot lokal sejauh ${roadKm.toFixed(
            1
          )} km dari ${station.name} ke ${point.name}.`;
  } else {
    transportType = "ojol";
    transportLabel = "Ojek / Taksi Online";
    minutes = Math.max(10, Math.round(roadKm * 2.8 + 4));
    estimatedFare = Math.round((10000 + roadKm * 3000) / 1000) * 1000;
    guidance =
      stage === "first_mile"
        ? `Lokasi berjarak ${roadKm.toFixed(
            1
          )} km dari koridor aktif. Naik ojek/taksi online menuju ${
            station.name
          } lalu lanjut transum.`
        : `Dari ${station.name}, naik ojek/taksi online sejauh ${roadKm.toFixed(
            1
          )} km menuju titik tujuan ${point.name}.`;
  }

  return {
    type: "access",
    stage,
    transportType,
    transportLabel,
    fromName: stage === "first_mile" ? point.name : station.name,
    toName: stage === "first_mile" ? station.name : point.name,
    fromCoords:
      stage === "first_mile"
        ? [point.lng, point.lat]
        : [station.lng, station.lat],
    toCoords:
      stage === "first_mile"
        ? [station.lng, station.lat]
        : [point.lng, point.lat],
    stationId: station.id,
    distanceKm: roadKm,
    distanceMeters: meters,
    minutes,
    estimatedFare,
    guidance,
  };
}

function calculateSingleLegFare(
  leg: RideLeg,
  ctx: TimeScheduleContext
): number {
  if (
    ctx.specialFareEvent?.isActiveNow &&
    isModeEligibleForSpecialFare(leg.mode, ctx.specialFareEvent)
  ) {
    return ctx.specialFareEvent.promoFare;
  }
  const distKm = leg.distanceKm;
  switch (leg.mode) {
    case "krl": {
      if (distKm <= 25) return 3000;
      return 3000 + Math.ceil((distKm - 25) / 10) * 1000;
    }
    case "mrt": {
      const stops = Math.max(1, leg.stopCount);
      return Math.min(14000, 3000 + Math.min(11, stops) * 1000);
    }
    case "lrt_jabodebek": {
      const maxCap = ctx.isPeakHour ? 20000 : 10000;
      if (distKm <= 1) return 5000;
      const raw = 5000 + Math.round((distKm - 1) * 700);
      return Math.min(maxCap, Math.max(5000, Math.ceil(raw / 500) * 500));
    }
    case "lrt_jakarta":
      return 5000;
    case "transjakarta":
    case "transjabodetabek":
      return ctx.isMorningPromo ? 2000 : 3500;
    case "jaklingko":
      return 0;
    case "ka_bandara": {
      const touchesAirport =
        leg.fromStationId === "kab-soetta" || leg.toStationId === "kab-soetta";
      if (!touchesAirport) return 10000;
      const touchesBatuCeper =
        leg.fromStationId === "krl-batu-ceper" ||
        leg.toStationId === "krl-batu-ceper";
      return touchesBatuCeper ? 30000 : 70000;
    }
  }
}

function calculateRouteFare(
  legs: RouteLeg[],
  totalDistanceKm: number,
  ctx: TimeScheduleContext
): FareBreakdown {
  const rideLegs = legs.filter((l): l is RideLeg => l.type === "ride");
  const accessLegs = legs.filter((l): l is AccessLeg => l.type === "access");

  let krlAccumulatedKm = 0;
  let krlActive = false;
  let tjPaid = false;
  let lrtJbdAccumulatedKm = 0;
  let lrtJbdActive = false;

  const modeTotals: Partial<Record<TransitMode, number>> = {};
  const items: FareBreakdownItem[] = [];
  let appliedSpecialFare = false;

  const flushKrl = () => {
    if (!krlActive) return;
    const fare =
      krlAccumulatedKm <= 25
        ? 3000
        : 3000 + Math.ceil((krlAccumulatedKm - 25) / 10) * 1000;
    modeTotals.krl = (modeTotals.krl ?? 0) + fare;
    items.push({
      mode: "krl",
      label: `KRL Commuter Line (${krlAccumulatedKm.toFixed(1)} km)`,
      amount: fare,
      note: "Transit antar lin KRL di dalam stasiun tanpa biaya tambahan",
    });
    krlAccumulatedKm = 0;
    krlActive = false;
  };

  const flushLrtJbd = () => {
    if (!lrtJbdActive) return;
    const maxCap = ctx.isPeakHour ? 20000 : 10000;
    const raw =
      lrtJbdAccumulatedKm <= 1
        ? 5000
        : 5000 + Math.round((lrtJbdAccumulatedKm - 1) * 700);
    const fare = Math.min(maxCap, Math.max(5000, Math.ceil(raw / 500) * 500));
    modeTotals.lrt_jabodebek = (modeTotals.lrt_jabodebek ?? 0) + fare;
    items.push({
      mode: "lrt_jabodebek",
      label: `LRT Jabodebek (${lrtJbdAccumulatedKm.toFixed(1)} km)`,
      amount: fare,
      note: ctx.isPeakHour
        ? "Tarif jam sibuk (maks Rp 20.000)"
        : "Tarif luar jam sibuk (maks Rp 10.000)",
    });
    lrtJbdAccumulatedKm = 0;
    lrtJbdActive = false;
  };

  for (const leg of rideLegs) {
    if (leg.lineId === "krl-merak" || leg.lineId === "krl-walahar") {
      // KA Lokal Merak / Walahar: separate flat ticket via Access by KAI (NOT merged into KRL KMT distance fare)
      flushKrl();
      flushLrtJbd();
      tjPaid = false;
      const localFare = leg.lineId === "krl-merak" ? 3000 : 4000;
      leg.fare = localFare;
      modeTotals.krl = (modeTotals.krl ?? 0) + localFare;
      items.push({
        mode: "krl",
        label:
          leg.lineId === "krl-merak"
            ? "Commuter Line Merak (KA Lokal)"
            : "Commuter Line Walahar (KA Lokal)",
        amount: localFare,
        note: "Wajib pesan tiket di aplikasi Access by KAI (tidak bisa tap KMT/e-Money)",
      });
    } else if (leg.mode === "krl") {
      flushLrtJbd();
      tjPaid = false;
      krlActive = true;
      krlAccumulatedKm += leg.distanceKm;
      leg.fare = calculateSingleLegFare(leg, ctx);
    } else if (leg.mode === "lrt_jabodebek") {
      flushKrl();
      tjPaid = false;
      lrtJbdActive = true;
      lrtJbdAccumulatedKm += leg.distanceKm;
      leg.fare = calculateSingleLegFare(leg, ctx);
    } else if (
      leg.mode === "transjakarta" ||
      leg.mode === "transjabodetabek"
    ) {
      flushKrl();
      flushLrtJbd();
      if (!tjPaid) {
        const hasSpecialTj =
          ctx.specialFareEvent?.isActiveNow &&
          isModeEligibleForSpecialFare(leg.mode, ctx.specialFareEvent);
        const tjFare = hasSpecialTj
          ? ctx.specialFareEvent!.promoFare
          : ctx.isMorningPromo
          ? 2000
          : 3500;
        if (hasSpecialTj) appliedSpecialFare = true;
        modeTotals[leg.mode] = (modeTotals[leg.mode] ?? 0) + tjFare;
        leg.fare = tjFare;
        items.push({
          mode: leg.mode,
          label: `${MODE_META[leg.mode].label} (flat)`,
          amount: tjFare,
          note: hasSpecialTj
            ? `Tarif Khusus Rp 1 aktif — ${ctx.specialFareEvent!.title}`
            : ctx.isMorningPromo
            ? "Tarif Promo Pagi aktif (05:00–07:00 WIB)"
            : "Rp 2.000 jika tap pukul 05:00–07:00 WIB",
        });
        tjPaid = true;
      } else {
        leg.fare = 0;
      }
    } else {
      flushKrl();
      flushLrtJbd();
      tjPaid = false;
      const hasSpecialMode =
        ctx.specialFareEvent?.isActiveNow &&
        isModeEligibleForSpecialFare(leg.mode, ctx.specialFareEvent);
      const f = calculateSingleLegFare(leg, ctx);
      if (hasSpecialMode) appliedSpecialFare = true;
      leg.fare = f;
      modeTotals[leg.mode] = (modeTotals[leg.mode] ?? 0) + f;
      items.push({
        mode: leg.mode,
        label: `${MODE_META[leg.mode].label} (${leg.distanceKm.toFixed(1)} km)`,
        amount: f,
        note: hasSpecialMode
          ? `Tarif Khusus Rp 1 aktif — ${ctx.specialFareEvent!.title}`
          : leg.mode === "jaklingko"
          ? "Gratis (wajib tap kartu)"
          : undefined,
      });
    }
  }
  flushKrl();
  flushLrtJbd();

  let accessEstimatedTotal = 0;
  for (const acc of accessLegs) {
    if (acc.estimatedFare > 0) {
      const hasSpecialFeeder =
        acc.transportType === "gtfs_feeder" &&
        Boolean(ctx.specialFareEvent?.isActiveNow) &&
        isModeEligibleForSpecialFare("transjakarta", ctx.specialFareEvent);
      const effectiveAccFare = hasSpecialFeeder
        ? ctx.specialFareEvent!.promoFare
        : acc.estimatedFare;
      if (hasSpecialFeeder) appliedSpecialFare = true;
      accessEstimatedTotal += effectiveAccFare;
      items.push({
        mode: "access",
        label: `${acc.transportLabel} (${
          acc.stage === "first_mile" ? "Akses Awal" : "Akses Akhir"
        }, ${acc.distanceKm.toFixed(1)} km)`,
        amount: effectiveAccFare,
        note:
          acc.transportType === "gtfs_feeder"
            ? hasSpecialFeeder
              ? "Tarif Khusus Rp 1 aktif (Transjakarta)"
              : ctx.isMorningPromo
              ? "Tarif Promo Pagi Transjakarta (05:00–07:00 WIB)"
              : "Tarif resmi bus Transjakarta Non-BRT / Feeder"
            : "Estimasi fleksibel; bisa lebih hemat jika naik angkot lokal",
      });
    }
  }

  const transitNormalTotal = Object.values(modeTotals).reduce(
    (sum, v) => sum + (v ?? 0),
    0
  );

  const integratedBuckets = new Set<string>();
  for (const leg of rideLegs) {
    if (MODE_META[leg.mode].jaklingkoIntegrated) {
      const bucket =
        leg.mode === "transjabodetabek" ? "transjakarta" : leg.mode;
      integratedBuckets.add(bucket);
    }
  }

  let integratedSubtotal = 0;
  let nonIntegratedSubtotal = 0;
  for (const [m, amount] of Object.entries(modeTotals) as [
    TransitMode,
    number
  ][]) {
    if (MODE_META[m].jaklingkoIntegrated) {
      integratedSubtotal += amount;
    } else {
      nonIntegratedSubtotal += amount;
    }
  }

  const eligibleForCap =
    integratedBuckets.size >= 2 && integratedSubtotal > 10000;
  const finalIntegrated = eligibleForCap ? 10000 : integratedSubtotal;
  const transitFinalTotal = finalIntegrated + nonIntegratedSubtotal;
  const integrationSavings = Math.max(0, transitNormalTotal - transitFinalTotal);

  const normalTotal = transitNormalTotal + accessEstimatedTotal;
  const finalTotal = transitFinalTotal + accessEstimatedTotal;

  const modesSet = new Set(rideLegs.map((l) => l.mode));
  const hasLocalRail = rideLegs.some(
    (l) => l.lineId === "krl-merak" || l.lineId === "krl-walahar"
  );
  const cardsRecommended: string[] = [];
  if (hasLocalRail) {
    cardsRecommended.push(
      "Tiket KA Lokal via Access by KAI (pesan H-7, tidak bisa tap KMT)"
    );
  }
  if (modesSet.has("ka_bandara")) {
    cardsRecommended.push("Tiket Access by KAI / QRIS (KA Bandara)");
  }
  if (eligibleForCap) {
    cardsRecommended.push(
      "Aplikasi / Kartu JakLingko (syarat tarif maks Rp 10.000)"
    );
  }
  if (
    modesSet.has("krl") ||
    modesSet.has("mrt") ||
    modesSet.has("lrt_jabodebek") ||
    modesSet.has("lrt_jakarta") ||
    modesSet.has("transjakarta") ||
    modesSet.has("transjabodetabek") ||
    modesSet.has("jaklingko")
  ) {
    cardsRecommended.push("e-Money / Flazz / TapCash / Brizzi");
  }
  if (modesSet.has("krl") || modesSet.has("lrt_jabodebek")) {
    cardsRecommended.push("KMT (Kartu Multi Trip)");
  }

  const estimatedTaxiComparison =
    Math.round((12000 + totalDistanceKm * 4800) / 1000) * 1000;

  return {
    transitNormalTotal,
    transitFinalTotal,
    accessEstimatedTotal,
    normalTotal,
    finalTotal,
    roundTripTotal: finalTotal * 2,
    monthlyWorkdaysTotal: finalTotal * 2 * 22,
    estimatedTaxiComparison,
    isJaklingkoIntegrated: eligibleForCap,
    integrationSavings,
    integrationNote: eligibleForCap
      ? "Berlaku Tarif Integrasi JakLingko (maks Rp 10.000 untuk kombinasi MRT + LRT Jakarta + Transjakarta dalam 3 jam)."
      : integratedBuckets.size >= 2
      ? "Kombinasi moda berada dalam jaringan integrasi JakLingko."
      : undefined,
    specialFareEvent: appliedSpecialFare ? ctx.specialFareEvent : null,
    items,
    cardsRecommended,
  };
}

interface GraphEdge {
  toState: string;
  cost: number;
  kind:
    | "board"
    | "ride"
    | "alight"
    | "walk_transfer"
    | "access_start"
    | "access_end";
  lineId?: string;
  fromStationId: string;
  toStationId: string;
  minutes: number;
  transferMeta?: {
    distanceMeters: number;
    facility: string;
    covered: boolean;
    instructions: string;
  };
  accessLeg?: AccessLeg;
}

function getModeFarePenalty(mode: TransitMode): number {
  switch (mode) {
    case "jaklingko":
      return 0;
    case "transjakarta":
    case "transjabodetabek":
      return 3.5;
    case "krl":
      return 4;
    case "lrt_jakarta":
      return 5;
    case "mrt":
      return 10;
    case "lrt_jabodebek":
      return 12;
    case "ka_bandara":
      return 55;
  }
}

function buildGraph(
  origin: LocationPoint,
  dest: LocationPoint,
  allowedModes: Set<TransitMode>,
  priority: RoutePriority,
  ctx: TimeScheduleContext,
  enforceOperatingHours: boolean,
  gtfsNetwork?: GtfsNetworkData | null,
  preferCovered = false
): { adj: Map<string, GraphEdge[]>; startState: string; goalState: string } {
  const adj = new Map<string, GraphEdge[]>();
  const addEdge = (from: string, edge: GraphEdge) => {
    let list = adj.get(from);
    if (!list) {
      list = [];
      adj.set(from, list);
    }
    list.push(edge);
  };

  const transferBasePenalty =
    priority === "least_transfers" ? 28 : priority === "cheapest" ? 6 : 5;

  const operatingStationIds = new Set<string>();

  for (const line of TRANSIT_LINES) {
    if (!allowedModes.has(line.mode)) continue;
    if (enforceOperatingHours && !isLineOperatingAt(line, ctx)) continue;

    const effHeadway = getEffectiveHeadway(line, ctx);
    const waitMin = Math.max(
      2,
      effHeadway > 60 ? 20 : Math.round(effHeadway * 0.5)
    );
    const fareCost =
      priority === "cheapest" ? getModeFarePenalty(line.mode) * 2.8 : 0;

    for (let i = 0; i < line.stops.length; i++) {
      const stId = line.stops[i].stationId;
      operatingStationIds.add(stId);

      const stationState = `S:${stId}`;
      const lineState = `L:${line.id}:${stId}`;

      addEdge(stationState, {
        toState: lineState,
        cost: waitMin + transferBasePenalty + fareCost,
        kind: "board",
        lineId: line.id,
        fromStationId: stId,
        toStationId: stId,
        minutes: waitMin,
      });

      addEdge(lineState, {
        toState: stationState,
        cost: 0.5,
        kind: "alight",
        lineId: line.id,
        fromStationId: stId,
        toStationId: stId,
        minutes: 0,
      });

      if (i > 0) {
        const prev = line.stops[i - 1];
        const prevLineState = `L:${line.id}:${prev.stationId}`;
        const rideMin = Math.max(1, line.stops[i].minutesFromPrev);
        const rideCost =
          priority === "cheapest"
            ? rideMin * 0.4 +
              (line.mode === "ka_bandara"
                ? 15
                : line.mode === "mrt" || line.mode === "lrt_jabodebek"
                ? 1.5
                : 0.2)
            : rideMin;

        addEdge(prevLineState, {
          toState: lineState,
          cost: rideCost,
          kind: "ride",
          lineId: line.id,
          fromStationId: prev.stationId,
          toStationId: stId,
          minutes: rideMin,
        });

        addEdge(lineState, {
          toState: prevLineState,
          cost: rideCost,
          kind: "ride",
          lineId: line.id,
          fromStationId: stId,
          toStationId: prev.stationId,
          minutes: rideMin,
        });
      }
    }
  }

  for (const link of TRANSFER_LINKS) {
    const walkMultiplier = preferCovered
      ? 2.6
      : priority === "least_transfers"
      ? 2.5
      : 1.35;
    const uncoveredPenalty = preferCovered && !link.covered ? 16 : 0;
    const walkCost = link.walkMinutes * walkMultiplier + uncoveredPenalty;

    addEdge(`S:${link.fromStationId}`, {
      toState: `S:${link.toStationId}`,
      cost: walkCost,
      kind: "walk_transfer",
      fromStationId: link.fromStationId,
      toStationId: link.toStationId,
      minutes: link.walkMinutes,
      transferMeta: {
        distanceMeters: link.distanceMeters,
        facility: link.facility,
        covered: link.covered,
        instructions: link.instructions,
      },
    });

    addEdge(`S:${link.toStationId}`, {
      toState: `S:${link.fromStationId}`,
      cost: walkCost,
      kind: "walk_transfer",
      fromStationId: link.toStationId,
      toStationId: link.fromStationId,
      minutes: link.walkMinutes,
      transferMeta: {
        distanceMeters: link.distanceMeters,
        facility: link.facility,
        covered: link.covered,
        instructions: link.instructions,
      },
    });
  }

  const operatingCoreStations = STATIONS.filter(
    (s) =>
      s.modes.some((m) => allowedModes.has(m)) &&
      (!enforceOperatingHours || operatingStationIds.has(s.id))
  );

  // Flexible origin: if station is closed during AMARI night mode, automatically route to nearest open AMARI stop!
  let startState: string;
  if (
    origin.kind === "station" &&
    origin.stationId &&
    (!enforceOperatingHours || operatingStationIds.has(origin.stationId))
  ) {
    startState = `S:${origin.stationId}`;
  } else {
    startState = "VIRTUAL:ORIGIN";
    const connectedOriginStations = new Set<string>();
    const candidates = findNearestStations(
      origin.lat,
      origin.lng,
      Array.from(allowedModes),
      5,
      enforceOperatingHours ? operatingStationIds : undefined
    );
    for (const { station } of candidates) {
      connectedOriginStations.add(station.id);
      const acc = buildAccessLeg(
        "first_mile",
        origin,
        station,
        ctx,
        gtfsNetwork,
        allowedModes
      );
      const walkExtra =
        preferCovered && acc.transportType === "walk" && acc.distanceMeters > 350
          ? acc.minutes * 1.4
          : 0;
      const accessCost =
        acc.minutes * (priority === "cheapest" ? 0.85 : 1.45) +
        walkExtra +
        (priority === "cheapest" ? acc.estimatedFare / 450 : 0);
      addEdge(startState, {
        toState: `S:${station.id}`,
        cost: accessCost,
        kind: "access_start",
        fromStationId: "VIRTUAL:ORIGIN",
        toStationId: station.id,
        minutes: acc.minutes,
        accessLeg: acc,
      });
    }

    // Bridge origin via ALL nearby official GTFS Non-BRT / Transjabodetabek / Mikrotrans routes
    // to ANY reachable core transit hub (e.g. Non-BRT 7C Cibubur -> Cawang Cililitan / Cawang Sentral!)
    if (!ctx.isNightAmari && gtfsNetwork) {
      const bridges = findGtfsStationBridges(
        gtfsNetwork,
        origin.lat,
        origin.lng,
        "first_mile",
        allowedModes,
        operatingCoreStations,
        ctx.isMorningPromo,
        10
      );
      for (const bridge of bridges) {
        if (connectedOriginStations.has(bridge.station.id)) continue;
        connectedOriginStations.add(bridge.station.id);
        const acc = buildGtfsAccessLeg("first_mile", origin, bridge.station, bridge);
        const accessCost =
          acc.minutes * (priority === "cheapest" ? 0.55 : 1.05) +
          (priority === "cheapest" ? acc.estimatedFare / 500 : 0);
        addEdge(startState, {
          toState: `S:${bridge.station.id}`,
          cost: accessCost,
          kind: "access_start",
          fromStationId: "VIRTUAL:ORIGIN",
          toStationId: bridge.station.id,
          minutes: acc.minutes,
          accessLeg: acc,
        });
      }
    }
  }

  let goalState: string;
  if (
    dest.kind === "station" &&
    dest.stationId &&
    (!enforceOperatingHours || operatingStationIds.has(dest.stationId))
  ) {
    goalState = `S:${dest.stationId}`;
  } else {
    goalState = "VIRTUAL:DEST";
    const connectedDestStations = new Set<string>();
    const candidates = findNearestStations(
      dest.lat,
      dest.lng,
      Array.from(allowedModes),
      5,
      enforceOperatingHours ? operatingStationIds : undefined
    );
    for (const { station } of candidates) {
      connectedDestStations.add(station.id);
      const acc = buildAccessLeg(
        "last_mile",
        dest,
        station,
        ctx,
        gtfsNetwork,
        allowedModes
      );
      const walkExtra =
        preferCovered && acc.transportType === "walk" && acc.distanceMeters > 350
          ? acc.minutes * 1.4
          : 0;
      const accessCost =
        acc.minutes * (priority === "cheapest" ? 0.85 : 1.45) +
        walkExtra +
        (priority === "cheapest" ? acc.estimatedFare / 450 : 0);
      addEdge(`S:${station.id}`, {
        toState: goalState,
        cost: accessCost,
        kind: "access_end",
        fromStationId: station.id,
        toStationId: "VIRTUAL:DEST",
        minutes: acc.minutes,
        accessLeg: acc,
      });
    }

    if (!ctx.isNightAmari && gtfsNetwork) {
      const bridges = findGtfsStationBridges(
        gtfsNetwork,
        dest.lat,
        dest.lng,
        "last_mile",
        allowedModes,
        operatingCoreStations,
        ctx.isMorningPromo,
        10
      );
      for (const bridge of bridges) {
        if (connectedDestStations.has(bridge.station.id)) continue;
        connectedDestStations.add(bridge.station.id);
        const acc = buildGtfsAccessLeg("last_mile", dest, bridge.station, bridge);
        const accessCost =
          acc.minutes * (priority === "cheapest" ? 0.55 : 1.05) +
          (priority === "cheapest" ? acc.estimatedFare / 500 : 0);
        addEdge(`S:${bridge.station.id}`, {
          toState: goalState,
          cost: accessCost,
          kind: "access_end",
          fromStationId: bridge.station.id,
          toStationId: "VIRTUAL:DEST",
          minutes: acc.minutes,
          accessLeg: acc,
        });
      }
    }
  }

  return { adj, startState, goalState };
}

function runDijkstra(
  origin: LocationPoint,
  dest: LocationPoint,
  allowedModes: Set<TransitMode>,
  priority: RoutePriority,
  ctx: TimeScheduleContext,
  enforceOperatingHours: boolean,
  gtfsNetwork?: GtfsNetworkData | null,
  preferCovered = false
): RouteOption | null {
  if (
    origin.kind === "station" &&
    dest.kind === "station" &&
    origin.stationId === dest.stationId
  ) {
    return null;
  }

  const { adj, startState, goalState } = buildGraph(
    origin,
    dest,
    allowedModes,
    priority,
    ctx,
    enforceOperatingHours,
    gtfsNetwork,
    preferCovered
  );

  const dist = new Map<string, number>();
  const prev = new Map<string, { from: string; edge: GraphEdge }>();
  const visited = new Set<string>();

  dist.set(startState, 0);
  const queue: Array<{ state: string; cost: number }> = [
    { state: startState, cost: 0 },
  ];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift()!;
    if (visited.has(current.state)) continue;
    visited.add(current.state);

    if (current.state === goalState) break;

    const edges = adj.get(current.state);
    if (!edges) continue;

    for (const edge of edges) {
      if (visited.has(edge.toState)) continue;
      const nextCost = current.cost + edge.cost;
      if (nextCost < (dist.get(edge.toState) ?? Infinity)) {
        dist.set(edge.toState, nextCost);
        prev.set(edge.toState, { from: current.state, edge });
        queue.push({ state: edge.toState, cost: nextCost });
      }
    }
  }

  if (!prev.has(goalState)) return null;

  const edges: GraphEdge[] = [];
  let cursor = goalState;
  while (cursor !== startState) {
    const step = prev.get(cursor);
    if (!step) break;
    edges.push(step.edge);
    cursor = step.from;
  }
  edges.reverse();

  const legs: RouteLeg[] = [];
  let activeRide: {
    lineId: string;
    stationIds: string[];
    rideMinutes: number;
    waitMinutes: number;
  } | null = null;

  const flushRide = () => {
    if (!activeRide || activeRide.stationIds.length < 2) {
      activeRide = null;
      return;
    }
    const line = LINE_MAP[activeRide.lineId];
    const fromId = activeRide.stationIds[0];
    const toId = activeRide.stationIds[activeRide.stationIds.length - 1];
    const fromIdx = line.stops.findIndex((s) => s.stationId === fromId);
    const toIdx = line.stops.findIndex((s) => s.stationId === toId);
    const terminusId =
      toIdx >= fromIdx
        ? line.stops[line.stops.length - 1].stationId
        : line.stops[0].stationId;

    const coordinates = buildSegmentCoordinates(line.id, activeRide.stationIds);
    const distanceKm = calculatePolylineDistanceKm(coordinates);

    legs.push({
      type: "ride",
      lineId: line.id,
      lineCode: line.code,
      lineName: line.name,
      mode: line.mode,
      color: line.color,
      fromStationId: fromId,
      fromStationName: STATION_MAP[fromId]?.name ?? fromId,
      toStationId: toId,
      toStationName: STATION_MAP[toId]?.name ?? toId,
      directionLabel: `Arah ${STATION_MAP[terminusId]?.name ?? terminusId}`,
      stationIds: activeRide.stationIds,
      stopCount: activeRide.stationIds.length - 1,
      distanceKm,
      rideMinutes: activeRide.rideMinutes,
      waitMinutes: activeRide.waitMinutes,
      headwayMinutes: getEffectiveHeadway(line, ctx),
      fare: 0,
      coordinates,
    });
    activeRide = null;
  };

  for (const edge of edges) {
    if (
      (edge.kind === "access_start" || edge.kind === "access_end") &&
      edge.accessLeg
    ) {
      flushRide();
      legs.push(edge.accessLeg);
    } else if (edge.kind === "board" && edge.lineId) {
      activeRide = {
        lineId: edge.lineId,
        stationIds: [edge.fromStationId],
        rideMinutes: 0,
        waitMinutes: edge.minutes,
      };
    } else if (edge.kind === "ride" && activeRide) {
      activeRide.stationIds.push(edge.toStationId);
      activeRide.rideMinutes += edge.minutes;
    } else if (edge.kind === "alight") {
      flushRide();
    } else if (edge.kind === "walk_transfer" && edge.transferMeta) {
      flushRide();
      legs.push({
        type: "transfer",
        fromStationId: edge.fromStationId,
        fromStationName:
          STATION_MAP[edge.fromStationId]?.name ?? edge.fromStationId,
        toStationId: edge.toStationId,
        toStationName: STATION_MAP[edge.toStationId]?.name ?? edge.toStationId,
        walkMinutes: edge.minutes,
        distanceMeters: edge.transferMeta.distanceMeters,
        facility: edge.transferMeta.facility,
        covered: edge.transferMeta.covered,
        instructions: edge.transferMeta.instructions,
      });
    }
  }
  flushRide();

  const rideLegs = legs.filter((l): l is RideLeg => l.type === "ride");
  if (rideLegs.length === 0) return null;

  const enrichedLegs: RouteLeg[] = [];
  for (let i = 0; i < legs.length; i++) {
    const curr = legs[i];
    const prevLeg = enrichedLegs[enrichedLegs.length - 1];
    if (
      curr.type === "ride" &&
      prevLeg &&
      prevLeg.type === "ride" &&
      prevLeg.toStationId === curr.fromStationId
    ) {
      const hubStation = STATION_MAP[curr.fromStationId];
      enrichedLegs.push({
        type: "transfer",
        fromStationId: curr.fromStationId,
        fromStationName: hubStation?.name ?? curr.fromStationId,
        toStationId: curr.fromStationId,
        toStationName: hubStation?.name ?? curr.fromStationId,
        walkMinutes: 3,
        distanceMeters: 80,
        facility: `Pindah Peron di ${hubStation?.name ?? "Stasiun Transit"}`,
        covered: true,
        instructions:
          hubStation?.gateTips ??
          `Turun di ${hubStation?.name} lalu pindah jalur untuk naik ${curr.lineName} (${curr.directionLabel}).`,
      });
    }
    enrichedLegs.push(curr);
  }

  let totalRideMinutes = 0;
  let totalWaitMinutes = 0;
  let totalWalkMinutes = 0;
  let totalAccessMinutes = 0;
  let totalWalkMeters = 0;
  let totalDistanceAcc = 0;
  let totalStops = 0;

  for (const leg of enrichedLegs) {
    if (leg.type === "ride") {
      totalRideMinutes += leg.rideMinutes;
      totalWaitMinutes += leg.waitMinutes;
      totalDistanceAcc += leg.distanceKm;
      totalStops += leg.stopCount;
    } else if (leg.type === "transfer") {
      totalWalkMinutes += leg.walkMinutes;
      totalWalkMeters += leg.distanceMeters;
      totalDistanceAcc += leg.distanceMeters / 1000;
    } else if (leg.type === "access") {
      totalAccessMinutes += leg.minutes;
      totalDistanceAcc += leg.distanceKm;
      if (leg.transportType === "walk") {
        totalWalkMinutes += leg.minutes;
        totalWalkMeters += leg.distanceMeters;
      }
    }
  }

  const totalDistanceKm = Math.round(totalDistanceAcc * 10) / 10;
  const totalMinutes =
    totalRideMinutes +
    totalWaitMinutes +
    enrichedLegs
      .filter((l) => l.type !== "ride" && l.type !== "waypoint")
      .reduce(
        (s, l) => s + (l.type === "transfer" ? l.walkMinutes : l.minutes),
        0
      );

  const fare = calculateRouteFare(enrichedLegs, totalDistanceKm, ctx);
  const transferCount = Math.max(0, rideLegs.length - 1);
  const modesUsed = Array.from(new Set(rideLegs.map((l) => l.mode)));

  const labelMap: Record<RoutePriority, { label: string; tag: string }> = {
    fastest: { label: "Rute Tercepat", tag: "Tercepat" },
    cheapest: { label: "Rute Paling Hemat", tag: "Termurah" },
    least_transfers: { label: "Paling Sedikit Transit", tag: "Minim Transit" },
  };

  let timeContextNote: string | undefined;
  const usesTj =
    modesUsed.includes("transjakarta") ||
    modesUsed.includes("transjabodetabek");
  if (enforceOperatingHours && ctx.isNightAmari) {
    timeContextNote =
      "Mode Layanan Malam (AMARI 24 Jam): hanya menampilkan koridor 24 jam dan jalur rel yang masih beroperasi pada jam keberangkatan ini.";
  } else if (preferCovered) {
    timeContextNote =
      "Mode Teduh & Minim Jalan aktif: mengutamakan transit beratap (skywalk/JPM/peron dalam stasiun) dan mengurangi jalan kaki terbuka.";
  } else if (ctx.isMorningPromo && usesTj) {
    timeContextNote =
      "Promo Pagi Transjakarta Rp 2.000 otomatis diterapkan (berangkat pukul 05:00–07:00 WIB).";
  }

  return {
    id: `${priority}${preferCovered ? "-cov" : ""}-${rideLegs
      .map((l) => l.lineId)
      .join("_")}-${
      enrichedLegs[0].type === "access" ? enrichedLegs[0].stationId : "st"
    }`,
    label: labelMap[priority].label,
    tag: labelMap[priority].tag,
    legs: enrichedLegs,
    totalMinutes,
    totalRideMinutes,
    totalWaitMinutes,
    totalWalkMinutes,
    totalAccessMinutes,
    totalDistanceKm,
    totalWalkMeters,
    totalStops,
    transferCount,
    fare,
    modesUsed,
    timeContextNote,
    isNightAmariMode: enforceOperatingHours && ctx.isNightAmari,
    isMorningPromo: ctx.isMorningPromo && usesTj,
    isComfortCoveredMode: preferCovered,
  };
}

function buildDirectGtfsRouteOption(
  origin: LocationPoint,
  dest: LocationPoint,
  match: GtfsFeederMatch,
  ctx: TimeScheduleContext,
  preferCovered: boolean
): RouteOption {
  const mode = gtfsCategoryToMode(match.route.cat);
  const catPrefix =
    match.route.cat === "non_brt"
      ? "Transjakarta Non-BRT"
      : match.route.cat === "mikrotrans"
      ? "Mikrotrans"
      : match.route.cat === "transjabodetabek"
      ? "Transjabodetabek"
      : "Transjakarta";

  const legs: RouteLeg[] = [];
  let totalWalkMin = 0;
  let totalWalkM = 0;
  let totalAccessMin = 0;
  let totalDistKm = match.rideDistanceKm;

  if (match.boardWalkMeters >= 90) {
    const walkMin = Math.max(2, Math.round(match.boardWalkMeters / 75));
    totalWalkMin += walkMin;
    totalAccessMin += walkMin;
    totalWalkM += match.boardWalkMeters;
    totalDistKm += match.boardWalkMeters / 1000;
    legs.push({
      type: "access",
      stage: "first_mile",
      transportType: "walk",
      transportLabel: "Jalan Kaki",
      fromName: origin.name,
      toName: `Halte ${match.boardStopName}`,
      fromCoords: [origin.lng, origin.lat],
      toCoords: match.boardCoords,
      stationId: `gtfs-board-${match.route.code}`,
      distanceKm: Math.round((match.boardWalkMeters / 1000) * 10) / 10,
      distanceMeters: match.boardWalkMeters,
      minutes: walkMin,
      estimatedFare: 0,
      guidance: `Berjalan kaki sekitar ${match.boardWalkMeters} m menuju halte ${match.boardStopName}.`,
    });
  }

  const syntheticIds = match.stopNames.map(
    (_, idx) => `gtfs-${match.route.code}-stop-${idx}`
  );
  const rideLeg: RideLeg = {
    type: "ride",
    lineId: match.route.id,
    lineCode: match.route.code,
    lineName: `${catPrefix} ${match.route.code} (${match.route.name})`,
    mode,
    color: match.route.color,
    fromStationId: syntheticIds[0] ?? `gtfs-${match.route.code}-start`,
    fromStationName: match.boardStopName,
    toStationId:
      syntheticIds[syntheticIds.length - 1] ?? `gtfs-${match.route.code}-end`,
    toStationName: match.alightStopName,
    directionLabel: `Arah ${match.alightStopName}`,
    stationIds: syntheticIds,
    stopNames: match.stopNames,
    stopCount: Math.max(1, match.stopNames.length - 1),
    distanceKm: match.rideDistanceKm,
    rideMinutes: match.rideMinutes,
    waitMinutes: match.waitMinutes,
    headwayMinutes: match.route.headway,
    fare: match.fare,
    coordinates: match.segmentCoords,
  };
  legs.push(rideLeg);

  if (match.alightWalkMeters >= 90) {
    const walkMin = Math.max(2, Math.round(match.alightWalkMeters / 75));
    totalWalkMin += walkMin;
    totalAccessMin += walkMin;
    totalWalkM += match.alightWalkMeters;
    totalDistKm += match.alightWalkMeters / 1000;
    legs.push({
      type: "access",
      stage: "last_mile",
      transportType: "walk",
      transportLabel: "Jalan Kaki",
      fromName: `Halte ${match.alightStopName}`,
      toName: dest.name,
      fromCoords: match.alightCoords,
      toCoords: [dest.lng, dest.lat],
      stationId: `gtfs-alight-${match.route.code}`,
      distanceKm: Math.round((match.alightWalkMeters / 1000) * 10) / 10,
      distanceMeters: match.alightWalkMeters,
      minutes: walkMin,
      estimatedFare: 0,
      guidance: `Dari halte ${match.alightStopName}, berjalan kaki sekitar ${match.alightWalkMeters} m menuju ${dest.name}.`,
    });
  }

  const roundedDistKm = Math.round(totalDistKm * 10) / 10;
  const totalMinutes = totalAccessMin + match.waitMinutes + match.rideMinutes;
  const fare = calculateRouteFare(legs, roundedDistKm, ctx);

  return {
    id: `gtfs-direct-${match.route.code}-${match.boardStopName.slice(0, 10)}`,
    label:
      match.route.cat === "non_brt"
        ? `Langsung Non-BRT ${match.route.code} (Tanpa Transit)`
        : `Langsung ${catPrefix} ${match.route.code}`,
    tag: match.route.cat === "non_brt" ? "Non-BRT Langsung" : "Langsung",
    legs,
    totalMinutes,
    totalRideMinutes: match.rideMinutes,
    totalWaitMinutes: match.waitMinutes,
    totalWalkMinutes: totalWalkMin,
    totalAccessMinutes: totalAccessMin,
    totalDistanceKm: roundedDistKm,
    totalWalkMeters: totalWalkM,
    totalStops: rideLeg.stopCount,
    transferCount: 0,
    fare,
    modesUsed: [mode],
    timeContextNote: ctx.isMorningPromo && match.fare === 2000
      ? "Promo Pagi Transjakarta Rp 2.000 otomatis diterapkan (05:00–07:00 WIB)."
      : `Rute resmi ${catPrefix} ${match.route.code} (${match.route.hours}) tanpa perlu transit.`,
    isNightAmariMode: false,
    isMorningPromo: ctx.isMorningPromo && match.fare === 2000,
    isComfortCoveredMode: preferCovered,
  };
}

export function findFlexibleTransitRoutes(
  origin: LocationPoint,
  dest: LocationPoint,
  allowedModes: TransitMode[],
  primaryPriority: RoutePriority = "fastest",
  departureDate?: Date | null,
  enforceOperatingHours = true,
  gtfsNetwork?: GtfsNetworkData | null,
  preferCovered = false
): RouteOption[] {
  const ctx = getTimeScheduleContext(departureDate);
  const modeSet = new Set(allowedModes);
  const priorities: RoutePriority[] = [
    primaryPriority,
    ...(
      ["fastest", "cheapest", "least_transfers"] as RoutePriority[]
    ).filter((p) => p !== primaryPriority),
  ];

  const results: RouteOption[] = [];
  const seenSignatures = new Set<string>();

  const buildRouteSig = (opt: RouteOption) =>
    opt.legs
      .map((l) => {
        if (l.type === "ride") {
          return `R:${l.lineId}:${l.fromStationId}->${l.toStationId}`;
        }
        if (l.type === "access" && l.transportType === "gtfs_feeder") {
          return `F:${l.feederCode ?? ""}:${l.stationId}`;
        }
        return "";
      })
      .filter(Boolean)
      .join("|");

  for (const p of priorities) {
    const opt = runDijkstra(
      origin,
      dest,
      modeSet,
      p,
      ctx,
      enforceOperatingHours,
      gtfsNetwork,
      preferCovered
    );
    if (!opt) continue;
    const sig = buildRouteSig(opt);
    if (!seenSignatures.has(sig)) {
      seenSignatures.add(sig);
      results.push(opt);
    }
  }

  // Also check direct single-bus official GTFS Non-BRT / Transjabodetabek / Mikrotrans routes
  // (e.g. 7C Cibubur -> Cawang Cililitan, 7R Cibubur -> Semanggi/Pluit, 7U Cibubur -> Matraman/Ancol)
  if (!ctx.isNightAmari && gtfsNetwork) {
    const directMatches = findDirectGtfsMatches(
      gtfsNetwork,
      origin.lat,
      origin.lng,
      dest.lat,
      dest.lng,
      modeSet,
      ctx.isMorningPromo,
      2
    );
    for (const dm of directMatches) {
      const directOpt = buildDirectGtfsRouteOption(
        origin,
        dest,
        dm,
        ctx,
        preferCovered
      );
      const sig = buildRouteSig(directOpt);
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        if (
          primaryPriority === "cheapest" ||
          primaryPriority === "least_transfers"
        ) {
          results.unshift(directOpt);
        } else {
          results.push(directOpt);
        }
      }
    }
  }

  if (
    modeSet.has("ka_bandara") &&
    results.some((r) => r.modesUsed.includes("ka_bandara")) &&
    results.length < 3
  ) {
    const budgetSet = new Set(modeSet);
    budgetSet.delete("ka_bandara");
    const opt = runDijkstra(
      origin,
      dest,
      budgetSet,
      "cheapest",
      ctx,
      enforceOperatingHours,
      gtfsNetwork,
      preferCovered
    );
    if (opt) {
      const sig = opt.legs
        .filter((l): l is RideLeg => l.type === "ride")
        .map((l) => `${l.lineId}:${l.fromStationId}->${l.toStationId}`)
        .join("|");
      if (!seenSignatures.has(sig)) {
        seenSignatures.add(sig);
        results.push({
          ...opt,
          label: "Alternatif Hemat (Tanpa KA Bandara)",
          tag: "Hemat",
        });
      }
    }
  }

  return results;
}

export const WAYPOINT_BADGES = ["A", "B", "C", "D", "E"] as const;

export function findMultiStopTransitRoutes(
  points: LocationPoint[],
  allowedModes: TransitMode[],
  primaryPriority: RoutePriority = "fastest",
  departureDate?: Date | null,
  enforceOperatingHours = true,
  gtfsNetwork?: GtfsNetworkData | null,
  preferCovered = false
): RouteOption[] {
  if (points.length < 2) return [];
  if (points.length === 2) {
    return findFlexibleTransitRoutes(
      points[0],
      points[1],
      allowedModes,
      primaryPriority,
      departureDate,
      enforceOperatingHours,
      gtfsNetwork,
      preferCovered
    );
  }

  const modeSet = new Set(allowedModes);
  const priorities: RoutePriority[] = [
    primaryPriority,
    ...(
      ["fastest", "cheapest", "least_transfers"] as RoutePriority[]
    ).filter((p) => p !== primaryPriority),
  ];

  const labelMap: Record<RoutePriority, { label: string; tag: string }> = {
    fastest: { label: "Rute Multi-Titik Tercepat", tag: "Tercepat" },
    cheapest: { label: "Rute Multi-Titik Termurah", tag: "Termurah" },
    least_transfers: { label: "Multi-Titik Minim Transit", tag: "Minim Transit" },
  };

  const results: RouteOption[] = [];
  const seenSignatures = new Set<string>();
  const baseMs = departureDate ? departureDate.getTime() : null;

  for (const p of priorities) {
    const stageOptions: RouteOption[] = [];
    let elapsedMin = 0;
    let valid = true;

    for (let i = 0; i < points.length - 1; i++) {
      const fromPt = points[i];
      const toPt = points[i + 1];
      const stageDate =
        baseMs !== null ? new Date(baseMs + elapsedMin * 60_000) : null;
      const stageCtx = getTimeScheduleContext(stageDate);
      const stageRoute = runDijkstra(
        fromPt,
        toPt,
        modeSet,
        p,
        stageCtx,
        enforceOperatingHours,
        gtfsNetwork,
        preferCovered
      );
      if (!stageRoute) {
        valid = false;
        break;
      }
      stageOptions.push(stageRoute);
      elapsedMin += stageRoute.totalMinutes;
    }

    if (!valid || stageOptions.length !== points.length - 1) continue;

    const combinedLegs: RouteLeg[] = [];
    const combinedFareItems: FareBreakdownItem[] = [];
    const cardsSet = new Set<string>();
    const modesSet = new Set<TransitMode>();

    let totalMinutes = 0;
    let totalRideMinutes = 0;
    let totalWaitMinutes = 0;
    let totalWalkMinutes = 0;
    let totalAccessMinutes = 0;
    let totalDistanceAcc = 0;
    let totalWalkMeters = 0;
    let totalStops = 0;
    let transferCount = 0;

    let transitNormalTotal = 0;
    let transitFinalTotal = 0;
    let accessEstimatedTotal = 0;
    let normalTotal = 0;
    let finalTotal = 0;
    let integrationSavings = 0;
    let estimatedTaxiComparison = 0;
    let isJaklingkoIntegrated = false;
    let isNightAmariMode = false;
    let isMorningPromo = false;
    let specialFareEvent: SpecialFareEventInfo | null = null;

    stageOptions.forEach((stage, idx) => {
      const fromBadge = WAYPOINT_BADGES[idx] ?? String(idx + 1);
      const toBadge = WAYPOINT_BADGES[idx + 1] ?? String(idx + 2);

      combinedLegs.push(...stage.legs);
      if (idx < stageOptions.length - 1) {
        combinedLegs.push({
          type: "waypoint",
          stageIndex: idx + 1,
          badge: toBadge,
          pointName: points[idx + 1].name,
          stationId: points[idx + 1].stationId,
          nextBadge: WAYPOINT_BADGES[idx + 2] ?? String(idx + 3),
          nextPointName: points[idx + 2].name,
        });
      }

      totalMinutes += stage.totalMinutes;
      totalRideMinutes += stage.totalRideMinutes;
      totalWaitMinutes += stage.totalWaitMinutes;
      totalWalkMinutes += stage.totalWalkMinutes;
      totalAccessMinutes += stage.totalAccessMinutes;
      totalDistanceAcc += stage.totalDistanceKm;
      totalWalkMeters += stage.totalWalkMeters;
      totalStops += stage.totalStops;
      transferCount += stage.transferCount;

      stage.modesUsed.forEach((m) => modesSet.add(m));
      stage.fare.cardsRecommended.forEach((c) => cardsSet.add(c));
      stage.fare.items.forEach((item) => {
        combinedFareItems.push({
          ...item,
          label: `[${fromBadge}→${toBadge}] ${item.label}`,
        });
      });

      transitNormalTotal += stage.fare.transitNormalTotal;
      transitFinalTotal += stage.fare.transitFinalTotal;
      accessEstimatedTotal += stage.fare.accessEstimatedTotal;
      normalTotal += stage.fare.normalTotal;
      finalTotal += stage.fare.finalTotal;
      integrationSavings += stage.fare.integrationSavings;
      estimatedTaxiComparison += stage.fare.estimatedTaxiComparison;
      if (stage.fare.isJaklingkoIntegrated) isJaklingkoIntegrated = true;
      if (stage.isNightAmariMode) isNightAmariMode = true;
      if (stage.isMorningPromo) isMorningPromo = true;
      if (stage.fare.specialFareEvent?.isActiveNow && !specialFareEvent) {
        specialFareEvent = stage.fare.specialFareEvent;
      }
    });

    const sig = combinedLegs
      .filter((l): l is RideLeg => l.type === "ride")
      .map((l) => `${l.lineId}:${l.fromStationId}->${l.toStationId}`)
      .join("|");

    if (seenSignatures.has(sig)) continue;
    seenSignatures.add(sig);

    const totalDistanceKm = Math.round(totalDistanceAcc * 10) / 10;
    const stageChain = points
      .map((_, idx) => WAYPOINT_BADGES[idx] ?? String(idx + 1))
      .join(" → ");

    results.push({
      id: `multi-${p}-${stageOptions.map((s) => s.id).join("__")}`,
      label: labelMap[p].label,
      tag: labelMap[p].tag,
      legs: combinedLegs,
      totalMinutes,
      totalRideMinutes,
      totalWaitMinutes,
      totalWalkMinutes,
      totalAccessMinutes,
      totalDistanceKm,
      totalWalkMeters,
      totalStops,
      transferCount,
      fare: {
        transitNormalTotal,
        transitFinalTotal,
        accessEstimatedTotal,
        normalTotal,
        finalTotal,
        roundTripTotal: finalTotal * 2,
        monthlyWorkdaysTotal: finalTotal * 2 * 22,
        estimatedTaxiComparison,
        isJaklingkoIntegrated,
        integrationSavings,
        integrationNote: isJaklingkoIntegrated
          ? "Sebagian etape memenuhi Tarif Integrasi JakLingko (maks Rp 10.000 per perjalanan 3 jam)."
          : undefined,
        specialFareEvent,
        items: combinedFareItems,
        cardsRecommended: Array.from(cardsSet),
      },
      modesUsed: Array.from(modesSet),
      timeContextNote: `Rute multi-titik ${points.length} lokasi (${stageChain}). Estimasi waktu etape berikutnya mengikuti jadwal kedatangan sebelumnya.`,
      isNightAmariMode,
      isMorningPromo,
      isComfortCoveredMode: preferCovered,
      waypointCount: points.length,
    });
  }

  return results;
}

export function stationToLocationPoint(stationId: string): LocationPoint | null {
  const st = STATION_MAP[stationId];
  if (!st) return null;
  return {
    kind: "station",
    stationId: st.id,
    name: st.name,
    subtitle: st.area,
    lat: st.lat,
    lng: st.lng,
  };
}

export function buildShareableRouteUrl(
  origin: LocationPoint,
  dest: LocationPoint,
  priority: RoutePriority,
  customTimeStr: string | null,
  viaPoints: LocationPoint[] = []
): string {
  const base =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}`
      : `${SITE_URL}/`;
  const params = new URLSearchParams();

  if (origin.kind === "station" && origin.stationId) {
    params.set("from", origin.stationId);
  } else {
    params.set("fromLat", origin.lat.toFixed(5));
    params.set("fromLng", origin.lng.toFixed(5));
    params.set("fromName", origin.name.slice(0, 80));
  }

  if (dest.kind === "station" && dest.stationId) {
    params.set("to", dest.stationId);
  } else {
    params.set("toLat", dest.lat.toFixed(5));
    params.set("toLng", dest.lng.toFixed(5));
    params.set("toName", dest.name.slice(0, 80));
  }

  if (viaPoints.length > 0) {
    const encodedVia = viaPoints.map((pt) =>
      pt.kind === "station" && pt.stationId
        ? `s:${pt.stationId}`
        : `g:${pt.lat.toFixed(5)},${pt.lng.toFixed(5)},${encodeURIComponent(
            pt.name.slice(0, 50)
          )}`
    );
    params.set("via", encodedVia.join("|"));
  }

  if (priority !== "fastest") params.set("p", priority);
  if (customTimeStr) params.set("time", customTimeStr);

  return `${base}?${params.toString()}`;
}

export function formatWhatsAppRouteText(
  origin: LocationPoint,
  dest: LocationPoint,
  route: RouteOption,
  shareUrl: string,
  departureTime: Date | null,
  viaPoints: LocationPoint[] = []
): string {
  const startClock = departureTime ? formatClockAdd(departureTime, 0) : "";
  const endClock = departureTime
    ? formatClockAdd(departureTime, route.totalMinutes)
    : "";

  const lines: string[] = [
    `*Panduan Rute JaboTransit*`,
    `Dari (A): ${origin.name}`,
    ...(viaPoints.length > 0
      ? viaPoints.map(
          (v, idx) => `Singgah (${WAYPOINT_BADGES[idx + 1] ?? idx + 2}): ${v.name}`
        )
      : []),
    `Ke (${WAYPOINT_BADGES[viaPoints.length + 1] ?? viaPoints.length + 2}): ${dest.name}`,
    `Estimasi: ${formatDuration(route.totalMinutes)} (${route.totalDistanceKm.toFixed(
      1
    )} km) | Tarif: ${formatRupiah(route.fare.finalTotal)}${
      route.fare.isJaklingkoIntegrated ? " (Tarif Integrasi JakLingko)" : ""
    }`,
  ];

  if (startClock && endClock) {
    lines.push(`Perkiraan Waktu: ${startClock} - ${endClock} WIB`);
  }

  lines.push("", "*Langkah Perjalanan:*");

  let stepNum = 0;
  route.legs.forEach((leg) => {
    if (leg.type === "waypoint") {
      lines.push(
        `\n--- Tiba di Titik ${leg.badge}: ${leg.pointName} (lanjut ke ${leg.nextBadge}: ${leg.nextPointName}) ---`
      );
      return;
    }
    stepNum += 1;
    if (leg.type === "access") {
      const dist =
        leg.distanceKm < 1
          ? `${leg.distanceMeters} m`
          : `${leg.distanceKm.toFixed(1)} km`;
      lines.push(
        `${stepNum}. [${leg.transportLabel}] ${leg.fromName} ke ${leg.toName} (${dist}, ±${leg.minutes} mnt${
          leg.estimatedFare > 0 ? `, est. ${formatRupiah(leg.estimatedFare)}` : ""
        })`
      );
    } else if (leg.type === "ride") {
      lines.push(
        `${stepNum}. [${leg.lineCode}] Naik ${leg.lineName} (${leg.directionLabel}) dari ${leg.fromStationName} -> turun di ${leg.toStationName} (${leg.stopCount} perhentian, ±${leg.rideMinutes} mnt)`
      );
    } else {
      lines.push(
        `${stepNum}. [Transit] ${leg.facility} (${leg.distanceMeters} m, ±${leg.walkMinutes} mnt) - ${leg.instructions}`
      );
    }
  });

  lines.push("", `Lihat peta & detail rute: ${shareUrl}`);
  return lines.join("\n");
}

export function formatRupiah(amount: number): string {
  if (amount === 0) return "Rp 0";
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} mnt`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} jam` : `${h} jam ${m} mnt`;
}

export function formatClockAdd(baseDate: Date, addMinutes: number): string {
  const target = new Date(baseDate.getTime() + addMinutes * 60_000);
  const hh = String(target.getHours()).padStart(2, "0");
  const mm = String(target.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}
