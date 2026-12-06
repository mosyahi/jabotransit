import { LINE_MAP } from "./transitData";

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
