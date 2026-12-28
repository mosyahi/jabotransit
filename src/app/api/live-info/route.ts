import { NextResponse } from "next/server";
import { getSpecialFareBannerEvent } from "@/lib/specialFareEvents";
import { isDki2027FareActive } from "@/lib/farePolicy";
import { STATIONS } from "@/lib/transitData";
import {
  LiveFloodPoint,
  LiveStatusPayload,
  LiveUpdateItem,
  LiveWeatherCity,
} from "@/lib/types";

const CITIES = [
  { city: "Jakarta Pusat", area: "Monas · Sudirman · Thamrin", lat: -6.1862, lng: 106.8294 },
  { city: "Jakarta Utara", area: "Tj. Priok · Kelapa Gading · PIK", lat: -6.1384, lng: 106.8639 },
  { city: "Jakarta Barat", area: "Grogol · Puri · Kalideres", lat: -6.1674, lng: 106.7637 },
  { city: "Jakarta Selatan", area: "Blok M · Kemang · TB Simatupang", lat: -6.2615, lng: 106.8106 },
  { city: "Jakarta Timur", area: "Cawang · Jatinegara · Pulo Gebang", lat: -6.225, lng: 106.9004 },
  { city: "Tangerang Kota", area: "Poris · Tanah Tinggi · Cikokol", lat: -6.1783, lng: 106.6319 },
  { city: "Tangerang Selatan", area: "BSD · Serpong · Bintaro · Ciputat", lat: -6.3018, lng: 106.665 },
  { city: "Bandara Soetta", area: "Terminal 1/2/3 · Cengkareng", lat: -6.1256, lng: 106.6559 },
  { city: "Depok", area: "Margonda · UI · Citayam", lat: -6.4025, lng: 106.7942 },
  { city: "Bogor", area: "Stasiun Bogor · Pajajaran", lat: -6.5971, lng: 106.806 },
  { city: "Bekasi Kota", area: "Summarecon · St. Bekasi · Kalimalang", lat: -6.2383, lng: 106.9756 },
  { city: "Cikarang", area: "Jababeka · St. Cikarang · Meikarta", lat: -6.2611, lng: 107.1526 },
  { city: "Karawang", area: "St. Karawang · Lin Walahar", lat: -6.3055, lng: 107.3005 },
  { city: "Rangkasbitung", area: "Lebak · Lin Rangkas–Merak", lat: -6.3596, lng: 106.2504 },
];

/**
 * Calibrates Open-Meteo WMO code against actual measured rain/precipitation & cloud cover
 * so bright sunny tropical midday clouds (with < 0.35mm model trace) NEVER falsely show "Hujan"!
 */
function normalizeTropicalWeather(
  rawCode: number,
  precipMm: number,
  rainMm: number,
  showersMm: number,
  cloudPct: number
): { code: number; label: string; isRain: boolean } {
  const actualLiquid = Math.max(precipMm, rainMm + showersMm);

  // Tropical Jakarta calibration: Open-Meteo global models often smear 0.1–0.8mm convective trace
  // across sunny coastal cells. Require >= 0.8mm (or >= 0.4mm under heavy >= 85% overcast) for active rain!
  if (rawCode >= 51 && (actualLiquid < 0.4 || (actualLiquid < 0.8 && cloudPct < 85))) {
    if (cloudPct < 35) return { code: 1, label: "Cerah", isRain: false };
    if (cloudPct < 70) return { code: 2, label: "Cerah Berawan", isRain: false };
    return { code: 3, label: "Berawan", isRain: false };
  }

  if (rawCode === 0) return { code: 0, label: "Cerah", isRain: false };
  if (rawCode === 1 || rawCode === 2) return { code: rawCode, label: "Cerah Berawan", isRain: false };
  if (rawCode === 3) return { code: 3, label: "Berawan", isRain: false };
  if (rawCode === 45 || rawCode === 48) return { code: rawCode, label: "Berkabut", isRain: false };
  if (rawCode >= 95 && actualLiquid >= 1.5) return { code: 95, label: "Hujan Petir", isRain: true };
  if (rawCode >= 95) return { code: 61, label: "Hujan Ringan", isRain: true };
  if (rawCode >= 80 && rawCode <= 82) return { code: rawCode, label: "Hujan Lokal", isRain: true };
  if (rawCode >= 61 && rawCode <= 67) return { code: rawCode, label: "Hujan", isRain: true };
  if (rawCode >= 51 && rawCode <= 57) return { code: rawCode, label: "Gerimis", isRain: true };
  return { code: 2, label: "Berawan", isRain: false };
}

function getWibContext(): {
  wibTime: string;
  wibHour: number;
  servicePeriod: LiveStatusPayload["servicePeriod"];
  servicePeriodLabel: string;
  servicePeriodDetail: string;
  crowdLevel: "rendah" | "sedang" | "padat";
  activeTariffHint: string;
  isTjMorningPromo: boolean;
} {
  const now = new Date();
  const wibFormatter = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = wibFormatter.formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 12);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const wibTime = `${String(hour).padStart(2, "0")}:${String(minute).padStart(
    2,
    "0"
  )} WIB`;

  const is2027 = isDki2027FareActive(now);

  if (!is2027 && hour >= 5 && hour < 7) {
    return {
      wibTime,
      wibHour: hour,
      servicePeriod: "pagi_promo",
      servicePeriodLabel: "Tarif Pagi Transjakarta Rp 2.000",
      servicePeriodDetail:
        "Berlaku pukul 05:00–07:00 WIB (s.d. 1 Jan 2027) untuk Transjakarta BRT & Transjabodetabek. Mulai 2 Jan 2027 berlaku tarif integrasi Pergub DKI 31/2026.",
      crowdLevel: "sedang",
      activeTariffHint: "Promo TJ Rp 2.000 · LRT JBD Peak Rp 5–20rb",
      isTjMorningPromo: true,
    };
  }
  if (hour >= 7 && hour < 9) {
    return {
      wibTime,
      wibHour: hour,
      servicePeriod: "sibuk_pagi",
      servicePeriodLabel: "Jam Sibuk Pagi",
      servicePeriodDetail:
        "Interval MRT (5 mnt), KRL (5–7 mnt), dan LRT Jabodebek (6–8 mnt) dipercepat. Hub Manggarai, Tanah Abang, dan Dukuh Atas padat.",
      crowdLevel: "padat",
      activeTariffHint: is2027
        ? "Peak Hour · TJ maks Rp 5rb/3j · Integrasi maks Rp 10rb"
        : "Peak Hour · LRT JBD maks Rp 20rb · JakLingko maks Rp 10rb",
      isTjMorningPromo: false,
    };
  }
  if (hour >= 17 && hour < 20) {
    return {
      wibTime,
      wibHour: hour,
      servicePeriod: "sibuk_sore",
      servicePeriodLabel: "Jam Sibuk Sore",
      servicePeriodDetail:
        "Arus pulang kerja tinggi dari Sudirman, Kuningan, dan SCBD menuju Bogor, Bekasi, Serpong, dan Cibubur.",
      crowdLevel: "padat",
      activeTariffHint: is2027
        ? "Peak Hour · TJ maks Rp 5rb/3j · Integrasi maks Rp 10rb"
        : "Peak Hour · LRT JBD maks Rp 20rb · JakLingko maks Rp 10rb",
      isTjMorningPromo: false,
    };
  }
  if (hour >= 22 || hour < 5) {
    return {
      wibTime,
      wibHour: hour,
      servicePeriod: "malam_amari",
      servicePeriodLabel: "Layanan Malam (AMARI 24 Jam)",
      servicePeriodDetail:
        "Koridor utama Transjakarta (1, 2, 3, 5, 7, 8, 9, 10) beroperasi 24 jam. MRT beroperasi hingga 24:00 WIB dan KRL hingga ±23:55 WIB.",
      crowdLevel: "rendah",
      activeTariffHint: is2027
        ? "AMARI maks Rp 5.000/3 jam · Periksa jam kereta terakhir"
        : "AMARI Rp 3.500 (24 Jam) · Periksa jam kereta terakhir",
      isTjMorningPromo: false,
    };
  }
  return {
    wibTime,
    wibHour: hour,
    servicePeriod: "normal",
    servicePeriodLabel: "Operasional Normal",
    servicePeriodDetail: is2027
      ? "Seluruh 8 moda beroperasi normal. Tarif Pergub DKI 31/2026 aktif: TJ maks Rp 5rb/3 jam, Mikrotrans Rp 2rb, integrasi antarmoda maks Rp 10rb."
      : "Seluruh 8 moda beroperasi normal dan lengang. Tarif LRT Jabodebek di luar jam sibuk dibatasi maksimal Rp 10.000.",
    crowdLevel: "rendah",
    activeTariffHint: is2027
      ? "TJ maks Rp 5rb/3j · Mikrotrans Rp 2rb · Integrasi maks Rp 10rb"
      : "Off-Peak · LRT JBD maks Rp 10rb · JakLingko maks Rp 10rb",
    isTjMorningPromo: false,
  };
}

const LATEST_2026_UPDATES: LiveUpdateItem[] = [
  {
    id: "tarif-baru-2027",
    category: "tarif",
    title: "Penyesuaian Tarif Jabodetabek 1–2 Januari 2027 (Pergub DKI 31/2026)",
    summary:
      "Mulai 2 Jan 2027: Transjakarta BRT/Non-BRT maks Rp 5.000/3 jam, Mikrotrans Rp 2.000/3 jam (gabung TJ total Rp 5.000), Transjabodetabek & integrasi antarmoda DKI maks Rp 10.000/3 jam (Rp 2.500 + Rp 250/km). BisKita Trans Depok Rp 6.000 (umum) / Rp 4.000 (khusus) mulai 1 Jan 2027. Tarif dasar MRT, LRT Jakarta & KRL tetap. 21 golongan masyarakat gratis + opsi langganan Rp 200rb–400rb/bulan. Promo Tahun Baru Rp 1 (31 Des 2026 – 1 Jan 2027) mencakup KRL & LRT Jabodebek!",
    dateLabel: "Efektif 1–2 Jan 2027",
    affectedModes: [
      "transjakarta",
      "transjabodetabek",
      "jaklingko",
      "mrt",
      "lrt_jakarta",
      "krl",
      "lrt_jabodebek",
    ],
    focusStationId: "mrt-dukuh-atas",
  },
  {
    id: "krl-merak-walahar",
    category: "baru",
    title: "Commuter Line Merak (LM) & Walahar (LW) Tersedia di Peta",
    summary:
      "Lanjutan dari Stasiun Rangkasbitung hingga Serang–Cilegon–Merak (Rp 3.000) serta Cikarang–Karawang–Purwakarta (Rp 4.000). Wajib pesan tiket lewat aplikasi Access by KAI.",
    dateLabel: "Baru · v3.1",
    affectedModes: ["krl"],
    focusStationId: "krl-merak",
  },
  {
    id: "tj-b25-kab-rawabuaya",
    category: "baru",
    title: "Transjabodetabek B25 Becakayu & Stasiun KA Bandara Rawa Buaya",
    summary:
      "Koridor ekspres B25 Bekasi–Dukuh Atas via Tol Becakayu (Rp 3.500) dan pemberhentian baru KA Bandara Soetta di Stasiun Rawa Buaya telah masuk jaringan utama.",
    dateLabel: "Baru · 2026",
    affectedModes: ["transjabodetabek", "ka_bandara"],
    focusStationId: "krl-rawa-buaya",
  },
  {
    id: "lrtj-1b-manggarai",
    category: "baru",
    title: "LRT Jakarta Fase 1B (Kelapa Gading – Manggarai) Beroperasi Penuh",
    summary:
      "5 stasiun baru (Rawamangun, Pramuka, Kayu Manis, Matraman, dan Manggarai) melayani penumpang. Total 11 stasiun ditempuh ±28 menit dengan tarif flat Rp 5.000.",
    dateLabel: "Update Sep 2026",
    affectedModes: ["lrt_jakarta", "krl", "ka_bandara"],
    focusStationId: "krl-manggarai",
  },
  {
    id: "krl-jatake",
    category: "baru",
    title: "Stasiun KRL Jatake (TOD BSD Barat) Resmi Beroperasi",
    summary:
      "Melayani lintas KRL Rangkasbitung dengan konsep TOD 3 lantai di Pagedangan, terintegrasi langsung ke kawasan BSD City Barat.",
    dateLabel: "Update Jan 2026",
    affectedModes: ["krl"],
    focusStationId: "krl-jatake",
  },
  {
    id: "transjabodetabek-2026",
    category: "operasional",
    title: "Ekspansi Rute Transjabodetabek (PIK 2, Bogor, Sawangan, Alam Sutera)",
    summary:
      "Rute ekspres seperti T31 (PIK 2–Blok M), P11 (Bogor–Blok M), D41 (Sawangan–Lebak Bulus via Tol Desari), S61 (Alam Sutera–Blok M), dan B41 (Vida Bekasi–Cawang) aktif Rp 3.500.",
    dateLabel: "Aktif 2026",
    affectedModes: ["transjabodetabek", "transjakarta"],
    focusStationId: "tj-pik2",
  },
  {
    id: "mrt-fase-2a",
    category: "proyek",
    title: "Progres MRT Jakarta Fase 2A (Bundaran HI – Kota)",
    summary:
      "Seluruh terowongan bawah tanah HI–Kota telah tersambung. Segmen Bundaran HI–Monas/Harmoni ditargetkan beroperasi akhir 2027 dan penuh sampai Stasiun Kota akhir 2029.",
    dateLabel: "Progres 2026",
    affectedModes: ["mrt"],
    focusStationId: "mrt-bundaran-hi",
  },
];

function approxDistMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dy = (lat2 - lat1) * 111_320;
  const dx = (lng2 - lng1) * 110_600;
  return Math.round(Math.hypot(dx, dy));
}

function sanitizeFloodText(input: unknown, maxLen: number): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[<>]/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function formatCityName(raw: string): string {
  if (!raw) return "Jabodetabek";
  return raw
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

async function fetchJabodetabekFloods(): Promise<LiveFloodPoint[]> {
  try {
    const res = await fetch(
      "https://data.petabencana.id/reports?disaster=flood&timeperiod=86400&geoformat=geojson",
      {
        signal: AbortSignal.timeout(5000),
        next: { revalidate: 300 },
      }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      result?: {
        features?: Array<{
          geometry?: { type?: string; coordinates?: unknown };
          properties?: {
            pkey?: string | number;
            created_at?: string;
            title?: string | null;
            text?: string | null;
            report_data?: { flood_depth?: number | string | null };
            tags?: { city?: string | null };
          };
        }>;
      };
    };

    const features = json?.result?.features;
    if (!Array.isArray(features)) return [];

    const points: LiveFloodPoint[] = [];
    for (const f of features) {
      if (f?.geometry?.type !== "Point" || !Array.isArray(f.geometry.coordinates)) {
        continue;
      }
      const lng = Number(f.geometry.coordinates[0]);
      const lat = Number(f.geometry.coordinates[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      // Filter strictly to Jabodetabek bounding box
      if (lat < -6.72 || lat > -5.98 || lng < 106.42 || lng > 107.25) {
        continue;
      }

      const props = f.properties ?? {};
      const rawDepth = Number(props.report_data?.flood_depth ?? 0);
      const depthCm = Number.isFinite(rawDepth) && rawDepth > 0 ? Math.round(rawDepth) : null;
      const severity: LiveFloodPoint["severity"] =
        depthCm !== null && depthCm >= 70
          ? "tinggi"
          : depthCm !== null && depthCm >= 30
          ? "sedang"
          : "waspada";

      const cityRaw = sanitizeFloodText(props.tags?.city ?? "", 50);
      const city = formatCityName(cityRaw || "Jabodetabek");
      const titleRaw = sanitizeFloodText(props.title ?? "", 70);
      const area = titleRaw || city;
      const description = sanitizeFloodText(
        props.text ?? "Laporan genangan/banjir terpantau di sekitar area ini.",
        180
      );

      let nearestStationId: string | null = null;
      let nearestStationName: string | null = null;
      let bestDist = Infinity;
      for (const st of STATIONS) {
        const d = approxDistMeters(lat, lng, st.lat, st.lng);
        if (d < bestDist) {
          bestDist = d;
          nearestStationId = st.id;
          nearestStationName = st.name;
        }
      }

      const withinRange = bestDist <= 3000;
      points.push({
        id: String(props.pkey ?? `${lat.toFixed(4)}-${lng.toFixed(4)}`),
        area,
        city,
        lat,
        lng,
        depthCm,
        severity,
        description,
        createdAt:
          typeof props.created_at === "string"
            ? props.created_at
            : new Date().toISOString(),
        source: "petabencana",
        sourceLabel: "PetaBencana.id / BPBD",
        nearestStationId: withinRange ? nearestStationId : null,
        nearestStationName: withinRange ? nearestStationName : null,
        distanceToStationMeters: withinRange ? bestDist : null,
      });
    }

    const sevRank = (s: LiveFloodPoint["severity"]) =>
      s === "tinggi" ? 1 : s === "sedang" ? 2 : 3;

    points.sort((a, b) => {
      const sd = sevRank(a.severity) - sevRank(b.severity);
      if (sd !== 0) return sd;
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });

    return points.slice(0, 25);
  } catch {
    return [];
  }
}

export async function GET() {
  const wib = getWibContext();
  const weather: LiveWeatherCity[] = [];
  const floodsPromise = fetchJabodetabekFloods();

  try {
    const lats = CITIES.map((c) => c.lat).join(",");
    const lngs = CITIES.map((c) => c.lng).join(",");
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,showers,cloud_cover,weather_code,wind_speed_10m&timezone=Asia%2FJakarta`;

    const res = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const json = await res.json();
      const list = Array.isArray(json) ? json : [json];
      list.forEach((item, idx) => {
        const meta = CITIES[idx];
        if (!meta || !item?.current) return;
        const rawCode = Number(item.current.weather_code ?? 0);
        const precipMm = Number(item.current.precipitation ?? 0);
        const rainMmVal = Number(item.current.rain ?? 0);
        const showersMmVal = Number(item.current.showers ?? 0);
        const cloudPct = Math.round(Number(item.current.cloud_cover ?? 50));
        const normalized = normalizeTropicalWeather(
          rawCode,
          precipMm,
          rainMmVal,
          showersMmVal,
          cloudPct
        );
        const displayRainMm = normalized.isRain
          ? Number(Math.max(precipMm, rainMmVal + showersMmVal).toFixed(1))
          : 0;
        weather.push({
          city: meta.city,
          area: meta.area,
          lat: meta.lat,
          lng: meta.lng,
          tempC: Math.round(Number(item.current.temperature_2m ?? 29)),
          feelsLikeC: Math.round(
            Number(
              item.current.apparent_temperature ??
                item.current.temperature_2m ??
                29
            )
          ),
          humidityPct: Math.round(
            Number(item.current.relative_humidity_2m ?? 72)
          ),
          rainMm: displayRainMm,
          cloudPct,
          weatherCode: normalized.code,
          conditionLabel: normalized.label,
          isRain: normalized.isRain,
          windKmh: Math.round(Number(item.current.wind_speed_10m ?? 8)),
        });
      });
    }
  } catch {
    // Graceful fallback if offline
  }

  const floods = await floodsPromise;
  const maxDepthCm = floods.reduce<number | null>((acc, f) => {
    if (typeof f.depthCm !== "number") return acc;
    if (acc === null || f.depthCm > acc) return f.depthCm;
    return acc;
  }, null);

  const rainyCities = weather.filter((w) => w.isRain).map((w) => w.city);
  const rainWarning =
    rainyCities.length > 0
      ? `Terdeteksi hujan/gerimis di ${rainyCities.join(
          ", "
        )}. Utamakan jalur transit beratap (Terowongan Kendal, Skybridge CSW, JPM Dukuh Atas, Skywalk Kebayoran) dan siapkan payung untuk akses jalan kaki.`
      : undefined;

  const specialFareEvent = getSpecialFareBannerEvent(new Date());
  const activeTariffHint = specialFareEvent?.isActiveNow
    ? `${specialFareEvent.badge} (MRT/LRTJ/TJ) · ${wib.activeTariffHint}`
    : wib.activeTariffHint;

  const payload: LiveStatusPayload = {
    updatedAt: new Date().toISOString(),
    ...wib,
    activeTariffHint,
    specialFareEvent,
    weather,
    rainWarning,
    floods,
    floodSummary: {
      activeCount: floods.length,
      maxDepthCm,
      sourceLabel: "PetaBencana.id / BPBD",
    },
    updates: LATEST_2026_UPDATES,
  };

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control":
        weather.length > 0
          ? "public, s-maxage=60, stale-while-revalidate=300"
          : "no-store",
    },
  });
}
