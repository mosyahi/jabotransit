import { NextRequest, NextResponse } from "next/server";

// Jabodetabek bounding box safeguard
function isValidJabodetabekCoord(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -7.0 &&
    lat <= -5.7 &&
    lng >= 106.1 &&
    lng <= 107.5
  );
}

function perpDist(
  p: [number, number],
  a: [number, number],
  b: [number, number]
): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = Math.max(
    0,
    Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))
  );
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function simplifyRDP(
  points: [number, number][],
  eps = 0.0001
): [number, number][] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let idx = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpDist(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      idx = i;
    }
  }
  if (maxDist > eps) {
    const left = simplifyRDP(points.slice(0, idx + 1), eps);
    const right = simplifyRDP(points.slice(idx), eps);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const fromLat = Number(searchParams.get("fromLat"));
  const fromLng = Number(searchParams.get("fromLng"));
  const toLat = Number(searchParams.get("toLat"));
  const toLng = Number(searchParams.get("toLng"));
  const rawProfile = searchParams.get("profile");
  const profile = rawProfile === "foot" ? "foot" : "driving";

  if (
    !isValidJabodetabekCoord(fromLat, fromLng) ||
    !isValidJabodetabekCoord(toLat, toLng)
  ) {
    return NextResponse.json(
      { coords: null, error: "Invalid Jabodetabek coordinates" },
      { status: 400 }
    );
  }

  // Reject excessive distances (> ~40 km)
  if (Math.hypot(toLat - fromLat, toLng - fromLng) > 0.4) {
    return NextResponse.json({ coords: null }, { status: 200 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const osrmUrl = `https://router.project-osrm.org/route/v1/${profile}/${fromLng.toFixed(
      5
    )},${fromLat.toFixed(5)};${toLng.toFixed(5)},${toLat.toFixed(
      5
    )}?overview=full&geometries=geojson`;
    const res = await fetch(osrmUrl, {
      signal: controller.signal,
      headers: { "User-Agent": "JaboTransit/2026 (https://jabotransit.vercel.app)" },
      next: { revalidate: 86400 },
    });

    if (!res.ok) {
      return NextResponse.json({ coords: null });
    }

    const data = await res.json();
    const rawCoords = data?.routes?.[0]?.geometry?.coordinates;
    if (!Array.isArray(rawCoords) || rawCoords.length < 2) {
      return NextResponse.json({ coords: null });
    }

    const simplified = simplifyRDP(rawCoords as [number, number][], 0.0001).map(
      ([lng, lat]) => [
        Math.round(lng * 1e5) / 1e5,
        Math.round(lat * 1e5) / 1e5,
      ]
    );

    return NextResponse.json(
      { coords: simplified },
      {
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch {
    return NextResponse.json({ coords: null });
  } finally {
    clearTimeout(timeout);
  }
}
