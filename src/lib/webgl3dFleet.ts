import maplibregl from "maplibre-gl";
import { Station } from "./types";
import {
  IndexedLineTrack,
  METERS_PER_DEG_LAT,
  METERS_PER_DEG_LNG,
  REAL_FLEET_SPECS,
  sampleArticulatedSpan,
  SimulatedVehicle,
} from "./vehicleSimulator";
import {
  BirdSpecies,
  buildAuthenticJaklingkoMesh,
  buildCurvedStreetLampMesh,
  buildJakartaCityCarMesh,
  buildJakartaScooterMesh,
  buildKaiLocalCoachMesh,
  buildKaiLocomotiveMesh,
  buildKetapangKencanaMesh,
  buildLuxuryLrtOrAirportCarMesh,
  buildLuxuryMrtCarMesh,
  buildModernHalteMesh,
  buildModernRailStationMesh,
  buildRailCatenaryMastMesh,
  buildRealJakartaBusMesh,
  buildRealKrlCarMesh,
  buildRealisticBirdMesh,
  buildRealisticPalmMesh,
  buildRealisticShadyTreeMesh,
  buildRealisticWalkingHumanMesh,
  buildTrafficLightMesh,
  buildTrafficSignMesh,
  buildZebraCrossingMesh,
  CommuterPersona,
  MeshBuffers,
  MeshBuilder,
} from "./jakarta3dModels";
import { buildWorld3DSceneIndex, World3DSceneIndex } from "./world3dProps";

/**
 * Pure WebGL procedural 3D renderer integrated natively into MapLibre v5
 * via CustomLayerInterface — ZERO Three.js, ZERO .glb downloads!
 *
 * Uses the exact Fase 1 (v2) authentic Jakarta 3D geometry library (`jakarta3dModels.ts`):
 * - Flat-front Merah-Putih KRL Commuter Line + 3D pantographs
 * - KAI Diesel CC206 Locomotive + K3 Coaches for Commuter Line Merak (LM) & Walahar (LW)
 * - Luxury Whoosh-style aerodynamic MRT Ratangga
 * - Luxury streamlined LRT Jabodebek, LRT Jakarta & KA Bandara Railink
 * - Authentic Blue Transjakarta Single (2-door) & Articulated Gandeng (18m, 2 sections) + BYD EV
 * - Metrotrans/Transjabodetabek Orange, Royaltrans, Bus Wisata 2-Deck, BisKita, Tayo, BSD Link, DAMRI, JakLingko
 * - Realistic branching Trembesi, Ketapang Kencana & Palem Raja trees, curved street lamps, LAA poles,
 *   3D halte canopies, 6 animated walking Jakarta commuters, and 3 high-altitude realistic bird species —
 *   ALL guarded by cached building-footprint collision detection so ZERO props clip walls!
 */

const VIADUCT_ANCHOR_LNG = 106.845;
const VIADUCT_ANCHOR_LAT = -6.22;

export const ELEVATED_LINE_HEIGHTS: Record<
  string,
  { heightM: number; maxFraction?: number; rampEnds?: boolean }
> = {
  "lrtjkt-1": { heightM: 9.6 },
  "lrtjbd-cibubur": { heightM: 9.8 },
  "lrtjbd-bekasi": { heightM: 9.8 },
  "mrt-ns": { heightM: 9.2, maxFraction: 0.49 },
  "tj-kor13": { heightM: 8.6, rampEnds: true },
};

export function getVehicleElevationM(
  lineId: string,
  progressFraction: number
): number {
  const cfg = ELEVATED_LINE_HEIGHTS[lineId];
  if (!cfg) return 0;
  if (cfg.rampEnds) {
    const rampFrac = 0.018;
    if (progressFraction < rampFrac) {
      return Math.max(0.15, cfg.heightM * (progressFraction / rampFrac));
    }
    if (progressFraction > 1 - rampFrac) {
      return Math.max(0.15, cfg.heightM * ((1 - progressFraction) / rampFrac));
    }
  }
  if (cfg.maxFraction !== undefined) {
    if (progressFraction > cfg.maxFraction + 0.04) return 0;
    if (progressFraction > cfg.maxFraction) {
      const t = 1 - (progressFraction - cfg.maxFraction) / 0.04;
      return Math.max(0, cfg.heightM * t);
    }
  }
  return cfg.heightM;
}

/**
 * Builds seamless, continuous mitered concrete elevated viaducts with smooth curved turns,
 * gradual end descent ramps (so no elevated deck hangs cut-off in mid-air), closed end caps,
 * and deduplicated shared LRT trunks (Dukuh Atas -> Cawang).
 */
function buildElevatedViaductMesh(tracks: IndexedLineTrack[]): MeshBuilder {
  const b = new MeshBuilder();
  const anchorMerc = maplibregl.MercatorCoordinate.fromLngLat(
    [VIADUCT_ANCHOR_LNG, VIADUCT_ANCHOR_LAT],
    0
  );
  const meterScale = anchorMerc.meterInMercatorCoordinateUnits();

  const toLocal = (lng: number, lat: number): [number, number] => {
    const mc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0);
    return [
      (mc.x - anchorMerc.x) / meterScale,
      (mc.y - anchorMerc.y) / meterScale,
    ];
  };

  for (const track of tracks) {
    const cfg = ELEVATED_LINE_HEIGHTS[track.line.id];
    if (!cfg || track.coords.length < 2) continue;

    const deckThick = 1.65;
    const halfW = track.isRail ? 5.6 : 4.9;
    const maxDist =
      cfg.maxFraction !== undefined
        ? track.totalMeters * Math.min(1, cfg.maxFraction + 0.04)
        : track.totalMeters;

    // Deduplicate shared Dukuh Atas -> Cawang viaduct deck between LRT Bekasi & LRT Cibubur!
    let minDist = 0;
    if (track.line.id === "lrtjbd-cibubur") {
      const cawangStop = track.stopFractions.find(
        (s) => s.stationId === "lrtjbd-cawang" || s.stationId === "lrt-cawang"
      );
      if (cawangStop) {
        minDist = cawangStop.frac * track.totalMeters;
      }
    }

    // 1. Collect raw local vertices within [minDist, maxDist] with exact elevation z
    type VPt = { x: number; y: number; z: number };
    const rawPts: VPt[] = [];
    const totalM = Math.max(1, track.totalMeters);

    for (let i = 0; i < track.coords.length; i++) {
      const d = track.cumDistMeters[i];
      if (d < minDist - 2) continue;
      if (d > maxDist + 2) break;
      const frac = Math.max(0, Math.min(1, d / totalM));
      const [lx, ly] = toLocal(track.coords[i][0], track.coords[i][1]);
      const z = Math.max(0.25, getVehicleElevationM(track.line.id, frac));
      if (
        rawPts.length === 0 ||
        Math.hypot(lx - rawPts[rawPts.length - 1].x, ly - rawPts[rawPts.length - 1].y) >= 3.5
      ) {
        rawPts.push({ x: lx, y: ly, z });
      }
    }
    if (rawPts.length < 2) continue;

    // 2. Smooth sharp bends via single-pass bounded corner bevel so curved decks connect seamlessly!
    const pts: VPt[] = [rawPts[0]];
    for (let i = 1; i < rawPts.length - 1; i++) {
      const p0 = rawPts[i - 1];
      const p1 = rawPts[i];
      const p2 = rawPts[i + 1];
      const d1 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const d2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (d1 < 2 || d2 < 2) {
        pts.push(p1);
        continue;
      }
      const dot =
        ((p1.x - p0.x) * (p2.x - p1.x) + (p1.y - p0.y) * (p2.y - p1.y)) /
        (d1 * d2);
      if (dot < 0.975 && d1 > 8 && d2 > 8) {
        const cut = Math.min(14, d1 * 0.32, d2 * 0.32);
        const f1 = cut / d1;
        const f2 = cut / d2;
        pts.push({
          x: p1.x - (p1.x - p0.x) * f1,
          y: p1.y - (p1.y - p0.y) * f1,
          z: p1.z - (p1.z - p0.z) * f1,
        });
        pts.push({
          x: p1.x + (p2.x - p1.x) * f2,
          y: p1.y + (p2.y - p1.y) * f2,
          z: p1.z + (p2.z - p1.z) * f2,
        });
      } else {
        pts.push(p1);
      }
    }
    pts.push(rawPts[rawPts.length - 1]);

    // 3. Compute continuous mitered perpendicular vector (mx, my) at every vertex so ZERO corner gaps appear!
    const miters: Array<{ mx: number; my: number; nx: number; ny: number }> = [];
    for (let i = 0; i < pts.length; i++) {
      let n1x = 0,
        n1y = 0,
        n2x = 0,
        n2y = 0;
      if (i > 0) {
        const dx = pts[i].x - pts[i - 1].x;
        const dy = pts[i].y - pts[i - 1].y;
        const l = Math.hypot(dx, dy) || 1;
        n1x = -dy / l;
        n1y = dx / l;
      }
      if (i < pts.length - 1) {
        const dx = pts[i + 1].x - pts[i].x;
        const dy = pts[i + 1].y - pts[i].y;
        const l = Math.hypot(dx, dy) || 1;
        n2x = -dy / l;
        n2y = dx / l;
      }
      if (i === 0) {
        miters.push({ mx: n2x, my: n2y, nx: n2x, ny: n2y });
      } else if (i === pts.length - 1) {
        miters.push({ mx: n1x, my: n1y, nx: n1x, ny: n1y });
      } else {
        const ax = n1x + n2x;
        const ay = n1y + n2y;
        const al = Math.hypot(ax, ay);
        if (al < 0.15) {
          miters.push({ mx: n1x, my: n1y, nx: n1x, ny: n1y });
        } else {
          const ux = ax / al;
          const uy = ay / al;
          const denom = Math.max(0.7, ux * n1x + uy * n1y);
          const scale = Math.min(1.4, 1 / denom);
          miters.push({ mx: ux * scale, my: uy * scale, nx: ux, ny: uy });
        }
      }
    }

    // 4. Emit seamless ribbon quads (deck top, soffit, left/right parapets, continuous twin track rails)
    const deckTopColor = track.isRail ? "#E5E7EB" : "#8F9BAD";
    const stripeColor = track.isRail ? "#475569" : "#005AA7";
    let pillarAccum = 22;

    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const m0 = miters[i - 1];
      const m1 = miters[i];
      const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      if (segLen < 0.8) continue;

      const lx0 = p0.x - m0.mx * halfW,
        ly0 = p0.y - m0.my * halfW;
      const rx0 = p0.x + m0.mx * halfW,
        ry0 = p0.y + m0.my * halfW;
      const lx1 = p1.x - m1.mx * halfW,
        ly1 = p1.y - m1.my * halfW;
      const rx1 = p1.x + m1.mx * halfW,
        ry1 = p1.y + m1.my * halfW;

      const zTop0 = p0.z;
      const zBot0 = Math.max(0, p0.z - deckThick);
      const zRail0 = p0.z + 0.62;
      const zTop1 = p1.z;
      const zBot1 = Math.max(0, p1.z - deckThick);
      const zRail1 = p1.z + 0.62;

      // Top concrete/asphalt deck
      b.addQuad(
        [lx0, ly0, zTop0],
        [rx0, ry0, zTop0],
        [rx1, ry1, zTop1],
        [lx1, ly1, zTop1],
        deckTopColor,
        [0, 0, 1]
      );
      // Bottom soffit
      b.addQuad(
        [rx0, ry0, zBot0],
        [lx0, ly0, zBot0],
        [lx1, ly1, zBot1],
        [rx1, ry1, zBot1],
        "#94A3B8",
        [0, 0, -1]
      );
      // Right & left side parapets
      const lnX = (m0.nx + m1.nx) * 0.5;
      const lnY = (m0.ny + m1.ny) * 0.5;
      const lnL = Math.hypot(lnX, lnY) || 1;
      b.addQuad(
        [rx0, ry0, zBot0],
        [rx1, ry1, zBot1],
        [rx1, ry1, zRail1],
        [rx0, ry0, zRail0],
        "#D1D5DB",
        [lnX / lnL, lnY / lnL, 0]
      );
      b.addQuad(
        [lx1, ly1, zBot1],
        [lx0, ly0, zBot0],
        [lx0, ly0, zRail0],
        [lx1, ly1, zRail1],
        "#CBD5E1",
        [-lnX / lnL, -lnY / lnL, 0]
      );

      // Continuous twin rails / busway lanes on top of deck
      const rOff = halfW * 0.44;
      const rw = 0.42;
      for (const sgn of [-1, 1]) {
        const c0x = p0.x + m0.mx * rOff * sgn;
        const c0y = p0.y + m0.my * rOff * sgn;
        const c1x = p1.x + m1.mx * rOff * sgn;
        const c1y = p1.y + m1.my * rOff * sgn;
        b.addQuad(
          [c0x - m0.mx * rw, c0y - m0.my * rw, zTop0 + 0.06],
          [c0x + m0.mx * rw, c0y + m0.my * rw, zTop0 + 0.06],
          [c1x + m1.mx * rw, c1y + m1.my * rw, zTop1 + 0.06],
          [c1x - m1.mx * rw, c1y - m1.my * rw, zTop1 + 0.06],
          stripeColor,
          [0, 0, 1]
        );
      }

      // Ground concrete piers only where deck is comfortably above ground (zBot > 1.8m)
      let cursor = pillarAccum;
      while (cursor <= segLen) {
        const t = cursor / segLen;
        const cx = p0.x + (p1.x - p0.x) * t;
        const cy = p0.y + (p1.y - p0.y) * t;
        const zB = zBot0 + (zBot1 - zBot0) * t;
        if (zB > 1.8) {
          const rad = 1.4;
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
              [cx + c1 * rad, cy + s1 * rad, zB + 0.15],
              [cx + c0 * rad, cy + s0 * rad, zB + 0.15],
              "#94A3B8",
              [nx / nlen, ny / nlen, 0]
            );
          }
        }
        cursor += 34;
      }
      pillarAccum = cursor - segLen;
    }

    // 5. Solid End-Cap Closures at start & end of viaduct so geometry is never open/hollow
    const addEndCap = (p: VPt, m: { mx: number; my: number }, flip: boolean) => {
      const zB = Math.max(0, p.z - deckThick);
      const lx = p.x - m.mx * halfW,
        ly = p.y - m.my * halfW;
      const rx = p.x + m.mx * halfW,
        ry = p.y + m.my * halfW;
      if (flip) {
        b.addQuad([rx, ry, zB], [lx, ly, zB], [lx, ly, p.z + 0.62], [rx, ry, p.z + 0.62], "#94A3B8", [0, 1, 0]);
      } else {
        b.addQuad([lx, ly, zB], [rx, ry, zB], [rx, ry, p.z + 0.62], [lx, ly, p.z + 0.62], "#94A3B8", [0, -1, 0]);
      }
    };
    addEndCap(pts[0], miters[0], false);
    addEndCap(pts[pts.length - 1], miters[miters.length - 1], true);
  }

  return b;
}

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
varying vec2 v_viaductXY;

void main() {
  gl_Position = u_mvp * vec4(a_pos, 1.0);
  v_col = a_col;
  v_viaductXY = a_pos.xy;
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
precision highp float;
varying vec3 v_col;
varying vec3 v_worldNorm;
varying vec2 v_viaductXY;

uniform float u_dark;
uniform float u_isViaduct;
uniform vec2 u_camLocal;
uniform float u_viaductRadius;

void main() {
  if (u_isViaduct > 0.5 && length(v_viaductXY - u_camLocal) > u_viaductRadius) {
    discard;
  }
  vec3 n = normalize(v_worldNorm);
  vec3 sunDir = normalize(vec3(0.45, 0.36, 0.82));
  float ndotl = max(dot(n, sunDir), 0.0);
  float fill = max(dot(n, normalize(vec3(-0.42, -0.32, 0.52))), 0.0) * 0.18;
  float ambient = u_dark > 0.5 ? 0.48 : 0.61;
  float shade = min(1.07, ambient + ndotl * 0.43 + fill);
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

const PERSONAS: CommuterPersona[] = [
  "kantoran-pria",
  "wanita-hijab",
  "mahasiswa",
  "ojol-santai",
  "ibu-mall",
  "pelajar",
];
const BIRD_SPECIES: BirdSpecies[] = ["merpati", "kuntul", "walet"];
const MAP_ANIM_FRAMES = 4; // Crisp 4-frame stride/wingbeat cycle (ultra-low VRAM!)
const ARTICULATED_TJ_LINES = new Set([
  "tj-kor1",
  "tj-kor5",
  "tj-kor6",
  "tj-kor9",
]);

export interface Fleet3DLayerController {
  layer: maplibregl.CustomLayerInterface;
  setState: (
    tracks: IndexedLineTrack[],
    vehicles: SimulatedVehicle[],
    showVehicles: boolean,
    showViaducts: boolean,
    isDark: boolean,
    showWorld3D?: boolean,
    stations?: Station[]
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
  let uCamLocal: WebGLUniformLocation | null = null;
  let uViaductRadius: WebGLUniformLocation | null = null;

  const meshes = new Map<string, MeshBuffers>();
  let viaductMesh: MeshBuffers | null = null;
  let viaductNeedsRebuild = false;

  let curTracks: IndexedLineTrack[] = [];
  let curStations: Station[] = [];
  let curVehicles: SimulatedVehicle[] = [];
  let curShowVehicles = false;
  let curShowViaducts = false;
  let curIsDark = false;
  let curShowWorld3D = true;
  let worldIndex: World3DSceneIndex | null = null;
  let worldIndexDirty = true;

  // Cached anti-collision lookup: uid -> true (safe open space) | false (touches 3D building!)
  // Re-evaluated lazily only when entering viewport; cleared on zoom integer jump or style reload.
  const propSafeCache = new Map<number, boolean>();
  let lastCacheZoomBucket = -1;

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
      propSafeCache.clear();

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
      uCamLocal = gl.getUniformLocation(prog, "u_camLocal");
      uViaductRadius = gl.getUniformLocation(prog, "u_viaductRadius");

      // 1. Authentic Real-Jakarta Rail Models (Shared with /showroom-3d!)
      meshes.set("krl:lead", buildRealKrlCarMesh("lead", "merah-putih").upload(gl));
      meshes.set("krl:mid", buildRealKrlCarMesh("mid", "merah-putih").upload(gl));
      meshes.set("krl:panto", buildRealKrlCarMesh("panto", "merah-putih", true).upload(gl));
      meshes.set("krl:tail", buildRealKrlCarMesh("tail", "merah-putih").upload(gl));

      meshes.set("merak:loco", buildKaiLocomotiveMesh("merak").upload(gl));
      meshes.set("merak:k3", buildKaiLocalCoachMesh("merak").upload(gl));
      meshes.set("walahar:loco", buildKaiLocomotiveMesh("walahar").upload(gl));
      meshes.set("walahar:k3", buildKaiLocalCoachMesh("walahar").upload(gl));

      meshes.set("mrt:lead", buildLuxuryMrtCarMesh("lead").upload(gl));
      meshes.set("mrt:mid", buildLuxuryMrtCarMesh("mid").upload(gl));
      meshes.set("mrt:tail", buildLuxuryMrtCarMesh("tail").upload(gl));

      meshes.set("lrt_jabodebek:lead", buildLuxuryLrtOrAirportCarMesh("lrt-jabodebek", "lead").upload(gl));
      meshes.set("lrt_jabodebek:mid", buildLuxuryLrtOrAirportCarMesh("lrt-jabodebek", "mid").upload(gl));
      meshes.set("lrt_jabodebek:tail", buildLuxuryLrtOrAirportCarMesh("lrt-jabodebek", "tail").upload(gl));

      meshes.set("lrt_jakarta:lead", buildLuxuryLrtOrAirportCarMesh("lrt-jakarta", "lead").upload(gl));
      meshes.set("lrt_jakarta:mid", buildLuxuryLrtOrAirportCarMesh("lrt-jakarta", "mid").upload(gl));
      meshes.set("lrt_jakarta:tail", buildLuxuryLrtOrAirportCarMesh("lrt-jakarta", "tail").upload(gl));

      meshes.set("ka_bandara:lead", buildLuxuryLrtOrAirportCarMesh("ka-bandara", "lead").upload(gl));
      meshes.set("ka_bandara:mid", buildLuxuryLrtOrAirportCarMesh("ka-bandara", "mid").upload(gl));
      meshes.set("ka_bandara:tail", buildLuxuryLrtOrAirportCarMesh("ka-bandara", "tail").upload(gl));

      // 2. Authentic Real-Jakarta & Regional Bus Fleet
      meshes.set("bus:tj-single", buildRealJakartaBusMesh("tj-single-blue").upload(gl));
      meshes.set("bus:tj-gandeng", buildRealJakartaBusMesh("tj-articulated-blue").upload(gl));
      meshes.set("bus:tj-ev", buildRealJakartaBusMesh("tj-ev").upload(gl));
      meshes.set("bus:tj-orange", buildRealJakartaBusMesh("tj-orange").upload(gl));
      meshes.set("bus:royaltrans", buildRealJakartaBusMesh("royaltrans").upload(gl));
      meshes.set("bus:wisata", buildRealJakartaBusMesh("wisata-doubledecker").upload(gl));
      meshes.set("bus:biskita", buildRealJakartaBusMesh("biskita").upload(gl));
      meshes.set("bus:tayo", buildRealJakartaBusMesh("tayo").upload(gl));
      meshes.set("bus:bsd-link", buildRealJakartaBusMesh("bsd-link").upload(gl));
      meshes.set("bus:damri", buildRealJakartaBusMesh("damri").upload(gl));
      meshes.set("bus:mikro", buildAuthenticJaklingkoMesh().upload(gl));

      // Ambient Road-Only Jakarta City Cars, Bluebird Taxi & Ojol Scooters
      meshes.set("amb:car-white", buildJakartaCityCarMesh("#F8FAFC", "#FFFFFF").upload(gl));
      meshes.set("amb:car-taxi", buildJakartaCityCarMesh("#2563EB", "#2563EB", true).upload(gl));
      meshes.set("amb:car-silver", buildJakartaCityCarMesh("#94A3B8", "#CBD5E1").upload(gl));
      meshes.set("amb:car-red", buildJakartaCityCarMesh("#DC2626", "#DC2626").upload(gl));
      meshes.set("amb:moto-ojol", buildJakartaScooterMesh("#16A34A").upload(gl));
      meshes.set("amb:moto-dark", buildJakartaScooterMesh("#334155").upload(gl));

      // 3. Realistic Trees, Curved Street Lamps, LAA Poles, Halte Canopies, Zebra Crossings & Traffic Signs
      meshes.set("prop:tree-shady", buildRealisticShadyTreeMesh().upload(gl));
      meshes.set("prop:tree-ketapang", buildKetapangKencanaMesh().upload(gl));
      meshes.set("prop:tree-palm", buildRealisticPalmMesh().upload(gl));
      meshes.set("prop:lamp-road", buildCurvedStreetLampMesh().upload(gl));
      meshes.set("prop:pole-catenary", buildRailCatenaryMastMesh().upload(gl));
      meshes.set("prop:shelter-brt", buildModernHalteMesh(false).upload(gl));
      meshes.set("prop:station-rail-ground", buildModernRailStationMesh(false).upload(gl));
      meshes.set("prop:station-rail-elevated", buildModernRailStationMesh(true).upload(gl));
      meshes.set("prop:zebra-crossing", buildZebraCrossingMesh(7.6).upload(gl));
      meshes.set("prop:traffic-red", buildTrafficLightMesh("red").upload(gl));
      meshes.set("prop:traffic-yellow", buildTrafficLightMesh("yellow").upload(gl));
      meshes.set("prop:traffic-green", buildTrafficLightMesh("green").upload(gl));
      meshes.set("prop:sign-crosswalk", buildTrafficSignMesh("crosswalk").upload(gl));
      meshes.set("prop:sign-busway", buildTrafficSignMesh("busway").upload(gl));

      // 4. 6 Varied Walking Humans (4 crisp stride frames each!)
      for (const p of PERSONAS) {
        for (let f = 0; f < MAP_ANIM_FRAMES; f++) {
          const phase = (f / MAP_ANIM_FRAMES) * Math.PI * 2;
          meshes.set(
            `human:${p}:${f}`,
            buildRealisticWalkingHumanMesh(p, phase).upload(gl)
          );
        }
      }

      // 5. 3 Realistic Bird Species (4 crisp wingbeat frames each!)
      for (const sp of BIRD_SPECIES) {
        for (let f = 0; f < MAP_ANIM_FRAMES; f++) {
          const phase = (f / MAP_ANIM_FRAMES) * Math.PI * 2;
          meshes.set(
            `bird:${sp}:${f}`,
            buildRealisticBirdMesh(sp, phase).upload(gl)
          );
        }
      }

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
      propSafeCache.clear();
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
      // Clear MapLibre's compressed fill-extrusion subrange depth buffer so distant houses
      // behind a street or viaduct NEVER clip in front of closer 3D buses, trains, or bridges
      // during 360° orbit, while our own 3D scene depth-tests cleanly against itself!
      gl.clearDepth(1.0);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);

      gl.uniform1f(uDark, curIsDark ? 1.0 : 0.0);

      // 1. Draw Elevated Concrete Viaducts & Pillars (3D mode at close zoom >= 14.3, tightly radius-culled around camera!)
      if (curShowViaducts && zoom >= 14.3 && viaductMesh) {
        const anchorMerc = maplibregl.MercatorCoordinate.fromLngLat(
          [VIADUCT_ANCHOR_LNG, VIADUCT_ANCHOR_LAT],
          0
        );
        const s = anchorMerc.meterInMercatorCoordinateUnits();
        const camCenter = mapInstance.getCenter();
        const camMerc = maplibregl.MercatorCoordinate.fromLngLat(
          [camCenter.lng, camCenter.lat],
          0
        );
        const camLocalX = (camMerc.x - anchorMerc.x) / s;
        const camLocalY = (camMerc.y - anchorMerc.y) / s;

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
        gl.uniform2f(uCamLocal, camLocalX, camLocalY);
        gl.uniform1f(
          uViaductRadius,
          zoom >= 18.0 ? 360.0 : zoom >= 16.0 ? 540.0 : 850.0
        );
        drawMesh(gl, viaductMesh);
      }

      const drawInstance = (
        meshKey: string,
        lng: number,
        lat: number,
        elevM: number,
        bearingDeg: number,
        scaleFactor: number
      ) => {
        const mesh = meshes.get(meshKey);
        if (!mesh) return;
        const rad = (bearingDeg * Math.PI) / 180;
        const sinB = Math.sin(rad);
        const cosB = Math.cos(rad);
        const merc = maplibregl.MercatorCoordinate.fromLngLat([lng, lat], elevM);
        const s = merc.meterInMercatorCoordinateUnits() * scaleFactor;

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
        drawMesh(gl, mesh);
      };

      // 2. Anti-Collision Living 3D World Props (ONLY in 3D mode at close zoom >= 15.2)
      if (
        curShowViaducts &&
        curShowWorld3D &&
        zoom >= 15.2 &&
        curTracks.length > 0
      ) {
        if (worldIndexDirty || !worldIndex) {
          worldIndex = buildWorld3DSceneIndex(
            curTracks,
            curStations,
            ELEVATED_LINE_HEIGHTS
          );
          worldIndexDirty = false;
          propSafeCache.clear();
        }

        const zoomBucket = Math.floor(zoom);
        if (zoomBucket !== lastCacheZoomBucket) {
          lastCacheZoomBucket = zoomBucket;
          propSafeCache.clear();
        }

        const center = mapInstance.getCenter();
        const canvasW = mapInstance.getCanvas().clientWidth;
        const canvasH = mapInstance.getCanvas().clientHeight;
        const isSmallViewport = canvasW < 768;
        const rDeg = isSmallViewport ? 0.0028 : 0.0036;
        const wMin = center.lng - rDeg;
        const wMax = center.lng + rDeg;
        const sMin = center.lat - rDeg;
        const sMax = center.lat + rDeg;
        const nowSec = performance.now() * 0.001;
        const walkFrame = Math.floor(nowSec * 6.5) % MAP_ANIM_FRAMES;
        const wingFrame = Math.floor(nowSec * 7.5) % MAP_ANIM_FRAMES;
        const propZoomScale = zoom < 16.4 ? 1.05 : 1.0;

        // Cached ground-footprint guard:
        // - Checks 3D buildings, railway ballast/lines, AND basemap road lanes so:
        //   * Trees, lamps, traffic signs & sidewalk walkers NEVER stand on a yellow road lane or rail track!
        //   * Pedestrians cross roads STRICTLY on top of painted Zebra Crossings when traffic lights turn RED!
        const checkLayersBld = [
          "jabotran-3d-res-walls",
          "jabotran-3d-res-roofs",
          "jabotran-3d-buildings",
          "jabotran-3d-roofs",
        ].filter((id) => Boolean(mapInstance?.getLayer(id)));
        const checkLayersTrack = [
          "network-rail-ballast",
          "network-rail-sleepers",
          "network-lines-main",
        ].filter((id) => Boolean(mapInstance?.getLayer(id)));
        const styleLayers = mapInstance.getStyle()?.layers ?? [];
        const checkLayersRoad: string[] = [];
        for (let li = 0; li < styleLayers.length; li++) {
          const sl = styleLayers[li];
          if (sl.type !== "line") continue;
          if (
            sl.id.startsWith("network-") ||
            (sl.id.startsWith("jabotran-") && sl.id !== "jabotran-road-markings")
          ) {
            continue;
          }
          const idLow = sl.id.toLowerCase();
          // Exclude outer sidewalk/casing strokes so sidewalks are permitted while asphalt lanes are strictly blocked!
          if (/casing|outline|border|sidewalk|rail|ferry|path|foot|cycle/.test(idLow)) {
            continue;
          }
          const srcLayer =
            "source-layer" in sl && typeof sl["source-layer"] === "string"
              ? sl["source-layer"]
              : "";
          if (
            sl.id === "jabotran-road-markings" ||
            /road|street|highway|transport|motorway|trunk|primary|secondary|tertiary|bridge/i.test(
              `${sl.id} ${srcLayer}`
            )
          ) {
            checkLayersRoad.push(sl.id);
          }
        }
        const roadPadPx = zoom >= 18.5 ? 12 : zoom >= 17.0 ? 8 : 5;
        let budgetChecksThisFrame = 36;

        const isSafeSpot = (
          uid: number,
          lng: number,
          lat: number,
          avoidTracks: boolean,
          padPx = 3,
          avoidRoads = false
        ): boolean => {
          const cached = propSafeCache.get(uid);
          if (cached !== undefined) return cached;
          if (
            checkLayersBld.length === 0 &&
            !avoidTracks &&
            (!avoidRoads || checkLayersRoad.length === 0)
          ) {
            return true;
          }
          if (budgetChecksThisFrame <= 0) return false;

          const pt = mapInstance!.project([lng, lat]);
          if (pt.x < 8 || pt.x > canvasW - 8 || pt.y < 8 || pt.y > canvasH - 8) {
            return false;
          }
          budgetChecksThisFrame--;
          const bbox: [maplibregl.PointLike, maplibregl.PointLike] = [
            [pt.x - padPx, pt.y - padPx],
            [pt.x + padPx, pt.y + padPx],
          ];
          if (checkLayersBld.length > 0) {
            const bldHits = mapInstance!.queryRenderedFeatures(bbox, {
              layers: checkLayersBld,
            });
            if (bldHits.length > 0) {
              propSafeCache.set(uid, false);
              return false;
            }
          }
          if (avoidTracks && checkLayersTrack.length > 0) {
            const trackHits = mapInstance!.queryRenderedFeatures(bbox, {
              layers: checkLayersTrack,
            });
            if (trackHits.length > 0) {
              propSafeCache.set(uid, false);
              return false;
            }
          }
          if (avoidRoads && checkLayersRoad.length > 0) {
            const roadHits = mapInstance!.queryRenderedFeatures(bbox, {
              layers: checkLayersRoad,
            });
            if (roadHits.length > 0) {
              propSafeCache.set(uid, false);
              return false;
            }
          }
          propSafeCache.set(uid, true);
          return true;
        };

        gl.uniform1f(uIsViaduct, 0.0);

        // (a) Realistic Trees, Curved Street Lamps, Rail LAA Masts & Busway Signs (0 wall, track, or asphalt-road collisions!)
        let drawnProps = 0;
        const maxProps = isSmallViewport ? 64 : 96;
        for (
          let i = 0;
          i < worldIndex.props.length && drawnProps < maxProps;
          i++
        ) {
          const p = worldIndex.props[i];
          if (p.lng < wMin || p.lng > wMax || p.lat < sMin || p.lat > sMax) {
            continue;
          }
          const isTree = p.kind.startsWith("tree-");
          if (
            !isSafeSpot(
              p.uid,
              p.lng,
              p.lat,
              true,
              isTree ? roadPadPx + 2 : roadPadPx,
              true
            )
          ) {
            continue;
          }

          drawInstance(
            `prop:${p.kind}`,
            p.lng,
            p.lat,
            0.05,
            p.bearing,
            p.scale * propZoomScale
          );
          drawnProps++;
        }

        // (a2) Authentic Zebra Crossings + Live-Cycling 3-Aspect Traffic Lights + Bus/Car-Aware Crossing Pedestrians!
        const activeRedCrossings: Array<{ lng: number; lat: number }> = [];
        const activePedestrians: Array<{ lng: number; lat: number }> = [];
        let drawnCrossings = 0;
        const maxCrossings = isSmallViewport ? 8 : 14;
        for (
          let i = 0;
          i < worldIndex.crossings.length && drawnCrossings < maxCrossings;
          i++
        ) {
          const cr = worldIndex.crossings[i];
          if (cr.lng < wMin || cr.lng > wMax || cr.lat < sMin || cr.lat > sMax) {
            continue;
          }
          // Zebra cross sits on road (not inside a building)
          if (!isSafeSpot(cr.uid, cr.lng, cr.lat, false, 4, false)) continue;

          // Real traffic signal cycle: 26s total -> 0..10s RED (pedestrians cross!), 10..13s YELLOW, 13..26s GREEN (cars flow!)
          const cycle = (nowSec + cr.phaseOffsetSec) % 26;
          const signal: "red" | "yellow" | "green" =
            cycle < 10 ? "red" : cycle < 13 ? "yellow" : "green";
          if (signal === "red" || signal === "yellow") {
            activeRedCrossings.push({ lng: cr.lng, lat: cr.lat });
          }

          // 1. Painted white Zebra Crossing stripes flat across road
          drawInstance(
            "prop:zebra-crossing",
            cr.lng,
            cr.lat,
            0.03,
            cr.bearing,
            propZoomScale
          );

          // 2. Cantilevered Traffic Light (Lampu Lalu Lintas) strictly on sidewalk edge (OFF asphalt!)
          if (isSafeSpot(cr.uid + 60_000, cr.poleLng, cr.poleLat, true, Math.max(4, roadPadPx - 2), true)) {
            drawInstance(
              `prop:traffic-${signal}`,
              cr.poleLng,
              cr.poleLat,
              0.05,
              cr.poleBearing,
              propZoomScale
            );
          }

          // 3. Indonesian Yellow Crosswalk Sign strictly on opposite sidewalk edge (OFF asphalt!)
          if (isSafeSpot(cr.uid + 70_000, cr.signLng, cr.signLat, true, Math.max(4, roadPadPx - 2), true)) {
            drawInstance(
              "prop:sign-crosswalk",
              cr.signLng,
              cr.signLat,
              0.05,
              cr.bearing,
              propZoomScale
            );
          }

          // 4. Pedestrians cross ONLY when light is RED AND NO transit bus is within 26m of the crossing!
          let busApproaching = false;
          for (let vi = 0; vi < curVehicles.length; vi++) {
            const bv = curVehicles[vi];
            if (bv.isRail) continue;
            const bdx = (bv.lng - cr.lng) * METERS_PER_DEG_LNG;
            const bdy = (bv.lat - cr.lat) * METERS_PER_DEG_LAT;
            if (bdx * bdx + bdy * bdy < 26 * 26) {
              busApproaching = true;
              break;
            }
          }

          const rad = (cr.bearing * Math.PI) / 180;
          const sinB = Math.sin(rad);
          const cosB = Math.cos(rad);
          const persona = PERSONAS[cr.personaIndex % PERSONAS.length];
          if (signal === "red" && !busApproaching) {
            const tCross = Math.min(1, cycle / 8.8);
            const crossOffM = -3.9 + tCross * 7.8;
            const pxLng = cr.lng + (crossOffM * cosB) / METERS_PER_DEG_LNG;
            const pxLat = cr.lat - (crossOffM * sinB) / METERS_PER_DEG_LAT;
            activePedestrians.push({ lng: pxLng, lat: pxLat });
            drawInstance(
              `human:${persona}:${(walkFrame + i) % MAP_ANIM_FRAMES}`,
              pxLng,
              pxLat,
              0.08,
              (cr.bearing + 90) % 360,
              1.44 * propZoomScale
            );
          } else {
            // Wait safely on the outer sidewalk curb beside the zebra crossing
            const waitLng = cr.lng + (-4.9 * cosB) / METERS_PER_DEG_LNG;
            const waitLat = cr.lat - (-4.9 * sinB) / METERS_PER_DEG_LAT;
            activePedestrians.push({ lng: waitLng, lat: waitLat });
            drawInstance(
              `human:${persona}:0`,
              waitLng,
              waitLat,
              0.05,
              (cr.bearing + 90) % 360,
              1.42 * propZoomScale
            );
          }

          drawnCrossings++;
        }

        // (b) 3D Rail Stations (Open-Span Twin Platforms flanking tracks) & BRT Halte Canopies
        let drawnCanopies = 0;
        const maxCanopies = 10;
        for (
          let i = 0;
          i < worldIndex.canopies.length && drawnCanopies < maxCanopies;
          i++
        ) {
          const st = worldIndex.canopies[i];
          if (st.lng < wMin || st.lng > wMax || st.lat < sMin || st.lat > sMax) {
            continue;
          }

          // Rail stations use open-span twin platforms centered directly on the track so trains
          // glide cleanly BETWEEN the two side platforms — NEVER on top of any station roof!
          if (st.isRail) {
            drawInstance(
              st.elevM > 0
                ? "prop:station-rail-elevated"
                : "prop:station-rail-ground",
              st.lng,
              st.lat,
              st.elevM,
              st.bearing,
              propZoomScale * 0.96
            );
            drawnCanopies++;
            continue;
          }

          // Skip ground BRT shelter if sitting directly underneath an elevated viaduct deck
          if (st.nearViaduct && st.elevM === 0) {
            continue;
          }

          const rad = (st.bearing * Math.PI) / 180;
          const sinB = Math.sin(rad);
          const cosB = Math.cos(rad);
          const sideM = st.elevM > 0 ? 6.9 : 6.4;

          let chosenLng: number | null = null;
          let chosenLat: number | null = null;
          for (const sgn of [1, -1]) {
            const cLng = st.lng + (sgn * sideM * cosB) / METERS_PER_DEG_LNG;
            const cLat = st.lat - (sgn * sideM * sinB) / METERS_PER_DEG_LAT;
            const cacheId = sgn > 0 ? st.uid : st.uid + 50_000;
            if (st.elevM > 0) {
              if (isSafeSpot(cacheId, cLng, cLat, false, 4, false)) {
                chosenLng = cLng;
                chosenLat = cLat;
                break;
              }
              continue;
            }
            const endFwdLng = cLng + (7.5 * sinB) / METERS_PER_DEG_LNG;
            const endFwdLat = cLat + (7.5 * cosB) / METERS_PER_DEG_LAT;
            const endBackLng = cLng - (7.5 * sinB) / METERS_PER_DEG_LNG;
            const endBackLat = cLat - (7.5 * cosB) / METERS_PER_DEG_LAT;
            if (
              isSafeSpot(cacheId, cLng, cLat, true, 7, false) &&
              isSafeSpot(cacheId + 25_000, endFwdLng, endFwdLat, true, 6, false) &&
              isSafeSpot(cacheId + 35_000, endBackLng, endBackLat, true, 6, false)
            ) {
              chosenLng = cLng;
              chosenLat = cLat;
              break;
            }
          }

          if (chosenLng !== null && chosenLat !== null) {
            drawInstance(
              "prop:shelter-brt",
              chosenLng,
              chosenLat,
              st.elevM,
              st.bearing,
              propZoomScale * 0.9
            );
            drawnCanopies++;
          }
        }

        // (c) Sidewalk Pedestrians — STRICTLY validated OFF all asphalt lanes, rail tracks & buildings at EVERY walk endpoint!
        let drawnPeds = 0;
        const maxPeds = isSmallViewport ? 14 : 22;
        for (
          let i = 0;
          i < worldIndex.walkers.length && drawnPeds < maxPeds;
          i++
        ) {
          const wk = worldIndex.walkers[i];
          if (wk.lng < wMin || wk.lng > wMax || wk.lat < sMin || wk.lat > sMax) {
            continue;
          }
          const rad = (wk.bearing * Math.PI) / 180;
          const sinB = Math.sin(rad);
          const cosB = Math.cos(rad);
          const endFwdLng = wk.lng + (3.2 * sinB) / METERS_PER_DEG_LNG;
          const endFwdLat = wk.lat + (3.2 * cosB) / METERS_PER_DEG_LAT;
          const endBackLng = wk.lng - (3.2 * sinB) / METERS_PER_DEG_LNG;
          const endBackLat = wk.lat - (3.2 * cosB) / METERS_PER_DEG_LAT;
          if (
            !isSafeSpot(wk.uid, wk.lng, wk.lat, true, roadPadPx, true) ||
            !isSafeSpot(wk.uid + 40_000, endFwdLng, endFwdLat, true, roadPadPx, true) ||
            !isSafeSpot(wk.uid + 80_000, endBackLng, endBackLat, true, roadPadPx, true)
          ) {
            continue;
          }

          const phase = nowSec * (0.45 + (i % 3) * 0.1) + wk.seed * 14;
          const walkOffsetAlong = Math.sin(phase) * 3.0;
          const walkDir =
            Math.cos(phase) >= 0 ? wk.bearing : (wk.bearing + 180) % 360;
          const pedLng = wk.lng + (walkOffsetAlong * sinB) / METERS_PER_DEG_LNG;
          const pedLat = wk.lat + (walkOffsetAlong * cosB) / METERS_PER_DEG_LAT;
          activePedestrians.push({ lng: pedLng, lat: pedLat });

          const persona = PERSONAS[wk.personaIndex % PERSONAS.length];
          const frameIdx = (walkFrame + i) % MAP_ANIM_FRAMES;
          drawInstance(
            `human:${persona}:${frameIdx}`,
            pedLng,
            pedLat,
            0.05,
            walkDir,
            1.42 * propZoomScale
          );
          drawnPeds++;
        }

        // (d) Lane-Locked Ambient Jakarta City Cars, Bluebird Taxis & Ojol Scooters
        //     (STRICTLY on ROAD corridors, NEVER inside buildings/off-lane, and pause cleanly at RED zebra crossings!)
        const ambKeys = [
          "amb:car-white",
          "amb:car-taxi",
          "amb:moto-ojol",
          "amb:car-silver",
          "amb:moto-dark",
          "amb:car-red",
        ];
        const drawnAmbientCars: Array<{ lng: number; lat: number }> = [];
        let drawnCars = 0;
        const maxCars = isSmallViewport ? 14 : 22;
        for (
          let r = 0;
          r < worldIndex.roadTracks.length && drawnCars < maxCars;
          r++
        ) {
          const rt = worldIndex.roadTracks[r];
          const track = curTracks[rt.trackIndex];
          if (!track) continue;

          const speedMps = 7.4 + (r % 4) * 1.3;
          const spacingM = 155;
          const slots = Math.min(34, Math.max(3, Math.floor(rt.totalMeters / spacingM)));
          for (let sIdx = 0; sIdx < slots && drawnCars < maxCars; sIdx++) {
            const reverse = sIdx % 2 === 1;
            const rawDist =
              (nowSec * speedMps + sIdx * spacingM + rt.seed * 29) % rt.totalMeters;
            const distM = reverse ? rt.totalMeters - rawDist : rawDist;
            const sample = sampleArticulatedSpan(track, distM, 2.2, reverse);
            if (
              sample.lng < wMin ||
              sample.lng > wMax ||
              sample.lat < sMin ||
              sample.lat > sMax
            ) {
              continue;
            }
            const rad = (sample.bearing * Math.PI) / 180;
            const sinB = Math.sin(rad);
            const cosB = Math.cos(rad);
            // Authentic Indonesian left-hand carriageway lane (-2.05m) so opposing cars pass with wide clearance!
            const laneShiftM = -2.05;
            const cLng = sample.lng + (laneShiftM * cosB) / METERS_PER_DEG_LNG;
            const cLat = sample.lat - (laneShiftM * sinB) / METERS_PER_DEG_LAT;

            // Skip/yield cleanly before ANY red/yellow zebra crossing OR any active pedestrian (0 pedestrian hits!)
            let blocked = false;
            for (let ri = 0; ri < activeRedCrossings.length; ri++) {
              const rc = activeRedCrossings[ri];
              const dxM = (rc.lng - cLng) * METERS_PER_DEG_LNG;
              const dyM = (rc.lat - cLat) * METERS_PER_DEG_LAT;
              if (dxM * dxM + dyM * dyM < 24 * 24) {
                blocked = true;
                break;
              }
            }
            if (!blocked) {
              for (let pi = 0; pi < activePedestrians.length; pi++) {
                const ped = activePedestrians[pi];
                const dxM = (ped.lng - cLng) * METERS_PER_DEG_LNG;
                const dyM = (ped.lat - cLat) * METERS_PER_DEG_LAT;
                if (dxM * dxM + dyM * dyM < 15 * 15) {
                  blocked = true;
                  break;
                }
              }
            }
            if (!blocked) {
              // Zero car-to-car collisions across overlapping road corridors (18m safe clearance!)
              for (let ci = 0; ci < drawnAmbientCars.length; ci++) {
                const oc = drawnAmbientCars[ci];
                const dxM = (oc.lng - cLng) * METERS_PER_DEG_LNG;
                const dyM = (oc.lat - cLat) * METERS_PER_DEG_LAT;
                if (dxM * dxM + dyM * dyM < 18 * 18) {
                  blocked = true;
                  break;
                }
              }
            }
            if (blocked) continue;
            // Skip if directly overlapping a transit bus on the same road (24m safe clearance)
            let nearBus = false;
            for (let vi = 0; vi < curVehicles.length; vi++) {
              const bv = curVehicles[vi];
              if (bv.isRail) continue;
              const dxM = (bv.lng - cLng) * METERS_PER_DEG_LNG;
              const dyM = (bv.lat - cLat) * METERS_PER_DEG_LAT;
              if (dxM * dxM + dyM * dyM < 24 * 24) {
                nearBus = true;
                break;
              }
            }
            if (nearBus) continue;
            if (checkLayersBld.length > 0 && budgetChecksThisFrame > 0) {
              const cpt = mapInstance.project([cLng, cLat]);
              if (cpt.x > 8 && cpt.x < canvasW - 8 && cpt.y > 8 && cpt.y < canvasH - 8) {
                budgetChecksThisFrame--;
                const bHits = mapInstance.queryRenderedFeatures(
                  [
                    [cpt.x - 2, cpt.y - 2],
                    [cpt.x + 2, cpt.y + 2],
                  ],
                  { layers: checkLayersBld }
                );
                if (bHits.length > 0) continue;
              }
            }

            drawnAmbientCars.push({ lng: cLng, lat: cLat });
            drawInstance(
              ambKeys[(r + sIdx) % ambKeys.length],
              cLng,
              cLat,
              0.08,
              sample.bearing,
              1.18 * propZoomScale
            );
            drawnCars++;
          }
        }

        // (e) High-Altitude Realistic Birds (Merpati, Kuntul Putih & Walet) at 58–86m sky altitude (NEVER clip roads/houses!)
        const birdCount = isSmallViewport ? 3 : 5;
        for (let bi = 0; bi < birdCount; bi++) {
          const angle = nowSec * (0.18 + (bi % 3) * 0.045) + bi * 1.25;
          const orbitM = 62 + (bi % 3) * 42;
          const bxM = Math.cos(angle) * orbitM + Math.sin(angle * 0.5) * 26;
          const byM = Math.sin(angle) * orbitM * 0.72;
          const bLng = center.lng + bxM / METERS_PER_DEG_LNG;
          const bLat = center.lat + byM / METERS_PER_DEG_LAT;
          const vx = -Math.sin(angle) * orbitM + Math.cos(angle * 0.5) * 13;
          const vy = Math.cos(angle) * orbitM * 0.72;
          const bHeading = ((Math.atan2(vx, vy) * 180) / Math.PI + 360) % 360;
          const bAlt = 60 + (bi % 3) * 11 + Math.sin(nowSec * 1.3 + bi) * 2.0;
          const species = BIRD_SPECIES[bi % BIRD_SPECIES.length];
          const fIdx = (wingFrame + bi) % MAP_ANIM_FRAMES;
          drawInstance(`bird:${species}:${fIdx}`, bLng, bLat, bAlt, bHeading, 1.35);
        }
      }

      if (!curShowVehicles || curVehicles.length === 0) {
        if (isGl2) {
          (gl as WebGL2RenderingContext).bindVertexArray(null);
        }
        return;
      }

      // 3. Draw Viewport-Culled Authentic Real-Jakarta 3D Fleet (Tight centerline lane precision!)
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
        // Authentic Indonesian left-hand lane separation:
        // - Trains at -2.45m (exact match to twin viaduct rails at ±2.46m -> 4.90m opposing separation!)
        // - Buses at -1.95m (3.90m opposing separation -> 0 side-clipping when passing!)
        const lateralLaneShiftM = v.isRail ? -2.45 : -1.95;

        const zoomScale =
          zoom < 16.5 ? 1.22 + ((16.5 - zoom) / 2.7) * 0.45 : 1.18;

        const scaledCarLen = carLen * zoomScale;
        const scaledPitchM = (carLen + spec.gapM) * zoomScale;
        const scaledHalfLen = scaledCarLen / 2;

        // Reduce visual car count slightly for local diesel trains (Locomotive + 5 K3 coaches)
        const isMerak = v.lineId === "krl-merak";
        const isWalahar = v.lineId === "krl-walahar";
        const effectiveCars = isMerak || isWalahar ? Math.min(6, spec.carCount) : spec.carCount;

        for (let c = 0; c < effectiveCars; c++) {
          const carCenterDist = reverse
            ? v.headDistMeters + scaledHalfLen + c * scaledPitchM
            : v.headDistMeters - scaledHalfLen - c * scaledPitchM;

          if (carCenterDist < 0 || carCenterDist > track.totalMeters) continue;

          // True Two-Bogie Articulated Curve Placement (front & rear bogies ride the smoothed track spline!)
          const bogieHalfSpan = v.isRail
            ? scaledCarLen * 0.34
            : Math.max(2.6, scaledCarLen * 0.32);
          const sample = sampleArticulatedSpan(
            track,
            carCenterDist,
            bogieHalfSpan,
            reverse
          );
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
          const elevM = baseElev > 0 ? baseElev + 0.14 : 0.08;

          let meshKey: string;
          if (isMerak) {
            meshKey = c === 0 ? "merak:loco" : "merak:k3";
          } else if (isWalahar) {
            meshKey = c === 0 ? "walahar:loco" : "walahar:k3";
          } else if (v.isRail) {
            if (c === 0) {
              meshKey = `${v.mode}:lead`;
            } else if (c === effectiveCars - 1) {
              meshKey = `${v.mode}:tail`;
            } else if (v.mode === "krl" && (c === 2 || c === 5 || c === 8)) {
              meshKey = "krl:panto";
            } else {
              meshKey = `${v.mode}:mid`;
            }
          } else if (v.mode === "jaklingko") {
            meshKey = "bus:mikro";
          } else if (v.mode === "transjabodetabek") {
            if (v.lineId.startsWith("bk-")) {
              meshKey = "bus:biskita";
            } else if (v.lineId.startsWith("tayo-")) {
              meshKey = "bus:tayo";
            } else if (v.lineId === "bsd-link") {
              meshKey = "bus:bsd-link";
            } else if (v.lineId.startsWith("damri-")) {
              meshKey = "bus:damri";
            } else {
              meshKey = "bus:tj-orange";
            }
          } else {
            // Transjakarta BRT: iconic Blue Articulated Gandeng on heavy corridors, Blue 2-door Single & EV!
            if (ARTICULATED_TJ_LINES.has(v.lineId) && v.variantIndex === 0) {
              meshKey = "bus:tj-gandeng";
            } else if (v.lineId === "tj-kor1" && v.variantIndex === 1) {
              meshKey = "bus:tj-ev";
            } else {
              meshKey = "bus:tj-single";
            }
          }

          drawInstance(meshKey, clng, clat, elevM, sample.bearing, zoomScale);
        }
      }

      if (isGl2) {
        (gl as WebGL2RenderingContext).bindVertexArray(null);
      }
    },
  };

  return {
    layer,
    setState(
      tracks,
      vehicles,
      showVehicles,
      showViaducts,
      isDark,
      showWorld3D = true,
      stations
    ) {
      if (tracks !== curTracks) {
        curTracks = tracks;
        viaductNeedsRebuild = true;
        worldIndexDirty = true;
      }
      if (stations && stations !== curStations) {
        curStations = stations;
        worldIndexDirty = true;
      }
      curVehicles = vehicles;
      curShowVehicles = showVehicles;
      curShowViaducts = showViaducts;
      curIsDark = isDark;
      curShowWorld3D = showWorld3D;
    },
    rebuildViaducts(tracks) {
      curTracks = tracks;
      viaductNeedsRebuild = true;
      worldIndexDirty = true;
      propSafeCache.clear();
    },
  };
}
