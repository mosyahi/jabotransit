"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Bookmark,
  Box,
  ChevronRight,
  CloudRain,
  Compass,
  ExternalLink,
  ImageDown,
  MapPin,
  Moon,
  Navigation,
  Network,
  ParkingSquare,
  Radio,
  RotateCw,
  Route,
  ShieldCheck,
  Smartphone,
  Umbrella,
  Volume2,
  X,
} from "lucide-react";
import { APP_VERSION } from "@/lib/appVersion";
import { SITE_HOST } from "@/lib/siteConfig";
import {
  buildAuthenticJaklingkoMesh,
  buildCurvedStreetLampMesh,
  buildKetapangKencanaMesh,
  buildModernHalteMesh,
  buildRailCatenaryMastMesh,
  buildRealJakartaBusMesh,
  buildRealKrlCarMesh,
  buildRealisticBirdMesh,
  buildRealisticPalmMesh,
  buildRealisticShadyTreeMesh,
  buildRealisticWalkingHumanMesh,
  MeshBuffers,
  MeshBuilder,
} from "@/lib/jakarta3dModels";

export const WELCOME_GUIDE_STORAGE_KEY = "jabotran_welcome_guide_seen_v34";

interface WelcomeGuideModalProps {
  open: boolean;
  onClose: () => void;
}

type GuideSlideId =
  | "routing"
  | "diorama-3d"
  | "rain-shelter"
  | "gps-alarm"
  | "night-amari"
  | "share-offline";

interface FeatureRow {
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  title: string;
  desc: string;
}

interface GuideSlide {
  id: GuideSlideId;
  kicker: string;
  title: string;
  lead: string;
  rows: FeatureRow[];
  ctaLink?: { href: string; label: string };
}

const SLIDES: GuideSlide[] = [
  {
    id: "routing",
    kicker: "01 · Rute & Akses",
    title: "Cari rute lintas 8 moda, langsung tahu peron & pintu keluar",
    lead: "Ketik alamat bebas atau pakai GPS—semua sambungan KRL, MRT, LRT, TJ, hingga Mikrotrans Rp 0 langsung terhitung.",
    rows: [
      {
        icon: Route,
        iconColor: "text-red-600",
        title: "Door-to-door sampai 5 titik singgah",
        desc: "Bandingkan rute Tercepat, Termurah, atau Minim Transit lengkap dengan tarif integrasi JakLingko.",
      },
      {
        icon: Compass,
        iconColor: "text-sky-700",
        title: "Info Peron naik & Pintu Keluar turun",
        desc: "Tampil langsung di kartu rute untuk 23 hub utama & 83 stasiun/halte supaya tidak bingung saat pindah.",
      },
      {
        icon: Bookmark,
        iconColor: "text-amber-600",
        title: "Simpan Rute Favorit & Lokasi Rutin",
        desc: "Simpan rute harian 1-klik plus slot Rumah, Kantor, dan Kampus langsung di HP tanpa login.",
      },
    ],
  },
  {
    id: "diorama-3d",
    kicker: "02 · Peta 3D Real-Jakarta",
    title: "18 armada 3D bergerak dengan kamera putar 360°",
    lead: "Nyalakan mode 3D untuk melihat KRL, MRT, LRT, TJ Biru, Royaltrans, hingga BisKita melintas di jalur aslinya.",
    rows: [
      {
        icon: Box,
        iconColor: "text-sky-700",
        title: "Kota 3D realistis & tertib lajur kiri",
        desc: "Aspal & trotoar kontras, rel layang mulus, stasiun peron ganda, zebra cross tersinkron lampu merah, serta anti-tabrakan antar armada.",
      },
      {
        icon: Volume2,
        iconColor: "text-emerald-700",
        title: "Ikuti Armada 3D + suara pengumuman stasiun",
        desc: "Klik kereta/bus untuk ikut bergerak, bebas putar 360° & zoom, atur kecepatan 1× sampai 15×.",
      },
      {
        icon: RotateCw,
        iconColor: "text-zinc-700",
        title: "Lihat detail model di Showroom 3D",
        desc: "Putar seluruh 18 armada khas Jabodetabek dari dekat kapan saja lewat halaman Showroom 3D.",
      },
    ],
    ctaLink: { href: "/showroom-3d", label: "Intip Showroom 3D" },
  },
  {
    id: "rain-shelter",
    kicker: "03 · Anti-Hujan & Info Live",
    title: "Transit aman hujan dengan cuaca 14 wilayah Jabodetabek+",
    lead: "Tidak perlu tebak-tebakan kehujanan saat pindah moda—filter rute teduh langsung memprioritaskan jalur beratap.",
    rows: [
      {
        icon: Umbrella,
        iconColor: "text-emerald-700",
        title: "Badge Transit Beratap & menit jalan kaki",
        desc: "Otomatis utamakan skybridge dan terowongan (Kendal, CSW, Kebayoran) lengkap dengan estimasi Jalan ±X mnt.",
      },
      {
        icon: CloudRain,
        iconColor: "text-sky-600",
        title: "Cuaca real-time 14 wilayah + animasi peta",
        desc: "Mencakup 5 wilayah Jakarta, Tangerang, BSD, Bandara, Depok, Bogor, Bekasi, Cikarang, Karawang & Rangkasbitung.",
      },
      {
        icon: Radio,
        iconColor: "text-amber-600",
        title: "Laporan lapangan gotong royong komuter",
        desc: "Pantau kepadatan stasiun, gangguan eskalator, atau kondisi cuaca langsung di tab Info Live.",
      },
    ],
  },
  {
    id: "gps-alarm",
    kicker: "04 · Anti-Bablas",
    title: "Mulai Jalan dengan Alarm GPS & Notifikasi HP Live",
    lead: "Aman kalau ketiduran di KRL atau bus—aktif dari tombol Mulai Jalan pada kartu rute pilihan Anda.",
    rows: [
      {
        icon: Navigation,
        iconColor: "text-emerald-700",
        title: "Panduan tahap demi tahap real-time",
        desc: "Lacak posisi tahap aktif dengan progress bar tersegmentasi dan ringkasan Naik → Turun yang jelas.",
      },
      {
        icon: BellRing,
        iconColor: "text-amber-600",
        title: "Notif HP Live di bilah status",
        desc: "Info langkah perjalanan dan pengingat bersiap turun tampil langsung di bar notifikasi HP (HTTPS / PWA).",
      },
      {
        icon: ShieldCheck,
        iconColor: "text-zinc-700",
        title: "Alarm jarak 500 m – 1,2 km, 100% privat",
        desc: "Berbunyi dan bergetar sebelum stasiun tujuan; koordinat GPS hanya diproses lokal di perangkat Anda.",
      },
    ],
  },
  {
    id: "night-amari",
    kicker: "05 · Pulang Malam & Pintasan",
    title: "Guard kereta terakhir, AMARI 24 jam & fitur harian",
    lead: "Pulang lembur, habis nonton konser, atau janjian nongkrong—semua pintasan pentingnya siap 1-klik.",
    rows: [
      {
        icon: Moon,
        iconColor: "text-indigo-600",
        title: "Guard kereta terakhir & Bus AMARI 24 Jam",
        desc: "Simulasi jam pulang lewat Atur Jam; kalau kereta sudah mepet, 1-klik langsung alihkan ke bus malam AMARI.",
      },
      {
        icon: MapPin,
        iconColor: "text-red-600",
        title: "Tujuan Populer & Kalkulator Titik Temu",
        desc: "Pintasan cepat ke GBK, PIK 2, ICE BSD, & Bandara Soetta, plus cari stasiun tengah paling adil dari 2–4 asal.",
      },
      {
        icon: ParkingSquare,
        iconColor: "text-sky-700",
        title: "Info Park & Ride, Ramah Lift & hemat CO2",
        desc: "Tersedia info tarif parkir motor/mobil stasiun, badge Ramah Lift / Disabilitas, serta hitung hemat bulanan.",
      },
    ],
  },
  {
    id: "share-offline",
    kicker: "06 · Bagikan & Offline",
    title: "Kartu Share PNG 9:16, Peta Skematik & jalan offline",
    lead: "Kirim panduan rute yang rapi ke teman lewat WA atau IG Story, dan tetap bisa dibuka meski sinyal drop di MRT.",
    rows: [
      {
        icon: ImageDown,
        iconColor: "text-sky-700",
        title: "Kartu PNG Boarding Pass (4:5 & IG Story 9:16)",
        desc: `Langsung jadi gambar rapi lengkap dengan alur warna moda, info jalur teduh, dan link ${SITE_HOST}.`,
      },
      {
        icon: Network,
        iconColor: "text-zinc-800",
        title: "Peta Skematik Rel & Analisis Heatmap",
        desc: "Beralih 0ms ke diagram skematik rel bergaya Swiss atau cek heatmap kepadatan & jarak halte di menu Layer.",
      },
      {
        icon: Smartphone,
        iconColor: "text-emerald-700",
        title: "Pasang ke Layar Utama (Offline PWA)",
        desc: "Ringan tanpa Play Store/App Store, tetap cepat membuka rute & Peta Skematik di terowongan bawah tanah.",
      },
    ],
    ctaLink: { href: "/bantuan", label: "Buka Panduan Lengkap & Papan Saran" },
  },
];

// ==================== EXACT SHOWROOM-3D DIORAMA ENGINE (SLIDE 2 ONLY) ====================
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

function perspectiveMat(
  fovRad: number,
  aspect: number,
  near: number,
  far: number
): Float32Array {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect,
    0,
    0,
    0,
    0,
    f,
    0,
    0,
    0,
    0,
    (far + near) * nf,
    -1,
    0,
    0,
    2 * far * near * nf,
    0,
  ]);
}

function lookAtMat(
  ex: number,
  ey: number,
  ez: number,
  tx: number,
  ty: number,
  tz: number
): Float32Array {
  let zx = ex - tx,
    zy = ey - ty,
    zz = ez - tz;
  const zl = Math.hypot(zx, zy, zz) || 1;
  zx /= zl;
  zy /= zl;
  zz /= zl;
  let xx = -zy;
  let xy = zx;
  const xl = Math.hypot(xx, xy) || 1;
  xx /= xl;
  xy /= xl;
  const yx = -zz * xy;
  const yy = zz * xx;
  const yz = zx * xy - zy * xx;
  return new Float32Array([
    xx,
    yx,
    zx,
    0,
    xy,
    yy,
    zy,
    0,
    0,
    yz,
    zz,
    0,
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

function translateRotZMat(
  tx: number,
  ty: number,
  tz: number,
  yawRad: number,
  scale = 1
): Float32Array {
  const c = Math.cos(yawRad) * scale;
  const s = Math.sin(yawRad) * scale;
  return new Float32Array([
    c,
    s,
    0,
    0,
    -s,
    c,
    0,
    0,
    0,
    0,
    scale,
    0,
    tx,
    ty,
    tz,
    1,
  ]);
}

function buildShowroomDioramaGround(): MeshBuilder {
  const b = new MeshBuilder();
  b.addBox(0, 0, -0.32, 48, 56, 0.6, "#F4F2EB");

  b.addBox(-9.5, 0, 0.01, 6.2, 54, 0.08, "#D6D3D1");
  for (let y = -25.5; y <= 25.5; y += 1.25) {
    b.addBox(-9.5, y, 0.06, 4.4, 0.34, 0.08, "#78716C");
  }
  b.addBox(-10.9, 0, 0.13, 0.18, 54, 0.1, "#94A3B8");
  b.addBox(-8.1, 0, 0.13, 0.18, 54, 0.1, "#94A3B8");

  b.addBox(-2.0, 0, 0.04, 7.0, 54, 0.12, "#CDECA8");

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

function Showroom3DDioramaStage() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", {
      antialias: true,
      alpha: false,
      powerPreference: "low-power",
    });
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
    const add = (key: string, mb: MeshBuilder) => bank.set(key, mb.upload(gl));

    add("diorama-ground", buildShowroomDioramaGround());
    add("krl-lead", buildRealKrlCarMesh("lead", "merah-putih", false));
    add("krl-panto", buildRealKrlCarMesh("panto", "merah-putih", true));
    add("tj-articulated-blue", buildRealJakartaBusMesh("tj-articulated-blue"));
    add("jaklingko", buildAuthenticJaklingkoMesh());
    add("shelter-brt", buildModernHalteMesh(false));
    add("lamp-road", buildCurvedStreetLampMesh());
    add("pole-catenary", buildRailCatenaryMastMesh());
    add("tree-shady", buildRealisticShadyTreeMesh());
    add("tree-ketapang", buildKetapangKencanaMesh());
    add("tree-palm", buildRealisticPalmMesh());

    const ANIM_FRAMES = 8;
    for (let f = 0; f < ANIM_FRAMES; f++) {
      const phase = (f / ANIM_FRAMES) * Math.PI * 2;
      add(`hum:a:${f}`, buildRealisticWalkingHumanMesh("kantoran-pria", phase));
      add(`hum:b:${f}`, buildRealisticWalkingHumanMesh("wanita-hijab", phase));
      add(`hum:c:${f}`, buildRealisticWalkingHumanMesh("mahasiswa", phase));
      add(`bird:kuntul:${f}`, buildRealisticBirdMesh("kuntul", phase));
      add(`bird:merpati:${f}`, buildRealisticBirdMesh("merpati", phase));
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
      gl.uniformMatrix4fv(uMvp, false, mulMat4(vp, model));
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      gl.uniformMatrix3fv(
        uNormMat,
        false,
        new Float32Array([c, s, 0, -s, c, 0, 0, 0, 1])
      );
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

    const cam = { yaw: 0.44, pitch: 0.52, dist: 46, targetZ: 2.3 };
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      cam.yaw += dx * 0.011;
      cam.pitch = Math.max(0.18, Math.min(1.15, cam.pitch + dy * 0.008));
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {}
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);

    let raf = 0;
    let alive = true;
    let lastT = performance.now();

    const frame = (now: number) => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      if (!dragging) {
        cam.yaw += dt * 0.2;
      }

      gl.viewport(0, 0, w, h);
      gl.clearColor(0.89, 0.94, 0.98, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.uniform1f(uDark, 0.0);

      const ex = Math.cos(cam.pitch) * Math.sin(cam.yaw) * cam.dist;
      const ey = -Math.cos(cam.pitch) * Math.cos(cam.yaw) * cam.dist;
      const ez = cam.targetZ + Math.sin(cam.pitch) * cam.dist;
      const vp = mulMat4(
        perspectiveMat(0.75, w / h, 0.3, 260),
        lookAtMat(ex, ey, ez, 0, 0, cam.targetZ)
      );

      const t = now * 0.001;
      const walkFrame = Math.floor(t * 9.5) % ANIM_FRAMES;
      const wingFrame = Math.floor(t * 11.0) % ANIM_FRAMES;

      drawObj(vp, "diorama-ground", 0, 0, 0);

      const krlY = ((t * 4.5 + 18) % 48) - 20;
      drawObj(vp, "krl-lead", -9.5, krlY, 0.16, 0);
      drawObj(vp, "krl-panto", -9.5, krlY - 19.4, 0.16, 0);
      for (const py of [-19, -5, 9, 22]) {
        drawObj(vp, "pole-catenary", -12.8, py, 0.04, 0);
      }

      const tjY = ((t * 3.2 + 8) % 46) - 22;
      drawObj(vp, "tj-articulated-blue", 5.5, tjY, 0.06, 0);
      const jakY = 22 - ((t * 4.0) % 44);
      drawObj(vp, "jaklingko", 10.3, jakY, 0.06, Math.PI);

      drawObj(vp, "shelter-brt", 0.1, 6, 0.06, 0, 0.78);
      for (const ly of [-18, -6, 17]) {
        drawObj(vp, "lamp-road", 1.7, ly, 0.08, 0);
        drawObj(vp, "lamp-road", 13.4, ly + 4, 0.08, Math.PI);
      }

      drawObj(vp, "tree-shady", -3.0, -17, 0.08, 0.4, 0.92);
      drawObj(vp, "tree-palm", -2.6, -8.5, 0.08, 1.0, 0.96);
      drawObj(vp, "tree-ketapang", -3.0, 0.5, 0.08, 0.2, 0.92);
      drawObj(vp, "tree-palm", -2.6, 15.5, 0.08, 2.2, 0.96);
      drawObj(vp, "tree-ketapang", 14.6, -12, 0.08, 0.8, 0.86);
      drawObj(vp, "tree-shady", 14.8, 3.0, 0.08, 2.1, 0.82);
      drawObj(vp, "tree-palm", 14.5, 16.0, 0.08, 0.5, 0.9);

      const p1Y = -12 + ((t * 1.4) % 14);
      const p2Y = 14 - ((t * 1.2) % 14);
      const p3Y = -6 + ((t * 1.35) % 16);
      drawObj(vp, `hum:a:${walkFrame}`, -0.8, p1Y, 0.08, 0, 1.15);
      drawObj(vp, `hum:b:${(walkFrame + 3) % ANIM_FRAMES}`, -4.2, p2Y, 0.08, Math.PI, 1.15);
      drawObj(vp, `hum:c:${(walkFrame + 5) % ANIM_FRAMES}`, 13.8, p3Y, 0.08, 0, 1.15);

      drawObj(
        vp,
        `bird:kuntul:${wingFrame}`,
        Math.cos(t * 0.55) * 11,
        Math.sin(t * 0.55) * 12,
        16.5,
        -t * 0.55
      );
      drawObj(
        vp,
        `bird:merpati:${(wingFrame + 2) % ANIM_FRAMES}`,
        Math.cos(t * 0.75 + 1.4) * 9,
        Math.sin(t * 0.75 + 1.4) * 10,
        14.2,
        -t * 0.75 - 1.4
      );

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      bank.forEach((m) => {
        gl.deleteBuffer(m.posBuf);
        gl.deleteBuffer(m.normBuf);
        gl.deleteBuffer(m.colBuf);
      });
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return (
    <div className="relative w-full h-[182px] sm:h-[212px] rounded-2xl overflow-hidden border border-zinc-200/90 select-none bg-[#E3EFFA]">
      <canvas
        ref={canvasRef}
        className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
      />
      {/* Live PA Audio Pill */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-950/80 text-white text-[10px] font-bold backdrop-blur-md">
        <span className="flex items-end gap-[2px] h-2.5">
          <span
            className="w-[2px] bg-emerald-400 rounded-full"
            style={{ animation: "eqBar 0.7s ease-in-out infinite", height: "60%" }}
          />
          <span
            className="w-[2px] bg-emerald-400 rounded-full"
            style={{
              animation: "eqBar 0.7s ease-in-out 0.2s infinite",
              height: "100%",
            }}
          />
          <span
            className="w-[2px] bg-emerald-400 rounded-full"
            style={{
              animation: "eqBar 0.7s ease-in-out 0.4s infinite",
              height: "45%",
            }}
          />
        </span>
        <span>&ldquo;Tiba di Stasiun Sudirman...&rdquo;</span>
      </div>
      <div className="pointer-events-none absolute bottom-2.5 right-2.5">
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-white/90 text-zinc-700 shadow-xs backdrop-blur-md">
          <RotateCw className="w-2.5 h-2.5" />
          <span>Seret putar 360°</span>
        </span>
      </div>
      <style jsx>{`
        @keyframes eqBar {
          0%,
          100% {
            transform: scaleY(0.35);
          }
          50% {
            transform: scaleY(1);
          }
        }
      `}</style>
    </div>
  );
}

// ==================== HANDCRAFTED LIVE-ANIMATED SLIDE STAGES ====================
function RoutingStage() {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setPhase((p) => (p + 1) % 3), 2400);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="relative w-full h-[182px] sm:h-[212px] rounded-2xl bg-[#F3F2EC] border border-zinc-200/80 p-4 flex flex-col justify-between overflow-hidden">
      {/* Subtle map grid texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "radial-gradient(rgba(24,24,27,0.12) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      />

      {/* Top: Crisp Route Summary Bar */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-full border border-zinc-200 shadow-2xs">
          <span className="w-2 h-2 rounded-full bg-red-600" />
          <span className="text-[11px] font-extrabold text-zinc-900">KRL B</span>
          <ChevronRight className="w-3 h-3 text-zinc-400" />
          <span className="w-2 h-2 rounded-full bg-[#0B3B66]" />
          <span className="text-[11px] font-extrabold text-zinc-900">MRT M</span>
        </div>
        <div className="inline-flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-full border border-zinc-200 shadow-2xs text-[11px] font-extrabold tabular-nums">
          <span className="text-zinc-900">42 mnt</span>
          <span className="text-zinc-300">·</span>
          <span className="text-emerald-700">Rp 8.000</span>
        </div>
      </div>

      {/* Middle: Animated Vector Transit Track */}
      <div className="relative z-10 px-1">
        <svg viewBox="0 0 420 58" className="w-full h-14 overflow-visible">
          {/* Base rail path */}
          <path
            d="M22 28 L206 28"
            stroke="#DC2626"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M214 28 L398 28"
            stroke="#0B3B66"
            strokeWidth="5"
            strokeLinecap="round"
          />

          {/* Moving train beacon */}
          <circle
            cy="28"
            r="8"
            fill={phase === 2 ? "#0B3B66" : "#DC2626"}
            opacity="0.22"
            style={{
              cx: phase === 0 ? 78 : phase === 1 ? 210 : 342,
              transition: "all 0.85s cubic-bezier(0.22,1,0.36,1)",
            }}
          />
          <circle
            cy="28"
            r="4.5"
            fill="#FFFFFF"
            stroke={phase === 2 ? "#0B3B66" : "#DC2626"}
            strokeWidth="3"
            style={{
              cx: phase === 0 ? 78 : phase === 1 ? 210 : 342,
              transition: "all 0.85s cubic-bezier(0.22,1,0.36,1)",
            }}
          />

          {/* 3 Station Nodes */}
          <circle cx="22" cy="28" r="6" fill="#FFFFFF" stroke="#18181B" strokeWidth="3" />
          <circle
            cx="210"
            cy="28"
            r="7.5"
            fill={phase === 1 ? "#059669" : "#FFFFFF"}
            stroke="#18181B"
            strokeWidth="3"
            style={{ transition: "fill 0.3s ease" }}
          />
          <circle cx="398" cy="28" r="6" fill="#FFFFFF" stroke="#18181B" strokeWidth="3" />

          {/* Labels */}
          <text x="22" y="51" fontSize="11" fontWeight="700" fill="#52525B">
            St. Bogor
          </text>
          <text
            x="210"
            y="51"
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="#18181B"
          >
            Dukuh Atas
          </text>
          <text
            x="398"
            y="51"
            textAnchor="end"
            fontSize="11"
            fontWeight="700"
            fill="#52525B"
          >
            Blok M BCA
          </text>
        </svg>
      </div>

      {/* Bottom: Live Contextual Callout cycling between Peron, Pintu Keluar & Favorit */}
      <div className="relative z-10 rounded-xl bg-white border border-zinc-200 px-3 py-2 flex items-center justify-between gap-2 shadow-2xs transition-all">
        <div className="min-w-0 text-[11px]">
          {phase === 0 && (
            <>
              <span className="font-extrabold text-zinc-900">Peron Naik: </span>
              <span className="text-zinc-600">
                St. Manggarai Lt. 2 · Peron 9/10
              </span>
            </>
          )}
          {phase === 1 && (
            <>
              <span className="font-extrabold text-emerald-800">
                Pintu Keluar:{" "}
              </span>
              <span className="text-zinc-600">
                Terowongan Kendal langsung ke MRT
              </span>
            </>
          )}
          {phase === 2 && (
            <>
              <span className="font-extrabold text-amber-700">
                Rute Favorit:{" "}
              </span>
              <span className="text-zinc-600">
                Tersimpan di daftar 1-klik tanpa login
              </span>
            </>
          )}
        </div>
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            phase === 0
              ? "bg-red-600"
              : phase === 1
              ? "bg-emerald-600"
              : "bg-amber-500"
          }`}
        />
      </div>
    </div>
  );
}

function RainShelterStage() {
  const cities = [
    { name: "Jakarta Pusat", temp: "29°C", status: "Gerimis", rain: true },
    { name: "Jakarta Utara", temp: "31°C", status: "Cerah", rain: false },
    { name: "BSD · Tangsel", temp: "28°C", status: "Hujan Ringan", rain: true },
    { name: "Cikarang", temp: "30°C", status: "Berawan", rain: false },
  ];
  const [cityIdx, setCityIdx] = useState(0);
  useEffect(() => {
    const id = window.setInterval(
      () => setCityIdx((c) => (c + 1) % cities.length),
      2100
    );
    return () => window.clearInterval(id);
  }, [cities.length]);

  const activeCity = cities[cityIdx];

  return (
    <div className="relative w-full h-[182px] sm:h-[212px] rounded-2xl bg-gradient-to-b from-[#E5EDF4] via-[#EEF3F7] to-[#F4F3EE] border border-zinc-200/80 p-4 flex flex-col justify-between overflow-hidden">
      {/* Gentle animated raindrops only above roof */}
      <svg
        viewBox="0 0 420 110"
        className="pointer-events-none absolute inset-x-0 top-0 w-full h-[115px] opacity-60"
      >
        {[28, 72, 118, 162, 210, 256, 304, 348, 390].map((x, idx) => (
          <line
            key={x}
            x1={x}
            y1="0"
            x2={x - 10}
            y2="24"
            stroke="#38BDF8"
            strokeWidth="2"
            strokeLinecap="round"
            style={{
              animation: `rainDropFall 1.1s linear ${(idx % 4) * 0.25}s infinite`,
            }}
          />
        ))}
      </svg>

      {/* Top live cycling 14-region weather pill */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 bg-white/95 px-2.5 py-1 rounded-full border border-zinc-200 shadow-2xs text-[11px]">
          <CloudRain className="w-3.5 h-3.5 text-sky-600" />
          <span className="font-extrabold text-zinc-900">{activeCity.name}</span>
          <span className="text-zinc-400">·</span>
          <span className="font-bold text-zinc-700 tabular-nums">
            {activeCity.temp} {activeCity.status}
          </span>
        </div>
        <span className="text-[10px] font-bold text-zinc-500 bg-white/80 px-2 py-0.5 rounded-full border border-zinc-200/80">
          14 Wilayah
        </span>
      </div>

      {/* Center: Illustrated Covered Skybridge Shelter (dry underneath!) */}
      <div className="relative z-10 flex items-end justify-center pt-2">
        <svg viewBox="0 0 380 82" className="w-full max-w-[360px] h-[78px]">
          {/* Ground platform */}
          <rect x="16" y="68" width="348" height="8" rx="4" fill="#D4D4D8" />
          {/* Pillars */}
          <rect x="64" y="28" width="7" height="42" rx="2" fill="#52525B" />
          <rect x="309" y="28" width="7" height="42" rx="2" fill="#52525B" />
          {/* Canopy Roof */}
          <path
            d="M36 28 Q190 12 344 28 L338 35 L42 35 Z"
            fill="#047857"
          />
          {/* Dry sheltered zone subtle highlight */}
          <rect
            x="74"
            y="36"
            width="232"
            height="32"
            fill="#ECFDF5"
            opacity="0.7"
          />
          {/* Dry walking commuter moving calmly inside shelter */}
          <g style={{ animation: "shelterWalk 4.5s ease-in-out infinite" }}>
            <circle cx="135" cy="46" r="4.5" fill="#18181B" />
            <rect x="131" y="52" width="8" height="15" rx="3.5" fill="#18181B" />
          </g>
          {/* Transit nodes connected by shelter */}
          <rect x="26" y="42" width="32" height="24" rx="5" fill="#DC2626" />
          <text
            x="42"
            y="57"
            textAnchor="middle"
            fontSize="9"
            fontWeight="800"
            fill="#FFFFFF"
          >
            KRL
          </text>
          <rect x="322" y="42" width="32" height="24" rx="5" fill="#005AA7" />
          <text
            x="338"
            y="57"
            textAnchor="middle"
            fontSize="9"
            fontWeight="800"
            fill="#FFFFFF"
          >
            TJ
          </text>
        </svg>
      </div>

      {/* Bottom: Sheltered badge */}
      <div className="relative z-10 flex items-center justify-between gap-2 bg-white/95 border border-emerald-200 rounded-xl px-3 py-1.5 shadow-2xs">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800">
          <Umbrella className="w-3.5 h-3.5 text-emerald-700" />
          Transit Beratap · Aman Hujan
        </span>
        <span className="text-[10.5px] font-bold text-zinc-600 tabular-nums">
          Jalan ±3 mnt (210 m)
        </span>
      </div>

      <style jsx>{`
        @keyframes rainDropFall {
          0% {
            transform: translate(0, -18px);
            opacity: 0;
          }
          25% {
            opacity: 0.9;
          }
          100% {
            transform: translate(-24px, 78px);
            opacity: 0;
          }
        }
        @keyframes shelterWalk {
          0%,
          100% {
            transform: translateX(0px);
          }
          50% {
            transform: translateX(108px);
          }
        }
      `}</style>
    </div>
  );
}

function GpsAlarmStage() {
  const steps = [
    { dist: "1,4 km", eta: "±4 mnt", alert: false, progress: 42 },
    { dist: "850 m", eta: "±2 mnt", alert: false, progress: 72 },
    { dist: "480 m", eta: "Siap Turun!", alert: true, progress: 94 },
  ];
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = window.setInterval(
      () => setIdx((v) => (v + 1) % steps.length),
      2000
    );
    return () => window.clearInterval(id);
  }, [steps.length]);

  const cur = steps[idx];

  return (
    <div className="relative w-full h-[182px] sm:h-[212px] rounded-2xl bg-[#F3F2EC] border border-zinc-200/80 p-4 flex flex-col justify-between overflow-hidden">
      {/* Live-sliding mobile push notification */}
      <div
        className={`rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2.5 shadow-sm border transition-all duration-500 ${
          cur.alert
            ? "bg-zinc-950 text-white border-emerald-500/50 scale-[1.01]"
            : "bg-white text-zinc-900 border-zinc-200"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
              cur.alert
                ? "bg-emerald-500 text-zinc-950"
                : "bg-zinc-100 text-zinc-700"
            }`}
          >
            <BellRing className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <div
              className={`text-[10px] font-bold ${
                cur.alert ? "text-emerald-300" : "text-zinc-400"
              }`}
            >
              Notif HP Live · Alarm GPS 500 m
            </div>
            <div className="text-[11.5px] font-extrabold truncate">
              {cur.alert
                ? "Sebentar lagi Stasiun Sudirman — Siap Turun!"
                : `Menuju Stasiun Sudirman (${cur.dist} lagi)`}
            </div>
          </div>
        </div>
        <span
          className={`text-[10.5px] font-extrabold tabular-nums shrink-0 ${
            cur.alert ? "text-emerald-300" : "text-zinc-500"
          }`}
        >
          {cur.eta}
        </span>
      </div>

      {/* Radar Ping + Smooth Live Progress Bar */}
      <div className="flex items-center gap-3.5 px-1">
        <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
          <span
            className={`absolute inset-0 rounded-full animate-ping ${
              cur.alert ? "bg-emerald-500/35" : "bg-sky-500/20"
            }`}
          />
          <span
            className={`relative w-8 h-8 rounded-full flex items-center justify-center text-white shadow transition-colors ${
              cur.alert ? "bg-emerald-600" : "bg-zinc-900"
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
          </span>
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-zinc-700">Jarak ke stasiun turun</span>
            <span className="font-extrabold text-zinc-950 tabular-nums">
              {cur.dist}
            </span>
          </div>
          <div className="h-2 rounded-full bg-zinc-200 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                cur.alert ? "bg-emerald-600" : "bg-zinc-900"
              }`}
              style={{ width: `${cur.progress}%` }}
            />
          </div>
          <div className="text-[10px] font-medium text-zinc-500">
            Diproses 100% lokal di HP · Tidak merekam riwayat lokasi
          </div>
        </div>
      </div>
    </div>
  );
}

function NightAmariStage() {
  const [switched, setSwitched] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => setSwitched((s) => !s), 2500);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="relative w-full h-[182px] sm:h-[212px] rounded-2xl bg-[#131722] border border-zinc-800 p-4 flex flex-col justify-between overflow-hidden text-white">
      {/* Subtle night skyline silhouette + twinkling windows */}
      <svg
        viewBox="0 0 420 90"
        className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-24 opacity-45"
      >
        <rect x="18" y="34" width="38" height="56" fill="#1E293B" />
        <rect x="64" y="18" width="44" height="72" fill="#1E293B" />
        <rect x="122" y="42" width="34" height="48" fill="#1E293B" />
        <rect x="278" y="24" width="48" height="66" fill="#1E293B" />
        <rect x="336" y="38" width="42" height="52" fill="#1E293B" />
        <rect x="74" y="28" width="6" height="6" fill="#FDE68A" />
        <rect x="88" y="40" width="6" height="6" fill="#FDE68A" />
        <rect x="290" y="36" width="6" height="6" fill="#FDE68A" />
        <rect x="308" y="50" width="6" height="6" fill="#93C5FD" />
        {/* Road stripe */}
        <line
          x1="0"
          y1="82"
          x2="420"
          y2="82"
          stroke="#334155"
          strokeWidth="3"
          strokeDasharray="10 10"
        />
        {/* Moving AMARI night bus */}
        <g style={{ animation: "nightBusCruise 4.2s linear infinite" }}>
          <rect x="0" y="64" width="48" height="16" rx="4" fill="#0284C7" />
          <rect x="6" y="67" width="32" height="6" rx="1.5" fill="#E0F2FE" />
          <circle cx="48" cy="74" r="3" fill="#FEF08A" />
        </g>
      </svg>

      {/* Top row: live clock + guard status */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-zinc-100 tabular-nums">
          <Moon className="w-3.5 h-3.5 text-amber-300" />
          23:10 WIB · Pulang Malam
        </span>
        <span
          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full transition-colors duration-500 ${
            switched
              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/40"
              : "bg-amber-500/20 text-amber-200 border border-amber-400/40"
          }`}
        >
          {switched ? "AMARI 24 Jam Aktif" : "KRL Terakhir Tutup"}
        </span>
      </div>

      {/* Center animated switch card */}
      <div className="relative z-10 rounded-xl bg-white/10 backdrop-blur-md border border-white/15 px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11.5px] font-extrabold text-white">
            {switched
              ? "Dialihkan ke Koridor AMARI M1 / M9"
              : "Kereta terakhir lewat 22:55 WIB"}
          </div>
          <div className="text-[10.5px] text-zinc-300 mt-0.5">
            {switched
              ? "Beroperasi 24 jam penuh · Rp 3.500 flat"
              : "Ketuk 1 tombol untuk cari bus malam AMARI"}
          </div>
        </div>
        <span
          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold shrink-0 transition-colors duration-500 ${
            switched
              ? "bg-emerald-400 text-zinc-950"
              : "bg-white text-zinc-950"
          }`}
        >
          {switched ? "Siap Jalan" : "AMARI →"}
        </span>
      </div>

      {/* Bottom quick destination shortcuts */}
      <div className="relative z-10 flex items-center gap-1.5 text-[10px] font-bold text-zinc-300">
        <span className="px-2 py-0.5 rounded-md bg-white/10">GBK</span>
        <span className="px-2 py-0.5 rounded-md bg-white/10">PIK 2</span>
        <span className="px-2 py-0.5 rounded-md bg-white/10">ICE BSD</span>
        <span className="px-2 py-0.5 rounded-md bg-white/10">Park &amp; Ride</span>
        <span className="px-2 py-0.5 rounded-md bg-white/10">Ramah Lift</span>
      </div>

      <style jsx>{`
        @keyframes nightBusCruise {
          0% {
            transform: translateX(-60px);
          }
          100% {
            transform: translateX(440px);
          }
        }
      `}</style>
    </div>
  );
}

function ShareOfflineStage() {
  return (
    <div className="relative w-full h-[182px] sm:h-[212px] rounded-2xl bg-[#F3F2EC] border border-zinc-200/80 p-4 grid grid-cols-12 gap-3 items-center overflow-hidden">
      {/* Left: Tactile Gently-Tilting Boarding Pass Card */}
      <div
        className="col-span-7 h-full rounded-2xl bg-zinc-950 text-white p-3 flex flex-col justify-between shadow-lg relative overflow-hidden"
        style={{ animation: "passFloat 3.6s ease-in-out infinite" }}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background:
              "linear-gradient(90deg, #DC2626 0%, #0284C7 35%, #059669 70%, #D97706 100%)",
          }}
        />
        <div className="flex items-center justify-between pt-0.5">
          <span className="text-[10.5px] font-extrabold">JaboTransit</span>
          <span className="text-[9.5px] font-bold text-emerald-300">
            4:5 · 9:16 Story
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-red-600 text-[9px] font-extrabold">
              KRL B
            </span>
            <span className="text-zinc-500 text-[9px]">→</span>
            <span className="px-1.5 py-0.5 rounded bg-sky-600 text-[9px] font-extrabold">
              TJ 1
            </span>
            <span className="text-zinc-500 text-[9px]">→</span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-[9px] font-extrabold">
              MRT
            </span>
          </div>
          <div className="border-t border-dashed border-zinc-700 pt-1 flex items-center justify-between text-[9.5px] text-zinc-300">
            <span>42 mnt · Rp 8rb</span>
            <span className="text-emerald-400 font-bold">Aman Hujan</span>
          </div>
        </div>

        <div className="text-[9.5px] font-bold text-zinc-300 truncate">
          {SITE_HOST}
        </div>
      </div>

      {/* Right: Pulsing Schematic SVG + Offline Badge */}
      <div className="col-span-5 h-full flex flex-col justify-between gap-2">
        <div className="flex-1 rounded-xl bg-white border border-zinc-200 p-2.5 flex flex-col justify-between">
          <span className="text-[10px] font-extrabold text-zinc-600">
            Peta Skematik
          </span>
          <svg viewBox="0 0 130 46" className="w-full h-11">
            <path
              d="M8 34 L46 34 L66 14 L122 14"
              fill="none"
              stroke="#DC2626"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M10 14 L66 14 L92 34 L122 34"
              fill="none"
              stroke="#0284C7"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle
              cx="66"
              cy="14"
              r="5"
              fill="#FFFFFF"
              stroke="#18181B"
              strokeWidth="2.5"
            />
            <circle
              cx="66"
              cy="14"
              r="9"
              fill="none"
              stroke="#059669"
              strokeWidth="1.5"
              opacity="0.6"
              style={{ animation: "pulseRing 2s ease-out infinite" }}
            />
          </svg>
        </div>

        <div className="rounded-xl bg-white border border-emerald-200 px-2.5 py-2 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
          <div className="min-w-0 leading-tight">
            <div className="text-[10.5px] font-extrabold text-zinc-900">
              Offline PWA
            </div>
            <div className="text-[9.5px] text-zinc-500 truncate">
              Aman di bawah MRT
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes passFloat {
          0%,
          100% {
            transform: translateY(0px) rotate(-0.8deg);
          }
          50% {
            transform: translateY(-3px) rotate(0.8deg);
          }
        }
        @keyframes pulseRing {
          0% {
            transform: scale(0.75);
            opacity: 0.85;
            transform-origin: 66px 14px;
          }
          100% {
            transform: scale(1.6);
            opacity: 0;
            transform-origin: 66px 14px;
          }
        }
      `}</style>
    </div>
  );
}

function SlideStage({ slideId }: { slideId: GuideSlideId }) {
  switch (slideId) {
    case "routing":
      return <RoutingStage />;
    case "diorama-3d":
      return <Showroom3DDioramaStage />;
    case "rain-shelter":
      return <RainShelterStage />;
    case "gps-alarm":
      return <GpsAlarmStage />;
    case "night-amari":
      return <NightAmariStage />;
    case "share-offline":
      return <ShareOfflineStage />;
  }
}

export default function WelcomeGuideModal({
  open,
  onClose,
}: WelcomeGuideModalProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const swipeStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") {
        setSlideIndex((i) => Math.min(SLIDES.length - 1, i + 1));
      }
      if (e.key === "ArrowLeft") {
        setSlideIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const slide = SLIDES[slideIndex];
  const isLast = slideIndex === SLIDES.length - 1;

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    swipeStartXRef.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (swipeStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? swipeStartXRef.current;
    const dx = endX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    if (dx < -45 && slideIndex < SLIDES.length - 1) {
      setSlideIndex((i) => i + 1);
    } else if (dx > 45 && slideIndex > 0) {
      setSlideIndex((i) => i - 1);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-zinc-950/45 backdrop-blur-[3px] p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-guide-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] max-h-[90dvh] bg-white rounded-[26px] border border-zinc-200/90 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Segmented Story Progress Bar + Clean Header */}
        <div className="px-4 sm:px-5 pt-3.5 pb-2 shrink-0 space-y-2.5">
          <div className="grid grid-cols-6 gap-1.5">
            {SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSlideIndex(idx)}
                aria-label={`Panduan ${idx + 1}: ${s.title}`}
                className="py-1 group"
              >
                <span
                  className={`block h-1 rounded-full transition-all duration-300 ${
                    idx <= slideIndex
                      ? "bg-zinc-900"
                      : "bg-zinc-200 group-hover:bg-zinc-300"
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[11px] font-extrabold text-zinc-900 tracking-tight truncate">
                {slide.kicker}
              </span>
              <span className="hidden sm:inline text-[11px] text-zinc-400">
                · JaboTransit v{APP_VERSION}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="text-[11.5px] font-semibold text-zinc-500 hover:text-zinc-900 px-2 py-1 rounded-lg transition"
              >
                Lewati
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup panduan cepat"
                className="w-7 h-7 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-600 hover:text-zinc-950 flex items-center justify-center transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Hero Animated Visual Stage */}
        <div className="px-4 sm:px-5 pb-1 shrink-0">
          <SlideStage slideId={slide.id} />
        </div>

        {/* Clean Editorial Feature List (No repetitive boxed cards / tag soup) */}
        <div
          className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 pt-3.5 pb-3"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <h2
            id="welcome-guide-title"
            className="text-[16px] sm:text-[18px] font-extrabold text-zinc-950 leading-snug tracking-tight"
          >
            {slide.title}
          </h2>
          <p className="text-[12px] text-zinc-500 mt-1 leading-relaxed">
            {slide.lead}
          </p>

          <ul className="mt-3 divide-y divide-zinc-100">
            {slide.rows.map((row) => {
              const Icon = row.icon;
              return (
                <li
                  key={row.title}
                  className="py-2.5 first:pt-1.5 last:pb-1 flex items-start gap-3"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#F5F4F0] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className={`w-3.5 h-3.5 ${row.iconColor}`} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold text-zinc-900 leading-snug">
                      {row.title}
                    </div>
                    <p className="text-[11.5px] text-zinc-500 leading-relaxed mt-0.5">
                      {row.desc}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>

          {slide.ctaLink && (
            <div className="pt-2">
              <Link
                href={slide.ctaLink.href}
                onClick={onClose}
                className="inline-flex items-center gap-1 text-[11.5px] font-bold text-zinc-900 hover:text-emerald-700 underline underline-offset-4 transition"
              >
                <span>{slide.ctaLink.label}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          )}
        </div>

        {/* Clean Minimal Footer */}
        <div className="px-4 sm:px-6 py-3 bg-[#FAF9F7] border-t border-zinc-200/80 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] font-semibold text-zinc-500 tabular-nums">
            {slideIndex + 1} / {SLIDES.length} · Gratis tanpa login
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {slideIndex > 0 && (
              <button
                type="button"
                onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200 text-xs font-bold text-zinc-700 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali</span>
              </button>
            )}
            {isLast ? (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold transition"
              >
                <span>Mulai Pakai</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setSlideIndex((i) => Math.min(SLIDES.length - 1, i + 1))
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold transition"
              >
                <span>Lanjut</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
