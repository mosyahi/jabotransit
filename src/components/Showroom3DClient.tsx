"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bird,
  Bus,
  Eye,
  Footprints,
  Moon,
  RotateCw,
  Sun,
  TrainFront,
  Trees,
} from "lucide-react";
import {
  BirdSpecies,
  buildAuthenticJaklingkoMesh,
  buildCurvedStreetLampMesh,
  buildKaiLocalCoachMesh,
  buildKaiLocomotiveMesh,
  buildKetapangKencanaMesh,
  buildLuxuryLrtOrAirportCarMesh,
  buildLuxuryMrtCarMesh,
  buildModernHalteMesh,
  buildRailCatenaryMastMesh,
  buildRealJakartaBusMesh,
  buildRealKrlCarMesh,
  buildRealisticBirdMesh,
  buildRealisticPalmMesh,
  buildRealisticShadyTreeMesh,
  buildRealisticWalkingHumanMesh,
  CommuterPersona,
  MeshBuffers,
  MeshBuilder,
} from "@/lib/jakarta3dModels";

type ShowroomCategory = "diorama" | "rel" | "bus" | "alam";

interface ShowcaseItem {
  id: string;
  category: ShowroomCategory;
  name: string;
  subtitle: string;
  badge: string;
  badgeColor: string;
  defaultDist: number;
  defaultPitch: number;
  targetZ: number;
  notes: string;
}

const SHOWCASE_ITEMS: ShowcaseItem[] = [
  {
    id: "diorama-jakarta",
    category: "diorama",
    name: "Diorama Mini Jalan & Rel Jakarta",
    subtitle: "KRL Merah–Putih di rel asli + TJ Biru Gandeng & JakLingko + Pohon Trembesi/Palem + Manusia Berjalan + Burung",
    badge: "Preview Utuh",
    badgeColor: "#15803D",
    defaultDist: 46,
    defaultPitch: 0.52,
    targetZ: 2.3,
    notes:
      "Menampilkan pratinjau utuh rel kereta KRL kepala rata Merah–Putih + Tiang LAA di sisi kiri, jalan aspal bersih dengan Bus Transjakarta Biru + JakLingko + Tiang Lampu Lengkung di kanan, pohon Trembesi/Ketapang/Palem realistis, 6 karakter manusia berjalan kaki natural, rumah pastel beratap kontras, dan burung Merpati & Kuntul terbang tinggi.",
  },
  // ==================== KERETA & REL (7) ====================
  {
    id: "krl-merah-putih",
    category: "rel",
    name: "KRL Commuter Line — Merah–Putih (Kepala Rata)",
    subtitle: "Wajah rata khas JR 205/KCI · Merah–Putih · 4 pintu geser · Pantograf 3D",
    badge: "KRL",
    badgeColor: "#DC2626",
    defaultDist: 34,
    defaultPitch: 0.34,
    targetZ: 2.1,
    notes:
      "Sesuai realita KRL Jabodetabek: kepala depan rata vertikal dengan topeng merah tegas, pintu darurat tengah, bodi putih-perak, pita merah KCI, 4 pintu penumpang per gerbong, dan pantograf gunting 3D.",
  },
  {
    id: "mrt-luxury",
    category: "rel",
    name: "MRT Jakarta — Ratangga (Mewah ala Whoosh)",
    subtitle: "Hidung bullet aerodinamis · Putih mutiara · Topeng navy & pita aqua",
    badge: "MRT M",
    badgeColor: "#0B3B66",
    defaultDist: 35,
    defaultPitch: 0.34,
    targetZ: 2.1,
    notes:
      "Desain mewah aerodinamis bergaya kereta cepat (ala Whoosh) dengan hidung meruncing mulus, kaca kokpit menyatu, lampu LED ramping, rok bawah tertutup rapi, dan aksen biru dongker–aqua khas MRT Jakarta.",
  },
  {
    id: "lrt-jabodebek",
    category: "rel",
    name: "LRT Jabodebek — Rangkaian 3 Gerbong Mewah",
    subtitle: "3 gerbong INKA · hidung lancip modern · merah & indigo",
    badge: "LRT JBD",
    badgeColor: "#1E3A8A",
    defaultDist: 44,
    defaultPitch: 0.34,
    targetZ: 2.0,
    notes:
      "Ditampilkan sebagai rangkaian utuh 3 gerbong mewah dengan hidung aerodinamis miring, kaca gelap panorama menyatu, penutup atap ramping, dan garis merah-indigo khas LRT Jabodebek.",
  },
  {
    id: "lrt-jakarta",
    category: "rel",
    name: "LRT Jakarta — Rangkaian 2 Gerbong Mewah",
    subtitle: "2 gerbong Hyundai Rotem · putih salju & atap oranye-merah",
    badge: "LRT JKT",
    badgeColor: "#EA580C",
    defaultDist: 33,
    defaultPitch: 0.34,
    targetZ: 2.0,
    notes:
      "Rangkaian 2 gerbong mewah LRT Jakarta (Kelapa Gading – Manggarai) dengan hidung aerodinamis halus, bodi putih salju, aksen oranye-merah, dan pantograf 3D.",
  },
  {
    id: "ka-bandara",
    category: "rel",
    name: "KA Bandara Soekarno-Hatta (Railink)",
    subtitle: "2 gerbong ekspres · putih bersih + pita oranye & ungu",
    badge: "KA Bandara",
    badgeColor: "#7C3AED",
    defaultDist: 35,
    defaultPitch: 0.34,
    targetZ: 2.0,
    notes:
      "Kereta ekspres bandara dengan hidung lancip modern, warna putih mengilap, serta pita oranye dan ungu khas Railink.",
  },
  {
    id: "ka-merak",
    category: "rel",
    name: "Commuter Line Merak (LM) — Lokomotif KAI + K3",
    subtitle: "Lokomotif Diesel CC206 + Kereta Ekonomi K3 · Rangkasbitung–Merak",
    badge: "Lin Merak",
    badgeColor: "#F97316",
    defaultDist: 35,
    defaultPitch: 0.34,
    targetZ: 2.1,
    notes:
      "Kereta lokal non-listrik Rangkasbitung–Serang–Merak: ditarik Lokomotif Diesel KAI CC206 berhidung tangga dengan livery oranye–biru tua (tanpa pantograf) + gerbong K3 Ekonomi.",
  },
  {
    id: "ka-walahar",
    category: "rel",
    name: "Commuter Line Walahar (LW) — Karawang–Purwakarta",
    subtitle: "Lokomotif Diesel KAI + K3 · Cikarang–Karawang–Cikampek–Purwakarta",
    badge: "Lin Walahar",
    badgeColor: "#0F766E",
    defaultDist: 35,
    defaultPitch: 0.34,
    targetZ: 2.1,
    notes:
      "Rangkaian kereta lokal Cikarang–Karawang–Purwakarta dengan lokomotif diesel KAI (aksen oranye & toska-hijau) dan kereta penumpang K3.",
  },
  // ==================== BUS & FEEDER JABODETABEK (11) ====================
  {
    id: "tj-single-blue",
    category: "bus",
    name: "Transjakarta BRT Single (Biru Identik · 2 Pintu)",
    subtitle: "Bus 1 gerbong 12m · Biru Transjakarta + 2 pintu tinggi kanan-kiri",
    badge: "TJ Single",
    badgeColor: "#005AA7",
    defaultDist: 17,
    defaultPitch: 0.34,
    targetZ: 1.9,
    notes:
      "Bus single 12 meter ikonik Transjakarta warna Biru–Putih lengkap dengan 2 pintu ganda dek tinggi khas halte BRT, pita biru langit, LED tujuan oranye, spion, dan unit AC atap.",
  },
  {
    id: "tj-articulated-blue",
    category: "bus",
    name: "Transjakarta BRT Gandeng (2 Gerbong · 18m)",
    subtitle: "Bus 2 gerbong tersambung akordeon · 6 roda · Biru Transjakarta",
    badge: "TJ Gandeng",
    badgeColor: "#005AA7",
    defaultDist: 23,
    defaultPitch: 0.35,
    targetZ: 1.9,
    notes:
      "Bus gandeng (articulated) 18 meter khas koridor padat Transjakarta (Koridor 1, 5, 6, 9) dengan sambungan akordeon fleksibel, 3 as roda, 3 pintu tinggi, dan AC ganda.",
  },
  {
    id: "tj-ev",
    category: "bus",
    name: "Transjakarta Listrik (BYD / Zhongtong EV)",
    subtitle: "Putih–Biru–Toska · modul baterai panjang di atap",
    badge: "TJ EV",
    badgeColor: "#0F766E",
    defaultDist: 17,
    defaultPitch: 0.34,
    targetZ: 1.9,
    notes:
      "Armada bus listrik rendah emisi Transjakarta dengan 2 pintu BRT dan paket baterai memanjang rapi di atas atap.",
  },
  {
    id: "tj-orange",
    category: "bus",
    name: "Metrotrans & Transjabodetabek (Oranye)",
    subtitle: "Livery oranye–putih untuk Non-BRT & rute penyangga",
    badge: "Transjabo",
    badgeColor: "#EA580C",
    defaultDist: 17,
    defaultPitch: 0.34,
    targetZ: 1.9,
    notes:
      "Bus dek rendah Metrotrans & Transjabodetabek (B25 Becakayu, T31 PIK 2, P11 Bogor, D41 Sawangan, S61 Alam Sutera).",
  },
  {
    id: "royaltrans",
    category: "bus",
    name: "Royaltrans (Transjakarta Premium)",
    subtitle: "Bus eksekutif hitam–biru tua beraksen emas",
    badge: "Royaltrans",
    badgeColor: "#0F172A",
    defaultDist: 17,
    defaultPitch: 0.34,
    targetZ: 1.9,
    notes:
      "Layanan premium non-berdiri Transjakarta dengan bodi elegan hitam-navy gelap, garis aksen emas, dan kaca panorama gelap.",
  },
  {
    id: "wisata-doubledecker",
    category: "bus",
    name: "Bus Wisata Jakarta Explorer (2 Lantai)",
    subtitle: "Bus tingkat (Double-Decker) khas wisata Monas–Bundaran HI–PIK",
    badge: "Bus Wisata",
    badgeColor: "#DC2626",
    defaultDist: 18,
    defaultPitch: 0.36,
    targetZ: 2.3,
    notes:
      "Bus tingkat 2 lantai (double-decker) ikonik Jakarta Explorer dengan dek bawah merah-emas, pita putih-biru, dan kaca panorama luas di lantai atas.",
  },
  {
    id: "biskita",
    category: "bus",
    name: "BisKita (BK-CKR Cikarang · Bekasi · Bogor · Depok)",
    subtitle: "Bus medium hijau–putih–biru · Trans Wibawa Mukti / Patriot / Pakuan / Depok",
    badge: "BK-CKR",
    badgeColor: "#16A34A",
    defaultDist: 14,
    defaultPitch: 0.34,
    targetZ: 1.7,
    notes:
      "Armada bus sedang BTS BisKita untuk feeder daerah penyangga Jabodetabek (BK-CKR Cikarang, BK-BKS Bekasi, BK-BGR Bogor, BK-DPK Depok).",
  },
  {
    id: "tayo",
    category: "bus",
    name: "Bus Tayo (Tangerang Ayo)",
    subtitle: "Bus kota medium biru cyan & kuning khas Kota Tangerang",
    badge: "Tayo",
    badgeColor: "#0891B2",
    defaultDist: 14,
    defaultPitch: 0.34,
    targetZ: 1.7,
    notes:
      "Bus pengumpan BRT Kota Tangerang dengan warna khas biru cerah dan aksen kuning.",
  },
  {
    id: "bsd-link",
    category: "bus",
    name: "BSD Link Shuttle (Gratis Kawasan BSD)",
    subtitle: "Shuttle modern putih + aksen magenta & ungu",
    badge: "BSD Link",
    badgeColor: "#DB2777",
    defaultDist: 14.5,
    defaultPitch: 0.34,
    targetZ: 1.7,
    notes:
      "Shuttle bus gratis penghubung Stasiun Cisauk (Intermoda) – ICE BSD – AEON – The Breeze.",
  },
  {
    id: "damri",
    category: "bus",
    name: "DAMRI Bandara Soekarno-Hatta",
    subtitle: "Bus besar eksekutif putih–biru royal–kuning emas",
    badge: "DAMRI",
    badgeColor: "#1D4ED8",
    defaultDist: 17.5,
    defaultPitch: 0.34,
    targetZ: 2.0,
    notes:
      "Bus bandara dek tinggi rute Gambir, Bekasi, Bogor, dan Kampung Rambutan langsung ke Terminal 1/2/3 Bandara Soetta.",
  },
  {
    id: "jaklingko",
    category: "bus",
    name: "Mikrotrans JakLingko (Carry / GranMax AC)",
    subtitle: "Angkot AC putih–biru langit–toska · Rp 0 wajib tap kartu",
    badge: "JakLingko",
    badgeColor: "#0284C7",
    defaultDist: 9.5,
    defaultPitch: 0.34,
    targetZ: 1.3,
    notes:
      "Minibus kompak Mikrotrans JakLingko dengan hidung pendek miring, pita biru-toska khas, spion samping, dan unit AC putih di atap.",
  },
  // ==================== POHON, MANUSIA & BURUNG REALISTIS (7) ====================
  {
    id: "trees-trio",
    category: "alam",
    name: "3 Jenis Pohon Realistis Jakarta",
    subtitle: "Trembesi bercabang + Ketapang Kencana bertingkat + Palem Raja",
    badge: "Pohon Baru",
    badgeColor: "#15803D",
    defaultDist: 18,
    defaultPitch: 0.32,
    targetZ: 3.0,
    notes:
      "Dirombak total jauh lebih realistis: Pohon Trembesi/Angsana dengan akar melebar, 4 dahan kayu terlihat, & 12 klaster dedaunan bertingkat; Ketapang Kencana berpayung 3 tingkat; dan Palem Raja berpelepah hijau + 9 daun V-fold melengkung.",
  },
  {
    id: "humans-walking",
    category: "alam",
    name: "6 Karakter Manusia Berjalan Kaki Realistis",
    subtitle: "Anggota tubuh lengkap + animasi langkah kaki & ayunan tangan nyata",
    badge: "Manusia Real",
    badgeColor: "#0D9488",
    defaultDist: 8.8,
    defaultPitch: 0.28,
    targetZ: 1.0,
    notes:
      "6 variasi warga Jakarta berjalan kaki dengan kaki/lutut/sepatu, tangan mengayun, kepala/leher & aksesori berbeda: Pekerja Kantoran Pria (dasi+ransel), Wanita Berhijab (tote bag), Mahasiswa Hoodie, Jaket Ojol, Ibu Pengunjung Mall, & Pelajar.",
  },
  {
    id: "birds-trio",
    category: "alam",
    name: "3 Jenis Burung Realistis (Animasi Terbang)",
    subtitle: "Merpati Kota + Kuntul Putih (Bangau Waduk) + Burung Walet/Gereja",
    badge: "Burung Baru",
    badgeColor: "#0284C7",
    defaultDist: 8.5,
    defaultPitch: 0.28,
    targetZ: 1.4,
    notes:
      "3 spesies burung khas langit Jakarta dengan anatomi ekor kipas, leher/paruh & sayap 2-segmen melengkung yang mengepak mulus (8 fase animasi) — terbang tinggi 55–85m di peta nanti agar 0 tembus jalan/gedung.",
  },
  {
    id: "lamp-road",
    category: "alam",
    name: "Tiang Lampu Jalan Melengkung",
    subtitle: "Kurva tiang mulus multi-segmen · kepala LED hangat",
    badge: "Jalan Raya",
    badgeColor: "#475569",
    defaultDist: 13,
    defaultPitch: 0.32,
    targetZ: 3.4,
    notes: "Tiang lampu jalan melengkung elegan khusus sisi trotoar jalan raya.",
  },
  {
    id: "pole-catenary",
    category: "alam",
    name: "Tiang LAA (Listrik Aliran Atas Rel)",
    subtitle: "Khusus sisi jalur rel KRL, LRT & KA Bandara",
    badge: "Rel Kereta",
    badgeColor: "#64748B",
    defaultDist: 14,
    defaultPitch: 0.32,
    targetZ: 3.8,
    notes: "Tiang katenari baja dengan lengan kantilever & isolator keramik khusus rel kereta.",
  },
  {
    id: "shelter-brt",
    category: "alam",
    name: "Halte BRT & Kanopi Stasiun 3D",
    subtitle: "Peron tinggi · sekat kaca biru · atap kanopi modern",
    badge: "Halte 3D",
    badgeColor: "#005AA7",
    defaultDist: 23,
    defaultPitch: 0.36,
    targetZ: 2.1,
    notes: "Halte BRT modern bergaya Transjakarta dengan peron terangkat dan kanopi bersih.",
  },
];

const PERSONAS: CommuterPersona[] = [
  "kantoran-pria",
  "wanita-hijab",
  "mahasiswa",
  "ojol-santai",
  "ibu-mall",
  "pelajar",
];
const BIRD_SPECIES: BirdSpecies[] = ["merpati", "kuntul", "walet"];
const ANIM_FRAMES = 8;

const VERT_SRC = `
precision highp float;
attribute vec3 a_pos;
attribute vec3 a_norm;
attribute vec3 a_col;
uniform mat4 u_mvp;
uniform mat3 u_normMat;
varying vec3 v_col;
varying vec3 v_norm;
void main() {
  gl_Position = u_mvp * vec4(a_pos, 1.0);
  v_col = a_col;
  v_norm = normalize(u_normMat * a_norm);
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec3 v_col;
varying vec3 v_norm;
uniform float u_dark;
void main() {
  vec3 n = normalize(v_norm);
  vec3 sunDir = normalize(vec3(0.48, 0.38, 0.79));
  vec3 fillDir = normalize(vec3(-0.45, -0.35, 0.55));
  float ndotl = max(dot(n, sunDir), 0.0);
  float fill = max(dot(n, fillDir), 0.0) * 0.22;
  float ambient = u_dark > 0.5 ? 0.44 : 0.60;
  float shade = min(1.08, ambient + ndotl * 0.44 + fill);
  gl_FragColor = vec4(v_col * shade, 1.0);
}
`;

function perspectiveMat(fovRad: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function lookAtMat(ex: number, ey: number, ez: number, tx: number, ty: number, tz: number): Float32Array {
  let zx = ex - tx, zy = ey - ty, zz = ez - tz;
  const zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl; zy /= zl; zz /= zl;
  let xx = -zy;
  let xy = zx;
  const xl = Math.hypot(xx, xy) || 1;
  xx /= xl; xy /= xl;
  const yx = -zz * xy;
  const yy = zz * xx;
  const yz = zx * xy - zy * xx;
  return new Float32Array([
    xx, yx, zx, 0,
    xy, yy, zy, 0,
    0, yz, zz, 0,
    -(xx * ex + xy * ey),
    -(yx * ex + yy * ey + yz * ez),
    -(zx * ex + zy * ey + zz * ez),
    1,
  ]);
}

function mulMat4(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[0 * 4 + r] * b[c * 4 + 0] +
        a[1 * 4 + r] * b[c * 4 + 1] +
        a[2 * 4 + r] * b[c * 4 + 2] +
        a[3 * 4 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

function translateRotZMat(tx: number, ty: number, tz: number, yawRad: number, scale = 1): Float32Array {
  const c = Math.cos(yawRad) * scale;
  const s = Math.sin(yawRad) * scale;
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, scale, 0, tx, ty, tz, 1]);
}

function buildDioramaGroundMesh(): MeshBuilder {
  const b = new MeshBuilder();
  b.addBox(0, 0, -0.32, 48, 56, 0.6, "#F4F2EB");

  // Left: Real Railway Ballast + Sleepers + Twin Steel Rails (x = -9.5)
  b.addBox(-9.5, 0, 0.01, 6.2, 54, 0.08, "#D6D3D1");
  for (let y = -25.5; y <= 25.5; y += 1.25) {
    b.addBox(-9.5, y, 0.06, 4.4, 0.34, 0.08, "#78716C");
  }
  b.addBox(-10.9, 0, 0.13, 0.18, 54, 0.1, "#94A3B8");
  b.addBox(-8.1, 0, 0.13, 0.18, 54, 0.1, "#94A3B8");

  // Center Green Park Median (x = -2.0)
  b.addBox(-2.0, 0, 0.04, 7.0, 54, 0.12, "#CDECA8");

  // Right: Clean Paved Asphalt Road (x = +7.5) with curbs & sleek busway lane
  b.addBox(7.5, 0, 0.02, 10.6, 54, 0.06, "#D3D8DF");
  b.addBox(2.0, 0, 0.05, 0.45, 54, 0.1, "#FFFFFF");
  b.addBox(13.0, 0, 0.05, 0.45, 54, 0.1, "#FFFFFF");
  b.addBox(5.5, 0, 0.06, 0.85, 54, 0.02, "#005AA7");
  for (let y = -22; y <= 22; y += 5) {
    b.addBox(5.5, y, 0.08, 0.36, 0.55, 0.02, "#FFFFFF");
  }
  for (let y = -23; y <= 23; y += 4.2) {
    b.addBox(8.2, y, 0.06, 0.18, 1.8, 0.02, "#FFFFFF");
  }

  // Sidewalk + Pastel-Roofed Jakarta Houses
  b.addBox(18.5, 0, 0.04, 10.4, 54, 0.1, "#F8F7F2");
  const houses = [
    { x: 19.0, y: -16, sx: 6.8, sy: 9.2, h: 6.2, roof: "#F28B72" },
    { x: 19.2, y: -4.0, sx: 6.4, sy: 8.5, h: 5.4, roof: "#98D8AA" },
    { x: 18.8, y: 7.5, sx: 7.0, sy: 8.8, h: 7.6, roof: "#C7CEEA" },
    { x: 19.2, y: 18.5, sx: 6.2, sy: 7.8, h: 5.8, roof: "#FBE0A6" },
    { x: -19.0, y: -12.5, sx: 6.8, sy: 10.5, h: 6.8, roof: "#F7B787" },
    { x: -19.2, y: 3.0, sx: 6.4, sy: 11.0, h: 8.2, roof: "#98D8AA" },
    { x: -18.8, y: 17.0, sx: 7.0, sy: 9.2, h: 5.6, roof: "#F28B72" },
  ];
  for (const hs of houses) {
    b.addBox(hs.x, hs.y, hs.h / 2, hs.sx, hs.sy, hs.h, "#F3F1EA");
    b.addBox(hs.x, hs.y, hs.h + 0.25, hs.sx + 0.16, hs.sy + 0.16, 0.5, hs.roof);
  }
  return b;
}

function buildPedestalMesh(radius: number): MeshBuilder {
  const b = new MeshBuilder();
  b.addCylinderZ(0, 0, -0.35, 0, radius, radius * 0.96, "#E5E7EB", 32, true, true);
  b.addGroundDisc(0, 0, 0.01, radius * 0.92, "#F8FAFC", 32);
  return b;
}

export default function Showroom3DClient() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [category, setCategory] = useState<ShowroomCategory>("diorama");
  const [selectedId, setSelectedId] = useState<string>("diorama-jakarta");
  const [autoSpin, setAutoSpin] = useState<boolean>(true);
  const [nightMode, setNightMode] = useState<boolean>(false);

  const selectedItem = SHOWCASE_ITEMS.find((it) => it.id === selectedId) ?? SHOWCASE_ITEMS[0];

  const camRef = useRef({
    yaw: 0.44,
    pitch: selectedItem.defaultPitch,
    dist: selectedItem.defaultDist,
    targetZ: selectedItem.targetZ,
  });
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;
  const nightModeRef = useRef(nightMode);
  nightModeRef.current = nightMode;

  useEffect(() => {
    camRef.current.dist = selectedItem.defaultDist;
    camRef.current.pitch = selectedItem.defaultPitch;
    camRef.current.targetZ = selectedItem.targetZ;
    camRef.current.yaw = selectedItem.id === "diorama-jakarta" ? 0.44 : 0.72;
  }, [selectedItem]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: true, alpha: false });
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const aPos = gl.getAttribLocation(prog, "a_pos");
    const aNorm = gl.getAttribLocation(prog, "a_norm");
    const aCol = gl.getAttribLocation(prog, "a_col");
    const uMvp = gl.getUniformLocation(prog, "u_mvp");
    const uNormMat = gl.getUniformLocation(prog, "u_normMat");
    const uDark = gl.getUniformLocation(prog, "u_dark");

    const bank = new Map<string, MeshBuffers>();
    bank.set("diorama-ground", buildDioramaGroundMesh().upload(gl));
    bank.set("pedestal-xl", buildPedestalMesh(24).upload(gl));
    bank.set("pedestal-lg", buildPedestalMesh(19).upload(gl));
    bank.set("pedestal-md", buildPedestalMesh(11).upload(gl));
    bank.set("pedestal-sm", buildPedestalMesh(5.5).upload(gl));

    // Authentic Real-Jakarta Rail Models
    bank.set("krl-lead", buildRealKrlCarMesh("lead", "merah-putih", false).upload(gl));
    bank.set("krl-panto", buildRealKrlCarMesh("panto", "merah-putih", true).upload(gl));
    bank.set("mrt-lead", buildLuxuryMrtCarMesh("lead").upload(gl));
    bank.set("mrt-mid", buildLuxuryMrtCarMesh("mid").upload(gl));
    bank.set("lrtjbd-lead", buildLuxuryLrtOrAirportCarMesh("lrt-jabodebek", "lead").upload(gl));
    bank.set("lrtjbd-mid", buildLuxuryLrtOrAirportCarMesh("lrt-jabodebek", "mid").upload(gl));
    bank.set("lrtjbd-tail", buildLuxuryLrtOrAirportCarMesh("lrt-jabodebek", "tail").upload(gl));
    bank.set("lrtjkt-lead", buildLuxuryLrtOrAirportCarMesh("lrt-jakarta", "lead").upload(gl));
    bank.set("lrtjkt-tail", buildLuxuryLrtOrAirportCarMesh("lrt-jakarta", "tail").upload(gl));
    bank.set("kab-lead", buildLuxuryLrtOrAirportCarMesh("ka-bandara", "lead").upload(gl));
    bank.set("kab-mid", buildLuxuryLrtOrAirportCarMesh("ka-bandara", "mid").upload(gl));
    bank.set("merak-loco", buildKaiLocomotiveMesh("merak").upload(gl));
    bank.set("merak-k3", buildKaiLocalCoachMesh("merak").upload(gl));
    bank.set("walahar-loco", buildKaiLocomotiveMesh("walahar").upload(gl));
    bank.set("walahar-k3", buildKaiLocalCoachMesh("walahar").upload(gl));

    // Authentic Real-Jakarta & Regional Buses
    bank.set("tj-single-blue", buildRealJakartaBusMesh("tj-single-blue").upload(gl));
    bank.set("tj-articulated-blue", buildRealJakartaBusMesh("tj-articulated-blue").upload(gl));
    bank.set("tj-ev", buildRealJakartaBusMesh("tj-ev").upload(gl));
    bank.set("tj-orange", buildRealJakartaBusMesh("tj-orange").upload(gl));
    bank.set("royaltrans", buildRealJakartaBusMesh("royaltrans").upload(gl));
    bank.set("wisata-doubledecker", buildRealJakartaBusMesh("wisata-doubledecker").upload(gl));
    bank.set("biskita", buildRealJakartaBusMesh("biskita").upload(gl));
    bank.set("tayo", buildRealJakartaBusMesh("tayo").upload(gl));
    bank.set("bsd-link", buildRealJakartaBusMesh("bsd-link").upload(gl));
    bank.set("damri", buildRealJakartaBusMesh("damri").upload(gl));
    bank.set("jaklingko", buildAuthenticJaklingkoMesh().upload(gl));

    // Realistic Trees & Infrastructure
    bank.set("tree-shady", buildRealisticShadyTreeMesh().upload(gl));
    bank.set("tree-ketapang", buildKetapangKencanaMesh().upload(gl));
    bank.set("tree-palm", buildRealisticPalmMesh().upload(gl));
    bank.set("lamp-road", buildCurvedStreetLampMesh().upload(gl));
    bank.set("pole-catenary", buildRailCatenaryMastMesh().upload(gl));
    bank.set("shelter-brt", buildModernHalteMesh(false).upload(gl));

    // 6 Varied Walking Humans (8 smooth real-time stride frames each!)
    for (const p of PERSONAS) {
      for (let f = 0; f < ANIM_FRAMES; f++) {
        const phase = (f / ANIM_FRAMES) * Math.PI * 2;
        bank.set(`human:${p}:${f}`, buildRealisticWalkingHumanMesh(p, phase).upload(gl));
      }
    }

    // 3 Realistic Bird Species (8 smooth wingbeat frames each!)
    for (const sp of BIRD_SPECIES) {
      for (let f = 0; f < ANIM_FRAMES; f++) {
        const phase = (f / ANIM_FRAMES) * Math.PI * 2;
        bank.set(`bird:${sp}:${f}`, buildRealisticBirdMesh(sp, phase).upload(gl));
      }
    }

    const drawObj = (
      vp: Float32Array,
      key: string,
      x: number,
      y: number,
      z: number,
      yaw = 0,
      scale = 1
    ) => {
      const m = bank.get(key);
      if (!m) return;
      const model = translateRotZMat(x, y, z, yaw, scale);
      const mvp = mulMat4(vp, model);
      gl.uniformMatrix4fv(uMvp, false, mvp);
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      gl.uniformMatrix3fv(uNormMat, false, new Float32Array([c, s, 0, -s, c, 0, 0, 0, 1]));
      gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.normBuf);
      gl.enableVertexAttribArray(aNorm);
      gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, m.colBuf);
      gl.enableVertexAttribArray(aCol);
      gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, m.vertexCount);
    };

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      camRef.current.yaw -= dx * 0.0085;
      camRef.current.pitch = Math.max(0.1, Math.min(1.25, camRef.current.pitch + dy * 0.007));
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camRef.current.dist = Math.max(4.0, Math.min(72, camRef.current.dist * (e.deltaY > 0 ? 1.08 : 0.92)));
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });

    let raf = 0;
    let alive = true;
    let lastT = performance.now();

    const frame = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - lastT) * 0.001);
      lastT = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      if (autoSpinRef.current && !dragging) {
        camRef.current.yaw += dt * (selectedIdRef.current === "diorama-jakarta" ? 0.2 : 0.42);
      }

      gl.viewport(0, 0, w, h);
      const dark = nightModeRef.current;
      gl.clearColor(dark ? 0.07 : 0.89, dark ? 0.11 : 0.94, dark ? 0.18 : 0.98, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.uniform1f(uDark, dark ? 1.0 : 0.0);

      const { yaw, pitch, dist, targetZ } = camRef.current;
      const ex = Math.cos(pitch) * Math.sin(yaw) * dist;
      const ey = -Math.cos(pitch) * Math.cos(yaw) * dist;
      const ez = targetZ + Math.sin(pitch) * dist;
      const proj = perspectiveMat(0.75, w / h, 0.3, 260);
      const view = lookAtMat(ex, ey, ez, 0, 0, targetZ);
      const vp = mulMat4(proj, view);

      const t = now * 0.001;
      const walkFrame = Math.floor(t * 9.5) % ANIM_FRAMES;
      const wingFrame = Math.floor(t * 11.0) % ANIM_FRAMES;
      const cur = selectedIdRef.current;

      if (cur === "diorama-jakarta") {
        drawObj(vp, "diorama-ground", 0, 0, 0);

        // Flat-front Merah-Putih KRL (2 cars + 3D pantograph) on real ballasted rail!
        const krlY = ((t * 4.5 + 18) % 48) - 20;
        drawObj(vp, "krl-lead", -9.5, krlY, 0.16, 0);
        drawObj(vp, "krl-panto", -9.5, krlY - 19.4, 0.16, 0);
        for (const py of [-19, -5, 9, 22]) {
          drawObj(vp, "pole-catenary", -12.8, py, 0.04, 0);
        }

        // Authentic Transjakarta Articulated Blue Bus + JakLingko on clean asphalt!
        const tjY = ((t * 3.2 + 8) % 46) - 22;
        drawObj(vp, "tj-articulated-blue", 5.5, tjY, 0.06, 0);
        const jakY = 22 - ((t * 4.0) % 44);
        drawObj(vp, "jaklingko", 10.3, jakY, 0.06, Math.PI);

        // Halte BRT + curved street lamps
        drawObj(vp, "shelter-brt", 0.1, 6, 0.06, 0, 0.78);
        for (const ly of [-18, -6, 17]) {
          drawObj(vp, "lamp-road", 1.7, ly, 0.08, 0);
          drawObj(vp, "lamp-road", 13.4, ly + 4, 0.08, Math.PI);
        }

        // 3 Realistic Jakarta Tree Species cleanly inside green median & sidewalk!
        drawObj(vp, "tree-shady", -3.0, -17, 0.08, 0.4, 0.92);
        drawObj(vp, "tree-palm", -2.6, -8.5, 0.08, 1.0, 0.96);
        drawObj(vp, "tree-ketapang", -3.0, 0.5, 0.08, 0.2, 0.92);
        drawObj(vp, "tree-palm", -2.6, 15.5, 0.08, 2.2, 0.96);
        drawObj(vp, "tree-ketapang", 14.6, -12, 0.08, 0.8, 0.86);
        drawObj(vp, "tree-shady", 14.8, 3.0, 0.08, 2.1, 0.82);
        drawObj(vp, "tree-palm", 14.5, 16.0, 0.08, 0.5, 0.9);

        // Varied Realistic Walking Humans strolling cleanly on median & sidewalk!
        const p1Y = -12 + ((t * 1.4) % 14);
        const p2Y = 14 - ((t * 1.2) % 14);
        const p3Y = -6 + ((t * 1.35) % 16);
        drawObj(vp, `human:kantoran-pria:${walkFrame}`, -0.8, p1Y, 0.08, 0, 1.15);
        drawObj(vp, `human:wanita-hijab:${(walkFrame + 3) % ANIM_FRAMES}`, -4.2, p2Y, 0.08, Math.PI, 1.15);
        drawObj(vp, `human:mahasiswa:${(walkFrame + 5) % ANIM_FRAMES}`, 13.8, p3Y, 0.08, 0, 1.15);

        // Varied Realistic Birds (Kuntul Putih & Merpati) gliding high above roofs!
        drawObj(vp, `bird:kuntul:${wingFrame}`, Math.cos(t * 0.55) * 11, Math.sin(t * 0.55) * 12, 16.5, -t * 0.55);
        drawObj(vp, `bird:merpati:${(wingFrame + 2) % ANIM_FRAMES}`, Math.cos(t * 0.75 + 1.4) * 9, Math.sin(t * 0.75 + 1.4) * 10, 14.2, -t * 0.75 - 1.4);
      } else if (cur === "krl-merah-putih") {
        drawObj(vp, "pedestal-xl", 0, 0, 0);
        drawObj(vp, "krl-lead", 0, 9.7, 0.02, 0);
        drawObj(vp, "krl-panto", 0, -9.7, 0.02, 0);
      } else if (cur === "mrt-luxury") {
        drawObj(vp, "pedestal-xl", 0, 0, 0);
        drawObj(vp, "mrt-lead", 0, 9.7, 0.02, 0);
        drawObj(vp, "mrt-mid", 0, -9.7, 0.02, 0);
      } else if (cur === "lrt-jabodebek") {
        drawObj(vp, "pedestal-xl", 0, 0, 0, 0, 1.18);
        drawObj(vp, "lrtjbd-lead", 0, 16.9, 0.02, 0);
        drawObj(vp, "lrtjbd-mid", 0, 0, 0.02, 0);
        drawObj(vp, "lrtjbd-tail", 0, -16.9, 0.02, 0);
      } else if (cur === "lrt-jakarta") {
        drawObj(vp, "pedestal-lg", 0, 0, 0);
        drawObj(vp, "lrtjkt-lead", 0, 8.5, 0.02, 0);
        drawObj(vp, "lrtjkt-tail", 0, -8.5, 0.02, 0);
      } else if (cur === "ka-bandara") {
        drawObj(vp, "pedestal-xl", 0, 0, 0);
        drawObj(vp, "kab-lead", 0, 9.6, 0.02, 0);
        drawObj(vp, "kab-mid", 0, -9.6, 0.02, 0);
      } else if (cur === "ka-merak") {
        drawObj(vp, "pedestal-xl", 0, 0, 0);
        drawObj(vp, "merak-loco", 0, 9.4, 0.02, 0);
        drawObj(vp, "merak-k3", 0, -8.2, 0.02, 0);
      } else if (cur === "ka-walahar") {
        drawObj(vp, "pedestal-xl", 0, 0, 0);
        drawObj(vp, "walahar-loco", 0, 9.4, 0.02, 0);
        drawObj(vp, "walahar-k3", 0, -8.2, 0.02, 0);
      } else if (cur === "trees-trio") {
        drawObj(vp, "pedestal-md", 0, 0, 0);
        drawObj(vp, "tree-shady", -5.2, 0, 0.02, 0);
        drawObj(vp, "tree-ketapang", 0, 0.6, 0.02, 0);
        drawObj(vp, "tree-palm", 5.2, -0.4, 0.02, 0.4);
      } else if (cur === "humans-walking") {
        drawObj(vp, "pedestal-sm", 0, 0, 0);
        PERSONAS.forEach((p, idx) => {
          const x = (idx - 2.5) * 1.25;
          const y = idx % 2 === 0 ? 0.35 : -0.35;
          const f = (walkFrame + idx * 2) % ANIM_FRAMES;
          drawObj(vp, `human:${p}:${f}`, x, y, 0.02, 0, 1.0);
        });
      } else if (cur === "birds-trio") {
        drawObj(vp, "pedestal-sm", 0, 0, 0);
        drawObj(vp, `bird:merpati:${wingFrame}`, -2.4, 0, 1.8 + Math.sin(t * 2.5) * 0.2, 0, 1.0);
        drawObj(vp, `bird:kuntul:${(wingFrame + 2) % ANIM_FRAMES}`, 0, 0.4, 2.2 + Math.sin(t * 2.2 + 1) * 0.22, 0, 1.0);
        drawObj(vp, `bird:walet:${(wingFrame + 5) % ANIM_FRAMES}`, 2.4, -0.2, 1.7 + Math.sin(t * 3.1 + 2) * 0.18, 0, 1.05);
      } else {
        const isLarge = cur === "tj-articulated-blue" || cur === "shelter-brt";
        const isMed = cur !== "jaklingko" && cur !== "lamp-road" && cur !== "pole-catenary";
        drawObj(vp, isLarge ? "pedestal-lg" : isMed ? "pedestal-md" : "pedestal-sm", 0, 0, 0);
        drawObj(vp, cur, 0, 0, 0.02, 0, 1.0);
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

  const filteredItems = SHOWCASE_ITEMS.filter((it) => it.category === category);

  return (
    <div className="h-[100dvh] overflow-y-auto overscroll-contain bg-[#F6F5F1] text-zinc-900 flex flex-col">
      <header className="sticky top-0 z-20 bg-white border-b border-zinc-200 px-4 py-3 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-xs font-bold text-zinc-800 transition shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Peta</span>
          </Link>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-zinc-950 truncate">
              Showroom Armada 3D JaboTransit
            </h1>
            <p className="text-[11px] text-zinc-500 truncate">
              18 Armada Real-Jakarta · 3 Pohon Realistis · 6 Manusia Berjalan · 3 Spesies Burung
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setAutoSpin((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition ${
              autoSpin ? "bg-zinc-900 border-zinc-900 text-white" : "bg-white border-zinc-200 text-zinc-700"
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Putar</span>
          </button>
          <button
            type="button"
            onClick={() => setNightMode((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition ${
              nightMode ? "bg-slate-900 border-slate-900 text-amber-300" : "bg-white border-zinc-200 text-zinc-700"
            }`}
          >
            {nightMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{nightMode ? "Malam" : "Siang"}</span>
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-6xl w-full mx-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4">
        <div className="flex flex-col gap-3">
          <div className="relative rounded-3xl overflow-hidden border border-zinc-200 bg-sky-50 shadow-sm h-[52vh] min-h-[340px] lg:h-[64vh]">
            <canvas
              ref={canvasRef}
              className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
            />
            <div className="absolute top-3 left-3 flex items-center gap-2 pointer-events-none flex-wrap max-w-[90%]">
              <span
                className="px-2.5 py-1 rounded-xl text-[11px] font-extrabold text-white shadow-sm"
                style={{ backgroundColor: selectedItem.badgeColor }}
              >
                {selectedItem.badge}
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-white/95 border border-zinc-200 text-[11px] font-bold text-zinc-800 shadow-sm">
                {selectedItem.name}
              </span>
            </div>
            <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-xl bg-white/90 border border-zinc-200 text-[10.5px] font-semibold text-zinc-600 pointer-events-none">
              Seret putar 360° · Scroll untuk zoom
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-zinc-200 p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-sm font-extrabold text-zinc-950">{selectedItem.name}</h2>
              <span className="text-[11px] font-semibold text-zinc-500">{selectedItem.subtitle}</span>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">{selectedItem.notes}</p>
          </div>
        </div>

        <aside className="bg-white rounded-3xl border border-zinc-200 p-3.5 flex flex-col gap-3 lg:max-h-[78vh]">
          <div className="grid grid-cols-4 gap-1 bg-[#F6F5F1] p-1 rounded-xl border border-zinc-200 shrink-0">
            {(
              [
                { id: "diorama", label: "Diorama", icon: Eye },
                { id: "rel", label: "Rel (7)", icon: TrainFront },
                { id: "bus", label: "Bus (11)", icon: Bus },
                { id: "alam", label: "Alam (6)", icon: Trees },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = category === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setCategory(id);
                    const first = SHOWCASE_ITEMS.find((x) => x.category === id);
                    if (first) setSelectedId(first.id);
                  }}
                  className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg text-[10px] font-bold transition ${
                    active ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {filteredItems.map((item) => {
              const active = item.id === selectedId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-2.5 rounded-xl border transition space-y-0.5 ${
                    active
                      ? "bg-zinc-900 border-zinc-900 text-white"
                      : "bg-[#FAF9F7] border-zinc-200 hover:border-zinc-900 text-zinc-900"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold truncate">{item.name}</span>
                    <span
                      className="text-[9.5px] font-extrabold px-1.5 py-0.5 rounded text-white shrink-0"
                      style={{ backgroundColor: item.badgeColor }}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <div className={`text-[10.5px] truncate ${active ? "text-zinc-300" : "text-zinc-500"}`}>
                    {item.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] text-emerald-950 flex items-start gap-2 shrink-0">
            <div className="flex items-center gap-1 shrink-0 mt-0.5 text-emerald-700">
              <Footprints className="w-3.5 h-3.5" />
              <Bird className="w-3.5 h-3.5" />
            </div>
            <span>
              Semua 18 armada, pohon realistis, manusia berjalan, burung, zebra cross &amp; rambu ini aktif live di Peta 3D JaboTransit dengan Pure WebGL super ringan!
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
