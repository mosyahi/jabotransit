import { SpecialFareEventInfo, TransitMode } from "./types";

const WIB_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * BUMD Pemprov DKI Jakarta modes covered by Rp 1 special-event fare promos.
 * Mikrotrans (jaklingko) remains Rp 0; KRL, LRT Jabodebek & KA Bandara stay normal.
 */
export const SPECIAL_FARE_ELIGIBLE_MODES: TransitMode[] = [
  "mrt",
  "lrt_jakarta",
  "transjakarta",
  "transjabodetabek",
];

/**
 * Year-end 2026 / New Year 2027 Rp 1 promo officially expands to include KRL Commuter Line,
 * LRT Jabodebek, and Mikrotrans alongside DKI BUMD modes on 31 Dec 2026 – 1 Jan 2027.
 */
export const NEW_YEAR_2027_ELIGIBLE_MODES: TransitMode[] = [
  "krl",
  "lrt_jabodebek",
  "mrt",
  "lrt_jakarta",
  "transjakarta",
  "transjabodetabek",
  "jaklingko",
];

export interface SpecialFareRule {
  id: string;
  title: string;
  badge: string;
  detail: string;
  promoFare: number;
  dateRangeLabel: string;
  exactDates?: string[];
  annualMonthDays?: string[];
  eligibleModes?: TransitMode[];
}

export const SPECIAL_FARE_RULES: SpecialFareRule[] = [
  {
    id: "natal-rp1-2026",
    title: "Tarif Khusus Natal Rp 1 (Pemprov DKI)",
    badge: "Natal Rp 1",
    detail:
      "Berlaku Rp 1 pada 24–25 Des 2026 untuk Transjakarta, Transjabodetabek, MRT Jakarta & LRT Jakarta. KRL, LRT Jabodebek & KA Bandara berlaku tarif normal.",
    promoFare: 1,
    dateRangeLabel: "24–25 Des 2026",
    exactDates: ["2026-12-24", "2026-12-25"],
    eligibleModes: SPECIAL_FARE_ELIGIBLE_MODES,
  },
  {
    id: "tahun-baru-rp1-2027",
    title: "Tarif Khusus Tahun Baru Rp 1 (KRL, LRT, MRT & TJ)",
    badge: "Tahun Baru Rp 1",
    detail:
      "Berlaku Rp 1 pada 31 Des 2026 – 1 Jan 2027 untuk KRL Commuter Line, LRT Jabodebek, MRT Jakarta, LRT Jakarta, Transjakarta, Transjabodetabek & Mikrotrans (tidak termasuk KA Bandara, KA Lokal Merak/Walahar, & DAMRI).",
    promoFare: 1,
    dateRangeLabel: "31 Des 2026 – 1 Jan 2027",
    exactDates: ["2026-12-31", "2027-01-01"],
    eligibleModes: NEW_YEAR_2027_ELIGIBLE_MODES,
  },
  {
    id: "hut-dki-rp1",
    title: "Tarif Khusus HUT DKI Jakarta Rp 1",
    badge: "HUT DKI Rp 1",
    detail:
      "Berlaku Rp 1 untuk Transjakarta, Transjabodetabek, MRT Jakarta & LRT Jakarta. KRL, LRT Jabodebek & KA Bandara berlaku tarif normal.",
    promoFare: 1,
    dateRangeLabel: "22 Juni",
    annualMonthDays: ["06-22"],
    eligibleModes: SPECIAL_FARE_ELIGIBLE_MODES,
  },
  {
    id: "hut-ri-rp1",
    title: "Tarif Khusus HUT RI 17 Agustus Rp 1",
    badge: "HUT RI Rp 1",
    detail:
      "Berlaku Rp 1 untuk Transjakarta, Transjabodetabek, MRT Jakarta & LRT Jakarta. KRL, LRT Jabodebek & KA Bandara berlaku tarif normal.",
    promoFare: 1,
    dateRangeLabel: "17 Agustus",
    annualMonthDays: ["08-17"],
    eligibleModes: SPECIAL_FARE_ELIGIBLE_MODES,
  },
];

function getWibIsoDate(date: Date): string {
  const parts = WIB_DATE_FORMATTER.formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function toEventInfo(
  rule: SpecialFareRule,
  isActiveNow: boolean
): SpecialFareEventInfo {
  return {
    id: rule.id,
    title: rule.title,
    badge: rule.badge,
    detail: rule.detail,
    promoFare: rule.promoFare,
    dateRangeLabel: rule.dateRangeLabel,
    eligibleModes: rule.eligibleModes ?? SPECIAL_FARE_ELIGIBLE_MODES,
    isActiveNow,
  };
}

function findMatchingRuleForWibIso(wibIso: string): SpecialFareRule | null {
  const mmdd = wibIso.slice(5, 10);
  for (const rule of SPECIAL_FARE_RULES) {
    if (rule.exactDates?.includes(wibIso)) return rule;
    if (rule.annualMonthDays?.includes(mmdd)) return rule;
  }
  return null;
}

/**
 * Returns the currently active Rp 1 special fare event for the given Date (evaluated in WIB).
 * Returns `null` when `date` is omitted/null to preserve deterministic SSR/hydration.
 */
export function getActiveSpecialFareEvent(
  date?: Date | null
): SpecialFareEventInfo | null {
  if (!date) return null;
  const wibIso = getWibIsoDate(date);
  const matched = findMatchingRuleForWibIso(wibIso);
  return matched ? toEventInfo(matched, true) : null;
}

/**
 * Returns either the active special fare event today, OR an upcoming event within the
 * next `lookaheadDays` days (default 7) for informational banners in Info Live.
 */
export function getSpecialFareBannerEvent(
  date?: Date | null,
  lookaheadDays = 7
): SpecialFareEventInfo | null {
  if (!date) return null;
  const active = getActiveSpecialFareEvent(date);
  if (active) return active;

  for (let offset = 1; offset <= lookaheadDays; offset++) {
    const futureDate = new Date(date.getTime() + offset * 86_400_000);
    const futureIso = getWibIsoDate(futureDate);
    const rule = findMatchingRuleForWibIso(futureIso);
    if (rule) {
      return toEventInfo(rule, false);
    }
  }
  return null;
}

export function isModeEligibleForSpecialFare(
  mode: TransitMode,
  event: SpecialFareEventInfo | null | undefined
): boolean {
  if (!event || !event.isActiveNow) return false;
  return event.eligibleModes.includes(mode);
}
