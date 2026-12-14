import maplibregl from "maplibre-gl";
import { TransitMode } from "./types";
import {
  IndexedLineTrack,
  METERS_PER_DEG_LAT,
  METERS_PER_DEG_LNG,
  REAL_FLEET_SPECS,
  sampleTrackAtMeters,
  SimulatedVehicle,
} from "./vehicleSimulator";

/**
 * Pure WebGL procedural low-poly 3D renderer integrated natively into MapLibre v5
 * via CustomLayerInterface — ZERO Three.js dependency, ZERO .glb downloads,
 * ZERO per-frame GeoJSON Worker serialization!
 *
 * Renders:
 * - Sloped aerodynamic train cabs, separated windows, gangways, 3D scissor pantographs,
 *   roof HVAC pods, bogie wheels, LED headlights/taillights for KRL (10 cars), MRT (6),
 *   LRT Jabodebek (6), LRT Jakarta (2), KA Bandara (6).
 * - Realistic 12m Transjakarta / Transjabodetabek city buses with 4 wheels, roof AC,
 *   livery stripes, sloped windshields, and compact sloped-hood Mikrotrans minivans.
 * - Elevated 3D concrete viaduct decks + hexagonal support pillars for elevated lines
 *   (LRT Jakarta, LRT Jabodebek, MRT South Lebak Bulus–ASEAN, TJ Koridor 13).
 */

interface MeshBuffers {
  posBuf: WebGLBuffer;
  normBuf: WebGLBuffer;
  colBuf: WebGLBuffer;
  vertexCount: number;
}

class MeshBuilder {
  positions: number[] = [];
  normals: number[] = [];
  colors: number[] = [];

  private parseHex(hex: string): [number, number, number] {
    const clean = hex.startsWith("#") ? hex.slice(1) : hex;
    const n = parseInt(clean, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  addTri(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    nx: number,
    ny: number,
    nz: number,
    r: number,
    g: number,
    b: number
  ) {
    this.positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    this.normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    this.colors.push(r, g, b, r, g, b, r, g, b);
  }

  addQuad(
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    hex: string,
    explicitNormal?: [number, number, number]
  ) {
    const [r, g, bl] = this.parseHex(hex);
    let nx: number, ny: number, nz: number;
    if (explicitNormal) {
      [nx, ny, nz] = explicitNormal;
    } else {
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2];
      const vx = c[0] - a[0],
        vy = c[1] - a[1],
        vz = c[2] - a[2];
      nx = uy * vz - uz * vy;
      ny = uz * vx - ux * vz;
      nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
    }
    this.addTri(
      a[0],
      a[1],
      a[2],
      b[0],
      b[1],
      b[2],
      c[0],
      c[1],
      c[2],
      nx,
      ny,
      nz,
      r,
      g,
      bl
    );
    this.addTri(
      a[0],
      a[1],
      a[2],
      c[0],
      c[1],
      c[2],
      d[0],
      d[1],
      d[2],
      nx,
      ny,
      nz,
      r,
      g,
      bl
    );
  }

  /**
   * Axis-aligned box centered at (cx, cy, cz) with full dimensions (sx = width/right, sy = length/fwd, sz = height/up).
   */
  addBox(
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
    hex: string
  ) {
    const hx = sx / 2,
      hy = sy / 2,
      hz = sz / 2;
    const x0 = cx - hx,
      x1 = cx + hx;
    const y0 = cy - hy,
      y1 = cy + hy;
    const z0 = cz - hz,
      z1 = cz + hz;

    this.addQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], hex, [0, 0, 1]);
    this.addQuad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], hex, [0, 0, -1]);
    this.addQuad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], hex, [0, 1, 0]);
    this.addQuad([x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1], hex, [0, -1, 0]);
    this.addQuad([x1, y1, z0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], hex, [1, 0, 0]);
    this.addQuad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], hex, [-1, 0, 0]);
  }

  /**
   * Trapezoidal prism with independent top-front & top-back Y coordinates — builds realistic
   * sloped train noses, aerodynamic cab windshields, and angled Mikrotrans van hoods!
   */
  addSlopedPrism(
    width: number,
    yBackBot: number,
    yFrontBot: number,
    yBackTop: number,
    yFrontTop: number,
    zBot: number,
    zTop: number,
    hex: string,
    cx = 0
  ) {
    const x0 = cx - width / 2;
    const x1 = cx + width / 2;

    const flb: [number, number, number] = [x0, yFrontBot, zBot];
    const frb: [number, number, number] = [x1, yFrontBot, zBot];
    const blb: [number, number, number] = [x0, yBackBot, zBot];
    const brb: [number, number, number] = [x1, yBackBot, zBot];

    const flt: [number, number, number] = [x0, yFrontTop, zTop];
    const frt: [number, number, number] = [x1, yFrontTop, zTop];
    const blt: [number, number, number] = [x0, yBackTop, zTop];
    const brt: [number, number, number] = [x1, yBackTop, zTop];

    const fdy = yFrontTop - yFrontBot;
    const fdz = zTop - zBot;
    const flen = Math.hypot(fdz, -fdy) || 1;
    const fn: [number, number, number] = [0, fdz / flen, -fdy / flen];

    const bdy = yBackTop - yBackBot;
    const blen = Math.hypot(fdz, bdy) || 1;
    const bn: [number, number, number] = [0, -fdz / blen, bdy / blen];

    this.addQuad(blt, brt, frt, flt, hex, [0, 0, 1]);
    this.addQuad(flb, frb, brb, blb, hex, [0, 0, -1]);
    this.addQuad(flb, frb, frt, flt, hex, fn);
    this.addQuad(brb, blb, blt, brt, hex, bn);
    this.addQuad(frb, brb, brt, frt, hex, [1, 0, 0]);
    this.addQuad(blb, flb, flt, blt, hex, [-1, 0, 0]);
  }

  /**
   * 8-sided horizontal wheel cylinder along the X axle (used for bus, van & train bogie wheels).
   */
  addWheelX(
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    thickness: number,
    tireHex = "#18181B",
    hubHex = "#94A3B8"
  ) {
    const segs = 8;
    const x0 = cx - thickness / 2;
    const x1 = cx + thickness / 2;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0),
        s0 = Math.sin(a0);
      const c1 = Math.cos(a1),
        s1 = Math.sin(a1);
      const y0 = cy + c0 * radius,
        z0 = cz + s0 * radius;
      const y1 = cy + c1 * radius,
        z1 = cz + s1 * radius;

      const nmY = (c0 + c1) * 0.5;
      const nmZ = (s0 + s1) * 0.5;
      const nLen = Math.hypot(nmY, nmZ) || 1;
      this.addQuad(
        [x0, y0, z0],
        [x1, y0, z0],
        [x1, y1, z1],
        [x0, y1, z1],
        tireHex,
        [0, nmY / nLen, nmZ / nLen]
      );

      const [tr, tg, tb] = this.parseHex(i % 2 === 0 ? tireHex : hubHex);
      this.addTri(x1, cy, cz, x1, y0, z0, x1, y1, z1, 1, 0, 0, tr, tg, tb);
      this.addTri(x0, cy, cz, x0, y1, z1, x0, y0, z0, -1, 0, 0, tr, tg, tb);
    }
  }

  /**
   * Iconic 3D scissor pantograph (<) mounted on KRL & LRT roofs.
   */
  addPantograph(cy: number, roofZ: number, width: number) {
    this.addBox(0, cy, roofZ + 0.08, width * 0.52, 1.35, 0.14, "#475569");
    this.addSlopedPrism(
      0.16,
      cy - 0.55,
      cy - 0.35,
      cy + 0.45,
      cy + 0.65,
      roofZ + 0.14,
      roofZ + 0.72,
      "#334155",
      -0.32
    );
    this.addSlopedPrism(
      0.16,
      cy - 0.55,
      cy - 0.35,
      cy + 0.45,
      cy + 0.65,
      roofZ + 0.14,
      roofZ + 0.72,
      "#334155",
      0.32
    );
    this.addSlopedPrism(
      0.14,
      cy + 0.4,
      cy + 0.6,
      cy - 0.15,
      cy + 0.05,
      roofZ + 0.7,
      roofZ + 1.24,
      "#1E293B",
      0
    );
    this.addBox(0, cy - 0.05, roofZ + 1.28, width * 0.78, 0.28, 0.1, "#0F172A");
    this.addBox(0, cy - 0.05, roofZ + 1.33, width * 0.64, 0.14, 0.06, "#94A3B8");
  }

  upload(gl: WebGLRenderingContext | WebGL2RenderingContext): MeshBuffers {
    const posBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.positions), gl.STATIC_DRAW);

    const normBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.normals), gl.STATIC_DRAW);

    const colBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.colors), gl.STATIC_DRAW);

    return {
      posBuf,
      normBuf,
      colBuf,
      vertexCount: this.positions.length / 3,
    };
  }
}

/**
 * Builds an authentic low-poly rail carriage (lead, middle, pantograph, or tail).
 */
function buildRailCarMesh(
  mode: TransitMode,
  role: "lead" | "mid" | "panto" | "tail"
): MeshBuilder {
  const b = new MeshBuilder();
  const spec = REAL_FLEET_SPECS[mode];
  const len = spec.carLengthM * 0.96;
  const w = spec.carWidthM * 1.18;
  const h = spec.carHeightM * 1.12;
  const halfL = len / 2;
  const isEnd = role === "lead" || role === "tail";
  const noseLen = isEnd ? 2.4 : 0;
  const bodyLen = len - noseLen;
  const bodyCenterY =
    role === "lead" ? -noseLen / 2 : role === "tail" ? noseLen / 2 : 0;

  // Ground contact shadow pad
  b.addBox(0, 0, 0.04, w * 1.06, len * 0.96, 0.05, "#334155");

  // Dark undercarriage chassis + 4 bogie wheels
  b.addBox(0, bodyCenterY, 0.52, w * 0.86, bodyLen * 0.94, 0.56, "#1E293B");
  const bogieOff = len * 0.31;
  for (const by of [bogieOff, -bogieOff]) {
    b.addBox(0, by, 0.42, w * 0.96, 2.3, 0.38, "#0F172A");
    b.addWheelX(-w * 0.44, by + 0.65, 0.42, 0.42, 0.24);
    b.addWheelX(w * 0.44, by + 0.65, 0.42, 0.42, 0.24);
    b.addWheelX(-w * 0.44, by - 0.65, 0.42, 0.42, 0.24);
    b.addWheelX(w * 0.44, by - 0.65, 0.42, 0.42, 0.24);
  }

  // Main lower body + iconic livery waist stripe
  b.addBox(0, bodyCenterY, 0.8 + (h * 0.34) / 2, w, bodyLen, h * 0.34, spec.lowerColor);
  b.addBox(
    0,
    bodyCenterY,
    0.8 + h * 0.34 + 0.16,
    w * 1.025,
    bodyLen * 1.004,
    0.34,
    spec.stripeColor
  );

  // Dark window recess band + crisp separated side door pillars
  const winBot = 0.8 + h * 0.34 + 0.32;
  const winH = h * 0.29;
  b.addBox(0, bodyCenterY, winBot + winH / 2, w * 0.96, bodyLen * 0.98, winH, spec.glassColor);

  const pillarCount = 5;
  for (let p = 0; p < pillarCount; p++) {
    const frac = (p + 0.5) / pillarCount - 0.5;
    const py = bodyCenterY + frac * (bodyLen * 0.86);
    b.addBox(0, py, winBot + winH / 2, w * 1.005, 0.68, winH * 1.02, spec.lowerColor);
  }

  // Upper body + roof-edge livery trim + chamfered roof shell
  const upperBot = winBot + winH;
  const upperH = h - upperBot;
  b.addBox(0, bodyCenterY, upperBot + upperH * 0.35, w * 1.01, bodyLen, upperH * 0.55, spec.stripeColor);
  b.addSlopedPrism(
    w * 0.92,
    bodyCenterY - bodyLen / 2,
    bodyCenterY + bodyLen / 2,
    bodyCenterY - bodyLen / 2 + 0.15,
    bodyCenterY + bodyLen / 2 - 0.15,
    upperBot + upperH * 0.58,
    h + 0.18,
    spec.roofColor
  );

  // Roof HVAC / AC pods + 3D Pantograph
  const roofZ = h + 0.18;
  if (role === "panto" || (mode === "lrt_jakarta" && role === "lead")) {
    b.addPantograph(bodyCenterY + bodyLen * 0.18, roofZ, w);
    b.addBox(0, bodyCenterY - bodyLen * 0.25, roofZ + 0.22, w * 0.54, 2.8, 0.42, spec.acColor);
  } else {
    b.addBox(0, bodyCenterY + bodyLen * 0.24, roofZ + 0.22, w * 0.54, 2.6, 0.42, spec.acColor);
    b.addBox(0, bodyCenterY - bodyLen * 0.24, roofZ + 0.22, w * 0.54, 2.6, 0.42, spec.acColor);
  }

  // Inter-car dark accordion gangway diaphragm
  if (role !== "lead") {
    b.addBox(0, halfL + 0.28, h * 0.56, w * 0.72, 0.65, h * 0.62, "#1E293B");
  }
  if (role !== "tail") {
    b.addBox(0, -halfL - 0.28, h * 0.56, w * 0.72, 0.65, h * 0.62, "#1E293B");
  }

  // Aerodynamic sloped front / tail cab nose
  if (isEnd) {
    const dir = role === "lead" ? 1 : -1;
    const baseEdge = dir * (halfL - noseLen);
    const tipBot = dir * (halfL + 0.25);
    const tipMid = dir * (halfL - 0.15);
    const tipTop = dir * (halfL - 1.15);

    const yB0 = Math.min(baseEdge, tipBot);
    const yB1 = Math.max(baseEdge, tipBot);
    const yM0 = Math.min(baseEdge, tipMid);
    const yM1 = Math.max(baseEdge, tipMid);
    const yT0 = Math.min(baseEdge, tipTop);
    const yT1 = Math.max(baseEdge, tipTop);

    b.addSlopedPrism(w * 0.96, yB0, yB1, yM0, yM1, 0.55, winBot + 0.08, spec.noseColor);
    b.addSlopedPrism(
      w * 0.9,
      role === "lead" ? baseEdge : tipMid,
      role === "lead" ? tipMid : baseEdge,
      role === "lead" ? baseEdge : tipTop,
      role === "lead" ? tipTop : baseEdge,
      winBot + 0.06,
      h - 0.05,
      "#0B1120"
    );
    b.addSlopedPrism(
      w * 0.92,
      yT0,
      yT1,
      role === "lead" ? baseEdge : baseEdge - 0.4,
      role === "lead" ? baseEdge + 0.4 : baseEdge,
      h - 0.12,
      roofZ,
      spec.noseColor
    );

    const lampColor = role === "lead" ? "#FEF08A" : "#EF4444";
    const lampY = tipBot + dir * 0.02;
    b.addBox(-w * 0.3, lampY, 1.18, 0.48, 0.18, 0.28, lampColor);
    b.addBox(w * 0.3, lampY, 1.18, 0.48, 0.18, 0.28, lampColor);
    b.addBox(0, tipBot + dir * 0.1, 0.52, w * 0.52, 0.34, 0.32, "#0F172A");
  }

  return b;
}

/**
 * Builds an authentic low-poly 12m Transjakarta / Transjabodetabek city bus.
 */
function buildCityBusMesh(
  lowerHex: string,
  stripeHex: string,
  roofHex: string,
  acHex: string
): MeshBuilder {
  const b = new MeshBuilder();
  const len = 13.8;
  const w = 3.1;
  const h = 3.8;
  const halfL = len / 2;

  b.addBox(0, 0, 0.04, w * 1.08, len * 0.98, 0.05, "#334155");
  b.addBox(0, 0, 0.52, w * 0.92, len * 0.98, 0.42, "#1E293B");
  b.addBox(0, halfL - 0.18, 0.65, w * 1.02, 0.45, 0.48, "#0F172A");
  b.addBox(0, -halfL + 0.18, 0.65, w * 1.02, 0.45, 0.48, "#0F172A");

  const wheelY = len * 0.3;
  b.addWheelX(-w * 0.46, wheelY, 0.58, 0.58, 0.36);
  b.addWheelX(w * 0.46, wheelY, 0.58, 0.58, 0.36);
  b.addWheelX(-w * 0.46, -wheelY, 0.58, 0.58, 0.36);
  b.addWheelX(w * 0.46, -wheelY, 0.58, 0.58, 0.36);

  b.addBox(0, -0.2, 1.32, w, len - 0.6, 1.24, lowerHex);
  b.addSlopedPrism(w, halfL - 0.7, halfL, halfL - 0.7, halfL - 0.25, 0.72, 1.94, lowerHex);

  const winBot = 1.92;
  const winH = 1.24;
  b.addSlopedPrism(
    w * 0.96,
    -halfL + 0.25,
    halfL - 0.02,
    -halfL + 0.28,
    halfL - 0.45,
    winBot,
    winBot + winH,
    "#0B1120"
  );

  for (const frac of [-0.34, -0.1, 0.14, 0.36]) {
    b.addBox(0, frac * len, winBot + winH / 2, w * 1.005, 0.38, winH * 1.01, roofHex);
  }

  b.addSlopedPrism(
    w * 0.98,
    -halfL + 0.15,
    halfL - 0.42,
    -halfL + 0.3,
    halfL - 0.65,
    winBot + winH,
    h,
    roofHex
  );
  b.addBox(0, -0.2, h + 0.08, w * 0.26, len * 0.76, 0.14, stripeHex);
  b.addBox(0, -0.8, h + 0.32, w * 0.62, 3.6, 0.46, acHex);

  b.addBox(0, halfL - 0.42, winBot + winH + 0.18, w * 0.58, 0.18, 0.28, "#F59E0B");
  b.addBox(-w * 0.34, halfL + 0.02, 1.02, 0.46, 0.16, 0.24, "#FEF08A");
  b.addBox(w * 0.34, halfL + 0.02, 1.02, 0.46, 0.16, 0.24, "#FEF08A");
  b.addBox(-w * 0.34, -halfL - 0.02, 1.15, 0.46, 0.16, 0.28, "#EF4444");
  b.addBox(w * 0.34, -halfL - 0.02, 1.15, 0.46, 0.16, 0.28, "#EF4444");

  return b;
}

/**
 * Builds an authentic compact Mikrotrans JakLingko AC minivan with sloped front hood.
 */
function buildMikrotransVanMesh(): MeshBuilder {
  const b = new MeshBuilder();
  const len = 6.2;
  const w = 2.35;
  const h = 2.55;
  const halfL = len / 2;

  b.addBox(0, 0, 0.04, w * 1.1, len * 0.96, 0.05, "#334155");

  const wheelY = len * 0.29;
  b.addWheelX(-w * 0.45, wheelY, 0.44, 0.44, 0.28);
  b.addWheelX(w * 0.45, wheelY, 0.44, 0.44, 0.28);
  b.addWheelX(-w * 0.45, -wheelY, 0.44, 0.44, 0.28);
  b.addWheelX(w * 0.45, -wheelY, 0.44, 0.44, 0.28);

  b.addBox(0, -0.55, 0.95, w, len - 1.3, 1.02, "#2563EB");
  b.addBox(0, -0.55, 1.38, w * 1.02, len - 1.28, 0.22, "#0F766E");
  b.addSlopedPrism(w * 0.96, halfL - 1.3, halfL, halfL - 1.3, halfL - 0.45, 0.48, 1.44, "#1D4ED8");

  b.addSlopedPrism(
    w * 0.92,
    -halfL + 0.2,
    halfL - 0.5,
    -halfL + 0.26,
    halfL - 1.35,
    1.44,
    2.25,
    "#0B1120"
  );

  b.addSlopedPrism(
    w * 0.94,
    -halfL + 0.2,
    halfL - 1.3,
    -halfL + 0.35,
    halfL - 1.5,
    2.25,
    h,
    "#F8FAFC"
  );
  b.addBox(0, -0.6, h + 0.14, w * 0.48, 1.4, 0.24, "#94A3B8");

  b.addBox(-w * 0.32, halfL + 0.02, 0.88, 0.38, 0.14, 0.22, "#FEF08A");
  b.addBox(w * 0.32, halfL + 0.02, 0.88, 0.38, 0.14, 0.22, "#FEF08A");
  b.addBox(-w * 0.32, -halfL - 0.02, 0.98, 0.36, 0.14, 0.24, "#EF4444");
  b.addBox(w * 0.32, -halfL - 0.02, 0.98, 0.36, 0.14, 0.24, "#EF4444");

  return b;
}

const VIADUCT_ANCHOR_LNG = 106.845;
const VIADUCT_ANCHOR_LAT = -6.22;

export const ELEVATED_LINE_HEIGHTS: Record<string, { heightM: number; maxFraction?: number }> = {
  "lrtjkt-1": { heightM: 9.6 },
  "lrtjbd-cibubur": { heightM: 9.8 },
  "lrtjbd-bekasi": { heightM: 9.8 },
  "mrt-ns": { heightM: 9.2, maxFraction: 0.56 },
  "tj-kor13": { heightM: 8.6 },
};

export function getVehicleElevationM(lineId: string, progressFraction: number): number {
  const cfg = ELEVATED_LINE_HEIGHTS[lineId];
  if (!cfg) return 0;
  if (cfg.maxFraction !== undefined) {
    if (progressFraction > cfg.maxFraction + 0.04) return 0;
    if (progressFraction > cfg.maxFraction) {
      const t = 1 - (progressFraction - cfg.maxFraction) / 0.04;
      return Math.max(0, cfg.heightM * t);
    }
  }
  return cfg.heightM;
}

function buildElevatedViaductMesh(tracks: IndexedLineTrack[]): MeshBuilder {
  const b = new MeshBuilder();
  const anchorMerc = maplibregl.MercatorCoordinate.fromLngLat(
    [VIADUCT_ANCHOR_LNG, VIADUCT_ANCHOR_LAT],
    0
  );
  const meterScale = anchorMerc.meterInMercatorCoordinateUnits();

  const toLocal = (lng: number, lat: number): [number, number] => {
    const mc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
    return [(mc.x - anchorMerc.x) / meterScale, (mc.y - anchorMerc.y) / meterScale];
  };

  for (const track of tracks) {
    const cfg = ELEVATED_LINE_HEIGHTS[track.line.id];
    if (!cfg || track.coords.length < 2) continue;

    const deckZ = cfg.heightM;
    const deckThick = 1.65;
    const halfW = track.isRail ? 6.0 : 5.2;
    const maxDist =
      cfg.maxFraction !== undefined
        ? track.totalMeters * cfg.maxFraction
        : track.totalMeters;

    let pillarAccum = 24;

    for (let i = 1; i < track.coords.length; i++) {
      const segEndDist = track.cumDistMeters[i];
      if (segEndDist > maxDist) break;

      const [x0, y0] = toLocal(track.coords[i - 1][0], track.coords[i - 1][1]);
      const [x1, y1] = toLocal(track.coords[i][0], track.coords[i][1]);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 1.5) continue;

      const px = (-dy / segLen) * halfW;
      const py = (dx / segLen) * halfW;

      const zTop = deckZ;
      const zBot = deckZ - deckThick;
      const zRail = deckZ + 0.55;

      b.addQuad(
        [x0 - px, y0 - py, zTop],
        [x0 + px, y0 + py, zTop],
        [x1 + px, y1 + py, zTop],
        [x1 - px, y1 - py, zTop],
        "#E5E7EB",
        [0, 0, 1]
      );
      b.addQuad(
        [x0 + px, y0 + py, zBot],
        [x0 - px, y0 - py, zBot],
        [x1 - px, y1 - py, zBot],
        [x1 + px, y1 + py, zBot],
        "#94A3B8",
        [0, 0, -1]
      );
      const lnX = -dy / segLen,
        lnY = dx / segLen;
      b.addQuad(
        [x0 + px, y0 + py, zBot],
        [x1 + px, y1 + py, zBot],
        [x1 + px, y1 + py, zRail],
        [x0 + px, y0 + py, zRail],
        "#D1D5DB",
        [lnX, lnY, 0]
      );
      b.addQuad(
        [x1 - px, y1 - py, zBot],
        [x0 - px, y0 - py, zBot],
        [x0 - px, y0 - py, zRail],
        [x1 - px, y1 - py, zRail],
        "#CBD5E1",
        [-lnX, -lnY, 0]
      );

      const rOff = halfW * 0.45;
      const rx = (-dy / segLen) * rOff;
      const ry = (dx / segLen) * rOff;
      const rw = (-dy / segLen) * 0.42;
      const rwy = (dx / segLen) * 0.42;
      for (const sgn of [-1, 1]) {
        const ox = rx * sgn;
        const oy = ry * sgn;
        b.addQuad(
          [x0 + ox - rw, y0 + oy - rwy, zTop + 0.05],
          [x0 + ox + rw, y0 + oy + rwy, zTop + 0.05],
          [x1 + ox + rw, y1 + oy + rwy, zTop + 0.05],
          [x1 + ox - rw, y1 + oy - rwy, zTop + 0.05],
          "#475569",
          [0, 0, 1]
        );
      }

      let cursor = pillarAccum;
      while (cursor <= segLen) {
        const t = cursor / segLen;
        const cx = x0 + dx * t;
        const cy = y0 + dy * t;
        const rad = 1.55;
        const sides = 6;
        for (let s = 0; s < sides; s++) {
          const a0 = (s / sides) * Math.PI * 2;
          const a1 = ((s + 1) / sides) * Math.PI * 2;
          const c0 = Math.cos(a0),
            s0 = Math.sin(a0);
          const c1 = Math.cos(a1),
            s1 = Math.sin(a1);
          const nx = (c0 + c1) * 0.5;
          const ny = (s0 + s1) * 0.5;
          const nlen = Math.hypot(nx, ny) || 1;
          b.addQuad(
            [cx + c0 * rad, cy + s0 * rad, 0],
            [cx + c1 * rad, cy + s1 * rad, 0],
            [cx + c1 * rad, cy + s1 * rad, zBot + 0.1],
            [cx + c0 * rad, cy + s0 * rad, zBot + 0.1],
            "#94A3B8",
            [nx / nlen, ny / nlen, 0]
          );
        }
        cursor += 34;
      }
      pillarAccum = cursor - segLen;
    }
  }

  return b;
}

/**
 * 64-bit JS 4×4 column-major matrix multiply: out = A * B.
 */
function multiplyMat4ToFloat32(
  a: ArrayLike<number>,
  b: ArrayLike<number>,
  out: Float32Array
) {
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
}

const VERT_SRC = `
precision highp float;
attribute vec3 a_pos;
attribute vec3 a_norm;
attribute vec3 a_col;

uniform mat4 u_mvp;
uniform vec2 u_rot;
uniform float u_isViaduct;

varying vec3 v_col;
varying vec3 v_worldNorm;

void main() {
  gl_Position = u_mvp * vec4(a_pos, 1.0);
  v_col = a_col;
  if (u_isViaduct > 0.5) {
    v_worldNorm = a_norm;
  } else {
    float s = u_rot.x;
    float c = u_rot.y;
    v_worldNorm = vec3(
      a_norm.x * c + a_norm.y * s,
      a_norm.x * s - a_norm.y * c,
      a_norm.z
    );
  }
}
`;

const FRAG_SRC = `
precision mediump float;
varying vec3 v_col;
varying vec3 v_worldNorm;

uniform float u_dark;

void main() {
  vec3 n = normalize(v_worldNorm);
  vec3 sunDir = normalize(vec3(0.42, 0.36, 0.83));
  float ndotl = max(dot(n, sunDir), 0.0);
  float fill = max(dot(n, normalize(vec3(-0.4, -0.3, 0.5))), 0.0) * 0.16;
  float ambient = u_dark > 0.5 ? 0.50 : 0.62;
  float shade = min(1.06, ambient + ndotl * 0.42 + fill);
  gl_FragColor = vec4(v_col * shade, 1.0);
}
`;

function compileShader(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export interface Fleet3DLayerController {
  layer: maplibregl.CustomLayerInterface;
  setState: (
    tracks: IndexedLineTrack[],
    vehicles: SimulatedVehicle[],
    showVehicles: boolean,
    showViaducts: boolean,
    isDark: boolean
  ) => void;
  rebuildViaducts: (tracks: IndexedLineTrack[]) => void;
}

export function createWebGL3DFleetLayer(
  layerId = "jabotran-3d-fleet"
): Fleet3DLayerController {
  let glCtx: WebGLRenderingContext | WebGL2RenderingContext | null = null;
  let mapInstance: maplibregl.Map | null = null;
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let aPos = -1;
  let aNorm = -1;
  let aCol = -1;
  let uMvp: WebGLUniformLocation | null = null;
  let uRot: WebGLUniformLocation | null = null;
  let uIsViaduct: WebGLUniformLocation | null = null;
  let uDark: WebGLUniformLocation | null = null;

  const meshes = new Map<string, MeshBuffers>();
  let viaductMesh: MeshBuffers | null = null;
  let viaductNeedsRebuild = false;

  let curTracks: IndexedLineTrack[] = [];
  let curVehicles: SimulatedVehicle[] = [];
  let curShowVehicles = false;
  let curShowViaducts = false;
  let curIsDark = false;

  const modelMat = new Float64Array(16);
  const mvpFloat = new Float32Array(16);

  const uploadViaductIfReady = () => {
    if (!glCtx || curTracks.length === 0) return;
    if (viaductMesh) {
      glCtx.deleteBuffer(viaductMesh.posBuf);
      glCtx.deleteBuffer(viaductMesh.normBuf);
      glCtx.deleteBuffer(viaductMesh.colBuf);
      viaductMesh = null;
    }
    const built = buildElevatedViaductMesh(curTracks);
    if (built.positions.length > 0) {
      viaductMesh = built.upload(glCtx);
    }
    viaductNeedsRebuild = false;
  };

  const drawMesh = (
    gl: WebGLRenderingContext | WebGL2RenderingContext,
    mesh: MeshBuffers
  ) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normBuf);
    gl.enableVertexAttribArray(aNorm);
    gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.colBuf);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.TRIANGLES, 0, mesh.vertexCount);
  };

  const layer: maplibregl.CustomLayerInterface = {
    id: layerId,
    type: "custom",
    renderingMode: "3d",

    onAdd(map, gl) {
      mapInstance = map;
      glCtx = gl;

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      if (!vs || !fs) return;

      const prog = gl.createProgram();
      if (!prog) return;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        return;
      }

      program = prog;
      if ("createVertexArray" in gl) {
        vao = (gl as WebGL2RenderingContext).createVertexArray();
      }
      aPos = gl.getAttribLocation(prog, "a_pos");
      aNorm = gl.getAttribLocation(prog, "a_norm");
      aCol = gl.getAttribLocation(prog, "a_col");
      uMvp = gl.getUniformLocation(prog, "u_mvp");
      uRot = gl.getUniformLocation(prog, "u_rot");
      uIsViaduct = gl.getUniformLocation(prog, "u_isViaduct");
      uDark = gl.getUniformLocation(prog, "u_dark");

      const railModes: TransitMode[] = [
        "krl",
        "mrt",
        "lrt_jabodebek",
        "lrt_jakarta",
        "ka_bandara",
      ];
      for (const m of railModes) {
        meshes.set(`${m}:lead`, buildRailCarMesh(m, "lead").upload(gl));
        meshes.set(`${m}:mid`, buildRailCarMesh(m, "mid").upload(gl));
        meshes.set(`${m}:panto`, buildRailCarMesh(m, "panto").upload(gl));
        meshes.set(`${m}:tail`, buildRailCarMesh(m, "tail").upload(gl));
      }

      meshes.set(
        "bus:tj-green",
        buildCityBusMesh("#15803D", "#22C55E", "#F8FAFC", "#CBD5E1").upload(gl)
      );
      meshes.set(
        "bus:tj-blue",
        buildCityBusMesh("#0284C7", "#38BDF8", "#F8FAFC", "#CBD5E1").upload(gl)
      );
      meshes.set(
        "bus:tj-teal",
        buildCityBusMesh("#0F766E", "#2DD4BF", "#F8FAFC", "#CBD5E1").upload(gl)
      );
      meshes.set(
        "bus:tjabo",
        buildCityBusMesh("#C2410C", "#FB923C", "#FFF7ED", "#D6D3D1").upload(gl)
      );
      meshes.set("bus:mikro", buildMikrotransVanMesh().upload(gl));

      if (curTracks.length > 0) {
        uploadViaductIfReady();
      }
    },

    onRemove(_map, gl) {
      for (const m of meshes.values()) {
        gl.deleteBuffer(m.posBuf);
        gl.deleteBuffer(m.normBuf);
        gl.deleteBuffer(m.colBuf);
      }
      meshes.clear();
      if (viaductMesh) {
        gl.deleteBuffer(viaductMesh.posBuf);
        gl.deleteBuffer(viaductMesh.normBuf);
        gl.deleteBuffer(viaductMesh.colBuf);
        viaductMesh = null;
      }
      if (vao && "deleteVertexArray" in gl) {
        (gl as WebGL2RenderingContext).deleteVertexArray(vao);
        vao = null;
      }
      if (program) {
        gl.deleteProgram(program);
        program = null;
      }
      glCtx = null;
      mapInstance = null;
    },

    render(gl, options) {
      if (!program || !mapInstance) return;
      const zoom = mapInstance.getZoom();
      if (zoom < 13.8) return;
      if (!curShowVehicles && !curShowViaducts) return;

      if (viaductNeedsRebuild && curTracks.length > 0) {
        uploadViaductIfReady();
      }

      const projMat = options.defaultProjectionData?.mainMatrix;
      if (!projMat) return;

      const isGl2 = "bindVertexArray" in gl;
      if (isGl2) {
        (gl as WebGL2RenderingContext).bindVertexArray(vao);
      }

      gl.useProgram(program);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
      gl.depthRange(0.0, 1.0);
      // Clear MapLibre's 2D sublayer depth buffer so 3D trains, buses & elevated viaducts
      // ALWAYS stand cleanly ABOVE 2D corridor lines/casings while still depth-testing
      // accurately against each other (trains on top of viaducts, roofs above wheels)!
      gl.clearDepth(1.0);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);

      gl.uniform1f(uDark, curIsDark ? 1.0 : 0.0);

      // 1. Draw Elevated Concrete Viaducts & Pillars (3D mode at close zoom >= 14.3)
      if (curShowViaducts && zoom >= 14.3 && viaductMesh) {
        const anchorMerc = maplibregl.MercatorCoordinate.fromLngLat(
          [VIADUCT_ANCHOR_LNG, VIADUCT_ANCHOR_LAT],
          0
        );
        const s = anchorMerc.meterInMercatorCoordinateUnits();
        modelMat[0] = s;
        modelMat[1] = 0;
        modelMat[2] = 0;
        modelMat[3] = 0;
        modelMat[4] = 0;
        modelMat[5] = s;
        modelMat[6] = 0;
        modelMat[7] = 0;
        modelMat[8] = 0;
        modelMat[9] = 0;
        modelMat[10] = s;
        modelMat[11] = 0;
        modelMat[12] = anchorMerc.x;
        modelMat[13] = anchorMerc.y;
        modelMat[14] = anchorMerc.z;
        modelMat[15] = 1;

        multiplyMat4ToFloat32(projMat, modelMat, mvpFloat);
        gl.uniformMatrix4fv(uMvp, false, mvpFloat);
        gl.uniform2f(uRot, 0, -1);
        gl.uniform1f(uIsViaduct, 1.0);
        drawMesh(gl, viaductMesh);
      }

      if (!curShowVehicles || curVehicles.length === 0) {
        if (isGl2) {
          (gl as WebGL2RenderingContext).bindVertexArray(null);
        }
        return;
      }

      // 2. Draw Viewport-Culled Low-Poly 3D Trains, Buses & Mikrotrans Vans
      const b = mapInstance.getBounds();
      const pad = 0.008;
      const west = b.getWest() - pad;
      const east = b.getEast() + pad;
      const south = b.getSouth() - pad;
      const north = b.getNorth() + pad;

      gl.uniform1f(uIsViaduct, 0.0);

      for (let i = 0; i < curVehicles.length; i++) {
        const v = curVehicles[i];
        if (v.lng < west || v.lng > east || v.lat < south || v.lat > north) {
          continue;
        }

        const track = curTracks[v.trackIndex];
        if (!track) continue;

        const spec = REAL_FLEET_SPECS[v.mode];
        const reverse = v.direction === "reverse";
        const carLen = spec.carLengthM * 0.96;
        const lateralLaneShiftM = v.isRail ? 2.8 : 2.3;

        const zoomScale =
          zoom < 16.5 ? 1.35 + ((16.5 - zoom) / 2.7) * 0.55 : 1.32;

        const scaledCarLen = carLen * zoomScale;
        const scaledPitchM = (carLen + spec.gapM) * zoomScale;
        const scaledHalfLen = scaledCarLen / 2;

        for (let c = 0; c < spec.carCount; c++) {
          const carCenterDist = reverse
            ? v.headDistMeters + scaledHalfLen + c * scaledPitchM
            : v.headDistMeters - scaledHalfLen - c * scaledPitchM;

          if (carCenterDist < 0 || carCenterDist > track.totalMeters) continue;

          const sample = sampleTrackAtMeters(track, carCenterDist, reverse);
          const rad = (sample.bearing * Math.PI) / 180;
          const sinB = Math.sin(rad);
          const cosB = Math.cos(rad);

          const clng = sample.lng + (lateralLaneShiftM * cosB) / METERS_PER_DEG_LNG;
          const clat = sample.lat - (lateralLaneShiftM * sinB) / METERS_PER_DEG_LAT;

          const progressFrac =
            track.totalMeters > 0 ? carCenterDist / track.totalMeters : 0;
          const baseElev = curShowViaducts
            ? getVehicleElevationM(v.lineId, progressFrac)
            : 0;
          const elevM = baseElev > 0 ? baseElev + 0.12 : 0;

          const merc = maplibregl.MercatorCoordinate.fromLngLat(
            [clng, clat],
            elevM
          );
          const s = merc.meterInMercatorCoordinateUnits() * zoomScale;

          modelMat[0] = cosB * s;
          modelMat[1] = sinB * s;
          modelMat[2] = 0;
          modelMat[3] = 0;
          modelMat[4] = sinB * s;
          modelMat[5] = -cosB * s;
          modelMat[6] = 0;
          modelMat[7] = 0;
          modelMat[8] = 0;
          modelMat[9] = 0;
          modelMat[10] = s;
          modelMat[11] = 0;
          modelMat[12] = merc.x;
          modelMat[13] = merc.y;
          modelMat[14] = merc.z;
          modelMat[15] = 1;

          multiplyMat4ToFloat32(projMat, modelMat, mvpFloat);
          gl.uniformMatrix4fv(uMvp, false, mvpFloat);
          gl.uniform2f(uRot, sinB, cosB);

          let meshKey: string;
          if (v.isRail) {
            if (c === 0) {
              meshKey = `${v.mode}:lead`;
            } else if (c === spec.carCount - 1) {
              meshKey = `${v.mode}:tail`;
            } else if (
              (v.mode === "krl" && (c === 2 || c === 5 || c === 8)) ||
              (v.mode === "lrt_jakarta" && c === 1)
            ) {
              meshKey = `${v.mode}:panto`;
            } else {
              meshKey = `${v.mode}:mid`;
            }
          } else if (v.mode === "jaklingko") {
            meshKey = "bus:mikro";
          } else if (v.mode === "transjabodetabek") {
            meshKey = "bus:tjabo";
          } else {
            if (v.lineId === "tj-kor9") {
              meshKey = "bus:tj-teal";
            } else {
              meshKey = v.variantIndex === 0 ? "bus:tj-green" : "bus:tj-blue";
            }
          }

          const mesh = meshes.get(meshKey);
          if (mesh) {
            drawMesh(gl, mesh);
          }
        }
      }

      if (isGl2) {
        (gl as WebGL2RenderingContext).bindVertexArray(null);
      }
    },
  };

  return {
    layer,
    setState(tracks, vehicles, showVehicles, showViaducts, isDark) {
      if (tracks !== curTracks) {
        curTracks = tracks;
        viaductNeedsRebuild = true;
      }
      curVehicles = vehicles;
      curShowVehicles = showVehicles;
      curShowViaducts = showViaducts;
      curIsDark = isDark;
    },
    rebuildViaducts(tracks) {
      curTracks = tracks;
      viaductNeedsRebuild = true;
    },
  };
}
