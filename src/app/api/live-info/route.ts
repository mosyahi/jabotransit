import { NextResponse } from "next/server";
import { LiveStatusPayload, LiveUpdateItem, LiveWeatherCity } from "@/lib/types";

const CITIES = [
  { city: "Jakarta Pusat", lat: -6.1862, lng: 106.8294 },
  { city: "Jakarta Selatan", lat: -6.2615, lng: 106.8106 },
  { city: "Bogor", lat: -6.5971, lng: 106.806 },
  { city: "Depok", lat: -6.4025, lng: 106.7942 },
  { city: "Tangerang", lat: -6.1783, lng: 106.6319 },
  { city: "Bekasi", lat: -6.2383, lng: 106.9756 },
];

function decodeWmoCode(code: number): { label: string; isRain: boolean } {
  if (code === 0) return { label: "Cerah", isRain: false };
  if (code === 1 || code === 2) return { label: "Cerah Berawan", isRain: false };
  if (code === 3) return { label: "Berawan", isRain: false };
  if (code === 45 || code === 48) return { label: "Berkabut", isRain: false };
  if (code >= 51 && code <= 57) return { label: "Gerimis", isRain: true };
  if (code >= 61 && code <= 67) return { label: "Hujan", isRain: true };
  if (code >= 80 && code <= 82) return { label: "Hujan Lokal", isRain: true };
  if (code >= 95) return { label: "Hujan Petir", isRain: true };
  return { label: "Berawan", isRain: false };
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

  if (hour >= 5 && hour < 7) {
    return {
      wibTime,
      wibHour: hour,
      servicePeriod: "pagi_promo",
      servicePeriodLabel: "Tarif Pagi Transjakarta Rp 2.000",
      servicePeriodDetail:
        "Berlaku pukul 05:00–07:00 WIB untuk Transjakarta BRT & Transjabodetabek. Kepadatan KRL arah pusat mulai meningkat.",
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
      activeTariffHint: "Peak Hour · LRT JBD maks Rp 20rb · JakLingko maks Rp 10rb",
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
      activeTariffHint: "Peak Hour · LRT JBD maks Rp 20rb · JakLingko maks Rp 10rb",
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
      activeTariffHint: "AMARI Rp 3.500 (24 Jam) · Periksa jam kereta terakhir",
      isTjMorningPromo: false,
    };
  }
  return {
    wibTime,
    wibHour: hour,
    servicePeriod: "normal",
    servicePeriodLabel: "Operasional Normal",
    servicePeriodDetail:
      "Seluruh 8 moda beroperasi normal dan lengang. Tarif LRT Jabodebek di luar jam sibuk dibatasi maksimal Rp 10.000.",
    crowdLevel: "rendah",
    activeTariffHint: "Off-Peak · LRT JBD maks Rp 10rb · JakLingko maks Rp 10rb",
    isTjMorningPromo: false,
  };
}

const LATEST_2026_UPDATES: LiveUpdateItem[] = [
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

export async function GET() {
  const wib = getWibContext();
  const weather: LiveWeatherCity[] = [];

  try {
    const lats = CITIES.map((c) => c.lat).join(",");
    const lngs = CITIES.map((c) => c.lng).join(",");
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&timezone=Asia%2FJakarta`;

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
        const code = Number(item.current.weather_code ?? 0);
        const decoded = decodeWmoCode(code);
        weather.push({
          city: meta.city,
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
          rainMm: Number(Number(item.current.precipitation ?? 0).toFixed(1)),
          weatherCode: code,
          conditionLabel: decoded.label,
          isRain: decoded.isRain,
          windKmh: Math.round(Number(item.current.wind_speed_10m ?? 8)),
        });
      });
    }
  } catch {
    // Graceful fallback if offline
  }

  const rainyCities = weather.filter((w) => w.isRain).map((w) => w.city);
  const rainWarning =
    rainyCities.length > 0
      ? `Terdeteksi hujan/gerimis di ${rainyCities.join(
          ", "
        )}. Utamakan jalur transit beratap (Terowongan Kendal, Skybridge CSW, JPM Dukuh Atas, Skywalk Kebayoran) dan siapkan payung untuk akses jalan kaki.`
      : undefined;

  const payload: LiveStatusPayload = {
    updatedAt: new Date().toISOString(),
    ...wib,
    weather,
    rainWarning,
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
