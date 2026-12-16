import { APP_VERSION } from "./appVersion";
import { CoreRoadShapesMap, setCoreRoadShapes } from "./transitData";

let shapesPromise: Promise<CoreRoadShapesMap | null> | null = null;
const liveRoadPathCache = new Map<string, [number, number][] | null>();

/**
 * Lazy-load pre-baked real-street road shapes for all corridors (version-keyed for instant cache updates).
 */
export function loadCoreRoadShapes(): Promise<CoreRoadShapesMap | null> {
  if (!shapesPromise) {
    shapesPromise = fetch(`/data/core-road-shapes.json?v=${APP_VERSION}`)
      .then((res) => (res.ok ? (res.json() as Promise<CoreRoadShapesMap>) : null))
      .then((data) => {
        if (data && typeof data === "object") {
          setCoreRoadShapes(data);
          return data;
        }
        return null;
      })
      .catch(() => null);
  }
  return shapesPromise;
}

export function getLiveRoadPathKey(
  from: [number, number],
  to: [number, number],
  profile: "driving" | "foot"
): string {
  return `${profile}:${from[0].toFixed(4)},${from[1].toFixed(4)}->${to[0].toFixed(4)},${to[1].toFixed(4)}`;
}

export function getCachedLiveRoadPath(
  from: [number, number],
  to: [number, number],
  profile: "driving" | "foot"
): [number, number][] | null | undefined {
  return liveRoadPathCache.get(getLiveRoadPathKey(from, to, profile));
}

/**
 * Fetch real street geometry for custom door-to-door first/last-mile access legs
 * (walk or ojol/angkot), cached per rounded coordinate pair with graceful fallback.
 */
export async function fetchLiveRoadPath(
  from: [number, number],
  to: [number, number],
  profile: "driving" | "foot"
): Promise<[number, number][] | null> {
  const key = getLiveRoadPathKey(from, to, profile);
  if (liveRoadPathCache.has(key)) {
    return liveRoadPathCache.get(key) ?? null;
  }

  try {
    const url = `/api/road-path?fromLng=${from[0].toFixed(5)}&fromLat=${from[1].toFixed(
      5
    )}&toLng=${to[0].toFixed(5)}&toLat=${to[1].toFixed(5)}&profile=${profile}`;
    const res = await fetch(url);
    if (!res.ok) {
      liveRoadPathCache.set(key, null);
      return null;
    }
    const data = await res.json();
    const coords =
      Array.isArray(data.coords) && data.coords.length >= 2
        ? (data.coords as [number, number][])
        : null;
    liveRoadPathCache.set(key, coords);
    return coords;
  } catch {
    return null;
  }
}
