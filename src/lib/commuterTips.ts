import { LINE_MAP, STATION_MAP } from "./transitData";
import { RouteLeg, RouteOption } from "./types";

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
  if (stationId === "kab-bni-city") {
    if (lineId === "ka-bandara-soetta") {
      return {
        platform: "Peron Khusus KA Bandara — Lantai Bawah BNI City",
        carTip: "Gunakan eskalator gate KA Bandara (tiket QRIS/Access by KAI/Railink).",
      };
    }
    return {
      platform:
        dir.includes("cikarang") || dir.includes("bekasi")
          ? "Peron KRL Lin Cikarang arah Sudirman, Manggarai & Bekasi"
          : "Peron KRL Lin Cikarang arah Tanah Abang & Duri",
      carTip:
        "Stasiun Karet resmi ditutup sejak 1 Sep 2026; seluruh penumpang KRL naik/turun dari Stasiun BNI City.",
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

  // ===== STASIUN JAKARTA KOTA =====
  if (stationId === "krl-jakarta-kota") {
    if (lineId === "krl-priok") {
      return {
        platform: "Peron 7 atau 8 (Sisi Utara — Lin Tanjung Priok)",
        carTip: "Ikuti papan ungu Lin Tanjung Priok menuju Kampung Bandan & Ancol.",
      };
    }
    return {
      platform: "Peron 9–12 (Lin Bogor arah Manggarai / Depok / Bogor)",
      carTip: "Pintu Selatan langsung terhubung underpass ber-AC ke Halte TJ Kota (Koridor 1 & 12).",
    };
  }

  // ===== STASIUN BEKASI =====
  if (stationId === "krl-bekasi") {
    return {
      platform:
        dir.includes("cikarang")
          ? "Peron 5–6 (arah Bekasi Timur – Cikarang)"
          : "Peron 1–4 (arah Jatinegara – Manggarai / Pasar Senen)",
      carTip: "Pintu Selatan ke Jl. Ir. H. Juanda; Pintu Utara arah Summarecon & BisKita Patriot.",
    };
  }

  // ===== STASIUN CIKARANG (TRANSIT WALAHAR) =====
  if (stationId === "krl-cikarang") {
    if (lineId === "krl-walahar") {
      return {
        platform: "Peron KA Lokal Walahar (Wajib Tap Out KRL & Boarding Tiket Access by KAI)",
        carTip: "Pesan tiket KA Lokal Walahar Rp 4.000 lewat aplikasi Access by KAI sebelum boarding.",
      };
    }
    return {
      platform: "Peron Utama KRL Lin Cikarang (arah Bekasi – Manggarai / Pasar Senen)",
      carTip: "Keluar Pintu Utama langsung menuju halte BisKita Trans Wibawa Mukti (SGC / Jababeka).",
    };
  }

  // ===== STASIUN RANGKASBITUNG (TRANSIT MERAK) =====
  if (stationId === "krl-rangkasbitung") {
    if (lineId === "krl-merak") {
      return {
        platform: "Peron KA Lokal Merak (Wajib Tap Out KRL & Boarding Tiket Access by KAI)",
        carTip: "Pesan tiket Commuter Line Merak Rp 3.000 di aplikasi Access by KAI sebelum naik.",
      };
    }
    return {
      platform: "Peron KRL Lin Rangkasbitung (arah Serpong – Tanah Abang)",
      carTip: "Gerbong 1 & terakhir (khusus wanita) berada di ujung rangkaian.",
    };
  }

  // ===== STASIUN BOGOR =====
  if (stationId === "krl-bogor") {
    return {
      platform: "Peron 1–8 (Seluruh kereta KRL dari Bogor menuju Jakarta Kota)",
      carTip: "Pintu Timur menghadap Alun-Alun Kota Bogor; Pintu Barat (Mayor Oking) dekat halte BisKita Trans Pakuan.",
    };
  }

  // ===== STASIUN KEBAYORAN (SKYWALK KEBAYORAN) =====
  if (stationId === "krl-kebayoran") {
    return {
      platform:
        dir.includes("tanah abang")
          ? "Peron 1 (arah Palmerah – Tanah Abang)"
          : "Peron 2 (arah Serpong – Rangkasbitung)",
      carTip: "Naik Skywalk Kebayoran beratap langsung menuju Halte TJ Velbak (Koridor 13) & Pasar Kebayoran Lama (Koridor 8).",
    };
  }

  // ===== STASIUN PASAR SENEN =====
  if (stationId === "krl-pasar-senen") {
    return {
      platform: "Peron KRL Lin Cikarang (hanya berhenti arah Jatinegara – Bekasi)",
      carTip: "Pintu Utama langsung mengarah ke Stasiun KA Jarak Jauh & JPO Halte TJ Senen Sentral (Koridor 2, 5, 14).",
    };
  }

  // ===== STASIUN GROGOL / HALTE GROGOL REFORMASI =====
  if (stationId === "krl-grogol" || stationId === "tj-grogol") {
    return {
      platform:
        stationId === "krl-grogol"
          ? "Peron KRL Lin Tangerang (arah Duri vs Tangerang)"
          : "Halte Sentral Grogol Reformasi / Grogol Grab (Koridor 3, 8, 9 & Mikrotrans 8K)",
      carTip: "Gunakan JPO beratap di sisi barat halte untuk berpindah ke Stasiun KRL Grogol, Citraland/Trisakti, atau Mikrotrans 8K.",
    };
  }

  // ===== MRT BLOK M BCA =====
  if (stationId === "mrt-blok-m") {
    return {
      platform: "Stasiun Layang MRT Blok M BCA — Jalur Tengah / Samping",
      carTip: "Pintu Barat langsung tersambung Blok M Plaza; turun tangga sisi timur untuk Terminal & Halte TJ Blok M (Koridor 1, P11, S61, T31).",
    };
  }

  // ===== MRT BUNDARAN HI =====
  if (stationId === "mrt-bundaran-hi") {
    return {
      platform: "Stasiun Bawah Tanah MRT Bundaran HI (Terminus Utara)",
      carTip: "Ikuti lorong akses langsung menuju Halte TJ Bundaran HI Astra (Koridor 1), Plaza Indonesia, atau Grand Indonesia.",
    };
  }

  // ===== MRT LEBAK BULUS GRAB =====
  if (stationId === "mrt-lebak-bulus") {
    return {
      platform: "Stasiun Layang MRT Lebak Bulus Grab (Terminus Selatan)",
      carTip: "Pintu Utara turun langsung ke Halte TJ Koridor 8, D21, D41, S21, dan Mikrotrans JAK-45; tersedia Park & Ride di Poins Square.",
    };
  }

  // ===== LRT HALIM (INTEGRASI WHOOSH) =====
  if (stationId === "lrtjbd-halim") {
    return {
      platform: "Stasiun Layang LRT Jabodebek Halim — Terhubung Langsung Stasiun Whoosh",
      carTip: "Ikuti jembatan penghubung beratap ke hall keberangkatan Kereta Cepat Whoosh Jakarta–Bandung & shuttle TJ 7W.",
    };
  }

  return null;
}

/**
 * Returns concise alighting / exit door tips for a destination or transfer station.
 */
export function getStationExitGuidance(stationId: string): string | null {
  const st = STATION_MAP[stationId];
  return st?.gateTips ?? null;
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

function formatMinOfDay(totalMin: number): string {
  const norm = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export interface StationDepartureWindow {
  is24h: boolean;
  firstAtStation: string;
  lastAtStation: string;
  firstMinutesOfDay: number;
  lastMinutesOfDay: number;
  offsetMinutes: number;
}

/**
 * Estimates first & last departure passing a specific boarding station on a line,
 * accounting for cumulative travel offset from the starting terminus in the travel direction.
 */
export function getStationDepartureWindow(
  lineId: string,
  fromStationId?: string,
  toStationId?: string
): StationDepartureWindow | null {
  const line = LINE_MAP[lineId];
  if (!line) return null;

  if (line.operatingHours.toLowerCase().includes("24 jam")) {
    return {
      is24h: true,
      firstAtStation: "00:00",
      lastAtStation: "24:00",
      firstMinutesOfDay: 0,
      lastMinutesOfDay: 1440,
      offsetMinutes: 0,
    };
  }

  const baseFirst = parseClockToMin(line.firstDeparture);
  const baseLast = parseClockToMin(line.lastDeparture);
  if (baseLast === 0) return null;

  let offset = 0;
  if (fromStationId && line.stops.length > 1) {
    const fromIdx = line.stops.findIndex((s) => s.stationId === fromStationId);
    const toIdx = toStationId
      ? line.stops.findIndex((s) => s.stationId === toStationId)
      : -1;

    if (fromIdx >= 0) {
      const forward = toIdx < 0 || fromIdx <= toIdx;
      if (forward) {
        for (let i = 1; i <= fromIdx; i++) {
          offset += line.stops[i].minutesFromPrev;
        }
      } else {
        for (let i = line.stops.length - 1; i > fromIdx; i--) {
          offset += line.stops[i].minutesFromPrev;
        }
      }
    }
  }

  // Cap offset conservatively so late-night terminus offsets stay realistic
  const safeOffset = Math.min(offset, 75);
  const firstMinutesOfDay = baseFirst + safeOffset;
  const lastMinutesOfDay = baseLast + safeOffset;

  return {
    is24h: false,
    firstAtStation: formatMinOfDay(firstMinutesOfDay),
    lastAtStation: formatMinOfDay(lastMinutesOfDay),
    firstMinutesOfDay,
    lastMinutesOfDay,
    offsetMinutes: safeOffset,
  };
}

const WIB_MINUTES_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function getWibMinutesOfDay(date: Date): number {
  const parts = WIB_MINUTES_FORMATTER.formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "12") % 24;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

/**
 * Returns a countdown alert when departing within 2 hours of the line's last train/bus
 * passing the actual boarding station.
 */
export function getLastServiceAlert(
  lineId: string,
  departureDate: Date | null,
  fromStationId?: string,
  toStationId?: string
): LastServiceAlert | null {
  if (!departureDate) return null;
  const win = getStationDepartureWindow(lineId, fromStationId, toStationId);
  if (!win || win.is24h) return null;

  const nowMin = getWibMinutesOfDay(departureDate);
  const normalizedNow = nowMin < 4 * 60 + 30 ? nowMin + 1440 : nowMin;
  const normalizedLast =
    win.lastMinutesOfDay < 4 * 60 + 30
      ? win.lastMinutesOfDay + 1440
      : win.lastMinutesOfDay;

  const diff = normalizedLast - normalizedNow;
  if (diff > 120 || (nowMin < 18 * 60 && nowMin >= 4 * 60 + 30)) return null;

  const stationNote = win.offsetMinutes > 0 ? " (est. lewat stasiun ini)" : "";

  if (diff <= 0) {
    return {
      severity: "closed",
      text: `Layanan berakhir ±${win.lastAtStation} WIB${stationNote} — pertimbangkan rute AMARI 24 jam.`,
      lastDeparture: win.lastAtStation,
      minutesLeft: 0,
    };
  }

  if (diff <= 45) {
    return {
      severity: "urgent",
      text: `Keberangkatan terakhir ±${diff} mnt lagi (±${win.lastAtStation} WIB${stationNote}) — segera menuju peron.`,
      lastDeparture: win.lastAtStation,
      minutesLeft: diff,
    };
  }

  return {
    severity: "warning",
    text: `Jadwal terakhir ±${win.lastAtStation} WIB${stationNote} (±${diff} mnt lagi).`,
    lastDeparture: win.lastAtStation,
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

  const startMinOfDay = getWibMinutesOfDay(departureDate);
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

    const win = getStationDepartureWindow(
      leg.lineId,
      leg.fromStationId,
      leg.toStationId
    );
    if (!win) continue;

    if (win.is24h) {
      amariCount += 1;
      continue;
    }

    // Normalize after-midnight boarding (00:00-04:29 -> 1440..1709) when comparing to evening lastDeparture
    const normalizedBoard =
      boardMinRaw < 4 * 60 + 30 ? boardMinRaw + 1440 : boardMinRaw;
    const normalizedLast =
      win.lastMinutesOfDay < 4 * 60 + 30
        ? win.lastMinutesOfDay + 1440
        : win.lastMinutesOfDay;

    const diff = normalizedLast - normalizedBoard;
    const boardClock = formatMinOfDay(boardMinRaw);

    if (
      diff <= 0 ||
      (boardMinRaw < win.firstMinutesOfDay &&
        startMinOfDay < win.firstMinutesOfDay)
    ) {
      if (!worstClosed) {
        worstClosed = {
          lineName: `${line.name} dari ${leg.fromStationName}`,
          lastDeparture: win.lastAtStation,
          boardClock,
        };
      }
    } else if (diff <= 45) {
      if (!worstUrgent || diff < worstUrgent.minutesLeft) {
        worstUrgent = {
          lineName: `${line.name} dari ${leg.fromStationName}`,
          lastDeparture: win.lastAtStation,
          minutesLeft: diff,
        };
      }
    } else if (diff <= 90) {
      if (!worstWarning || diff < worstWarning.minutesLeft) {
        worstWarning = {
          lineName: `${line.name} dari ${leg.fromStationName}`,
          lastDeparture: win.lastAtStation,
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

export interface LastTrainCountdownInfo {
  allAmari24h: boolean;
  status: "amari_24h" | "safe" | "tight" | "critical" | "closed";
  countdownText: string;
  transferMissRisk: boolean;
  legsChecked: number;
  lineCode?: string;
  lineName?: string;
  fromStationName?: string;
  lastDeparture?: string;
  estimatedBoardClock?: string;
  minutesLeft?: number;
  isTransferLeg?: boolean;
}

/**
 * Computes a concise Last Train / Bus Countdown across the given legs (using WIB).
 * Active between 20:30 WIB and 04:29 WIB. Also detects transfer miss risk on later legs.
 */
export function getRouteLastTrainCountdown(
  legs: RouteLeg[],
  referenceDate: Date | null
): LastTrainCountdownInfo | null {
  if (!referenceDate) return null;
  const startMinOfDay = getWibMinutesOfDay(referenceDate);
  const isEveningOrNight =
    startMinOfDay >= 20 * 60 + 30 || startMinOfDay < 4 * 60 + 30;
  if (!isEveningOrNight) return null;

  let cursorMin = 0;
  let rideIndex = 0;
  let amariCount = 0;
  let transferMissRisk = false;

  let tightest: {
    diff: number;
    lineCode: string;
    lineName: string;
    fromStationName: string;
    lastDeparture: string;
    estimatedBoardClock: string;
    isTransferLeg: boolean;
  } | null = null;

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

    const currentRideIdx = rideIndex++;
    const boardMinRaw = startMinOfDay + cursorMin + leg.waitMinutes;
    cursorMin += leg.waitMinutes + leg.rideMinutes;

    const line = LINE_MAP[leg.lineId];
    if (!line) continue;

    const win = getStationDepartureWindow(
      leg.lineId,
      leg.fromStationId,
      leg.toStationId
    );
    if (!win) continue;

    if (win.is24h) {
      amariCount += 1;
      continue;
    }

    const normalizedBoard =
      boardMinRaw < 4 * 60 + 30 ? boardMinRaw + 1440 : boardMinRaw;
    const normalizedLast =
      win.lastMinutesOfDay < 4 * 60 + 30
        ? win.lastMinutesOfDay + 1440
        : win.lastMinutesOfDay;

    const diff = normalizedLast - normalizedBoard;
    const isTransferLeg = currentRideIdx > 0;
    if (isTransferLeg && diff <= 35) {
      transferMissRisk = true;
    }

    if (!tightest || diff < tightest.diff) {
      tightest = {
        diff,
        lineCode: line.code,
        lineName: line.name,
        fromStationName: leg.fromStationName,
        lastDeparture: win.lastAtStation,
        estimatedBoardClock: formatMinOfDay(boardMinRaw),
        isTransferLeg,
      };
    }
  }

  if (rideIndex === 0) return null;
  if (!tightest && amariCount === rideIndex) {
    return {
      allAmari24h: true,
      status: "amari_24h",
      countdownText: "24 Jam (AMARI)",
      transferMissRisk: false,
      legsChecked: rideIndex,
    };
  }
  if (!tightest) return null;

  const clamped = Math.max(0, tightest.diff);
  const status: LastTrainCountdownInfo["status"] =
    tightest.diff <= 0
      ? "closed"
      : tightest.diff <= 30
      ? "critical"
      : tightest.diff <= 75
      ? "tight"
      : "safe";

  const countdownText =
    tightest.diff <= 0
      ? "Sudah lewat"
      : clamped >= 60
      ? `${Math.floor(clamped / 60)} jam ${clamped % 60} mnt`
      : `${clamped} mnt`;

  return {
    allAmari24h: false,
    status,
    countdownText,
    transferMissRisk,
    legsChecked: rideIndex,
    lineCode: tightest.lineCode,
    lineName: tightest.lineName,
    fromStationName: tightest.fromStationName,
    lastDeparture: tightest.lastDeparture,
    estimatedBoardClock: tightest.estimatedBoardClock,
    minutesLeft: clamped,
    isTransferLeg: tightest.isTransferLeg,
  };
}

export interface RouteAccessibilitySummary {
  isLiftFriendly: boolean;
  liftCount: number;
  checkedCount: number;
}

/**
 * Checks whether boarding, alighting, and transfer hubs along a route have
 * Lift / Eskalator facilities (helpful for wheelchairs, strollers & seniors).
 */
export function evaluateRouteAccessibility(
  route: RouteOption
): RouteAccessibilitySummary {
  const keyStationIds = new Set<string>();
  let allTransfersCovered = true;

  for (const leg of route.legs) {
    if (leg.type === "ride") {
      keyStationIds.add(leg.fromStationId);
      keyStationIds.add(leg.toStationId);
    } else if (leg.type === "transfer") {
      keyStationIds.add(leg.fromStationId);
      keyStationIds.add(leg.toStationId);
      if (!leg.covered) allTransfersCovered = false;
    }
  }

  let liftCount = 0;
  let checkedCount = 0;
  for (const id of keyStationIds) {
    const st = STATION_MAP[id];
    if (!st) continue;
    checkedCount += 1;
    if (st.facilities?.includes("Lift / Eskalator")) {
      liftCount += 1;
    }
  }

  return {
    isLiftFriendly:
      checkedCount > 0 && liftCount === checkedCount && allTransfersCovered,
    liftCount,
    checkedCount,
  };
}
