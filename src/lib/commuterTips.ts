import { LINE_MAP } from "./transitData";
import { RouteLeg } from "./types";

export interface PlatformGuidance {
  platform: string;
  carTip?: string;
}

/**
 * Specific, high-value platform & boarding guidance for Jabodetabek's busiest/trickiest hubs.
 * 100% static local lookup (0 API, <4 KB).
 */
export function getPlatformGuidance(
  lineId: string,
  stationId: string,
  directionLabel: string
): PlatformGuidance | null {
  const dir = directionLabel.toLowerCase();

  // ===== STASIUN MANGGARAI (Sentral Hub) =====
  if (stationId === "krl-manggarai") {
    if (lineId === "krl-bogor") {
      if (dir.includes("jakarta kota")) {
        return {
          platform: "Lantai 2 (Layang) — Peron 9 atau 10",
          carTip: "Gerbong tengah dekat eskalator naik dari lantai 1.",
        };
      }
      return {
        platform: "Lantai 2 (Layang) — Peron 11 atau 12",
        carTip: "Naik eskalator/lift ke lantai 2 arah Depok & Bogor.",
      };
    }
    if (lineId === "krl-cikarang-manggarai") {
      if (dir.includes("cikarang") || dir.includes("bekasi")) {
        return {
          platform: "Lantai Dasar — Peron 8 (arah Bekasi/Cikarang)",
          carTip: "Tetap di lantai dasar, ikuti papan biru Lin Cikarang.",
        };
      }
      return {
        platform: "Lantai Dasar — Peron 6 atau 7 (arah Sudirman/Tanah Abang)",
        carTip: "Gerbong 3–6 paling dekat akses pindah ke eskalator utama.",
      };
    }
    if (lineId === "ka-bandara-soetta") {
      return {
        platform: "Lantai Dasar — Peron 9 (Pintu Barat khusus KA Bandara)",
        carTip: "Tap tiket/QRIS di gate khusus KA Bandara sebelum masuk peron.",
      };
    }
    if (lineId === "lrtjkt-1") {
      return {
        platform: "Stasiun LRTJ Manggarai — via Jembatan Penghubung Sisi Timur",
        carTip: "Ikuti petunjuk oranye LRT Jakarta arah Velodrome / Kelapa Gading.",
      };
    }
  }

  // ===== STASIUN TANAH ABANG =====
  if (stationId === "krl-tanah-abang") {
    if (lineId === "krl-rangkasbitung") {
      return {
        platform: "Peron 5 atau 6 (Sisi Selatan — Lin Rangkasbitung)",
        carTip: "Naik JPO ke jalur 5–6; gerbong depan/tengah lebih cepat keluar di Serpong/BSD.",
      };
    }
    if (lineId === "krl-cikarang-manggarai") {
      if (dir.includes("kampung bandan") || dir.includes("duri")) {
        return {
          platform: "Peron 2 (arah Duri & Kampung Bandan)",
        };
      }
      return {
        platform: "Peron 3 (arah Sudirman, Manggarai & Bekasi)",
        carTip: "Awas jangan salah masuk peron 5–6 (Lin Rangkasbitung).",
      };
    }
  }

  // ===== STASIUN DURI =====
  if (stationId === "krl-duri") {
    if (lineId === "krl-tangerang") {
      return {
        platform: "Peron 5 (khusus Lin Tangerang)",
        carTip: "Gunakan eskalator/tangga jembatan layang di sisi utara peron.",
      };
    }
    if (lineId === "krl-cikarang-manggarai") {
      return {
        platform:
          dir.includes("kampung bandan")
            ? "Peron 1–2 (arah Kampung Bandan)"
            : "Peron 3–4 (arah Tanah Abang & Manggarai)",
      };
    }
    if (lineId === "ka-bandara-soetta") {
      return {
        platform: "Peron Khusus KA Bandara (Sisi Barat Stasiun Duri)",
      };
    }
  }

  // ===== STASIUN KAMPUNG BANDAN =====
  if (stationId === "krl-kampung-bandan") {
    if (lineId === "krl-priok") {
      return {
        platform: "Peron Bawah / Datar (Lin Tanjung Priok)",
        carTip: "Turun ke jalur bawah jika baru tiba dari Lin Cikarang.",
      };
    }
    if (lineId.startsWith("krl-cikarang")) {
      return {
        platform: "Peron Atas / Layang (Lin Cikarang Loop)",
      };
    }
  }

  // ===== STASIUN JATINEGARA =====
  if (stationId === "krl-jatinegara") {
    if (lineId === "krl-cikarang-senen") {
      return {
        platform: "Peron 4–5 (cabang via Pasar Senen)",
        carTip: "Pastikan papan tujuan bertuliskan via Pasar Senen / Kampung Bandan.",
      };
    }
    if (lineId === "krl-cikarang-manggarai") {
      return {
        platform: "Peron 1–3 (arah Manggarai / Bekasi–Cikarang)",
      };
    }
  }

  // ===== TOD DUKUH ATAS =====
  if (stationId === "mrt-dukuh-atas") {
    return {
      platform: "Bawah Tanah Lantai B2 — MRT Jakarta",
      carTip: "Gerbong tengah (3–4) paling dekat eskalator pintu keluar Terowongan Kendal.",
    };
  }
  if (stationId === "lrtjbd-dukuh-atas") {
    return {
      platform: "Stasiun Layang LRT Jabodebek — Cek Layar Tujuan di Peron",
      carTip: "Perhatikan indikator jurusan: Harjamukti (Cibubur) vs Jatimulya (Bekasi).",
    };
  }
  if (stationId === "krl-sudirman") {
    return {
      platform:
        dir.includes("cikarang") || dir.includes("bekasi")
          ? "Peron 2 (arah Manggarai & Bekasi)"
          : "Peron 1 (arah Tanah Abang & Duri)",
      carTip: "Pintu keluar barat langsung menuju Terowongan Kendal & MRT Dukuh Atas.",
    };
  }

  // ===== CAWANG / CIKOKO =====
  if (stationId === "lrtjbd-cawang") {
    return {
      platform: "Hub Percabangan LRT Jabodebek — Perhatikan Jalur Tujuan",
      carTip:
        lineId === "lrtjbd-bekasi"
          ? "Pilih kereta jurusan Jatimulya (lewat Halim Whoosh & Bekasi)."
          : "Pilih kereta jurusan Harjamukti (lewat TMII & Cibubur).",
    };
  }
  if (stationId === "krl-cawang" || stationId === "lrtjbd-cikoko") {
    return {
      platform:
        stationId === "krl-cawang"
          ? "Stasiun KRL Cawang — terhubung JPO beratap ke LRT Cikoko"
          : "Stasiun LRT Cikoko — terhubung JPO langsung ke KRL Cawang",
    };
  }

  // ===== CSW / ASEAN =====
  if (stationId === "mrt-asean") {
    return {
      platform: "Stasiun Layang MRT ASEAN — Terhubung Gedung Cakram CSW",
      carTip: "Gunakan eskalator/lift langsung ke Lantai 5 untuk Transjakarta Koridor 13.",
    };
  }

  // ===== CITAYAM (CABANG BOGOR vs NAMBO) =====
  if (stationId === "krl-citayam") {
    return {
      platform:
        lineId === "krl-nambo"
          ? "Peron Cabang Nambo — pastikan tujuan akhir Nambo"
          : "Peron Utama Lin Bogor — pastikan tujuan akhir Bogor / Jakarta Kota",
    };
  }

  return null;
}

export interface LastServiceAlert {
  severity: "warning" | "urgent" | "closed";
  text: string;
  lastDeparture: string;
  minutesLeft: number;
}

function parseClockToMin(clock: string): number {
  const m = clock.match(/(\d{1,2}):(\d{2})/);
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Returns a countdown alert when departing within 2 hours of the line's last train/bus,
 * helping commuters avoid getting stranded late at night.
 */
export function getLastServiceAlert(
  lineId: string,
  departureDate: Date | null
): LastServiceAlert | null {
  if (!departureDate) return null;
  const line = LINE_MAP[lineId];
  if (!line) return null;
  if (line.operatingHours.toLowerCase().includes("24 jam")) return null;

  const nowMin = departureDate.getHours() * 60 + departureDate.getMinutes();
  const lastMin = parseClockToMin(line.lastDeparture);
  if (lastMin === 0) return null;

  const diff = lastMin - nowMin;
  if (diff > 120 || nowMin < 18 * 60) return null;

  if (diff <= 0) {
    return {
      severity: "closed",
      text: `Layanan berakhir pukul ${line.lastDeparture} WIB — pertimbangkan rute AMARI 24 jam.`,
      lastDeparture: line.lastDeparture,
      minutesLeft: 0,
    };
  }

  if (diff <= 45) {
    return {
      severity: "urgent",
      text: `Keberangkatan terakhir ±${diff} mnt lagi (${line.lastDeparture} WIB) — segera menuju peron.`,
      lastDeparture: line.lastDeparture,
      minutesLeft: diff,
    };
  }

  return {
    severity: "warning",
    text: `Jadwal terakhir pukul ${line.lastDeparture} WIB (±${diff} mnt lagi).`,
    lastDeparture: line.lastDeparture,
    minutesLeft: diff,
  };
}

export interface RouteLateNightGuard {
  severity: "closed" | "urgent" | "warning" | "amari_safe";
  title: string;
  detail: string;
  affectedLineName?: string;
  lastDeparture?: string;
  canSuggestAmari: boolean;
}

/**
 * Evaluates cumulative boarding times of EVERY ride leg on a route against
 * each corridor's first/last departure schedule to protect late-night commuters
 * and concert-goers from missing their last train/bus.
 */
export function evaluateRouteLateNightGuard(
  legs: RouteLeg[],
  departureDate: Date | null
): RouteLateNightGuard | null {
  if (!departureDate) return null;

  const startMinOfDay =
    departureDate.getHours() * 60 + departureDate.getMinutes();
  const isNightWindow = startMinOfDay >= 20 * 60 + 30 || startMinOfDay < 4 * 60 + 30;
  if (!isNightWindow) return null;

  let cursorMin = 0;
  let worstClosed: { lineName: string; lastDeparture: string; boardClock: string } | null = null;
  let worstUrgent: { lineName: string; lastDeparture: string; minutesLeft: number } | null = null;
  let worstWarning: { lineName: string; lastDeparture: string; minutesLeft: number } | null = null;
  let rideCount = 0;
  let amariCount = 0;

  for (const leg of legs) {
    if (leg.type === "access") {
      cursorMin += leg.minutes;
      continue;
    }
    if (leg.type === "transfer") {
      cursorMin += leg.walkMinutes;
      continue;
    }
    if (leg.type === "waypoint") {
      continue;
    }

    rideCount += 1;
    const boardMinRaw = startMinOfDay + cursorMin + leg.waitMinutes;
    cursorMin += leg.waitMinutes + leg.rideMinutes;

    const line = LINE_MAP[leg.lineId];
    if (!line) continue;

    if (line.operatingHours.toLowerCase().includes("24 jam")) {
      amariCount += 1;
      continue;
    }

    const firstMin = parseClockToMin(line.firstDeparture);
    const lastMin = parseClockToMin(line.lastDeparture);
    if (lastMin === 0) continue;

    // Normalize after-midnight boarding (00:00-04:29 -> 1440..1709) when comparing to evening lastDeparture
    const normalizedBoard =
      boardMinRaw < 4 * 60 + 30 ? boardMinRaw + 1440 : boardMinRaw;
    const normalizedLast = lastMin < 4 * 60 + 30 ? lastMin + 1440 : lastMin;

    const diff = normalizedLast - normalizedBoard;
    const boardH = Math.floor((boardMinRaw % 1440) / 60);
    const boardM = boardMinRaw % 60;
    const boardClock = `${String(boardH).padStart(2, "0")}:${String(boardM).padStart(2, "0")}`;

    if (diff <= 0 || (boardMinRaw < firstMin && startMinOfDay < firstMin)) {
      if (!worstClosed) {
        worstClosed = {
          lineName: line.name,
          lastDeparture: line.lastDeparture,
          boardClock,
        };
      }
    } else if (diff <= 45) {
      if (!worstUrgent || diff < worstUrgent.minutesLeft) {
        worstUrgent = {
          lineName: line.name,
          lastDeparture: line.lastDeparture,
          minutesLeft: diff,
        };
      }
    } else if (diff <= 90) {
      if (!worstWarning || diff < worstWarning.minutesLeft) {
        worstWarning = {
          lineName: line.name,
          lastDeparture: line.lastDeparture,
          minutesLeft: diff,
        };
      }
    }
  }

  if (worstClosed) {
    return {
      severity: "closed",
      title: "Melewati jadwal kereta/bus terakhir",
      detail: `Estimasi naik ${worstClosed.lineName} pukul ${worstClosed.boardClock} WIB, sedangkan keberangkatan terakhir sekitar ${worstClosed.lastDeparture} WIB. Disarankan beralih ke bus malam AMARI 24 Jam.`,
      affectedLineName: worstClosed.lineName,
      lastDeparture: worstClosed.lastDeparture,
      canSuggestAmari: true,
    };
  }

  if (worstUrgent) {
    return {
      severity: "urgent",
      title: `Mepet jadwal terakhir (±${worstUrgent.minutesLeft} mnt lagi)`,
      detail: `${worstUrgent.lineName} berakhir sekitar ${worstUrgent.lastDeparture} WIB. Segera menuju peron atau siapkan opsi cadangan bus AMARI 24 Jam.`,
      affectedLineName: worstUrgent.lineName,
      lastDeparture: worstUrgent.lastDeparture,
      canSuggestAmari: true,
    };
  }

  if (worstWarning) {
    return {
      severity: "warning",
      title: `Perjalanan malam · terakhir ${worstWarning.lastDeparture} WIB`,
      detail: `Pastikan tidak tertinggal ${worstWarning.lineName} (sisa ±${worstWarning.minutesLeft} mnt sebelum jadwal terakhir).`,
      affectedLineName: worstWarning.lineName,
      lastDeparture: worstWarning.lastDeparture,
      canSuggestAmari: true,
    };
  }

  if (rideCount > 0 && amariCount === rideCount && (startMinOfDay >= 22 * 60 || startMinOfDay < 5 * 60)) {
    return {
      severity: "amari_safe",
      title: "Aman pulang malam (AMARI 24 Jam)",
      detail: "Seluruh koridor pada rute ini beroperasi 24 jam penuh (interval malam ±15–30 mnt).",
      canSuggestAmari: false,
    };
  }

  return null;
}
