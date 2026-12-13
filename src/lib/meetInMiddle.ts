import { findFlexibleTransitRoutes, stationToLocationPoint } from "./routing";
import { MODE_ORDER, STATION_MAP } from "./transitData";
import { LocationPoint, RouteOption } from "./types";

export interface MeetingHubCandidate {
  stationId: string;
  name: string;
  area: string;
  vibe: string;
  routeFromA: RouteOption;
  routeFromB: RouteOption;
  maxMinutes: number;
  diffMinutes: number;
  combinedFare: number;
  fairnessScore: number;
}

const MEETING_HUB_POOL: Array<{ stationId: string; vibe: string }> = [
  { stationId: "mrt-dukuh-atas", vibe: "TOD Sudirman, kafe & 5 moda" },
  { stationId: "mrt-blok-m", vibe: "M Bloc, Blok M Square & kuliner" },
  { stationId: "mrt-bundaran-hi", vibe: "Grand Indonesia & Plaza Indonesia" },
  { stationId: "mrt-istora", vibe: "GBK Senayan, SCBD & Pacific Place" },
  { stationId: "krl-manggarai", vibe: "Hub sentral KRL & LRT Jakarta" },
  { stationId: "krl-tanah-abang", vibe: "Hub KRL Rangkasbitung & Cikarang" },
  { stationId: "krl-jakarta-kota", vibe: "Kota Tua, museum & kuliner" },
  { stationId: "krl-cawang", vibe: "Hub Cawang/Cikoko (KRL, LRT & TJ)" },
  { stationId: "krl-jatinegara", vibe: "Hub Jakarta Timur (KRL & TJ)" },
  { stationId: "krl-pasar-senen", vibe: "Hub Jakarta Pusat (KRL & TJ)" },
  { stationId: "tj-harmoni", vibe: "Pusat Transjakarta Koridor 1–8" },
  { stationId: "krl-bekasi", vibe: "Pusat Kota Bekasi & mall" },
  { stationId: "krl-depok-baru", vibe: "Margonda, ITC & Margo City" },
  { stationId: "krl-rawa-buntu", vibe: "BSD City & Tangerang Selatan" },
  { stationId: "krl-tangerang", vibe: "Pusat Kota Tangerang" },
  { stationId: "lrtjkt-boulevard-utara", vibe: "Kelapa Gading & Mall Kelapa Gading" },
];

/**
 * Finds the fairest & fastest public transit meeting hubs between two people
 * using JaboTransit's real multimodal routing engine (100% client-side, 0 API).
 */
export function findFairMeetingHubs(
  personA: LocationPoint,
  personB: LocationPoint,
  departureDate?: Date | null
): MeetingHubCandidate[] {
  const results: MeetingHubCandidate[] = [];

  for (const hub of MEETING_HUB_POOL) {
    const st = STATION_MAP[hub.stationId];
    if (!st) continue;
    const hubPoint = stationToLocationPoint(hub.stationId);
    if (!hubPoint) continue;

    // Skip if hub is identical to either origin? Allow if one person is already nearby (0-5 min)
    const routesA = findFlexibleTransitRoutes(
      personA,
      hubPoint,
      MODE_ORDER,
      "fastest",
      departureDate ?? null
    );
    if (routesA.length === 0) continue;

    const routesB = findFlexibleTransitRoutes(
      personB,
      hubPoint,
      MODE_ORDER,
      "fastest",
      departureDate ?? null
    );
    if (routesB.length === 0) continue;

    const bestA = routesA[0];
    const bestB = routesB[0];
    const maxMinutes = Math.max(bestA.totalMinutes, bestB.totalMinutes);
    const diffMinutes = Math.abs(bestA.totalMinutes - bestB.totalMinutes);
    const combinedFare = bestA.fare.finalTotal + bestB.fare.finalTotal;

    // Lower is better: balances total wait for slower person + fairness between both
    const fairnessScore =
      maxMinutes + diffMinutes * 0.7 + (bestA.totalMinutes + bestB.totalMinutes) * 0.25;

    results.push({
      stationId: st.id,
      name: st.name,
      area: st.area,
      vibe: hub.vibe,
      routeFromA: bestA,
      routeFromB: bestB,
      maxMinutes,
      diffMinutes,
      combinedFare,
      fairnessScore,
    });
  }

  return results
    .sort((a, b) => a.fairnessScore - b.fairnessScore)
    .slice(0, 4);
}
