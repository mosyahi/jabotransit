import { TransitMode } from "./types";

const WIB_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Returns YYYY-MM-DD evaluated strictly in Asia/Jakarta (WIB).
 */
export function getWibIsoDate(date: Date): string {
  const parts = WIB_DATE_FORMATTER.formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

/**
 * Pergub DKI Jakarta No. 31 Tahun 2026 takes effect on 2 January 2027
 * (1 January 2027 still uses the Rp 1 New Year promo tariff).
 * Returns false when date is null/omitted to keep SSR & hydration deterministic.
 */
export function isDki2027FareActive(date?: Date | null): boolean {
  if (!date) return false;
  return getWibIsoDate(date) >= "2027-01-02";
}

/**
 * BisKita Trans Depok Koridor 1 officially starts charging Rp 6.000 (Rp 4.000 concession)
 * on 1 January 2027.
 */
export function isBisKitaDepok2027FareActive(date?: Date | null): boolean {
  if (!date) return false;
  return getWibIsoDate(date) >= "2027-01-01";
}

/**
 * Distance-based integrated fare formula under Pergub DKI Jakarta No. 31/2026:
 * Rp 2.500 base + Rp 250/km, rounded to nearest Rp 500, capped at Rp 10.000 per 3 hours.
 */
export function computeDki2027DistanceFare(
  distanceKm: number,
  minFare = 2500,
  maxFare = 10000
): number {
  const safeKm = Math.max(0, Number.isFinite(distanceKm) ? distanceKm : 0);
  const raw = 2500 + safeKm * 250;
  const rounded = Math.round(raw / 500) * 500;
  return Math.min(maxFare, Math.max(minFare, rounded));
}

export interface RegionalFarePolicy {
  fare: number;
  label: string;
  note: string;
  isNonIntegrated: boolean;
}

/**
 * Returns explicit operator fare policy for non-DKI regional feeder corridors.
 * Returns null for core DKI Transjabodetabek (tjabo-*) lines.
 */
export function getRegionalLineFarePolicy(
  lineId: string,
  date?: Date | null
): RegionalFarePolicy | null {
  switch (lineId) {
    case "biskita-depok-k1": {
      const is2027 = isBisKitaDepok2027FareActive(date);
      return is2027
        ? {
            fare: 6000,
            label: "BisKita Trans Depok (Umum)",
            note: "Tarif resmi mulai 1 Jan 2027: Rp 6.000 umum (Rp 4.000 pelajar/lansia/disabilitas) · wajib e-money",
            isNonIntegrated: true,
          }
        : {
            fare: 0,
            label: "BisKita Trans Depok (Uji Coba)",
            note: "Gratis uji coba s.d. 31 Des 2026 · Mulai 1 Jan 2027 Rp 6.000 umum (Rp 4.000 khusus)",
            isNonIntegrated: true,
          };
    }
    case "biskita-bogor-k1":
      return {
        fare: 4000,
        label: "BisKita Trans Pakuan Bogor",
        note: "Tarif subsidi APBD saat ini Rp 4.000 (wacana penyesuaian Rp 5.000 di 2027)",
        isNonIntegrated: true,
      };
    case "biskita-bekasi-k1":
      return {
        fare: 4000,
        label: "BisKita Trans Bekasi Patriot",
        note: "Tarif flat operator daerah Rp 4.000 (non-integrasi DKI)",
        isNonIntegrated: true,
      };
    case "biskita-cikarang-k1":
      return {
        fare: 4500,
        label: "BisKita Trans Wibawa Mukti Cikarang",
        note: "Tarif flat operator daerah Rp 4.500 (non-integrasi DKI)",
        isNonIntegrated: true,
      };
    case "tayo-k1":
      return {
        fare: 2000,
        label: "Bus Tayo Tangerang",
        note: "Tarif flat Rp 2.000 (QRIS / e-Money)",
        isNonIntegrated: true,
      };
    case "bsd-link-1":
      return {
        fare: 0,
        label: "BSD Link Shuttle",
        note: "Gratis — shuttle resmi kawasan BSD City",
        isNonIntegrated: true,
      };
    case "damri-gambir":
      return {
        fare: 80000,
        label: "DAMRI Bandara Soetta (Gambir)",
        note: "Layanan bandara non-integrasi (DAMRI Apps / QRIS / kartu non-tunai)",
        isNonIntegrated: true,
      };
    case "damri-bekasi":
      return {
        fare: 95000,
        label: "DAMRI Bandara Soetta (Bekasi)",
        note: "Layanan bandara non-integrasi (DAMRI Apps / QRIS / kartu non-tunai)",
        isNonIntegrated: true,
      };
    default:
      return null;
  }
}

export interface Tariff2027BannerInfo {
  isActive: boolean;
  badge: string;
  title: string;
  summary: string;
  eligibleNote: string;
}

export function getTariff2027BannerInfo(
  date?: Date | null
): Tariff2027BannerInfo {
  const active = isDki2027FareActive(date);
  return {
    isActive: active,
    badge: active ? "Berlaku 2027" : "Mulai 1–2 Jan 2027",
    title: active
      ? "Tarif Integrasi DKI 2027 Aktif (Pergub 31/2026)"
      : "Penyesuaian Tarif Jabodetabek 1–2 Januari 2027",
    summary:
      "TJ BRT/Non-BRT maks Rp 5.000/3 jam · Mikrotrans Rp 2.000 (gabung TJ total Rp 5.000) · Transjabodetabek & Integrasi antarmoda DKI maks Rp 10.000/3 jam (Rp 2.500 + Rp 250/km) · BisKita Depok Rp 6.000 (1 Jan).",
    eligibleNote:
      "MRT, LRT Jakarta & KRL tarif dasar tetap. 21 golongan masyarakat tetap gratis (KJP/KJMU, lansia, disabilitas, Kartu Pekerja, pencari kerja, UMKM binaan, dll).",
  };
}

export const DKI_2027_INTEGRATED_MODES: TransitMode[] = [
  "mrt",
  "lrt_jakarta",
  "transjakarta",
  "transjabodetabek",
  "jaklingko",
];
