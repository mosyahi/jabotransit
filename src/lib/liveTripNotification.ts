import { haversineKm } from "@/lib/routing";
import { STATION_MAP } from "@/lib/transitData";
import { RouteLeg } from "@/lib/types";

export interface LegTarget {
  name: string;
  lat: number;
  lng: number;
  stationId?: string;
}

export interface LegOrigin {
  name: string;
  lat: number;
  lng: number;
}

export interface ModeVisualMeta {
  emoji: string;
  badgeText: string;
  accent: string;
  kind: "rail" | "bus" | "walk" | "pin";
}

export interface TripNotificationParams {
  leg: RouteLeg;
  stepNum: number;
  totalSteps: number;
  distanceM: number | null;
  baselineDistanceM: number | null;
  alarmEnabled: boolean;
  alertRadiusM: number;
  alarmTriggered: boolean;
}

export interface SendLiveTripNotificationPayload {
  title: string;
  body: string;
  urgent?: boolean;
  imageDataUrl?: string | null;
  isLastStep?: boolean;
}

type ExtendedNotificationOptions = NotificationOptions & {
  image?: string;
  renotify?: boolean;
  vibrate?: number[];
  actions?: Array<{ action: string; title: string }>;
};

const NOTIFICATION_TAG = "jabotran-live-trip";

const RAIL_MODES = new Set([
  "krl",
  "mrt",
  "lrt_jabodebek",
  "lrt_jakarta",
  "ka_bandara",
]);

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function getLegTarget(leg: RouteLeg): LegTarget | null {
  if (leg.type === "ride") {
    const st = STATION_MAP[leg.toStationId];
    if (!st) return null;
    return { name: st.name, lat: st.lat, lng: st.lng, stationId: st.id };
  }
  if (leg.type === "access") {
    return {
      name: leg.toName,
      lat: leg.toCoords[1],
      lng: leg.toCoords[0],
      stationId: leg.stage === "first_mile" ? leg.stationId : undefined,
    };
  }
  if (leg.type === "transfer") {
    const st = STATION_MAP[leg.toStationId];
    if (!st) return null;
    return { name: st.name, lat: st.lat, lng: st.lng, stationId: st.id };
  }
  if (leg.type === "waypoint" && leg.stationId) {
    const st = STATION_MAP[leg.stationId];
    if (!st) return null;
    return { name: st.name, lat: st.lat, lng: st.lng, stationId: st.id };
  }
  return null;
}

export function getLegOrigin(leg: RouteLeg): LegOrigin | null {
  if (leg.type === "ride") {
    const st = STATION_MAP[leg.fromStationId];
    if (!st) return null;
    return { name: st.name, lat: st.lat, lng: st.lng };
  }
  if (leg.type === "access") {
    return {
      name: leg.fromName,
      lat: leg.fromCoords[1],
      lng: leg.fromCoords[0],
    };
  }
  if (leg.type === "transfer") {
    const st = STATION_MAP[leg.fromStationId];
    if (!st) return null;
    return { name: st.name, lat: st.lat, lng: st.lng };
  }
  if (leg.type === "waypoint" && leg.stationId) {
    const st = STATION_MAP[leg.stationId];
    if (!st) return null;
    return { name: st.name, lat: st.lat, lng: st.lng };
  }
  return null;
}

export function getLegEndpoints(leg: RouteLeg): {
  fromLabel: string;
  toLabel: string;
  subtitle: string;
} {
  if (leg.type === "ride") {
    return {
      fromLabel: leg.fromStationName,
      toLabel: leg.toStationName,
      subtitle: `${leg.stopCount} perhentian · ±${leg.rideMinutes} mnt`,
    };
  }
  if (leg.type === "transfer") {
    return {
      fromLabel: leg.fromStationName,
      toLabel: leg.toStationName,
      subtitle: `Via ${leg.facility} · ±${leg.walkMinutes} mnt`,
    };
  }
  if (leg.type === "access") {
    return {
      fromLabel: leg.fromName,
      toLabel: leg.toName,
      subtitle: `${leg.transportLabel} · ±${leg.minutes} mnt`,
    };
  }
  return {
    fromLabel: leg.pointName,
    toLabel: leg.nextPointName,
    subtitle: `Tiba di Titik ${leg.badge}`,
  };
}

export function getLegTotalMeters(leg: RouteLeg): number {
  if (leg.type === "ride") {
    if (leg.distanceKm > 0) return Math.max(100, Math.round(leg.distanceKm * 1000));
  }
  if (leg.type === "transfer") {
    if (leg.distanceMeters > 0) return Math.max(100, Math.round(leg.distanceMeters));
  }
  if (leg.type === "access") {
    if (leg.distanceMeters > 0) return Math.max(100, Math.round(leg.distanceMeters));
    if (leg.distanceKm > 0) return Math.max(100, Math.round(leg.distanceKm * 1000));
  }
  const origin = getLegOrigin(leg);
  const target = getLegTarget(leg);
  if (origin && target) {
    const km = haversineKm(origin.lat, origin.lng, target.lat, target.lng);
    return Math.max(100, Math.round(km * 1000));
  }
  return 1000;
}

export function getModeVisualMeta(leg: RouteLeg): ModeVisualMeta {
  if (leg.type === "ride") {
    const isRail = RAIL_MODES.has(leg.mode);
    return {
      emoji: isRail ? "🚆" : "🚌",
      badgeText: leg.lineCode,
      accent: leg.color,
      kind: isRail ? "rail" : "bus",
    };
  }
  if (leg.type === "transfer") {
    return {
      emoji: "🚶",
      badgeText: "TRANSIT",
      accent: "#D97706",
      kind: "walk",
    };
  }
  if (leg.type === "access") {
    if (leg.transportType === "walk") {
      return {
        emoji: "🚶",
        badgeText: leg.transportLabel,
        accent: "#0284C7",
        kind: "walk",
      };
    }
    if (leg.transportType === "ojol" || leg.transportType === "ojol_or_angkot") {
      return {
        emoji: "🛵",
        badgeText: leg.feederCode || leg.transportLabel,
        accent: leg.feederColor || "#0284C7",
        kind: "bus",
      };
    }
    return {
      emoji: "🚌",
      badgeText: leg.feederCode || leg.transportLabel,
      accent: leg.feederColor || "#0284C7",
      kind: "bus",
    };
  }
  return {
    emoji: "📍",
    badgeText: `Titik ${leg.badge}`,
    accent: "#059669",
    kind: "pin",
  };
}

export function formatDistanceId(meters: number): string {
  const safe = Math.max(0, Math.round(meters));
  if (safe < 1000) return `${safe} m`;
  return `${(safe / 1000).toFixed(1).replace(".", ",")} km`;
}

export function computeLegProgress(
  leg: RouteLeg,
  distanceM: number | null,
  baselineDistanceM: number | null,
  alarmTriggered: boolean
): number {
  if (alarmTriggered) return 96;
  if (distanceM === null) return 14;
  const effectiveTotal = Math.max(
    getLegTotalMeters(leg),
    baselineDistanceM ?? 0,
    distanceM,
    1
  );
  const pct = Math.round((1 - distanceM / effectiveTotal) * 100);
  return clamp(pct, 6, 97);
}

export function estimateLegEtaMinutes(
  leg: RouteLeg,
  distanceM: number | null
): number | null {
  let plannedMinutes: number | null = null;
  if (leg.type === "ride") plannedMinutes = leg.rideMinutes;
  else if (leg.type === "transfer") plannedMinutes = leg.walkMinutes;
  else if (leg.type === "access") plannedMinutes = leg.minutes;

  if (plannedMinutes === null) return null;
  if (distanceM === null) return plannedMinutes;

  const speed = clamp(
    getLegTotalMeters(leg) / Math.max(1, plannedMinutes),
    55,
    750
  );
  return Math.max(1, Math.round(distanceM / speed));
}

export function playWayfindingChime(): void {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([260, 110, 260, 110, 380]);
    }
    const AudioCtx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880, 1174.66];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.16;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // ignore audio restrictions
  }
}

export function buildJourneyProgressBarText(
  progressPct: number,
  vehicleEmoji: string,
  slots = 9
): string {
  const safePct = clamp(progressPct, 0, 100);
  const pos = clamp(Math.round((safePct / 100) * (slots - 1)), 0, slots - 1);
  const left = "━".repeat(pos);
  const right = "─".repeat(Math.max(0, slots - 1 - pos));
  return `🟢${left}${vehicleEmoji}${right}🔴`;
}

export function buildTripNotificationContent(params: TripNotificationParams): {
  title: string;
  body: string;
} {
  const {
    leg,
    stepNum,
    totalSteps,
    distanceM,
    baselineDistanceM,
    alarmEnabled,
    alertRadiusM,
    alarmTriggered,
  } = params;

  const { fromLabel, toLabel, subtitle } = getLegEndpoints(leg);
  const { emoji, badgeText } = getModeVisualMeta(leg);
  const progressPct = computeLegProgress(
    leg,
    distanceM,
    baselineDistanceM,
    alarmTriggered
  );
  const eta = estimateLegEtaMinutes(leg, distanceM);
  const track = buildJourneyProgressBarText(progressPct, emoji);

  if (alarmTriggered) {
    const distPart = distanceM !== null ? ` (±${formatDistanceId(distanceM)})` : "";
    return {
      title: `🔔 SIAP TURUN! ${toLabel}${distPart}`,
      body: `${track} ${progressPct}% · Bersiap ke pintu keluar!\n${badgeText} · Langkah ${stepNum}/${totalSteps}`,
    };
  }

  const headStatus =
    distanceM !== null
      ? `±${formatDistanceId(distanceM)} lagi`
      : eta !== null
      ? `±${eta} mnt`
      : toLabel;

  const progressMeta =
    distanceM !== null
      ? `${progressPct}%${eta ? ` · ±${eta} mnt` : ""}`
      : subtitle;

  const alarmLine = alarmEnabled
    ? `\n🔔 Alarm GPS aktif (${formatDistanceId(alertRadiusM)})`
    : "";

  return {
    title: `${emoji} ${badgeText} (${stepNum}/${totalSteps}) · ${headStatus}`,
    body: `${track} ${progressMeta}\n${fromLabel} → ${toLabel}${alarmLine}`,
  };
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 3 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trim()}…`;
}

function drawVehicleGlyph(
  ctx: CanvasRenderingContext2D,
  kind: ModeVisualMeta["kind"],
  cx: number,
  cy: number,
  color: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (kind === "rail") {
    // Crisp minimalist front-facing train silhouette
    roundRectPath(ctx, cx - 8.5, cy - 10, 17, 16.5, 4.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 5.5, cy - 2);
    ctx.lineTo(cx + 5.5, cy - 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 4, cy + 2.5, 1.3, 0, Math.PI * 2);
    ctx.arc(cx + 4, cy + 2.5, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 5.5, cy + 6.5);
    ctx.lineTo(cx - 8, cy + 10.5);
    ctx.moveTo(cx + 5.5, cy + 6.5);
    ctx.lineTo(cx + 8, cy + 10.5);
    ctx.stroke();
  } else if (kind === "bus") {
    // Clean minimalist bus glyph
    roundRectPath(ctx, cx - 9, cy - 9.5, 18, 16, 3.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy - 1.5);
    ctx.lineTo(cx + 9, cy - 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 4.8, cy + 3, 1.3, 0, Math.PI * 2);
    ctx.arc(cx + 4.8, cy + 3, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy + 6.5);
    ctx.lineTo(cx - 6, cy + 9.5);
    ctx.moveTo(cx + 6, cy + 6.5);
    ctx.lineTo(cx + 6, cy + 9.5);
    ctx.stroke();
  } else if (kind === "walk") {
    // Walking figure
    ctx.beginPath();
    ctx.arc(cx + 1, cy - 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx - 1.5, cy + 2);
    ctx.lineTo(cx + 4, cy + 10);
    ctx.moveTo(cx - 1.5, cy + 2);
    ctx.lineTo(cx - 5.5, cy + 9.5);
    ctx.moveTo(cx - 0.5, cy - 2);
    ctx.lineTo(cx + 5, cy + 1);
    ctx.moveTo(cx - 0.5, cy - 2);
    ctx.lineTo(cx - 5.5, cy + 1.5);
    ctx.stroke();
  } else {
    // Pin marker
    ctx.beginPath();
    ctx.arc(cx, cy - 2.5, 6.2, Math.PI, 0, false);
    ctx.lineTo(cx, cy + 9.5);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - 2.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function renderTripNotificationCardDataUrl(
  params: TripNotificationParams
): string | null {
  if (typeof document === "undefined") return null;

  try {
    const {
      leg,
      stepNum,
      totalSteps,
      distanceM,
      baselineDistanceM,
      alarmEnabled,
      alertRadiusM,
      alarmTriggered,
    } = params;

    const W = 720;
    const H = 300;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const { fromLabel, toLabel, subtitle } = getLegEndpoints(leg);
    const meta = getModeVisualMeta(leg);
    const progressPct = computeLegProgress(
      leg,
      distanceM,
      baselineDistanceM,
      alarmTriggered
    );
    const eta = estimateLegEtaMinutes(leg, distanceM);
    const effectiveTotal = Math.max(
      getLegTotalMeters(leg),
      baselineDistanceM ?? 0,
      distanceM ?? 0,
      1
    );

    const FONT =
      '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

    // 1. Background theme
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    if (alarmTriggered) {
      bgGrad.addColorStop(0, "#052E16");
      bgGrad.addColorStop(1, "#064E3B");
    } else {
      bgGrad.addColorStop(0, "#FAF9F7");
      bgGrad.addColorStop(1, "#EFECE5");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle dot grid texture
    ctx.fillStyle = alarmTriggered
      ? "rgba(255,255,255,0.06)"
      : "rgba(24,24,27,0.045)";
    for (let gx = 28; gx < W; gx += 28) {
      for (let gy = 28; gy < H; gy += 28) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Top 8px accent stripe
    ctx.fillStyle = alarmTriggered ? "#10B981" : meta.accent;
    ctx.fillRect(0, 0, W, 8);

    // 2. Top bar pills
    const padX = 36;
    const pillY = 30;
    const pillH = 34;

    // Left: Line badge pill
    ctx.font = `800 15px ${FONT}`;
    const badgeLabel = truncateText(ctx, meta.badgeText.toUpperCase(), 190);
    const badgeW = Math.ceil(ctx.measureText(badgeLabel).width) + 28;
    roundRectPath(ctx, padX, pillY, badgeW, pillH, 10);
    ctx.fillStyle = alarmTriggered ? "#10B981" : meta.accent;
    ctx.fill();
    ctx.fillStyle = alarmTriggered ? "#052E16" : "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(badgeLabel, padX + 14, pillY + pillH / 2 + 0.5);

    // Left 2: Step pill
    const stepText = `Langkah ${stepNum}/${totalSteps}`;
    ctx.font = `700 14px ${FONT}`;
    const stepX = padX + badgeW + 10;
    const stepW = Math.ceil(ctx.measureText(stepText).width) + 24;
    roundRectPath(ctx, stepX, pillY, stepW, pillH, 10);
    ctx.fillStyle = alarmTriggered
      ? "rgba(255,255,255,0.14)"
      : "rgba(24,24,27,0.06)";
    ctx.fill();
    ctx.strokeStyle = alarmTriggered
      ? "rgba(255,255,255,0.2)"
      : "rgba(24,24,27,0.1)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = alarmTriggered ? "#D1FAE5" : "#3F3F46";
    ctx.fillText(stepText, stepX + 12, pillY + pillH / 2 + 0.5);

    // Right: Live status pill
    const statusText = alarmTriggered
      ? "SIAP TURUN SEKARANG!"
      : alarmEnabled
      ? `ALARM ${formatDistanceId(alertRadiusM).toUpperCase()}`
      : "LIVE";
    ctx.font = `800 13.5px ${FONT}`;
    const statusW = Math.ceil(ctx.measureText(statusText).width) + 40;
    const statusX = W - padX - statusW;
    roundRectPath(ctx, statusX, pillY, statusW, pillH, 999);
    ctx.fillStyle = alarmTriggered
      ? "#34D399"
      : alarmEnabled
      ? "rgba(16,185,129,0.14)"
      : "rgba(24,24,27,0.08)";
    ctx.fill();
    if (!alarmTriggered) {
      ctx.strokeStyle = alarmEnabled
        ? "rgba(5,150,105,0.35)"
        : "rgba(24,24,27,0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(statusX + 16, pillY + pillH / 2, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = alarmTriggered
      ? "#052E16"
      : alarmEnabled
      ? "#059669"
      : "#52525B";
    ctx.fill();
    ctx.fillStyle = alarmTriggered
      ? "#052E16"
      : alarmEnabled
      ? "#065F46"
      : "#27272A";
    ctx.fillText(statusText, statusX + 27, pillY + pillH / 2 + 0.5);

    // 3. Middle hero visual journey track
    const trackLeft = padX + 22;
    const trackRight = W - padX - 22;
    const trackW = trackRight - trackLeft;
    const trackY = 152;
    const railH = 12;

    // Shaded alarm radius zone near destination
    if (alarmEnabled) {
      const zoneRatio = clamp(alertRadiusM / effectiveTotal, 0.14, 0.32);
      const zoneW = Math.round(trackW * zoneRatio);
      const zoneX = trackRight - zoneW;

      roundRectPath(ctx, zoneX, trackY - 26, zoneW + 10, 52, 16);
      ctx.fillStyle = alarmTriggered
        ? "rgba(52,211,153,0.22)"
        : "rgba(16,185,129,0.14)";
      ctx.fill();
      ctx.strokeStyle = alarmTriggered
        ? "rgba(110,231,183,0.55)"
        : "rgba(16,185,129,0.4)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillStyle = alarmTriggered ? "#A7F3D0" : "#047857";
      ctx.fillText(
        `Zona alarm ${formatDistanceId(alertRadiusM)}`,
        zoneX + zoneW / 2,
        trackY - 38
      );
      ctx.textAlign = "left";
    }

    // Base rail
    roundRectPath(ctx, trackLeft, trackY - railH / 2, trackW, railH, 999);
    ctx.fillStyle = alarmTriggered
      ? "rgba(255,255,255,0.18)"
      : "rgba(24,24,27,0.1)";
    ctx.fill();

    // Vehicle X position
    const vehicleX =
      trackLeft + Math.round(trackW * clamp(progressPct / 100, 0.05, 0.96));

    // Filled progress rail
    roundRectPath(
      ctx,
      trackLeft,
      trackY - railH / 2,
      Math.max(railH, vehicleX - trackLeft),
      railH,
      999
    );
    ctx.fillStyle = alarmTriggered ? "#34D399" : meta.accent;
    ctx.fill();

    // Subtle intermediate stop dots for ride legs (up to 6 dots)
    if (leg.type === "ride") {
      const dotCount = Math.min(6, Math.max(0, leg.stopCount - 1));
      for (let i = 1; i <= dotCount; i++) {
        const dx = trackLeft + (trackW * i) / (dotCount + 1);
        if (Math.abs(dx - vehicleX) < 30) continue;
        ctx.beginPath();
        ctx.arc(dx, trackY, 3.6, 0, Math.PI * 2);
        const passed = dx < vehicleX;
        ctx.fillStyle = passed
          ? "rgba(255,255,255,0.75)"
          : alarmTriggered
          ? "rgba(255,255,255,0.35)"
          : "#FFFFFF";
        ctx.fill();
        if (!passed && !alarmTriggered) {
          ctx.strokeStyle = "rgba(24,24,27,0.22)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }

    // 3 fading motion-streak lines behind the vehicle circle
    const streakColor = alarmTriggered ? "#6EE7B7" : meta.accent;
    [
      { dx: -34, dy: -9, len: 18, alpha: 0.45 },
      { dx: -44, dy: 0, len: 26, alpha: 0.65 },
      { dx: -32, dy: 9, len: 15, alpha: 0.35 },
    ].forEach(({ dx, dy, len, alpha }) => {
      const sx1 = Math.max(trackLeft + 4, vehicleX + dx - len);
      const sx2 = Math.max(trackLeft + 4, vehicleX + dx);
      if (sx2 <= sx1 + 2) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = streakColor;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(sx1, trackY + dy);
      ctx.lineTo(sx2, trackY + dy);
      ctx.stroke();
      ctx.restore();
    });

    // Left origin node
    ctx.beginPath();
    ctx.arc(trackLeft, trackY, 10, 0, Math.PI * 2);
    ctx.fillStyle = "#10B981";
    ctx.fill();
    ctx.strokeStyle = alarmTriggered ? "#052E16" : "#FFFFFF";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Right destination node
    if (alarmTriggered) {
      ctx.beginPath();
      ctx.arc(trackRight, trackY, 26, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(52,211,153,0.22)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(trackRight, trackY, 18, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(52,211,153,0.34)";
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(trackRight, trackY, 11, 0, Math.PI * 2);
    ctx.fillStyle = alarmTriggered ? "#34D399" : "#E11D48";
    ctx.fill();
    ctx.strokeStyle = alarmTriggered ? "#052E16" : "#FFFFFF";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Soft translucent radar ring behind vehicle circle
    ctx.beginPath();
    ctx.arc(vehicleX, trackY, 34, 0, Math.PI * 2);
    ctx.fillStyle = alarmTriggered
      ? "rgba(52,211,153,0.28)"
      : "rgba(14,165,233,0.16)";
    ctx.fill();

    // Elevated vehicle circle with crisp vector glyph
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.22)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(vehicleX, trackY, 23, 0, Math.PI * 2);
    ctx.fillStyle = alarmTriggered ? "#ECFDF5" : "#FFFFFF";
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(vehicleX, trackY, 23, 0, Math.PI * 2);
    ctx.strokeStyle = alarmTriggered ? "#10B981" : meta.accent;
    ctx.lineWidth = 3.5;
    ctx.stroke();

    drawVehicleGlyph(
      ctx,
      meta.kind,
      vehicleX,
      trackY,
      alarmTriggered ? "#065F46" : meta.accent
    );

    // Subtle percent pill beneath vehicle when distance is live
    const pctText = `${progressPct}%`;
    ctx.font = `800 12px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillStyle = alarmTriggered ? "#A7F3D0" : "#52525B";
    ctx.fillText(pctText, vehicleX, trackY + 38);

    // 4. Bottom readout bar
    const bottomY = 232;
    const readoutStr = alarmTriggered
      ? distanceM !== null
        ? `±${formatDistanceId(distanceM)}`
        : "DEKAT!"
      : distanceM !== null
      ? `±${formatDistanceId(distanceM)}${eta ? ` · ±${eta} mnt` : ""}`
      : eta !== null
      ? `±${eta} mnt`
      : `${progressPct}%`;

    ctx.font = `800 28px ${FONT}`;
    ctx.textAlign = "right";
    const readoutW = Math.ceil(ctx.measureText(readoutStr).width);
    ctx.fillStyle = alarmTriggered ? "#FFFFFF" : "#18181B";
    ctx.fillText(readoutStr, W - padX, bottomY + 12);

    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = alarmTriggered ? "#A7F3D0" : "#71717A";
    ctx.fillText(
      alarmTriggered
        ? "Bersiap menuju pintu keluar"
        : distanceM !== null
        ? "Sisa jarak ke titik turun"
        : "Estimasi waktu langkah ini",
      W - padX,
      bottomY + 38
    );

    // Left route summary
    const maxRouteW = W - padX * 2 - readoutW - 24;
    ctx.textAlign = "left";
    ctx.font = `800 21px ${FONT}`;
    ctx.fillStyle = alarmTriggered ? "#FFFFFF" : "#18181B";
    ctx.fillText(
      truncateText(ctx, `${fromLabel} → ${toLabel}`, maxRouteW),
      padX,
      bottomY + 11
    );

    ctx.font = `600 13.5px ${FONT}`;
    ctx.fillStyle = alarmTriggered ? "#D1FAE5" : "#52525B";
    ctx.fillText(truncateText(ctx, subtitle, maxRouteW), padX, bottomY + 38);

    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export async function sendLiveTripNotification(
  payload: SendLiveTripNotificationPayload
): Promise<boolean> {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return false;
  }
  if (Notification.permission !== "granted") return false;

  const { title, body, urgent = false, imageDataUrl, isLastStep = false } = payload;

  const actions: Array<{ action: string; title: string }> = isLastStep
    ? [
        { action: "stop_trip", title: "Tiba · Akhiri" },
        { action: "open_app", title: "Buka Panduan" },
      ]
    : [
        { action: "next_step", title: "Langkah Berikutnya" },
        { action: "open_app", title: "Buka Panduan" },
      ];

  const richOpts: ExtendedNotificationOptions = {
    body,
    icon: "/icon",
    badge: "/api/notification-badge",
    tag: NOTIFICATION_TAG,
    requireInteraction: urgent,
    silent: !urgent,
    renotify: urgent,
    actions,
    ...(urgent ? { vibrate: [260, 110, 260, 110, 380] } : {}),
    ...(imageDataUrl ? { image: imageDataUrl } : {}),
  };

  const minimalOpts: NotificationOptions = {
    body,
    icon: "/icon",
    tag: NOTIFICATION_TAG,
    requireInteraction: urgent,
    silent: !urgent,
  };

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === "function") {
        try {
          await reg.showNotification(title, richOpts);
          return true;
        } catch {
          await reg.showNotification(title, minimalOpts);
          return true;
        }
      }
    }
  } catch {
    // fall back to window Notification
  }

  try {
    // Omit actions on window Notification constructor (throws TypeError in Chromium)
    const fallbackOpts: ExtendedNotificationOptions = {
      body,
      icon: "/icon",
      tag: NOTIFICATION_TAG,
      requireInteraction: urgent,
      silent: !urgent,
    };
    new Notification(title, fallbackOpts);
    return true;
  } catch {
    return false;
  }
}

export async function closeLiveTripNotification(): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!reg || typeof reg.getNotifications !== "function") return;
    const notifications = await reg.getNotifications({ tag: NOTIFICATION_TAG });
    notifications.forEach((n) => n.close());
  } catch {
    // ignore
  }
}
