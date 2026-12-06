import { NextRequest, NextResponse } from "next/server";

const USER_AGENT = "JaboTransit-App/1.0 (Jabodetabek Public Transit Explorer)";
const REQUEST_TIMEOUT_MS = 7000;

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawQuery = searchParams.get("q")?.trim() ?? "";
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");

  try {
    // Reverse geocode a clicked map point or GPS coordinate
    if (latParam !== null && lngParam !== null) {
      const latNum = Number(latParam);
      const lngNum = Number(lngParam);

      // Strictly validate coordinates within Indonesia geographic bounds
      if (
        !Number.isFinite(latNum) ||
        !Number.isFinite(lngNum) ||
        latNum < -11 ||
        latNum > 6 ||
        lngNum < 95 ||
        lngNum > 141
      ) {
        return NextResponse.json(
          { error: "Koordinat berada di luar jangkauan layanan." },
          { status: 400 }
        );
      }

      const revUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        latNum.toFixed(6)
      )}&lon=${encodeURIComponent(lngNum.toFixed(6))}&zoom=17&accept-language=id`;

      const res = await fetch(revUrl, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        next: { revalidate: 3600 },
      });

      if (!res.ok) {
        return NextResponse.json({
          name: `Titik Peta (${latNum.toFixed(4)}, ${lngNum.toFixed(4)})`,
          subtitle: "Jabodetabek",
          lat: latNum,
          lng: lngNum,
        });
      }

      const data = await res.json();
      const addr = data.address || {};
      const primary =
        data.name ||
        addr.road ||
        addr.neighbourhood ||
        addr.suburb ||
        addr.village ||
        "Lokasi Terpilih";
      const areaParts = [
        addr.suburb || addr.village || addr.city_district,
        addr.city || addr.county || addr.state,
      ].filter(Boolean);

      return NextResponse.json(
        {
          name: String(primary).slice(0, 120),
          subtitle: areaParts.join(", ").slice(0, 120) || "Jabodetabek",
          lat: latNum,
          lng: lngNum,
        },
        {
          headers: {
            "Cache-Control":
              "public, s-maxage=86400, stale-while-revalidate=604800",
          },
        }
      );
    }

    // Forward geocode arbitrary address/place inside Jabodetabek
    const q = rawQuery.slice(0, 120);
    if (q.length < 2) {
      return NextResponse.json({ results: [] });
    }

    // Jabodetabek bounding box: west=106.42, north=-6.02, east=107.25, south=-6.72
    const searchUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
      q
    )}&viewbox=106.42,-6.02,107.25,-6.72&bounded=1&limit=6&addressdetails=1&accept-language=id`;

    const res = await fetch(searchUrl, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      return NextResponse.json({ results: [] });
    }

    const items = (await res.json()) as Array<{
      place_id: number;
      name?: string;
      display_name: string;
      lat: string;
      lon: string;
      address?: Record<string, string>;
    }>;

    const results = items
      .map((item) => {
        const latNum = Number(item.lat);
        const lngNum = Number(item.lon);
        if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return null;

        const addr = item.address || {};
        const parts = item.display_name.split(",").map((s) => s.trim());
        const title = item.name || parts[0] || q;
        const subtitle =
          [
            addr.road,
            addr.suburb || addr.village || addr.city_district,
            addr.city || addr.county,
          ]
            .filter((p) => p && p !== title)
            .slice(0, 2)
            .join(", ") || parts.slice(1, 3).join(", ");

        return {
          id: `osm-${item.place_id}`,
          name: String(title).slice(0, 120),
          subtitle: String(subtitle || "Jabodetabek").slice(0, 120),
          lat: latNum,
          lng: lngNum,
        };
      })
      .filter(Boolean);

    return NextResponse.json(
      { results },
      {
        headers: {
          "Cache-Control":
            results.length > 0
              ? "public, s-maxage=86400, stale-while-revalidate=604800"
              : "no-store",
        },
      }
    );
  } catch {
    return NextResponse.json({ results: [] }, { status: 200 });
  }
}
