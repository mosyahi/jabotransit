/**
 * Authentic Jakarta & Jabodetabek 3D Low-Poly Geometry Library (Pure WebGL, Zero Three.js).
 * Shared identically by:
 *  - Interactive 3D Design Showroom (/showroom-3d)
 *  - Live MapLibre GL 3D Custom Layer (src/lib/webgl3dFleet.ts)
 *
 * Coordinate convention (meters):
 *  +X = Right, +Y = Forward (North / Travel direction), +Z = Up
 */

export interface MeshBuffers {
  posBuf: WebGLBuffer;
  normBuf: WebGLBuffer;
  colBuf: WebGLBuffer;
  vertexCount: number;
}

export class MeshBuilder {
  positions: number[] = [];
  normals: number[] = [];
  colors: number[] = [];

  parseHex(hex: string): [number, number, number] {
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
    this.addTri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], nx, ny, nz, r, g, bl);
    this.addTri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], nx, ny, nz, r, g, bl);
  }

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
   * Trapezoidal prism with independent top-front & top-back Y coordinates and optional width taper!
   */
  addSlopedPrism(
    widthBot: number,
    yBackBot: number,
    yFrontBot: number,
    yBackTop: number,
    yFrontTop: number,
    zBot: number,
    zTop: number,
    hex: string,
    cx = 0,
    widthTop = widthBot
  ) {
    const xb0 = cx - widthBot / 2,
      xb1 = cx + widthBot / 2;
    const xt0 = cx - widthTop / 2,
      xt1 = cx + widthTop / 2;

    const flb: [number, number, number] = [xb0, yFrontBot, zBot];
    const frb: [number, number, number] = [xb1, yFrontBot, zBot];
    const blb: [number, number, number] = [xb0, yBackBot, zBot];
    const brb: [number, number, number] = [xb1, yBackBot, zBot];

    const flt: [number, number, number] = [xt0, yFrontTop, zTop];
    const frt: [number, number, number] = [xt1, yFrontTop, zTop];
    const blt: [number, number, number] = [xt0, yBackTop, zTop];
    const brt: [number, number, number] = [xt1, yBackTop, zTop];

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
   * Sculpted aerodynamic bullet nose cone tapering in BOTH width (X) and height (Z) toward +Y or -Y!
   * Builds luxury Whoosh-style MRT Ratangga & sleek modern LRT noses.
   */
  addBulletNose(
    yBase: number,
    dir: 1 | -1,
    noseLen: number,
    wBase: number,
    zBot: number,
    zTop: number,
    bodyHex: string,
    visorHex: string,
    accentHex: string,
    ledHex: string
  ) {
    const slices = 5;
    const ring = (t: number): Array<[number, number, number]> => {
      // Smooth aerodynamic bullet profile
      const y = yBase + dir * noseLen * t;
      const wScale = Math.pow(1 - t * 0.72, 0.78);
      const hw = (wBase * 0.5) * wScale;
      const zB = zBot + t * 0.28;
      const zMid = zBot + (zTop - zBot) * (0.52 - t * 0.16);
      const zT = zTop - Math.pow(t, 1.35) * (zTop - zBot) * 0.56;
      const hwTop = hw * 0.78;
      return [
        [-hw * 0.88, y, zB],
        [hw * 0.88, y, zB],
        [hw, y, zMid],
        [hwTop, y, zT],
        [-hwTop, y, zT],
        [-hw, y, zMid],
      ];
    };

    const rings = Array.from({ length: slices + 1 }, (_, i) => ring(i / slices));
    for (let i = 0; i < slices; i++) {
      const r0 = rings[i];
      const r1 = rings[i + 1];
      const isVisorBand = i >= 1 && i <= 3;
      const isAccentLower = i === 1 || i === 2;
      // Bottom
      this.addQuad(r0[0], r0[1], r1[1], r1[0], "#1E293B");
      // Right lower skirt
      this.addQuad(r0[1], r0[2], r1[2], r1[1], isAccentLower ? accentHex : bodyHex);
      // Right upper visor / cabin
      this.addQuad(r0[2], r0[3], r1[3], r1[2], isVisorBand ? visorHex : bodyHex);
      // Roof / brow slope
      this.addQuad(r0[3], r0[4], r1[4], r1[3], isVisorBand ? visorHex : bodyHex);
      // Left upper visor / cabin
      this.addQuad(r0[4], r0[5], r1[5], r1[4], isVisorBand ? visorHex : bodyHex);
      // Left lower skirt
      this.addQuad(r0[5], r0[0], r1[0], r1[5], isAccentLower ? accentHex : bodyHex);
    }
    // Rounded nose tip cap
    const tip = rings[slices];
    this.addQuad(tip[0], tip[1], tip[2], tip[5], accentHex);
    this.addQuad(tip[5], tip[2], tip[3], tip[4], bodyHex);

    // Sleek glowing LED headlight slits
    const tipY = yBase + dir * (noseLen * 0.84);
    const lampZ = zBot + 0.68;
    const lampCol = dir > 0 ? ledHex : "#EF4444";
    this.addBox(-wBase * 0.25, tipY, lampZ, 0.42, 0.32, 0.14, lampCol);
    this.addBox(wBase * 0.25, tipY, lampZ, 0.42, 0.32, 0.14, lampCol);
  }

  addCylinderZ(
    cx: number,
    cy: number,
    zBot: number,
    zTop: number,
    rBot: number,
    rTop: number,
    hex: string,
    segs = 8,
    capTop = true,
    capBot = false
  ) {
    const [r, g, b] = this.parseHex(hex);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0),
        s0 = Math.sin(a0);
      const c1 = Math.cos(a1),
        s1 = Math.sin(a1);

      const p0: [number, number, number] = [cx + c0 * rBot, cy + s0 * rBot, zBot];
      const p1: [number, number, number] = [cx + c1 * rBot, cy + s1 * rBot, zBot];
      const p2: [number, number, number] = [cx + c1 * rTop, cy + s1 * rTop, zTop];
      const p3: [number, number, number] = [cx + c0 * rTop, cy + s0 * rTop, zTop];

      const nx = (c0 + c1) * 0.5;
      const ny = (s0 + s1) * 0.5;
      const nlen = Math.hypot(nx, ny) || 1;
      this.addQuad(p0, p1, p2, p3, hex, [nx / nlen, ny / nlen, 0.12]);

      if (capTop && rTop > 0.001) {
        this.addTri(cx, cy, zTop, p3[0], p3[1], zTop, p2[0], p2[1], zTop, 0, 0, 1, r, g, b);
      }
      if (capBot && rBot > 0.001) {
        this.addTri(cx, cy, zBot, p1[0], p1[1], zBot, p0[0], p0[1], zBot, 0, 0, -1, r, g, b);
      }
    }
  }

  addGroundDisc(cx: number, cy: number, z: number, radius: number, hex = "#CBD5E1", segs = 12) {
    const [r, g, b] = this.parseHex(hex);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      this.addTri(
        cx,
        cy,
        z,
        cx + Math.cos(a0) * radius,
        cy + Math.sin(a0) * radius,
        z,
        cx + Math.cos(a1) * radius,
        cy + Math.sin(a1) * radius,
        z,
        0,
        0,
        1,
        r,
        g,
        b
      );
    }
  }

  addOrganicSphere(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    hex: string,
    rings = 5,
    sectors = 9
  ) {
    const [r, g, b] = this.parseHex(hex);
    const ringPts: Array<Array<[number, number, number]>> = [];
    for (let ri = 0; ri <= rings; ri++) {
      const phi = (ri / rings) * Math.PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const pts: Array<[number, number, number]> = [];
      for (let si = 0; si < sectors; si++) {
        const theta = ((si + (ri % 2) * 0.5) / sectors) * Math.PI * 2;
        pts.push([
          cx + Math.cos(theta) * sinP * rx,
          cy + Math.sin(theta) * sinP * ry,
          cz + cosP * rz,
        ]);
      }
      ringPts.push(pts);
    }

    const pushFlatTri = (
      a: [number, number, number],
      p: [number, number, number],
      c: [number, number, number]
    ) => {
      const ux = p[0] - a[0],
        uy = p[1] - a[1],
        uz = p[2] - a[2];
      const vx = c[0] - a[0],
        vy = c[1] - a[1],
        vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const mx = (a[0] + p[0] + c[0]) / 3 - cx;
      const my = (a[1] + p[1] + c[1]) / 3 - cy;
      const mz = (a[2] + p[2] + c[2]) / 3 - cz;
      if (nx * mx + ny * my + nz * mz < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      this.addTri(a[0], a[1], a[2], p[0], p[1], p[2], c[0], c[1], c[2], nx, ny, nz, r, g, b);
    };

    for (let ri = 0; ri < rings; ri++) {
      const top = ringPts[ri];
      const bot = ringPts[ri + 1];
      for (let si = 0; si < sectors; si++) {
        const next = (si + 1) % sectors;
        if (ri === 0) {
          pushFlatTri(top[0], bot[si], bot[next]);
        } else if (ri === rings - 1) {
          pushFlatTri(top[si], bot[0], top[next]);
        } else {
          pushFlatTri(top[si], bot[si], bot[next]);
          pushFlatTri(top[si], bot[next], top[next]);
        }
      }
    }
  }

  /**
   * Smooth articulated tube connecting arbitrary 3D points (limbs, branches, curved poles, necks).
   */
  addTubeAlongPath(
    pts: Array<{ x: number; y: number; z: number; r: number }>,
    hex: string,
    segs = 7,
    capEnds = false
  ) {
    if (pts.length < 2) return;
    const rings: Array<Array<[number, number, number]>> = [];

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      let tz = next.z - prev.z;
      const tlen = Math.hypot(tx, ty, tz) || 1;
      tx /= tlen;
      ty /= tlen;
      tz /= tlen;

      const refX = Math.abs(ty) < 0.85 ? 0 : 1;
      const refY = Math.abs(ty) < 0.85 ? 1 : 0;
      const refZ = 0;
      let ux = ty * refZ - tz * refY;
      let uy = tz * refX - tx * refZ;
      let uz = tx * refY - ty * refX;
      const ulen = Math.hypot(ux, uy, uz) || 1;
      ux /= ulen;
      uy /= ulen;
      uz /= ulen;
      const vx = ty * uz - tz * uy;
      const vy = tz * ux - tx * uz;
      const vz = tx * uy - ty * ux;

      const ring: Array<[number, number, number]> = [];
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        const ca = Math.cos(a),
          sa = Math.sin(a);
        ring.push([
          p.x + (ux * ca + vx * sa) * p.r,
          p.y + (uy * ca + vy * sa) * p.r,
          p.z + (uz * ca + vz * sa) * p.r,
        ]);
      }
      rings.push(ring);
    }

    for (let i = 0; i < rings.length - 1; i++) {
      const r0 = rings[i];
      const r1 = rings[i + 1];
      for (let s = 0; s < segs; s++) {
        const sn = (s + 1) % segs;
        this.addQuad(r0[s], r0[sn], r1[sn], r1[s], hex);
      }
    }

    if (capEnds) {
      const [r, g, b] = this.parseHex(hex);
      const first = pts[0];
      const last = pts[pts.length - 1];
      const rStart = rings[0];
      const rEnd = rings[rings.length - 1];
      for (let s = 0; s < segs; s++) {
        const sn = (s + 1) % segs;
        this.addTri(first.x, first.y, first.z, rStart[sn][0], rStart[sn][1], rStart[sn][2], rStart[s][0], rStart[s][1], rStart[s][2], 0, 0, -1, r, g, b);
        this.addTri(last.x, last.y, last.z, rEnd[s][0], rEnd[s][1], rEnd[s][2], rEnd[sn][0], rEnd[sn][1], rEnd[sn][2], 0, 0, 1, r, g, b);
      }
    }
  }

  addWheelX(
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    thickness: number,
    tireHex = "#18181B",
    hubHex = "#CBD5E1"
  ) {
    const segs = 10;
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
      this.addQuad([x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1], tireHex, [
        0,
        nmY / nLen,
        nmZ / nLen,
      ]);

      const [tr, tg, tb] = this.parseHex(tireHex);
      const [hr, hg, hb] = this.parseHex(hubHex);
      this.addTri(x1, cy, cz, x1, y0, z0, x1, y1, z1, 1, 0, 0, tr, tg, tb);
      this.addTri(x0, cy, cz, x0, y1, z1, x0, y0, z0, -1, 0, 0, tr, tg, tb);
      const hy0 = cy + c0 * radius * 0.52,
        hz0 = cz + s0 * radius * 0.52;
      const hy1 = cy + c1 * radius * 0.52,
        hz1 = cz + s1 * radius * 0.52;
      this.addTri(x1 + 0.015, cy, cz, x1 + 0.015, hy0, hz0, x1 + 0.015, hy1, hz1, 1, 0, 0, hr, hg, hb);
      this.addTri(x0 - 0.015, cy, cz, x0 - 0.015, hy1, hz1, x0 - 0.015, hy0, hz0, -1, 0, 0, hr, hg, hb);
    }
  }

  addPantograph(cy: number, roofZ: number, width: number) {
    this.addBox(0, cy, roofZ + 0.08, width * 0.54, 1.4, 0.14, "#475569");
    this.addSlopedPrism(0.13, cy - 0.55, cy - 0.38, cy + 0.42, cy + 0.6, roofZ + 0.14, roofZ + 0.72, "#334155", -0.34);
    this.addSlopedPrism(0.13, cy - 0.55, cy - 0.38, cy + 0.42, cy + 0.6, roofZ + 0.14, roofZ + 0.72, "#334155", 0.34);
    this.addSlopedPrism(0.13, cy + 0.38, cy + 0.56, cy - 0.14, cy + 0.04, roofZ + 0.7, roofZ + 1.25, "#1E293B", 0);
    this.addBox(0, cy - 0.05, roofZ + 1.29, width * 0.8, 0.24, 0.09, "#0F172A");
    this.addBox(0, cy - 0.05, roofZ + 1.34, width * 0.66, 0.12, 0.06, "#94A3B8");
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

/* ============================================================================
 * 1. AUTHENTIC REAL-JAKARTA RAIL FLEET
 *    - KRL Commuter Line: FLAT vertical front, iconic Merah–Putih KCI + pantograph
 *    - MRT Jakarta (Ratangga): Luxury Whoosh-inspired sculpted bullet nose, Pearl White + Navy + Aqua
 *    - LRT Jabodebek & LRT Jakarta: Luxury chamfered streamlined noses (2–3 car multi-car showcase!)
 *    - KA Bandara Soekarno-Hatta (Railink): Sleek airport express white + orange + violet
 *    - Commuter Line Merak (LM) & Walahar (LW, Karawang–Purwakarta): Lokomotif Diesel KAI CC201/CC206 + K3!
 * ============================================================================ */

/**
 * Real-Jakarta KRL Commuter Line (JR 205 / TM 6000 / KFW):
 * Flat upright boxy front face, iconic Crimson Red & Crisp White/Stainless body, 4 sliding doors,
 * front center emergency door frame, LED destination board, twin AC pods & 3D scissor pantograph!
 */
export function buildRealKrlCarMesh(
  role: "lead" | "mid" | "panto" | "tail" = "lead",
  variant: "merah-putih" | "merah-kuning" = "merah-putih",
  forceShowPanto = false
): MeshBuilder {
  const b = new MeshBuilder();
  const len = 18.8;
  const w = 3.1;
  const h = 3.85;
  const halfL = len / 2;
  const isEnd = role === "lead" || role === "tail";
  const bodyHex = variant === "merah-putih" ? "#F8FAFC" : "#DCE3EC";
  const accentHex = variant === "merah-putih" ? "#DC2626" : "#FACC15";

  // Shadow + undercarriage + 2 bogies
  b.addBox(0, 0, 0.04, w * 1.04, len * 0.96, 0.04, "#475569");
  b.addBox(0, 0, 0.5, w * 0.84, len * 0.92, 0.5, "#1E293B");
  for (const by of [len * 0.31, -len * 0.31]) {
    b.addBox(0, by, 0.42, w * 0.94, 2.2, 0.36, "#0F172A");
    b.addWheelX(-w * 0.44, by + 0.62, 0.42, 0.42, 0.24);
    b.addWheelX(w * 0.44, by + 0.62, 0.42, 0.42, 0.24);
    b.addWheelX(-w * 0.44, by - 0.62, 0.42, 0.42, 0.24);
    b.addWheelX(w * 0.44, by - 0.62, 0.42, 0.42, 0.24);
  }

  // Flat-sided crisp white/stainless lower body + bold Crimson Red waist band
  b.addBox(0, 0, 1.38, w, len, 1.22, bodyHex);
  b.addBox(0, 0, 1.62, w * 1.02, len * 1.002, 0.42, "#DC2626");
  if (variant === "merah-kuning") {
    b.addBox(0, 0, 1.34, w * 1.018, len * 1.002, 0.16, "#FACC15");
  }

  // Window band + 4 iconic KRL double sliding passenger doors
  const winBot = 1.98;
  const winH = 1.12;
  b.addBox(0, 0, winBot + winH / 2, w * 0.975, len * 0.985, winH, "#0F172A");
  for (let d = 0; d < 4; d++) {
    const dy = ((d + 0.5) / 4 - 0.5) * (len * 0.82);
    b.addBox(0, dy - 0.66, winBot + winH / 2, w * 1.006, 0.34, winH * 1.03, bodyHex);
    b.addBox(0, dy + 0.66, winBot + winH / 2, w * 1.006, 0.34, winH * 1.03, bodyHex);
    b.addBox(0, dy, winBot + winH * 0.4, w * 1.008, 0.08, winH * 1.18, "#64748B");
  }

  // Upper cantrail crimson red top stripe + subtly rounded stainless roof
  b.addBox(0, 0, 3.34, w * 1.005, len, 0.48, bodyHex);
  b.addBox(0, 0, 3.48, w * 1.018, len * 1.002, 0.22, "#DC2626");
  b.addSlopedPrism(w * 0.94, -halfL, halfL, -halfL + 0.08, halfL - 0.08, 3.58, h + 0.16, "#CBD5E1", 0, w * 0.82);

  // Roof HVAC AC pods + 3D Pantograph
  const roofZ = h + 0.16;
  if (role === "panto" || forceShowPanto) {
    b.addPantograph(-len * 0.24, roofZ, w);
    b.addBox(0, len * 0.16, roofZ + 0.2, w * 0.56, 3.6, 0.36, "#94A3B8");
  } else {
    b.addBox(0, len * 0.24, roofZ + 0.2, w * 0.56, 3.2, 0.36, "#94A3B8");
    b.addBox(0, -len * 0.24, roofZ + 0.2, w * 0.56, 3.2, 0.36, "#94A3B8");
  }

  // Inter-car black accordion gangway
  if (role !== "lead") b.addBox(0, halfL + 0.26, 2.2, w * 0.72, 0.58, 2.35, "#1E293B");
  if (role !== "tail") b.addBox(0, -halfL - 0.26, 2.2, w * 0.72, 0.58, 2.35, "#1E293B");

  // ICONIC FLAT VERTICAL KRL FRONT FACE (Kepala Rata khas KRL Jakarta!)
  if (isEnd) {
    const dir = role === "lead" ? 1 : -1;
    const fy = dir * (halfL + 0.06);
    // Bold Crimson-Red flat face mask around front
    b.addBox(0, fy, 1.38, w * 1.01, 0.18, 1.22, "#DC2626");
    // Lower white/yellow bumper skirt strip
    b.addBox(0, fy + dir * 0.03, 0.92, w * 1.02, 0.16, 0.28, accentHex);
    // Flat wide front windshield (slightly tilted only 6° like real JR 205!)
    b.addSlopedPrism(
      w * 0.94,
      role === "lead" ? halfL - 0.04 : -halfL - 0.14,
      role === "lead" ? halfL + 0.14 : -halfL + 0.04,
      role === "lead" ? halfL - 0.06 : -halfL - 0.04,
      role === "lead" ? halfL + 0.04 : -halfL + 0.06,
      1.98,
      3.22,
      "#090D16"
    );
    // Front center emergency door pillar frame (signature JR 205 / TM 6000 look!)
    b.addBox(0, fy + dir * 0.04, 2.6, 0.14, 0.14, 1.24, "#DC2626");
    // Crimson header brow + glowing destination LED display ("BOGOR" / "BEKASI")
    b.addBox(0, fy, 3.44, w * 1.01, 0.18, 0.44, "#DC2626");
    b.addBox(0, fy + dir * 0.06, 3.38, w * 0.54, 0.12, 0.24, "#FBBF24");
    // Twin round/rectangular KRL headlamps + lower steel cowcatcher coupler
    const lampCol = role === "lead" ? "#FEF08A" : "#EF4444";
    b.addBox(-w * 0.34, fy + dir * 0.06, 1.32, 0.42, 0.14, 0.28, lampCol);
    b.addBox(w * 0.34, fy + dir * 0.06, 1.32, 0.42, 0.14, 0.28, lampCol);
    b.addBox(0, fy + dir * 0.14, 0.52, w * 0.62, 0.32, 0.36, "#0F172A");
  }

  return b;
}

/**
 * Luxury Aerodynamic MRT Jakarta (Ratangga — Whoosh-inspired sculpted bullet nose!):
 * Pure pearlescent white shell, sleek tapered aerodynamic nose, deep sapphire-navy visor mask,
 * sweeping electric aqua-turquoise side ribbon, flush dark panoramic glass & streamlined roof!
 */
export function buildLuxuryMrtCarMesh(role: "lead" | "mid" | "tail" = "lead"): MeshBuilder {
  const b = new MeshBuilder();
  const len = 18.8;
  const w = 3.12;
  const h = 3.78;
  const halfL = len / 2;
  const isEnd = role === "lead" || role === "tail";
  const noseLen = isEnd ? 4.2 : 0;
  const bodyLen = len - noseLen;
  const bodyCenterY = role === "lead" ? -noseLen / 2 : role === "tail" ? noseLen / 2 : 0;

  b.addBox(0, 0, 0.04, w * 1.04, len * 0.96, 0.04, "#475569");
  // Flush sleek aerodynamic lower bogie skirt (hides raw boxy underside like Whoosh/Shinkansen!)
  b.addBox(0, bodyCenterY, 0.56, w * 0.96, bodyLen * 0.96, 0.54, "#E2E8F0");
  for (const by of [bodyCenterY + bodyLen * 0.3, bodyCenterY - bodyLen * 0.3]) {
    b.addWheelX(-w * 0.44, by + 0.55, 0.42, 0.42, 0.22);
    b.addWheelX(w * 0.44, by + 0.55, 0.42, 0.42, 0.22);
    b.addWheelX(-w * 0.44, by - 0.55, 0.42, 0.42, 0.22);
    b.addWheelX(w * 0.44, by - 0.55, 0.42, 0.42, 0.22);
  }

  // Glossy pure white sculptural fuselage + signature MRT aqua-cyan + navy side wave
  b.addBox(0, bodyCenterY, 1.38, w, bodyLen, 1.15, "#FFFFFF");
  b.addBox(0, bodyCenterY, 1.48, w * 1.022, bodyLen * 1.003, 0.26, "#06B6D4");
  b.addBox(0, bodyCenterY, 1.18, w * 1.018, bodyLen * 1.002, 0.16, "#0B3B66");

  // Continuous flush dark-tinted panoramic glass ribbon + sleek flush doors
  const winBot = 1.95;
  const winH = 1.12;
  b.addBox(0, bodyCenterY, winBot + winH / 2, w * 0.995, bodyLen * 0.99, winH, "#081224");
  for (let d = 0; d < 4; d++) {
    const dy = bodyCenterY + ((d + 0.5) / 4 - 0.5) * (bodyLen * 0.8);
    b.addBox(0, dy - 0.58, winBot + winH / 2, w * 1.008, 0.22, winH * 1.02, "#FFFFFF");
    b.addBox(0, dy + 0.58, winBot + winH / 2, w * 1.008, 0.22, winH * 1.02, "#FFFFFF");
  }

  // Streamlined curved aerodynamic roof fairing (smoothly tapered top!)
  b.addSlopedPrism(
    w,
    bodyCenterY - bodyLen / 2,
    bodyCenterY + bodyLen / 2,
    bodyCenterY - bodyLen / 2 + 0.18,
    bodyCenterY + bodyLen / 2 - 0.18,
    3.07,
    h,
    "#FFFFFF",
    0,
    w * 0.78
  );
  // Flush streamlined roof equipment fairing (no chunky protruding boxes!)
  b.addSlopedPrism(
    w * 0.58,
    bodyCenterY - bodyLen * 0.36,
    bodyCenterY + bodyLen * 0.36,
    bodyCenterY - bodyLen * 0.32,
    bodyCenterY + bodyLen * 0.32,
    h,
    h + 0.22,
    "#E2E8F0",
    0,
    w * 0.44
  );

  // Flush gangways
  if (role !== "lead") b.addBox(0, halfL + 0.24, 2.2, w * 0.78, 0.54, 2.4, "#0F172A");
  if (role !== "tail") b.addBox(0, -halfL - 0.24, 2.2, w * 0.78, 0.54, 2.4, "#0F172A");

  // Sculpted Whoosh-style aerodynamic bullet nose!
  if (isEnd) {
    const dir = role === "lead" ? 1 : -1;
    const baseY = dir * (halfL - noseLen);
    b.addBulletNose(
      baseY,
      dir,
      noseLen,
      w,
      0.56,
      h,
      "#FFFFFF",
      "#081224",
      "#0B3B66",
      "#38BDF8"
    );
    // Signature turquoise accent chevron along lower bullet nose
    b.addBox(0, baseY + dir * (noseLen * 0.35), 1.48, w * 0.88, noseLen * 0.45, 0.22, "#06B6D4");
  }

  return b;
}

/**
 * Luxury Streamlined LRT Trainset (LRT Jabodebek INKA / LRT Jakarta Hyundai Rotem / KA Bandara Railink):
 * Sleek chamfered aerodynamic prow, continuous wraparound glass, flush roof shrouds & luxury livery!
 */
export function buildLuxuryLrtOrAirportCarMesh(
  style: "lrt-jabodebek" | "lrt-jakarta" | "ka-bandara",
  role: "lead" | "mid" | "tail" = "lead"
): MeshBuilder {
  const b = new MeshBuilder();
  const isAirport = style === "ka-bandara";
  const len = isAirport ? 18.6 : 16.4;
  const w = isAirport ? 3.1 : 2.95;
  const h = isAirport ? 3.78 : 3.55;
  const halfL = len / 2;
  const isEnd = role === "lead" || role === "tail";
  const noseLen = isEnd ? (isAirport ? 3.4 : 3.1) : 0;
  const bodyLen = len - noseLen;
  const bodyCenterY = role === "lead" ? -noseLen / 2 : role === "tail" ? noseLen / 2 : 0;

  const pal =
    style === "lrt-jabodebek"
      ? {
          body: "#F8FAFC",
          skirt: "#E2E8F0",
          stripe1: "#DC2626",
          stripe2: "#1E3A8A",
          roof: "#E2E8F0",
          noseBody: "#F8FAFC",
          noseAccent: "#DC2626",
          visor: "#090D16",
          led: "#FEF08A",
          hasPanto: false,
        }
      : style === "lrt-jakarta"
      ? {
          body: "#FFFFFF",
          skirt: "#F1F5F9",
          stripe1: "#EA580C",
          stripe2: "#DC2626",
          roof: "#EA580C",
          noseBody: "#FFFFFF",
          noseAccent: "#EA580C",
          visor: "#090D16",
          led: "#FEF08A",
          hasPanto: true,
        }
      : {
          body: "#FFFFFF",
          skirt: "#F1F5F9",
          stripe1: "#F97316",
          stripe2: "#7C3AED",
          roof: "#F1F5F9",
          noseBody: "#FFFFFF",
          noseAccent: "#F97316",
          visor: "#0F172A",
          led: "#FEF08A",
          hasPanto: true,
        };

  b.addBox(0, 0, 0.04, w * 1.04, len * 0.96, 0.04, "#475569");
  b.addBox(0, bodyCenterY, 0.54, w * 0.94, bodyLen * 0.96, 0.5, pal.skirt);
  for (const by of [bodyCenterY + bodyLen * 0.3, bodyCenterY - bodyLen * 0.3]) {
    b.addWheelX(-w * 0.44, by + 0.52, 0.4, 0.4, 0.22);
    b.addWheelX(w * 0.44, by + 0.52, 0.4, 0.4, 0.22);
    b.addWheelX(-w * 0.44, by - 0.52, 0.4, 0.4, 0.22);
    b.addWheelX(w * 0.44, by - 0.52, 0.4, 0.4, 0.22);
  }

  // Body + dual luxury accent stripes
  b.addBox(0, bodyCenterY, 1.32, w, bodyLen, 1.1, pal.body);
  b.addBox(0, bodyCenterY, 1.54, w * 1.022, bodyLen * 1.003, 0.28, pal.stripe1);
  b.addBox(0, bodyCenterY, 1.24, w * 1.018, bodyLen * 1.002, 0.18, pal.stripe2);

  // Flush panoramic dark glass band
  const winBot = 1.88;
  const winH = 1.08;
  b.addBox(0, bodyCenterY, winBot + winH / 2, w * 0.995, bodyLen * 0.99, winH, "#090D16");
  for (let d = 0; d < 3; d++) {
    const dy = bodyCenterY + ((d + 0.5) / 3 - 0.5) * (bodyLen * 0.78);
    b.addBox(0, dy - 0.54, winBot + winH / 2, w * 1.008, 0.22, winH * 1.02, pal.body);
    b.addBox(0, dy + 0.54, winBot + winH / 2, w * 1.008, 0.22, winH * 1.02, pal.body);
  }

  // Tapered luxury roof + flush shroud
  b.addSlopedPrism(
    w,
    bodyCenterY - bodyLen / 2,
    bodyCenterY + bodyLen / 2,
    bodyCenterY - bodyLen / 2 + 0.15,
    bodyCenterY + bodyLen / 2 - 0.15,
    2.96,
    h,
    pal.roof,
    0,
    w * 0.8
  );
  b.addSlopedPrism(
    w * 0.56,
    bodyCenterY - bodyLen * 0.34,
    bodyCenterY + bodyLen * 0.34,
    bodyCenterY - bodyLen * 0.3,
    bodyCenterY + bodyLen * 0.3,
    h,
    h + 0.2,
    "#94A3B8",
    0,
    w * 0.44
  );
  if (pal.hasPanto && (role === "mid" || (style === "lrt-jakarta" && role === "lead"))) {
    b.addPantograph(bodyCenterY - bodyLen * 0.15, h + 0.18, w);
  }

  if (role !== "lead") b.addBox(0, halfL + 0.24, 2.05, w * 0.76, 0.52, 2.25, "#1E293B");
  if (role !== "tail") b.addBox(0, -halfL - 0.24, 2.05, w * 0.76, 0.52, 2.25, "#1E293B");

  if (isEnd) {
    const dir = role === "lead" ? 1 : -1;
    const baseY = dir * (halfL - noseLen);
    b.addBulletNose(
      baseY,
      dir,
      noseLen,
      w,
      0.54,
      h,
      pal.noseBody,
      pal.visor,
      pal.noseAccent,
      pal.led
    );
  }

  return b;
}

/**
 * Authentic KAI Diesel Locomotive (CC201 / CC206 — penarik Commuter Line Merak & Walahar Karawang–Purwakarta!):
 * Iconic white body + bold KAI Orange & Navy-Blue diagonal stripes, stepped diesel hood,
 * high cab windows, front cowcatcher, side walkways, and twin exhaust stacks (NO pantograph!).
 */
export function buildKaiLocomotiveMesh(variant: "merak" | "walahar" = "merak"): MeshBuilder {
  const b = new MeshBuilder();
  const len = 15.6;
  const w = 3.0;
  const halfL = len / 2;
  const accentBlue = variant === "merak" ? "#1E3A8A" : "#0F766E";

  // Heavy diesel frame + 2 bogies (6 wheels per side = Co-Co axle CC206!)
  b.addBox(0, 0, 0.04, w * 1.06, len * 0.96, 0.04, "#475569");
  b.addBox(0, 0, 0.72, w * 0.98, len * 0.96, 0.42, "#1E293B");
  // Heavy fuel tank between bogies
  b.addBox(0, 0, 0.48, w * 0.72, 4.4, 0.54, "#334155");
  for (const by of [len * 0.32, -len * 0.32]) {
    b.addBox(0, by, 0.44, w * 0.92, 3.4, 0.36, "#0F172A");
    for (const wy of [-1.15, 0, 1.15]) {
      b.addWheelX(-w * 0.44, by + wy, 0.44, 0.44, 0.24);
      b.addWheelX(w * 0.44, by + wy, 0.44, 0.44, 0.24);
    }
  }

  // Yellow-black warning striped front & rear cowcatchers
  b.addBox(0, halfL + 0.14, 0.55, w * 0.96, 0.36, 0.58, "#FACC15");
  b.addBox(0, halfL + 0.18, 0.42, w * 0.98, 0.32, 0.18, "#0F172A");
  b.addBox(0, -halfL - 0.14, 0.55, w * 0.96, 0.36, 0.58, "#1E293B");

  // Front angled CC206 dual-cab nose (white + bold KAI Orange & Navy-Blue diagonal bands)
  b.addSlopedPrism(w * 0.94, halfL - 3.6, halfL - 0.1, halfL - 3.6, halfL - 0.65, 0.92, 2.38, "#FFFFFF");
  b.addBox(0, halfL - 1.5, 1.48, w * 0.96, 2.8, 0.38, "#F97316");
  b.addBox(0, halfL - 1.5, 1.12, w * 0.96, 2.8, 0.26, accentBlue);
  // High driver's cab windshield + cab roof
  b.addSlopedPrism(w * 0.92, halfL - 3.6, halfL - 0.62, halfL - 3.6, halfL - 1.15, 2.38, 3.45, "#0F172A");
  b.addSlopedPrism(w * 0.92, halfL - 3.6, halfL - 1.1, halfL - 3.4, halfL - 1.45, 3.45, 3.92, "#F97316");

  // Long diesel engine hood (narrower than frame for iconic side walkways!)
  b.addBox(0, -1.8, 2.25, w * 0.78, 9.6, 2.65, "#FFFFFF");
  b.addBox(0, -1.8, 1.85, w * 0.8, 9.62, 0.46, "#F97316");
  b.addBox(0, -1.8, 1.38, w * 0.8, 9.62, 0.32, accentBlue);
  // Side louver radiator grilles + diesel exhaust stack on roof
  b.addBox(0, -3.2, 2.85, w * 0.82, 4.2, 0.72, "#64748B");
  b.addBox(0, -1.8, 3.65, w * 0.66, 9.2, 0.24, "#CBD5E1");
  b.addBox(0, 0.4, 3.95, 0.62, 0.9, 0.45, "#334155");

  // Bright twin front headlights + upper center headlight
  b.addBox(-w * 0.3, halfL - 0.08, 1.45, 0.38, 0.16, 0.24, "#FEF08A");
  b.addBox(w * 0.3, halfL - 0.08, 1.45, 0.38, 0.16, 0.24, "#FEF08A");
  b.addBox(0, halfL - 1.05, 3.64, 0.44, 0.2, 0.24, "#FEF08A");

  return b;
}

/**
 * Authentic KAI Kereta Ekonomi Lokal (K3 — rangkaian Commuter Line Merak & Walahar Karawang–Purwakarta).
 */
export function buildKaiLocalCoachMesh(variant: "merak" | "walahar" = "merak"): MeshBuilder {
  const b = new MeshBuilder();
  const len = 18.4;
  const w = 3.0;
  const h = 3.72;
  const stripe2 = variant === "merak" ? "#1E3A8A" : "#0F766E";

  b.addBox(0, 0, 0.04, w * 1.04, len * 0.96, 0.04, "#475569");
  b.addBox(0, 0, 0.5, w * 0.84, len * 0.92, 0.48, "#1E293B");
  for (const by of [len * 0.32, -len * 0.32]) {
    b.addWheelX(-w * 0.44, by + 0.6, 0.42, 0.42, 0.22);
    b.addWheelX(w * 0.44, by + 0.6, 0.42, 0.42, 0.22);
    b.addWheelX(-w * 0.44, by - 0.6, 0.42, 0.42, 0.22);
    b.addWheelX(w * 0.44, by - 0.6, 0.42, 0.42, 0.22);
  }
  b.addBox(0, 0, 1.38, w, len, 1.24, "#FFFFFF");
  b.addBox(0, 0, 1.56, w * 1.02, len * 1.002, 0.36, "#F97316");
  b.addBox(0, 0, 1.24, w * 1.018, len * 1.002, 0.22, stripe2);
  // Long row of KAI passenger windows + end vestibule doors
  b.addBox(0, 0, 2.52, w * 0.975, len * 0.86, 0.96, "#0F172A");
  for (let i = -3; i <= 3; i++) {
    b.addBox(0, i * 2.1, 2.52, w * 1.005, 0.36, 0.98, "#FFFFFF");
  }
  b.addBox(0, 0, 3.28, w * 1.005, len, 0.52, "#FFFFFF");
  b.addSlopedPrism(w * 0.94, -len / 2, len / 2, -len / 2 + 0.1, len / 2 - 0.1, 3.52, h + 0.14, "#CBD5E1", 0, w * 0.8);
  b.addBox(0, len * 0.26, h + 0.28, w * 0.52, 2.4, 0.32, "#94A3B8");
  b.addBox(0, -len * 0.26, h + 0.28, w * 0.52, 2.4, 0.32, "#94A3B8");
  b.addBox(0, len / 2 + 0.22, 2.1, w * 0.7, 0.48, 2.2, "#1E293B");
  b.addBox(0, -len / 2 - 0.22, 2.1, w * 0.7, 0.48, 2.2, "#1E293B");

  return b;
}

/* ============================================================================
 * 2. AUTHENTIC REAL-JAKARTA & JABODETABEK BUS FLEET
 *    - Transjakarta BRT Single 12m (Biru Identik, 2 Pintu Tinggi jelas!)
 *    - Transjakarta BRT Gandeng 18m (2 Gerbong Tersambung Akordeon!)
 *    - Transjakarta Listrik BYD EV (Biru-Toska-Putih)
 *    - Metrotrans / Transjabodetabek Oranye
 *    - Royaltrans (Premium Navy-Gold Coach)
 *    - Bus Wisata Jakarta Explorer (Double-Decker 2 Lantai!)
 *    - BisKita (BK-CKR Cikarang / Bekasi / Bogor / Depok — Hijau-Putih-Biru)
 *    - Tayo Tangerang (Cyan-Kuning), BSD Link (Magenta-Putih), DAMRI Bandara (Biru-Kuning-Putih)
 *    - Mikrotrans JakLingko (Carry / GranMax AC)
 * ============================================================================ */

export type JakartaBusStyle =
  | "tj-single-blue"
  | "tj-articulated-blue"
  | "tj-ev"
  | "tj-orange"
  | "royaltrans"
  | "wisata-doubledecker"
  | "biskita"
  | "tayo"
  | "bsd-link"
  | "damri";

export function buildRealJakartaBusMesh(style: JakartaBusStyle): MeshBuilder {
  const b = new MeshBuilder();

  // SPECIAL 1: Transjakarta BRT Gandeng (Articulated 2-Section 18m Bus!)
  if (style === "tj-articulated-blue") {
    const w = 2.85;
    const h = 3.6;
    const frontLen = 10.4;
    const rearLen = 7.2;
    const gap = 1.1;
    const frontCenter = (rearLen + gap) / 2;
    const rearCenter = -(frontLen + gap) / 2;

    // Ground shadow
    b.addBox(0, 0, 0.04, w * 1.06, frontLen + rearLen + gap, 0.04, "#475569");

    const buildSection = (cy: number, len: number, isFront: boolean) => {
      const y0 = cy - len / 2;
      const y1 = cy + len / 2;
      b.addBox(0, cy, 0.5, w * 0.92, len * 0.98, 0.4, "#1E293B");
      b.addBox(0, cy, 1.26, w, len, 1.14, "#005AA7");
      b.addBox(0, cy, 1.72, w * 1.022, len * 1.002, 0.22, "#38BDF8");
      // Panoramic dark glass
      b.addSlopedPrism(
        w * 0.96,
        y0 + (isFront ? 0.08 : 0.22),
        y1 - (isFront ? 0.04 : 0.08),
        y0 + (isFront ? 0.08 : 0.26),
        y1 - (isFront ? 0.42 : 0.08),
        1.82,
        3.02,
        "#0B1120"
      );
      // 2 iconic high-floor Transjakarta double doors on each section!
      const doorOffsets = isFront ? [-1.8, 2.2] : [0.3];
      for (const doff of doorOffsets) {
        const dy = cy + doff;
        b.addBox(0, dy, 1.98, w * 1.015, 1.35, 1.98, "#0F172A");
        b.addBox(0, dy - 0.72, 2.02, w * 1.022, 0.14, 2.04, "#E2E8F0");
        b.addBox(0, dy + 0.72, 2.02, w * 1.022, 0.14, 2.04, "#E2E8F0");
        b.addBox(0, dy, 2.02, w * 1.024, 0.08, 2.02, "#94A3B8");
      }
      // White roof + AC pod
      b.addSlopedPrism(
        w * 0.98,
        y0 + 0.06,
        y1 - (isFront ? 0.38 : 0.06),
        y0 + 0.12,
        y1 - (isFront ? 0.58 : 0.12),
        3.02,
        h,
        "#FFFFFF"
      );
      b.addBox(0, cy, h + 0.24, w * 0.62, Math.min(3.6, len * 0.48), 0.38, "#CBD5E1");
    };

    buildSection(frontCenter, frontLen, true);
    buildSection(rearCenter, rearLen, false);

    // 3 Axles (6 detailed wheels!)
    for (const wy of [frontCenter + 3.2, frontCenter - 2.6, rearCenter - 1.2]) {
      b.addWheelX(-w * 0.47, wy, 0.54, 0.54, 0.34);
      b.addWheelX(w * 0.47, wy, 0.54, 0.54, 0.34);
    }

    // Flexible dark accordion bellows joint connecting Front & Rear sections!
    const jointY = (frontCenter - frontLen / 2 + (rearCenter + rearLen / 2)) / 2;
    b.addBox(0, jointY, 2.05, w * 0.92, gap + 0.28, 2.75, "#334155");
    for (const rib of [-0.32, 0, 0.32]) {
      b.addBox(0, jointY + rib, 2.05, w * 0.96, 0.12, 2.82, "#1E293B");
    }

    // Front face LED board, side mirrors, headlights & taillights
    const fy = frontCenter + frontLen / 2;
    const ry = rearCenter - rearLen / 2;
    b.addBox(0, fy - 0.36, 3.18, w * 0.62, 0.18, 0.26, "#F59E0B");
    b.addBox(-w * 0.57, fy - 0.42, 2.35, 0.22, 0.22, 0.46, "#1E293B");
    b.addBox(w * 0.57, fy - 0.42, 2.35, 0.22, 0.22, 0.46, "#1E293B");
    b.addBox(-w * 0.34, fy + 0.02, 1.0, 0.42, 0.15, 0.22, "#FEF08A");
    b.addBox(w * 0.34, fy + 0.02, 1.0, 0.42, 0.15, 0.22, "#FEF08A");
    b.addBox(-w * 0.34, ry - 0.02, 1.08, 0.42, 0.15, 0.26, "#EF4444");
    b.addBox(w * 0.34, ry - 0.02, 1.08, 0.42, 0.15, 0.26, "#EF4444");
    return b;
  }

  // SPECIAL 2: Bus Wisata Jakarta Explorer (Iconic 2-Deck Double-Decker!)
  if (style === "wisata-doubledecker") {
    const len = 12.4;
    const w = 2.85;
    const halfL = len / 2;
    b.addBox(0, 0, 0.04, w * 1.06, len * 0.98, 0.04, "#475569");
    b.addBox(0, 0, 0.5, w * 0.94, len * 0.98, 0.4, "#1E293B");
    for (const wy of [len * 0.31, -len * 0.24, -len * 0.36]) {
      b.addWheelX(-w * 0.47, wy, 0.52, 0.52, 0.34);
      b.addWheelX(w * 0.47, wy, 0.52, 0.52, 0.34);
    }
    // Lower deck (White + Red-Gold Jakarta Explorer livery)
    b.addBox(0, 0, 1.25, w, len, 1.1, "#DC2626");
    b.addBox(0, 0, 1.68, w * 1.02, len * 1.002, 0.22, "#F59E0B");
    b.addBox(0, 0, 2.22, w * 0.97, len * 0.96, 0.88, "#0F172A");
    // Mid-deck separator band (Bright white + cyan stripe)
    b.addBox(0, 0, 2.86, w * 1.01, len * 0.99, 0.44, "#FFFFFF");
    b.addBox(0, 0, 2.94, w * 1.022, len * 0.995, 0.16, "#0284C7");
    // Upper deck panoramic sightseeing glass + open-view front brow
    b.addSlopedPrism(w * 0.96, -halfL + 0.16, halfL - 0.06, -halfL + 0.22, halfL - 0.38, 3.08, 4.18, "#0B1120");
    for (const frac of [-0.32, -0.06, 0.2]) {
      b.addBox(0, frac * len, 3.63, w * 1.005, 0.28, 1.12, "#FFFFFF");
    }
    // High double-decker roof cap + compact AC
    b.addSlopedPrism(w * 0.96, -halfL + 0.16, halfL - 0.36, -halfL + 0.28, halfL - 0.56, 4.18, 4.58, "#FFFFFF");
    b.addBox(0, -1.2, 4.74, w * 0.58, 3.2, 0.3, "#CBD5E1");
    b.addBox(0, halfL - 0.12, 2.88, w * 0.62, 0.18, 0.24, "#FACC15");
    b.addBox(-w * 0.34, halfL + 0.02, 1.0, 0.42, 0.15, 0.22, "#FEF08A");
    b.addBox(w * 0.34, halfL + 0.02, 1.0, 0.42, 0.15, 0.22, "#FEF08A");
    b.addBox(-w * 0.34, -halfL - 0.02, 1.1, 0.42, 0.15, 0.26, "#EF4444");
    b.addBox(w * 0.34, -halfL - 0.02, 1.1, 0.42, 0.15, 0.26, "#EF4444");
    return b;
  }

  // Standard 1-Deck Real Jakarta Buses (with distinct lengths, liveries & authentic 2-door BRT details!)
  const cfgMap: Record<
    Exclude<JakartaBusStyle, "tj-articulated-blue" | "wisata-doubledecker">,
    {
      len: number;
      w: number;
      h: number;
      skirt: string;
      midAccent: string;
      upper: string;
      roof: string;
      ac: string;
      frontPanel: string;
      led: string;
      hasTwoHighDoors: boolean;
      evBattery?: boolean;
    }
  > = {
    "tj-single-blue": {
      len: 12.6,
      w: 2.85,
      h: 3.6,
      skirt: "#005AA7",
      midAccent: "#38BDF8",
      upper: "#FFFFFF",
      roof: "#FFFFFF",
      ac: "#CBD5E1",
      frontPanel: "#005AA7",
      led: "#F59E0B",
      hasTwoHighDoors: true,
    },
    "tj-ev": {
      len: 12.4,
      w: 2.85,
      h: 3.58,
      skirt: "#0F766E",
      midAccent: "#2DD4BF",
      upper: "#FFFFFF",
      roof: "#FFFFFF",
      ac: "#0D9488",
      frontPanel: "#005AA7",
      led: "#FBBF24",
      hasTwoHighDoors: true,
      evBattery: true,
    },
    "tj-orange": {
      len: 12.0,
      w: 2.8,
      h: 3.45,
      skirt: "#EA580C",
      midAccent: "#FB923C",
      upper: "#FFFFFF",
      roof: "#FFF7ED",
      ac: "#CBD5E1",
      frontPanel: "#EA580C",
      led: "#FEF08A",
      hasTwoHighDoors: false,
    },
    royaltrans: {
      len: 12.2,
      w: 2.82,
      h: 3.7,
      skirt: "#0F172A",
      midAccent: "#D97706",
      upper: "#1E293B",
      roof: "#1E293B",
      ac: "#334155",
      frontPanel: "#0F172A",
      led: "#FBBF24",
      hasTwoHighDoors: false,
    },
    biskita: {
      len: 9.2,
      w: 2.55,
      h: 3.25,
      skirt: "#16A34A",
      midAccent: "#0284C7",
      upper: "#FFFFFF",
      roof: "#FFFFFF",
      ac: "#CBD5E1",
      frontPanel: "#15803D",
      led: "#FACC15",
      hasTwoHighDoors: false,
    },
    tayo: {
      len: 9.0,
      w: 2.55,
      h: 3.2,
      skirt: "#06B6D4",
      midAccent: "#FACC15",
      upper: "#ECFEFF",
      roof: "#FFFFFF",
      ac: "#CBD5E1",
      frontPanel: "#0891B2",
      led: "#FEF08A",
      hasTwoHighDoors: false,
    },
    "bsd-link": {
      len: 9.6,
      w: 2.6,
      h: 3.3,
      skirt: "#DB2777",
      midAccent: "#7C3AED",
      upper: "#FFFFFF",
      roof: "#FFFFFF",
      ac: "#CBD5E1",
      frontPanel: "#BE185D",
      led: "#FDE047",
      hasTwoHighDoors: false,
    },
    damri: {
      len: 12.8,
      w: 2.88,
      h: 3.78,
      skirt: "#1D4ED8",
      midAccent: "#FACC15",
      upper: "#FFFFFF",
      roof: "#FFFFFF",
      ac: "#CBD5E1",
      frontPanel: "#1E3A8A",
      led: "#FDE047",
      hasTwoHighDoors: false,
    },
  };

  const c = cfgMap[style];
  const halfL = c.len / 2;

  b.addBox(0, 0, 0.04, c.w * 1.06, c.len * 0.98, 0.04, "#475569");
  b.addBox(0, 0, 0.5, c.w * 0.92, c.len * 0.98, 0.4, "#1E293B");
  b.addBox(0, halfL - 0.16, 0.62, c.w * 1.02, 0.38, 0.44, "#0F172A");
  b.addBox(0, -halfL + 0.16, 0.62, c.w * 1.02, 0.38, 0.44, "#0F172A");

  const wheelY = c.len * 0.3;
  b.addWheelX(-c.w * 0.47, wheelY, 0.52, 0.52, 0.32);
  b.addWheelX(c.w * 0.47, wheelY, 0.52, 0.52, 0.32);
  b.addWheelX(-c.w * 0.47, -wheelY, 0.52, 0.52, 0.32);
  b.addWheelX(c.w * 0.47, -wheelY, 0.52, 0.52, 0.32);

  // Lower colored skirt + signature stripe
  b.addBox(0, -0.15, 1.24, c.w, c.len - 0.45, 1.12, c.skirt);
  b.addBox(0, -0.15, 1.68, c.w * 1.02, c.len - 0.42, 0.22, c.midAccent);
  b.addSlopedPrism(c.w, halfL - 0.6, halfL, halfL - 0.6, halfL - 0.18, 0.68, 1.8, c.frontPanel);

  // Panoramic dark bus windows
  const winBot = 1.78;
  const winH = c.h - 2.38;
  b.addSlopedPrism(
    c.w * 0.96,
    -halfL + 0.2,
    halfL - 0.02,
    -halfL + 0.24,
    halfL - 0.42,
    winBot,
    winBot + winH,
    "#0B1120"
  );
  for (const frac of [-0.34, -0.1, 0.14, 0.36]) {
    b.addBox(0, frac * c.len, winBot + winH / 2, c.w * 1.005, 0.28, winH * 1.01, c.upper);
  }

  // Iconic 2 High-Floor Double Boarding Doors for Transjakarta BRT!
  if (c.hasTwoHighDoors) {
    for (const dy of [-1.7, 2.2]) {
      b.addBox(0, dy, 1.98, c.w * 1.014, 1.38, 1.96, "#0F172A");
      b.addBox(0, dy - 0.72, 2.0, c.w * 1.02, 0.13, 2.02, "#E2E8F0");
      b.addBox(0, dy + 0.72, 2.0, c.w * 1.02, 0.13, 2.02, "#E2E8F0");
      b.addBox(0, dy, 2.0, c.w * 1.022, 0.08, 2.0, "#94A3B8");
    }
  }

  // Roof + mirrors + AC / EV battery
  b.addSlopedPrism(
    c.w * 0.98,
    -halfL + 0.14,
    halfL - 0.38,
    -halfL + 0.26,
    halfL - 0.58,
    winBot + winH,
    c.h,
    c.roof
  );
  b.addBox(-c.w * 0.57, halfL - 0.42, 2.3, 0.22, 0.2, 0.44, "#1E293B");
  b.addBox(c.w * 0.57, halfL - 0.42, 2.3, 0.22, 0.2, 0.44, "#1E293B");

  if (c.evBattery) {
    b.addBox(0, -0.25, c.h + 0.22, c.w * 0.68, 5.8, 0.36, c.ac);
    b.addBox(0, -0.25, c.h + 0.41, c.w * 0.58, 5.2, 0.08, "#F8FAFC");
  } else {
    b.addBox(0, -0.45, c.h + 0.24, c.w * 0.6, Math.min(3.8, c.len * 0.34), 0.38, c.ac);
  }

  // Front LED route board, headlights & taillights
  b.addBox(0, halfL - 0.38, winBot + winH + 0.16, c.w * 0.6, 0.18, 0.24, c.led);
  b.addBox(-c.w * 0.34, halfL + 0.02, 0.98, 0.4, 0.15, 0.22, "#FEF08A");
  b.addBox(c.w * 0.34, halfL + 0.02, 0.98, 0.4, 0.15, 0.22, "#FEF08A");
  b.addBox(-c.w * 0.34, -halfL - 0.02, 1.08, 0.4, 0.15, 0.24, "#EF4444");
  b.addBox(c.w * 0.34, -halfL - 0.02, 1.08, 0.4, 0.15, 0.24, "#EF4444");

  return b;
}

/**
 * Authentic Mikrotrans JakLingko AC Minivan (Suzuki Carry / Daihatsu GranMax proportions).
 */
export function buildAuthenticJaklingkoMesh(): MeshBuilder {
  const b = new MeshBuilder();
  const len = 5.4;
  const w = 2.05;
  const h = 2.35;
  const halfL = len / 2;

  b.addBox(0, 0, 0.04, w * 1.08, len * 0.96, 0.04, "#475569");
  const wheelY = len * 0.31;
  b.addWheelX(-w * 0.46, wheelY, 0.38, 0.38, 0.24);
  b.addWheelX(w * 0.46, wheelY, 0.38, 0.38, 0.24);
  b.addWheelX(-w * 0.46, -wheelY, 0.38, 0.38, 0.24);
  b.addWheelX(w * 0.46, -wheelY, 0.38, 0.38, 0.24);

  b.addBox(0, halfL - 0.1, 0.46, w * 1.02, 0.28, 0.34, "#1E293B");
  b.addBox(0, -halfL + 0.1, 0.46, w * 1.02, 0.28, 0.34, "#1E293B");

  b.addBox(0, -0.35, 0.88, w, len - 0.9, 0.94, "#FFFFFF");
  b.addBox(0, -0.35, 0.72, w * 1.022, len - 0.88, 0.32, "#0284C7");
  b.addBox(0, -0.35, 1.02, w * 1.024, len - 0.88, 0.22, "#0D9488");

  b.addSlopedPrism(w * 0.98, halfL - 0.9, halfL, halfL - 0.9, halfL - 0.32, 0.46, 1.34, "#FFFFFF");
  b.addBox(0, halfL - 0.04, 0.82, w * 0.62, 0.14, 0.28, "#1E293B");

  b.addSlopedPrism(w * 0.94, -halfL + 0.16, halfL - 0.34, -halfL + 0.22, halfL - 0.95, 1.34, 2.08, "#0F172A");
  b.addBox(0, -0.35, 1.71, w * 1.005, 0.24, 0.76, "#FFFFFF");
  b.addBox(0, 0.9, 1.71, w * 1.005, 0.22, 0.76, "#FFFFFF");

  b.addSlopedPrism(w * 0.94, -halfL + 0.16, halfL - 0.92, -halfL + 0.3, halfL - 1.12, 2.08, h, "#F8FAFC");
  b.addBox(0, -0.55, h + 0.14, w * 0.56, 1.55, 0.24, "#CBD5E1");
  b.addBox(0, halfL - 0.88, h - 0.12, w * 0.54, 0.16, 0.18, "#0284C7");
  b.addBox(-w * 0.56, halfL - 0.55, 1.48, 0.2, 0.18, 0.28, "#1E293B");
  b.addBox(w * 0.56, halfL - 0.55, 1.48, 0.2, 0.18, 0.28, "#1E293B");

  b.addBox(-w * 0.35, halfL + 0.01, 0.84, 0.34, 0.12, 0.2, "#FEF08A");
  b.addBox(w * 0.35, halfL + 0.01, 0.84, 0.34, 0.12, 0.2, "#FEF08A");
  b.addBox(-w * 0.35, -halfL - 0.01, 0.9, 0.32, 0.12, 0.24, "#EF4444");
  b.addBox(w * 0.35, -halfL - 0.01, 0.9, 0.32, 0.12, 0.24, "#EF4444");

  return b;
}

/* ============================================================================
 * 3. REALISTIC JAKARTA TREES (Trembesi/Angsana, Ketapang Kencana, Palem Raja)
 *    Rich multi-branch trunks + natural layered multi-cluster botanical canopies!
 * ============================================================================ */

/**
 * Realistic Jakarta Roadside Shady Tree (Trembesi / Angsana):
 * Flared roots + curving bark trunk splitting into 4 visible branches + 12 natural
 * asymmetrical layered botanical foliage clusters across 4 realistic shades of green!
 */
export function buildRealisticShadyTreeMesh(): MeshBuilder {
  const b = new MeshBuilder();
  b.addGroundDisc(0, 0, 0.03, 2.55, "#CBD5E1", 14);

  // Flared root base + organically curving bark trunk
  b.addTubeAlongPath(
    [
      { x: 0, y: 0, z: 0.03, r: 0.52 },
      { x: 0.05, y: 0.02, z: 0.8, r: 0.34 },
      { x: 0.12, y: 0.04, z: 2.1, r: 0.28 },
      { x: 0.06, y: 0.02, z: 3.3, r: 0.22 },
    ],
    "#6E4A30",
    8
  );

  // 4 visible woody primary branches radiating upward into the umbrella crown
  const branches: Array<[number, number, number]> = [
    [1.35, 0.75, 4.45],
    [-1.4, 0.6, 4.35],
    [0.4, -1.35, 4.5],
    [-0.55, -1.1, 4.25],
  ];
  for (const [bx, by, bz] of branches) {
    b.addTubeAlongPath(
      [
        { x: 0.08, y: 0.03, z: 2.85, r: 0.18 },
        { x: bx * 0.55, y: by * 0.55, z: 3.65, r: 0.13 },
        { x: bx, y: by, z: bz, r: 0.08 },
      ],
      "#7C5438",
      6
    );
  }

  // 12 natural asymmetrical flattened botanical foliage tufts (deep shade -> sunlit top!)
  const clusters: Array<[number, number, number, number, number, string]> = [
    // Lower shaded canopy ring
    [1.5, 0.85, 4.45, 1.35, 0.82, "#2D6A3E"],
    [-1.55, 0.7, 4.35, 1.32, 0.78, "#2A623A"],
    [0.45, -1.5, 4.48, 1.38, 0.82, "#327544"],
    [-0.75, -1.25, 4.25, 1.25, 0.76, "#2D6A3E"],
    [1.25, -0.95, 4.65, 1.15, 0.75, "#3A844C"],
    [-1.15, 1.3, 4.65, 1.12, 0.74, "#357B47"],
    // Mid lush foliage layer
    [0.0, 0.15, 4.95, 1.65, 0.98, "#3F8E51"],
    [1.1, 0.35, 5.15, 1.2, 0.8, "#4B9E5B"],
    [-1.05, -0.25, 5.05, 1.22, 0.8, "#459655"],
    [0.2, -0.95, 5.2, 1.15, 0.76, "#4FA35E"],
    [-0.25, 0.95, 5.22, 1.12, 0.75, "#57AC63"],
    // Sunlit crown crest
    [0.12, 0.05, 5.75, 1.22, 0.76, "#6BB86B"],
  ];
  for (const [cx, cy, cz, rxy, rz, col] of clusters) {
    b.addOrganicSphere(cx, cy, cz, rxy, rxy * 0.96, rz, col, 4, 8);
  }

  return b;
}

/**
 * Iconic Modern Jakarta Sidewalk Tree — Ketapang Kencana (Terminalia mantaly):
 * Slender upright trunk + 3 elegant horizontal tiered umbrella foliage layers!
 */
export function buildKetapangKencanaMesh(): MeshBuilder {
  const b = new MeshBuilder();
  b.addGroundDisc(0, 0, 0.03, 2.3, "#CBD5E1", 12);

  b.addTubeAlongPath(
    [
      { x: 0, y: 0, z: 0.03, r: 0.32 },
      { x: 0, y: 0, z: 2.8, r: 0.22 },
      { x: 0, y: 0, z: 5.5, r: 0.12 },
    ],
    "#7A573B",
    7
  );

  // 3 distinct horizontal pagoda-like foliage tiers
  const tiers: Array<{ z: number; rad: number; count: number; colBase: string; colTop: string }> = [
    { z: 3.15, rad: 2.15, count: 7, colBase: "#2F7343", colTop: "#449456" },
    { z: 4.5, rad: 1.62, count: 6, colBase: "#3E8B51", colTop: "#57AA62" },
    { z: 5.65, rad: 1.02, count: 5, colBase: "#54A760", colTop: "#74C272" },
  ];

  for (const tier of tiers) {
    // Thin horizontal radiating branches under each tier
    for (let i = 0; i < tier.count; i++) {
      const a = (i / tier.count) * Math.PI * 2 + tier.z * 0.4;
      const ca = Math.cos(a),
        sa = Math.sin(a);
      b.addTubeAlongPath(
        [
          { x: 0, y: 0, z: tier.z - 0.18, r: 0.07 },
          { x: ca * tier.rad * 0.78, y: sa * tier.rad * 0.78, z: tier.z - 0.06, r: 0.045 },
        ],
        "#6E4C32",
        5
      );
      b.addOrganicSphere(
        ca * tier.rad * 0.72,
        sa * tier.rad * 0.72,
        tier.z + 0.06,
        tier.rad * 0.46,
        tier.rad * 0.46,
        0.28,
        i % 2 === 0 ? tier.colBase : tier.colTop,
        3,
        7
      );
    }
    b.addOrganicSphere(0, 0, tier.z + 0.18, tier.rad * 0.56, tier.rad * 0.56, 0.3, tier.colTop, 3, 7);
  }

  return b;
}

/**
 * Realistic Jakarta Royal Palm (Palem Raja — Roystonea regia):
 * Smooth ringed grey-brown curved trunk + signature green crownshaft + 9 gracefully drooping V-folded fronds!
 */
export function buildRealisticPalmMesh(): MeshBuilder {
  const b = new MeshBuilder();
  b.addGroundDisc(0, 0, 0.03, 1.8, "#CBD5E1", 12);

  // Subtle curved light grey-brown trunk (characteristic of Palem Raja Sudirman)
  b.addTubeAlongPath(
    [
      { x: 0, y: 0, z: 0.03, r: 0.38 },
      { x: 0.08, y: 0.03, z: 1.5, r: 0.32 },
      { x: 0.22, y: 0.08, z: 3.1, r: 0.28 },
      { x: 0.34, y: 0.12, z: 4.5, r: 0.24 },
    ],
    "#A6907C",
    8
  );
  // Signature smooth lush green crownshaft above trunk!
  b.addTubeAlongPath(
    [
      { x: 0.34, y: 0.12, z: 4.45, r: 0.25 },
      { x: 0.4, y: 0.14, z: 5.45, r: 0.21 },
    ],
    "#3F8E47",
    8
  );

  const cx = 0.4,
    cy = 0.14,
    cz = 5.42;

  // 9 arching multi-segment realistic V-folded fronds (2 layers: 6 lower drooping + 3 upper rising)
  const addFrond = (angle: number, reach: number, rise: number, drop: number, colA: string, colB: string) => {
    const ca = Math.cos(angle),
      sa = Math.sin(angle);
    const px = -sa,
      py = ca;
    const pts: Array<[number, number, number, number]> = [
      [cx, cy, cz, 0.14],
      [cx + ca * reach * 0.34, cy + sa * reach * 0.34, cz + rise, 0.38],
      [cx + ca * reach * 0.72, cy + sa * reach * 0.72, cz + rise * 0.45, 0.32],
      [cx + ca * reach, cy + sa * reach, cz - drop, 0.04],
    ];
    for (let s = 0; s < 3; s++) {
      const a0 = pts[s],
        a1 = pts[s + 1];
      // Left & right drooping leaflet halves forming realistic V-fold!
      b.addQuad(
        [a0[0], a0[1], a0[2] + 0.08],
        [a0[0] + px * a0[3], a0[1] + py * a0[3], a0[2] - 0.1],
        [a1[0] + px * a1[3], a1[1] + py * a1[3], a1[2] - 0.12],
        [a1[0], a1[1], a1[2] + 0.06],
        colA
      );
      b.addQuad(
        [a0[0], a0[1], a0[2] + 0.08],
        [a1[0], a1[1], a1[2] + 0.06],
        [a1[0] - px * a1[3], a1[1] - py * a1[3], a1[2] - 0.12],
        [a0[0] - px * a0[3], a0[1] - py * a0[3], a0[2] - 0.1],
        colB
      );
    }
  };

  for (let i = 0; i < 6; i++) {
    addFrond((i / 6) * Math.PI * 2 + 0.2, 2.95, 0.65, 0.78, "#3B8B48", "#2E733B");
  }
  for (let i = 0; i < 3; i++) {
    addFrond((i / 3) * Math.PI * 2 + 0.7, 2.25, 1.25, 0.12, "#59AD5E", "#44964E");
  }

  return b;
}

/* ============================================================================
 * 4. REALISTIC, ANATOMICALLY PROPORTIONED WALKING HUMANS (6 VARIED COMMUTERS!)
 *    Full limbs: shoes, legs in stride, pelvis, torso, backpack/hijab/tie, swinging arms, neck & head!
 * ============================================================================ */

export type CommuterPersona =
  | "kantoran-pria"
  | "wanita-hijab"
  | "mahasiswa"
  | "ojol-santai"
  | "ibu-mall"
  | "pelajar";

export function buildRealisticWalkingHumanMesh(
  persona: CommuterPersona,
  strideRad = 0.65
): MeshBuilder {
  const b = new MeshBuilder();
  const styles: Record<
    CommuterPersona,
    {
      skin: string;
      hair: string;
      hijab?: string;
      shirt: string;
      sleeve: string;
      pants: string;
      shoes: string;
      bag?: string;
      skirt?: boolean;
      tie?: string;
    }
  > = {
    "kantoran-pria": {
      skin: "#F1C29B",
      hair: "#1E1B18",
      shirt: "#F8FAFC",
      sleeve: "#F8FAFC",
      pants: "#1E293B",
      shoes: "#18181B",
      bag: "#0F172A",
      tie: "#1D4ED8",
    },
    "wanita-hijab": {
      skin: "#F2C6A0",
      hair: "#1E1B18",
      hijab: "#D4A5A5",
      shirt: "#FAF5F0",
      sleeve: "#FAF5F0",
      pants: "#334155",
      shoes: "#78350F",
      bag: "#92400E",
      skirt: true,
    },
    mahasiswa: {
      skin: "#EAB892",
      hair: "#27272A",
      shirt: "#4D7C5B",
      sleeve: "#4D7C5B",
      pants: "#3B6B9A",
      shoes: "#F8FAFC",
      bag: "#1E293B",
    },
    "ojol-santai": {
      skin: "#DFAA82",
      hair: "#18181B",
      shirt: "#16A34A",
      sleeve: "#14532D",
      pants: "#27272A",
      shoes: "#334155",
    },
    "ibu-mall": {
      skin: "#F3C7A4",
      hair: "#3B281E",
      shirt: "#E06D53",
      sleeve: "#E06D53",
      pants: "#1E293B",
      shoes: "#9A3412",
      bag: "#D97706",
    },
    pelajar: {
      skin: "#F0BF98",
      hair: "#18181B",
      shirt: "#FFFFFF",
      sleeve: "#FFFFFF",
      pants: "#64748B",
      shoes: "#0F172A",
      bag: "#0284C7",
    },
  };

  const st = styles[persona];
  const swing = Math.sin(strideRad);
  const liftL = Math.max(0, swing) * 0.09;
  const liftR = Math.max(0, -swing) * 0.09;
  const strideY = swing * 0.34;
  const armY = -swing * 0.28;
  const hipZ = 0.88 + Math.abs(swing) * 0.025;

  // Soft ground contact shadow
  b.addGroundDisc(0, 0, 0.03, 0.42, "#94A3B8", 10);

  // LEFT LEG (hip -> knee -> ankle -> shoe)
  const lKneeY = strideY * 0.65 + (swing > 0 ? 0.07 : 0.02);
  const lFootY = strideY;
  b.addTubeAlongPath(
    [
      { x: -0.11, y: 0, z: hipZ, r: 0.09 },
      { x: -0.11, y: lKneeY, z: 0.48 + liftL * 0.6, r: 0.075 },
      { x: -0.11, y: lFootY, z: 0.1 + liftL, r: 0.062 },
    ],
    st.pants,
    6,
    true
  );
  b.addBox(-0.11, lFootY + 0.05, 0.06 + liftL, 0.13, 0.24, 0.09, st.shoes);

  // RIGHT LEG (opposite stride phase!)
  const rKneeY = -strideY * 0.65 + (swing < 0 ? 0.07 : 0.02);
  const rFootY = -strideY;
  b.addTubeAlongPath(
    [
      { x: 0.11, y: 0, z: hipZ, r: 0.09 },
      { x: 0.11, y: rKneeY, z: 0.48 + liftR * 0.6, r: 0.075 },
      { x: 0.11, y: rFootY, z: 0.1 + liftR, r: 0.062 },
    ],
    st.pants,
    6,
    true
  );
  b.addBox(0.11, rFootY + 0.05, 0.06 + liftR, 0.13, 0.24, 0.09, st.shoes);

  // Optional flared skirt/culotte overlay
  if (st.skirt) {
    b.addCylinderZ(0, 0, 0.36, hipZ + 0.08, 0.26, 0.19, st.pants, 10, true, false);
  }

  // Pelvis & sculpted torso (broad shoulders tapering slightly to waist)
  b.addSlopedPrism(0.36, -0.11, 0.11, -0.13, 0.13, hipZ - 0.04, hipZ + 0.56, st.shirt, 0, 0.44);
  if (st.tie) {
    b.addBox(0, 0.13, hipZ + 0.34, 0.07, 0.03, 0.36, st.tie);
  }

  // Backpack or shoulder tote bag
  if (st.bag) {
    if (persona === "wanita-hijab" || persona === "ibu-mall") {
      // Shoulder tote bag on right side
      b.addBox(0.28, -0.02, hipZ + 0.05, 0.12, 0.28, 0.32, st.bag);
    } else {
      // Commuter laptop backpack on back
      b.addBox(0, -0.18, hipZ + 0.3, 0.32, 0.16, 0.42, st.bag);
    }
  }

  // LEFT ARM (shoulder -> elbow -> hand, swinging opposite to left leg!)
  const shZ = hipZ + 0.5;
  b.addTubeAlongPath(
    [
      { x: -0.25, y: 0, z: shZ, r: 0.068 },
      { x: -0.27, y: armY * 0.55 - 0.02, z: shZ - 0.27, r: 0.058 },
      { x: -0.26, y: armY, z: shZ - 0.52, r: 0.05 },
    ],
    st.sleeve,
    6,
    true
  );
  b.addOrganicSphere(-0.26, armY, shZ - 0.56, 0.055, 0.065, 0.06, st.skin, 3, 5);

  // RIGHT ARM (swinging forward when left leg swings back!)
  b.addTubeAlongPath(
    [
      { x: 0.25, y: 0, z: shZ, r: 0.068 },
      { x: 0.27, y: -armY * 0.55 - 0.02, z: shZ - 0.27, r: 0.058 },
      { x: 0.26, y: -armY, z: shZ - 0.52, r: 0.05 },
    ],
    st.sleeve,
    6,
    true
  );
  b.addOrganicSphere(0.26, -armY, shZ - 0.56, 0.055, 0.065, 0.06, st.skin, 3, 5);

  // Neck + Anatomically Proportioned Head + Hair or Hijab
  const headZ = hipZ + 0.72;
  b.addCylinderZ(0, 0, hipZ + 0.54, headZ - 0.08, 0.065, 0.06, st.skin, 6, false, false);
  b.addOrganicSphere(0, 0.02, headZ, 0.135, 0.145, 0.155, st.skin, 4, 8);

  if (st.hijab) {
    // Graceful draped hijab wrapping head & shoulders
    b.addOrganicSphere(0, -0.02, headZ + 0.01, 0.155, 0.16, 0.17, st.hijab, 4, 8);
    b.addCylinderZ(0, -0.01, hipZ + 0.44, headZ - 0.06, 0.22, 0.14, st.hijab, 8, false, false);
  } else {
    // Sculpted hairstyle cap
    b.addOrganicSphere(0, -0.03, headZ + 0.055, 0.148, 0.15, 0.125, st.hair, 4, 8);
  }

  return b;
}

/* ============================================================================
 * 5. REALISTIC & VARIED JAKARTA BIRDS (3 Species + Multi-Segment Curved Wings!)
 *    - Merpati Kota (City Pigeon)
 *    - Kuntul Putih (White Egret — iconic around Jakarta lakes/rivers!)
 *    - Walet / Burung Gereja (Swift/Sparrow)
 * ============================================================================ */

export type BirdSpecies = "merpati" | "kuntul" | "walet";

export function buildRealisticBirdMesh(
  species: BirdSpecies,
  wingPhase = 0.7
): MeshBuilder {
  const b = new MeshBuilder();
  const flap = Math.sin(wingPhase);

  const pal =
    species === "merpati"
      ? {
          body: "#94A3B8",
          belly: "#CBD5E1",
          neck: "#0F766E",
          wingInner: "#64748B",
          wingTip: "#334155",
          tail: "#475569",
          beak: "#F59E0B",
          span: 1.55,
          bodyLen: 0.72,
          longNeck: false,
        }
      : species === "kuntul"
      ? {
          body: "#FFFFFF",
          belly: "#F8FAFC",
          neck: "#FFFFFF",
          wingInner: "#FFFFFF",
          wingTip: "#E2E8F0",
          tail: "#F1F5F9",
          beak: "#F59E0B",
          span: 2.35,
          bodyLen: 0.95,
          longNeck: true,
        }
      : {
          body: "#8B5A2B",
          belly: "#F5E6D3",
          neck: "#784821",
          wingInner: "#6B4226",
          wingTip: "#3E2723",
          tail: "#4E342E",
          beak: "#D97706",
          span: 1.15,
          bodyLen: 0.52,
          longNeck: false,
        };

  // Streamlined teardrop torso
  b.addOrganicSphere(0, 0, 0, pal.bodyLen * 0.28, pal.bodyLen * 0.72, pal.bodyLen * 0.25, pal.body, 4, 7);

  // Neck, head & beak
  if (pal.longNeck) {
    // Graceful S-curved White Egret neck + trailing dark legs!
    b.addTubeAlongPath(
      [
        { x: 0, y: pal.bodyLen * 0.55, z: 0.04, r: 0.1 },
        { x: 0, y: pal.bodyLen * 0.88, z: 0.14, r: 0.08 },
        { x: 0, y: pal.bodyLen * 1.18, z: 0.08, r: 0.075 },
      ],
      pal.neck,
      6
    );
    b.addOrganicSphere(0, pal.bodyLen * 1.25, 0.08, 0.11, 0.16, 0.1, pal.body, 3, 6);
    b.addTubeAlongPath(
      [
        { x: 0, y: pal.bodyLen * 1.38, z: 0.07, r: 0.055 },
        { x: 0, y: pal.bodyLen * 1.82, z: 0.04, r: 0.012 },
      ],
      pal.beak,
      5
    );
    // Long trailing egret legs behind tail
    b.addTubeAlongPath(
      [
        { x: -0.07, y: -pal.bodyLen * 0.45, z: -0.08, r: 0.022 },
        { x: -0.07, y: -pal.bodyLen * 1.48, z: -0.14, r: 0.016 },
      ],
      "#1E293B",
      4
    );
    b.addTubeAlongPath(
      [
        { x: 0.07, y: -pal.bodyLen * 0.45, z: -0.08, r: 0.022 },
        { x: 0.07, y: -pal.bodyLen * 1.48, z: -0.14, r: 0.016 },
      ],
      "#1E293B",
      4
    );
  } else {
    b.addOrganicSphere(0, pal.bodyLen * 0.62, 0.08, pal.bodyLen * 0.21, pal.bodyLen * 0.24, pal.bodyLen * 0.2, pal.neck, 3, 6);
    b.addOrganicSphere(0, pal.bodyLen * 0.8, 0.12, pal.bodyLen * 0.16, pal.bodyLen * 0.2, pal.bodyLen * 0.16, pal.body, 3, 6);
    b.addTubeAlongPath(
      [
        { x: 0, y: pal.bodyLen * 0.96, z: 0.1, r: 0.045 },
        { x: 0, y: pal.bodyLen * 1.22, z: 0.08, r: 0.01 },
      ],
      pal.beak,
      4
    );
  }

  // Fanned tail feathers
  const ty0 = -pal.bodyLen * 0.58;
  const ty1 = -pal.bodyLen * 1.18;
  const tw = pal.bodyLen * 0.42;
  b.addQuad(
    [-tw * 0.35, ty0, 0.02],
    [tw * 0.35, ty0, 0.02],
    [tw, ty1, 0.04],
    [-tw, ty1, 0.04],
    pal.tail
  );

  // Realistic 2-segment arched flapping wings (inner shoulder + swept primary wingtips!)
  const midX = pal.span * 0.48;
  const tipX = pal.span;
  const midZ = flap * pal.span * 0.22 + 0.08;
  const tipZ = flap * pal.span * 0.48 - 0.05;
  const rootYFront = pal.bodyLen * 0.34;
  const rootYBack = -pal.bodyLen * 0.24;

  // Right wing
  b.addQuad(
    [0.12, rootYFront, 0.04],
    [midX, rootYFront * 0.55, midZ],
    [midX, rootYBack * 0.95, midZ - 0.03],
    [0.12, rootYBack, 0.02],
    pal.wingInner
  );
  b.addQuad(
    [midX, rootYFront * 0.55, midZ],
    [tipX, -pal.bodyLen * 0.18, tipZ],
    [tipX * 0.92, -pal.bodyLen * 0.42, tipZ - 0.02],
    [midX, rootYBack * 0.95, midZ - 0.03],
    pal.wingTip
  );

  // Left wing
  b.addQuad(
    [-0.12, rootYBack, 0.02],
    [-midX, rootYBack * 0.95, midZ - 0.03],
    [-midX, rootYFront * 0.55, midZ],
    [-0.12, rootYFront, 0.04],
    pal.wingInner
  );
  b.addQuad(
    [-midX, rootYBack * 0.95, midZ - 0.03],
    [-tipX * 0.92, -pal.bodyLen * 0.42, tipZ - 0.02],
    [-tipX, -pal.bodyLen * 0.18, tipZ],
    [-midX, rootYFront * 0.55, midZ],
    pal.wingTip
  );

  return b;
}

/* ============================================================================
 * 6. STREET INFRASTRUCTURE (Curved Lamp, Rail LAA Mast, Halte BRT 3D)
 * ============================================================================ */

export function buildCurvedStreetLampMesh(): MeshBuilder {
  const b = new MeshBuilder();
  b.addGroundDisc(0, 0, 0.03, 0.62, "#CBD5E1", 8);
  b.addCylinderZ(0, 0, 0.03, 0.42, 0.26, 0.2, "#94A3B8", 8, true, false);
  b.addTubeAlongPath(
    [
      { x: 0, y: 0, z: 0.35, r: 0.13 },
      { x: 0, y: 0, z: 4.8, r: 0.1 },
      { x: 0.18, y: 0, z: 5.85, r: 0.095 },
      { x: 0.68, y: 0, z: 6.48, r: 0.088 },
      { x: 1.48, y: 0, z: 6.68, r: 0.082 },
      { x: 2.05, y: 0, z: 6.62, r: 0.075 },
    ],
    "#94A3B8",
    6
  );
  b.addBox(2.12, 0, 6.56, 0.7, 0.32, 0.18, "#64748B");
  b.addBox(2.12, 0, 6.45, 0.54, 0.22, 0.08, "#FEF08A");
  return b;
}

export function buildRailCatenaryMastMesh(): MeshBuilder {
  const b = new MeshBuilder();
  b.addGroundDisc(0, 0, 0.03, 0.7, "#CBD5E1", 8);
  b.addBox(0, 0, 0.34, 0.66, 0.66, 0.62, "#94A3B8");
  b.addBox(0, 0, 4.05, 0.26, 0.26, 7.4, "#64748B");
  b.addTubeAlongPath(
    [
      { x: 0.1, y: 0, z: 7.2, r: 0.08 },
      { x: 1.8, y: 0, z: 7.1, r: 0.075 },
      { x: 3.4, y: 0, z: 6.95, r: 0.07 },
    ],
    "#475569",
    6
  );
  b.addTubeAlongPath(
    [
      { x: 0.1, y: 0, z: 5.8, r: 0.065 },
      { x: 2.8, y: 0, z: 6.9, r: 0.06 },
    ],
    "#64748B",
    6
  );
  b.addCylinderZ(3.25, 0, 6.25, 6.95, 0.11, 0.11, "#E2E8F0", 6, true, true);
  b.addBox(3.25, 0, 6.2, 0.24, 0.75, 0.1, "#1E293B");
  return b;
}

export function buildModernHalteMesh(isRail = false): MeshBuilder {
  const b = new MeshBuilder();
  const len = isRail ? 20.0 : 15.0;
  const w = isRail ? 3.8 : 3.2;
  const trim = isRail ? "#DC2626" : "#005AA7";
  const accent = isRail ? "#991B1B" : "#0369A1";

  // Raised concrete platform deck + yellow tactile safety strip on road-facing edge (-X)
  b.addBox(0, 0, 0.44, w, len, 0.88, "#E2E8F0");
  b.addBox(0, 0, 0.9, w * 0.98, len * 0.98, 0.06, "#CBD5E1");
  b.addBox(-w * 0.44, 0, 0.94, 0.22, len * 0.94, 0.03, "#FACC15");

  // Clean access ramps at both ends
  b.addSlopedPrism(w * 0.86, len * 0.5, len * 0.5 + 2.4, len * 0.5, len * 0.5 + 0.2, 0.04, 0.88, "#CBD5E1");
  b.addSlopedPrism(w * 0.86, -len * 0.5 - 2.4, -len * 0.5, -len * 0.5 - 0.2, -len * 0.5, 0.04, 0.88, "#CBD5E1");

  // Slender architectural dark-steel columns
  for (const py of [-len * 0.38, -len * 0.13, len * 0.13, len * 0.38]) {
    b.addCylinderZ(-w * 0.36, py, 0.9, 3.65, 0.11, 0.11, "#334155", 6, false, false);
    b.addCylinderZ(w * 0.36, py, 0.9, 3.65, 0.11, 0.11, "#334155", 6, false, false);
  }

  // Translucent blue glass Platform Screen Doors (PSD) & back windscreen
  b.addBox(-w * 0.42, 0, 1.85, 0.1, len * 0.78, 1.65, "#BAE6FD");
  b.addBox(w * 0.42, 0, 1.95, 0.1, len * 0.84, 1.85, "#E0F2FE");
  // Dark steel doorway frames along PSD
  for (const py of [-len * 0.24, 0, len * 0.24]) {
    b.addBox(-w * 0.43, py, 1.85, 0.14, 1.35, 1.7, "#1E293B");
  }

  // Modern cantilevered canopy roof with crisp Jakarta fascia band & skylight
  b.addSlopedPrism(w * 1.18, -len * 0.53, len * 0.53, -len * 0.48, len * 0.48, 3.65, 4.12, "#F8FAFC");
  b.addBox(0, 0, 3.62, w * 1.2, len * 1.06, 0.18, trim);
  b.addBox(0, 0, 4.14, w * 0.42, len * 0.72, 0.06, accent);
  return b;
}

/**
 * Authentic Jakarta Twin-Platform Open-Span Rail Station (KRL / MRT / LRT).
 * Centered at x = 0 on the twin-track centerline:
 * - Wide 8.0m unobstructed central track corridor (x = -4.0..+4.0) so trains & pantographs
 *   ALWAYS glide cleanly BETWEEN the platforms — NEVER on top of a roof!
 * - Twin side platforms (x = ±5.7m) with high cantilevered canopies (z = 4.6..5.2m),
 *   yellow tactile safety edges, glass windscreens, and full support piers for elevated stations.
 */
export function buildModernRailStationMesh(isElevated = false): MeshBuilder {
  const b = new MeshBuilder();
  const len = isElevated ? 26.0 : 24.0;
  const platW = 3.1;
  const platX = 5.75; // Inner edge at ±4.2m -> 8.4m clear open center for opposing trains (±3.1m)!
  const fascia = isElevated ? "#0B3B66" : "#DC2626";
  const accent = isElevated ? "#0EA5E9" : "#991B1B";

  for (const sgn of [-1, 1]) {
    const cx = sgn * platX;
    const innerX = sgn * (platX - platW * 0.46);
    const outerX = sgn * (platX + platW * 0.44);

    // Concrete platform slab + dark stone top + bright yellow tactile safety line facing tracks
    b.addBox(cx, 0, 0.52, platW, len, 1.04, "#E2E8F0");
    b.addBox(cx, 0, 1.06, platW * 0.98, len * 0.98, 0.06, "#CBD5E1");
    b.addBox(innerX, 0, 1.1, 0.24, len * 0.96, 0.03, "#FACC15");

    // Outer glass safety parapet / windscreen
    b.addBox(outerX, 0, 2.0, 0.12, len * 0.9, 1.75, "#BAE6FD");
    b.addBox(outerX, 0, 1.18, 0.22, len * 0.92, 0.26, "#64748B");

    // Tall slender steel canopy columns positioned strictly on outer platform half (never near trains!)
    for (const py of [-len * 0.38, -len * 0.13, len * 0.13, len * 0.38]) {
      b.addCylinderZ(cx + sgn * 0.65, py, 1.06, 4.65, 0.14, 0.12, "#334155", 6, false, false);
    }

    // High cantilevered platform canopy (ONLY over side platform |x| = 4.05..7.55, clear above 4.65m!)
    const roofCenterX = sgn * (platX + 0.1);
    const roofW = platW + 0.55;
    b.addBox(roofCenterX, 0, 4.72, roofW, len * 1.04, 0.2, "#F8FAFC");
    b.addBox(roofCenterX, 0, 4.58, roofW + 0.08, len * 1.05, 0.16, fascia);
    b.addBox(roofCenterX, 0, 4.86, roofW * 0.45, len * 0.8, 0.08, accent);

    // Subtle concourse support beam & ground piers for elevated MRT/LRT stations
    if (isElevated) {
      b.addBox(cx, 0, -0.55, platW * 0.94, len * 0.96, 1.1, "#94A3B8");
      for (const py of [-len * 0.34, len * 0.34]) {
        b.addCylinderZ(cx + sgn * 0.35, py, -9.8, -1.0, 0.72, 0.62, "#94A3B8", 6, false, false);
      }
    }
  }

  // Elevated transverse concrete cross-beams linking the twin side platforms beneath the viaduct deck
  if (isElevated) {
    for (const py of [-len * 0.34, 0, len * 0.34]) {
      b.addBox(0, py, -1.25, platX * 2 + 1.4, 1.6, 1.1, "#94A3B8");
    }
  }

  return b;
}

/**
 * Authentic Jakarta Thermoplastic Zebra Crossing (lying flat across the road at z = 0.06m).
 * Local X = across road width, Local Y = along road heading.
 */
export function buildZebraCrossingMesh(roadWidth = 7.6): MeshBuilder {
  const b = new MeshBuilder();
  // Subtle dark-asphalt contrast apron + 6 crisp white zebra bars + stop lines
  b.addBox(0, 0, 0.04, roadWidth + 0.6, 3.9, 0.03, "#475569");
  const stripeCount = 6;
  const stepX = roadWidth / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const cx = -roadWidth / 2 + stepX * (i + 0.5);
    b.addBox(cx, 0, 0.075, stepX * 0.56, 3.35, 0.035, "#FFFFFF");
  }
  // White vehicle stop bars ahead & behind crosswalk
  b.addBox(0, 2.55, 0.075, roadWidth * 0.94, 0.36, 0.03, "#F8FAFC");
  b.addBox(0, -2.55, 0.075, roadWidth * 0.94, 0.36, 0.03, "#F8FAFC");
  return b;
}

/**
 * Authentic Indonesian Cantilevered Traffic Light (Lampu Lalu Lintas APILL)
 * with live-cycling Red / Yellow / Green glowing lens + overhead boom arm!
 */
export function buildTrafficLightMesh(
  signal: "red" | "yellow" | "green"
): MeshBuilder {
  const b = new MeshBuilder();
  // Galvanized base + tall pole + overhead arm reaching over the lane (+X)
  b.addGroundDisc(0, 0, 0.03, 0.68, "#CBD5E1", 8);
  b.addBox(0, 0, 0.32, 0.58, 0.58, 0.58, "#64748B");
  b.addCylinderZ(0, 0, 0.55, 5.85, 0.14, 0.11, "#334155", 6, false, true);
  // Horizontal cantilever arm toward +X (over road)
  b.addTubeAlongPath(
    [
      { x: 0.05, y: 0, z: 5.55, r: 0.095 },
      { x: 1.6, y: 0, z: 5.58, r: 0.088 },
      { x: 3.15, y: 0, z: 5.58, r: 0.08 },
    ],
    "#475569",
    6
  );
  // 3-aspect vertical signal box hanging on boom arm (facing both ±Y approaches)
  b.addBox(2.35, 0, 5.05, 0.54, 0.44, 1.48, "#0F172A");
  // Subtle yellow-black Indonesian APILL backplate border
  b.addBox(2.35, 0, 5.05, 0.66, 0.14, 1.62, "#FACC15");

  const redHex = signal === "red" ? "#FF2D2D" : "#450A0A";
  const yelHex = signal === "yellow" ? "#FACC15" : "#422006";
  const grnHex = signal === "green" ? "#22C55E" : "#052E16";

  // Glowing lenses on both faces (+Y and -Y)
  for (const fy of [0.23, -0.23]) {
    b.addBox(2.35, fy, 5.48, 0.32, 0.08, 0.32, redHex);
    b.addBox(2.35, fy, 5.05, 0.32, 0.08, 0.32, yelHex);
    b.addBox(2.35, fy, 4.62, 0.32, 0.08, 0.32, grnHex);
  }
  // Pedestrian wait/walk signal box lower on the main pole
  b.addBox(0.24, 0, 2.75, 0.28, 0.32, 0.62, "#1E293B");
  b.addBox(0.39, 0, 2.89, 0.06, 0.2, 0.2, signal === "red" ? "#22C55E" : "#EF4444");
  return b;
}

/**
 * Authentic Indonesian Roadside Traffic Signs (Rambu Penyeberangan Kuning & Rambu Jalur Busway Biru).
 */
export function buildTrafficSignMesh(kind: "crosswalk" | "busway"): MeshBuilder {
  const b = new MeshBuilder();
  b.addGroundDisc(0, 0, 0.03, 0.44, "#CBD5E1", 8);
  b.addCylinderZ(0, 0, 0.03, 3.15, 0.075, 0.065, "#94A3B8", 6, false, true);

  if (kind === "crosswalk") {
    // Iconic Indonesian Yellow Diamond Warning Sign (Rambu Penyeberangan Pejalan Kaki)
    b.addBox(0, 0, 3.25, 0.96, 0.1, 0.96, "#FACC15");
    b.addBox(0, 0, 3.25, 1.04, 0.06, 1.04, "#0F172A");
    // Stylized pedestrian + crosswalk symbol on both sides
    for (const fy of [0.06, -0.06]) {
      b.addBox(0, fy, 3.44, 0.18, 0.04, 0.18, "#0F172A");
      b.addBox(0, fy, 3.18, 0.14, 0.04, 0.32, "#0F172A");
      b.addBox(-0.22, fy, 2.94, 0.14, 0.04, 0.08, "#0F172A");
      b.addBox(0, fy, 2.94, 0.14, 0.04, 0.08, "#0F172A");
      b.addBox(0.22, fy, 2.94, 0.14, 0.04, 0.08, "#0F172A");
    }
  } else {
    // Iconic Jakarta Blue Regulatory Busway / Halte Sign
    b.addBox(0, 0, 3.25, 0.88, 0.1, 1.02, "#0284C7");
    b.addBox(0, 0, 3.25, 0.96, 0.06, 1.1, "#FFFFFF");
    for (const fy of [0.06, -0.06]) {
      b.addBox(0, fy, 3.3, 0.48, 0.04, 0.54, "#FFFFFF");
      b.addBox(0, fy, 3.4, 0.38, 0.05, 0.22, "#0F172A");
      b.addBox(0, fy, 2.92, 0.54, 0.04, 0.1, "#FACC15");
    }
  }
  return b;
}

/**
 * Clean low-poly Jakarta City Car (MPV / Bluebird Taxi / Sedan) for road-only ambient traffic!
 */
export function buildJakartaCityCarMesh(
  bodyHex: string,
  roofHex = bodyHex,
  isTaxi = false
): MeshBuilder {
  const b = new MeshBuilder();
  const len = 4.45;
  const w = 1.88;
  b.addBox(0, 0, 0.04, w * 1.06, len * 0.94, 0.04, "#475569");
  b.addWheelX(-w * 0.46, 1.32, 0.34, 0.34, 0.22);
  b.addWheelX(w * 0.46, 1.32, 0.34, 0.34, 0.22);
  b.addWheelX(-w * 0.46, -1.32, 0.34, 0.34, 0.22);
  b.addWheelX(w * 0.46, -1.32, 0.34, 0.34, 0.22);
  b.addBox(0, 0, 0.68, w, len, 0.66, bodyHex);
  b.addSlopedPrism(w * 0.88, -1.45, 1.05, -1.15, 0.58, 1.0, 1.56, "#0F172A");
  b.addBox(0, -0.26, 1.61, w * 0.84, 1.72, 0.12, roofHex);
  if (isTaxi) {
    b.addBox(0, 0.08, 1.78, 0.56, 0.22, 0.18, "#FEF08A");
  }
  b.addBox(-w * 0.33, len / 2 + 0.02, 0.72, 0.32, 0.12, 0.18, "#FEF08A");
  b.addBox(w * 0.33, len / 2 + 0.02, 0.72, 0.32, 0.12, 0.18, "#FEF08A");
  b.addBox(-w * 0.33, -len / 2 - 0.02, 0.74, 0.32, 0.12, 0.18, "#EF4444");
  b.addBox(w * 0.33, -len / 2 - 0.02, 0.74, 0.32, 0.12, 0.18, "#EF4444");
  return b;
}

/**
 * Clean low-poly Jakarta Scooter / Ojol Motorcycle with helmeted rider!
 */
export function buildJakartaScooterMesh(jacketHex = "#16A34A"): MeshBuilder {
  const b = new MeshBuilder();
  b.addBox(0, 0, 0.04, 0.9, 2.05, 0.04, "#475569");
  b.addWheelX(0, 0.68, 0.28, 0.28, 0.18);
  b.addWheelX(0, -0.68, 0.28, 0.28, 0.18);
  b.addBox(0, 0, 0.58, 0.52, 1.65, 0.38, "#1E293B");
  b.addBox(0, 0.52, 0.92, 0.56, 0.26, 0.44, "#334155");
  b.addBox(0, -0.08, 1.12, 0.54, 0.44, 0.68, jacketHex);
  b.addOrganicSphere(0, -0.02, 1.68, 0.22, 0.24, 0.22, jacketHex === "#16A34A" ? "#15803D" : "#0F172A", 3, 6);
  b.addBox(0, 0.82, 0.86, 0.24, 0.12, 0.16, "#FEF08A");
  return b;
}
