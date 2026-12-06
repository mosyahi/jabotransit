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
  AccessLeg,
  FareBreakdown,
  FareBreakdownItem,
  LocationPoint,
  RideLeg,
  RouteLeg,
  RouteOption,
  RoutePriority,
  Station,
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

export function findNearestStations(
  lat: number,
  lng: number,
  allowedModes: TransitMode[],
  limit = 6
): Array<{ station: Station; distanceKm: number }> {
  const modeSet = new Set(allowedModes);
  return STATIONS.filter((s) => s.modes.some((m) => modeSet.has(m)))
    .map((station) => ({
      station,
      distanceKm:
        Math.round(haversineKm(lat, lng, station.lat, station.lng) * 1.22 * 10) /
        10,
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

function buildAccessLeg(
  stage: "first_mile" | "last_mile",
  point: LocationPoint,
  station: Station
): AccessLeg {
  const straightKm = haversineKm(point.lat, point.lng, station.lat, station.lng);
  const roadKm = Math.max(0.1, Math.round(straightKm * 1.24 * 10) / 10);
  const meters = Math.round(roadKm * 1000);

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
          )} km dari jaringan utama. Naik ojek/taksi online menuju ${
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

function calculateSingleLegFare(leg: RideLeg): number {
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
      if (distKm <= 1) return 5000;
      const raw = 5000 + Math.round((distKm - 1) * 700);
      return Math.min(20000, Math.max(5000, Math.ceil(raw / 500) * 500));
    }
    case "lrt_jakarta":
      return 5000;
    case "transjakarta":
    case "transjabodetabek":
      return 3500;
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
  totalDistanceKm: number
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
    const raw =
      lrtJbdAccumulatedKm <= 1
        ? 5000
        : 5000 + Math.round((lrtJbdAccumulatedKm - 1) * 700);
    const fare = Math.min(20000, Math.max(5000, Math.ceil(raw / 500) * 500));
    modeTotals.lrt_jabodebek = (modeTotals.lrt_jabodebek ?? 0) + fare;
    items.push({
      mode: "lrt_jabodebek",
      label: `LRT Jabodebek (${lrtJbdAccumulatedKm.toFixed(1)} km)`,
      amount: fare,
      note: "Maks Rp 10.000 di luar jam sibuk / akhir pekan",
    });
    lrtJbdAccumulatedKm = 0;
    lrtJbdActive = false;
  };

  for (const leg of rideLegs) {
    if (leg.mode === "krl") {
      flushLrtJbd();
      tjPaid = false;
      krlActive = true;
      krlAccumulatedKm += leg.distanceKm;
      leg.fare = calculateSingleLegFare(leg);
    } else if (leg.mode === "lrt_jabodebek") {
      flushKrl();
      tjPaid = false;
      lrtJbdActive = true;
      lrtJbdAccumulatedKm += leg.distanceKm;
      leg.fare = calculateSingleLegFare(leg);
    } else if (
      leg.mode === "transjakarta" ||
      leg.mode === "transjabodetabek"
    ) {
      flushKrl();
      flushLrtJbd();
      if (!tjPaid) {
        modeTotals[leg.mode] = (modeTotals[leg.mode] ?? 0) + 3500;
        leg.fare = 3500;
        items.push({
          mode: leg.mode,
          label: `${MODE_META[leg.mode].label} (flat)`,
          amount: 3500,
          note: "Rp 2.000 jika tap pukul 05:00–07:00 WIB",
        });
        tjPaid = true;
      } else {
        leg.fare = 0;
      }
    } else {
      flushKrl();
      flushLrtJbd();
      tjPaid = false;
      const f = calculateSingleLegFare(leg);
      leg.fare = f;
      modeTotals[leg.mode] = (modeTotals[leg.mode] ?? 0) + f;
      items.push({
        mode: leg.mode,
        label: `${MODE_META[leg.mode].label} (${leg.distanceKm.toFixed(1)} km)`,
        amount: f,
        note: leg.mode === "jaklingko" ? "Gratis (wajib tap kartu)" : undefined,
      });
    }
  }
  flushKrl();
  flushLrtJbd();

  // Access legs (first-mile / last-mile)
  let accessEstimatedTotal = 0;
  for (const acc of accessLegs) {
    if (acc.estimatedFare > 0) {
      accessEstimatedTotal += acc.estimatedFare;
      items.push({
        mode: "access",
        label: `${acc.transportLabel} (${
          acc.stage === "first_mile" ? "Akses Awal" : "Akses Akhir"
        }, ${acc.distanceKm.toFixed(1)} km)`,
        amount: acc.estimatedFare,
        note: "Estimasi fleksibel; bisa lebih hemat jika naik angkot lokal",
      });
    }
  }

  const transitNormalTotal = Object.values(modeTotals).reduce(
    (sum, v) => sum + (v ?? 0),
    0
  );

  // JakLingko integration cap (Rp 10.000 max for MRT + LRTJ + TJ/Transjabo/Mikrotrans)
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
  const cardsRecommended: string[] = [];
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
    items,
    cardsRecommended,
  };
}

interface GraphEdge {
  toState: string;
  cost: number;
  kind: "board" | "ride" | "alight" | "walk_transfer" | "access_start" | "access_end";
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
  priority: RoutePriority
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

  for (const line of TRANSIT_LINES) {
    if (!allowedModes.has(line.mode)) continue;
    const waitMin = Math.max(2, Math.round(line.headwayMinutes * 0.5));
    const fareCost =
      priority === "cheapest" ? getModeFarePenalty(line.mode) * 2.8 : 0;

    for (let i = 0; i < line.stops.length; i++) {
      const stId = line.stops[i].stationId;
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
    const walkCost =
      link.walkMinutes * (priority === "least_transfers" ? 2.5 : 1.35);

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

  // Handle flexible origin (station OR arbitrary lat/lng via top 5 nearest stations)
  let startState: string;
  if (origin.kind === "station" && origin.stationId) {
    startState = `S:${origin.stationId}`;
  } else {
    startState = "VIRTUAL:ORIGIN";
    const candidates = findNearestStations(
      origin.lat,
      origin.lng,
      Array.from(allowedModes),
      5
    );
    for (const { station } of candidates) {
      const acc = buildAccessLeg("first_mile", origin, station);
      const accessCost =
        acc.minutes * 1.45 +
        (priority === "cheapest" ? acc.estimatedFare / 600 : 0);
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
  }

  // Handle flexible destination
  let goalState: string;
  if (dest.kind === "station" && dest.stationId) {
    goalState = `S:${dest.stationId}`;
  } else {
    goalState = "VIRTUAL:DEST";
    const candidates = findNearestStations(
      dest.lat,
      dest.lng,
      Array.from(allowedModes),
      5
    );
    for (const { station } of candidates) {
      const acc = buildAccessLeg("last_mile", dest, station);
      const accessCost =
        acc.minutes * 1.45 +
        (priority === "cheapest" ? acc.estimatedFare / 600 : 0);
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
  }

  return { adj, startState, goalState };
}

function runDijkstra(
  origin: LocationPoint,
  dest: LocationPoint,
  allowedModes: Set<TransitMode>,
  priority: RoutePriority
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
    priority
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
      headwayMinutes: line.headwayMinutes,
      fare: 0,
      coordinates,
    });
    activeRide = null;
  };

  for (const edge of edges) {
    if ((edge.kind === "access_start" || edge.kind === "access_end") && edge.accessLeg) {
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

  // Insert in-station transfer instructions when switching lines at the same station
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
    } else {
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
      .filter((l) => l.type !== "ride")
      .reduce((s, l) => s + (l.type === "transfer" ? l.walkMinutes : l.minutes), 0);

  const fare = calculateRouteFare(enrichedLegs, totalDistanceKm);
  const transferCount = Math.max(0, rideLegs.length - 1);
  const modesUsed = Array.from(new Set(rideLegs.map((l) => l.mode)));

  const labelMap: Record<RoutePriority, { label: string; tag: string }> = {
    fastest: { label: "Rute Tercepat", tag: "Tercepat" },
    cheapest: { label: "Rute Paling Hemat", tag: "Termurah" },
    least_transfers: { label: "Paling Sedikit Transit", tag: "Minim Transit" },
  };

  return {
    id: `${priority}-${rideLegs.map((l) => l.lineId).join("_")}-${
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
  };
}

export function findFlexibleTransitRoutes(
  origin: LocationPoint,
  dest: LocationPoint,
  allowedModes: TransitMode[],
  primaryPriority: RoutePriority = "fastest"
): RouteOption[] {
  const modeSet = new Set(allowedModes);
  const priorities: RoutePriority[] = [
    primaryPriority,
    ...(
      ["fastest", "cheapest", "least_transfers"] as RoutePriority[]
    ).filter((p) => p !== primaryPriority),
  ];

  const results: RouteOption[] = [];
  const seenSignatures = new Set<string>();

  for (const p of priorities) {
    const opt = runDijkstra(origin, dest, modeSet, p);
    if (!opt) continue;
    const sig = opt.legs
      .filter((l): l is RideLeg => l.type === "ride")
      .map((l) => `${l.lineId}:${l.fromStationId}->${l.toStationId}`)
      .join("|");
    if (!seenSignatures.has(sig)) {
      seenSignatures.add(sig);
      results.push(opt);
    }
  }

  // Always offer an alternative without KA Bandara if KA Bandara was chosen
  if (
    modeSet.has("ka_bandara") &&
    results.some((r) => r.modesUsed.includes("ka_bandara")) &&
    results.length < 3
  ) {
    const budgetSet = new Set(modeSet);
    budgetSet.delete("ka_bandara");
    const opt = runDijkstra(origin, dest, budgetSet, "cheapest");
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
