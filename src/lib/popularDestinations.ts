import { LocationPoint } from "./types";

export type DestinationCategory = "konser" | "wisata" | "mall" | "bandara";

export interface PopularDestination {
  id: string;
  name: string;
  shortName: string;
  category: DestinationCategory;
  area: string;
  /** Primary station/stop ID in transitData.ts for instant 1-tap routing */
  stationId: string;
  /** Exact venue coordinates for SEO & distance context */
  lat: number;
  lng: number;
  accessSummary: string;
  recommendedModes: string[];
  tips: string;
}

export const DESTINATION_CATEGORY_LABELS: Record<
  DestinationCategory | "semua",
  string
> = {
  semua: "Semua",
  konser: "Konser & Event",
  wisata: "Wisata",
  mall: "Mall & Hangout",
  bandara: "Bandara",
};

export const POPULAR_DESTINATIONS: PopularDestination[] = [
  {
    id: "gbk",
    name: "Gelora Bung Karno (GBK)",
    shortName: "GBK Senayan",
    category: "konser",
    area: "Senayan, Jakarta Pusat",
    stationId: "mrt-istora",
    lat: -6.2186,
    lng: 106.8026,
    accessSummary: "MRT Istora Mandiri (±400 m) atau Halte TJ Gelora Bung Karno (Koridor 1)",
    recommendedModes: ["MRT Jakarta", "Transjakarta Koridor 1 & 3F"],
    tips: "Saat konser besar/timnas, pintu MRT Istora Mandiri & Senayan Mastercard paling cepat tanpa macet jalan raya.",
  },
  {
    id: "ice-bsd",
    name: "ICE BSD City",
    shortName: "ICE BSD",
    category: "konser",
    area: "BSD City, Kab. Tangerang",
    stationId: "krl-cisauk",
    lat: -6.3005,
    lng: 106.6361,
    accessSummary: "Stasiun KRL Cisauk (Lin Rangkasbitung) lanjut BSD Link gratis / ojol ±10 mnt",
    recommendedModes: ["KRL Lin Rangkasbitung", "Transjabodetabek S11"],
    tips: "Turun di Stasiun Cisauk lalu keluar lewat Skybridge Intermoda BSD menuju terminal shuttle gratis BSD Link.",
  },
  {
    id: "jiexpo",
    name: "JIExpo Kemayoran",
    shortName: "JIExpo Kemayoran",
    category: "konser",
    area: "Kemayoran, Jakarta Pusat",
    stationId: "tj-kemayoran",
    lat: -6.1464,
    lng: 106.8453,
    accessSummary: "Halte TJ Landas Pacu / Kemayoran (Koridor 12 & 14) atau Stasiun KRL Rajawali / Kemayoran",
    recommendedModes: ["Transjakarta Koridor 14 & 2C", "KRL Lin Cikarang"],
    tips: "Saat event Jakarta Fair (PRJ) atau konser, Transjakarta rute khusus PRJ & Koridor 14 berhenti tepat dekat gerbang utama.",
  },
  {
    id: "jis",
    name: "Jakarta International Stadium (JIS)",
    shortName: "JIS Sunter",
    category: "konser",
    area: "Tanjung Priok, Jakarta Utara",
    stationId: "tj-jis",
    lat: -6.1256,
    lng: 106.8605,
    accessSummary: "Halte TJ JIS (Koridor 14: Senen – JIS) atau Stasiun KRL Ancol",
    recommendedModes: ["Transjakarta Koridor 14", "KRL Lin Tanjung Priok"],
    tips: "Koridor 14 dari Pasar Senen langsung mengantar hingga depan kawasan JIS tanpa perlu pindah bus.",
  },
  {
    id: "pik2",
    name: "PIK 2 / Pantai Indah Kapuk",
    shortName: "PIK 2",
    category: "wisata",
    area: "Penjaringan / Kosambi",
    stationId: "tjabo-pik2",
    lat: -6.0719,
    lng: 106.7161,
    accessSummary: "Transjabodetabek T31 langsung dari Blok M / Sudirman / Senayan menuju PIK 2",
    recommendedModes: ["Transjabodetabek T31", "Transjakarta 1A (Balai Kota – Pantai Maju)"],
    tips: "Naik T31 dari Blok M atau Dukuh Atas untuk akses langsung ke Pantai Pasir Putih & Aloha PIK 2 dengan tarif Rp 3.500.",
  },
  {
    id: "kota-tua",
    name: "Kota Tua Jakarta",
    shortName: "Kota Tua",
    category: "wisata",
    area: "Tamansari, Jakarta Barat",
    stationId: "krl-jakarta-kota",
    lat: -6.1352,
    lng: 106.8133,
    accessSummary: "Stasiun KRL Jakarta Kota atau Halte TJ Kota (Koridor 1 & 12) — tinggal jalan kaki 3 menit",
    recommendedModes: ["KRL Lin Bogor", "Transjakarta Koridor 1 & 12"],
    tips: "Keluar lewat terowongan bawah tanah Stasiun Jakarta Kota langsung tembus ke pelataran Museum Fatahillah.",
  },
  {
    id: "ancol",
    name: "Taman Impian Jaya Ancol & Dufan",
    shortName: "Ancol / Dufan",
    category: "wisata",
    area: "Pademangan, Jakarta Utara",
    stationId: "tj-ancol",
    lat: -6.1255,
    lng: 106.8335,
    accessSummary: "Halte TJ Ancol (Koridor 5: Kampung Melayu – Ancol) atau Stasiun KRL Ancol",
    recommendedModes: ["Transjakarta Koridor 5", "KRL Lin Tanjung Priok"],
    tips: "Halte TJ Koridor 5 berhenti tepat di gerbang Pintu Timur/Dufan dengan akses langsung bus Wara-Wiri gratis di dalam Ancol.",
  },
  {
    id: "ragunan",
    name: "Taman Margasatwa Ragunan",
    shortName: "Ragunan",
    category: "wisata",
    area: "Pasar Minggu, Jakarta Selatan",
    stationId: "tj-ragunan",
    lat: -6.3118,
    lng: 106.8204,
    accessSummary: "Halte TJ Ragunan (ujung Koridor 6: Galunggung/Dukuh Atas – Ragunan)",
    recommendedModes: ["Transjakarta Koridor 6", "KRL Lin Bogor (lanjut JAK dari Ps. Minggu)"],
    tips: "Koridor 6 berhenti tepat di Pintu Utara Ragunan; akhir pekan disarankan berangkat sebelum pukul 09.00 WIB.",
  },
  {
    id: "blok-m",
    name: "Blok M Square & M Bloc Space",
    shortName: "Blok M / M Bloc",
    category: "mall",
    area: "Kebayoran Baru, Jakarta Selatan",
    stationId: "mrt-blok-m",
    lat: -6.2444,
    lng: 106.7981,
    accessSummary: "Stasiun MRT Blok M BCA & Terminal Transjakarta Blok M (Koridor 1 & Hub CSW)",
    recommendedModes: ["MRT Jakarta", "Transjakarta Koridor 1 & 13"],
    tips: "Turun di MRT Blok M BCA lalu jalan kaki ±3 menit lewat Taman Literasi Martha Christina Tiahahu ke M Bloc Space.",
  },
  {
    id: "grand-indonesia",
    name: "Grand Indonesia & Bundaran HI",
    shortName: "Grand Indonesia",
    category: "mall",
    area: "Thamrin, Jakarta Pusat",
    stationId: "mrt-bundaran-hi",
    lat: -6.1951,
    lng: 106.8219,
    accessSummary: "Stasiun MRT Bundaran HI atau Halte TJ Bundaran HI Astra (Koridor 1)",
    recommendedModes: ["MRT Jakarta", "Transjakarta Koridor 1"],
    tips: "Pilih pintu keluar barat Stasiun MRT Bundaran HI untuk jalan kaki ±3 menit ke East Mall Grand Indonesia.",
  },
  {
    id: "scbd",
    name: "SCBD & Pacific Place",
    shortName: "SCBD",
    category: "mall",
    area: "Kebayoran Baru, Jakarta Selatan",
    stationId: "mrt-istora",
    lat: -6.2242,
    lng: 106.8095,
    accessSummary: "Stasiun MRT Istora Mandiri (pintu keluar SCBD/BEI) atau Halte TJ Polda Metro Jaya",
    recommendedModes: ["MRT Jakarta", "Transjakarta Koridor 1"],
    tips: "Keluar dari Pintu B MRT Istora Mandiri langsung menuju trotoar lebar arah Bursa Efek Indonesia & Pacific Place.",
  },
  {
    id: "soetta",
    name: "Bandara Soekarno-Hatta (CGK)",
    shortName: "Bandara Soetta",
    category: "bandara",
    area: "Tangerang, Banten",
    stationId: "kab-soetta",
    lat: -6.1275,
    lng: 106.6537,
    accessSummary: "KA Bandara dari Manggarai / BNI City / Duri / Batu Ceper, atau Transjakarta SH1 dari Kalideres",
    recommendedModes: ["KA Bandara Soekarno-Hatta", "Transjakarta SH1"],
    tips: "Tiba di Stasiun Bandara Soetta, lanjut naik Skytrain (Kalayang) gratis menuju Terminal 1, 2, atau 3.",
  },
];

export function destinationToLocationPoint(
  dest: PopularDestination
): LocationPoint {
  return {
    kind: "station",
    stationId: dest.stationId,
    name: dest.name,
    subtitle: dest.area,
    lat: dest.lat,
    lng: dest.lng,
  };
}
