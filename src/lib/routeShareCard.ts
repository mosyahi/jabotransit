import { LocationPoint, RouteOption } from "./types";
import { formatClockAdd, formatDuration, formatRupiah } from "./routing";
import { APP_VERSION } from "./appVersion";

/**
 * Pure HTML5 Canvas 2D high-DPI PNG route share card renderer (0 external libraries!).
 * Supports:
 * - "feed"  (1080×1350, 4:5 portrait) for WhatsApp, X, Threads & IG Feed
 * - "story" (1080×1920, 9:16 vertical) for IG Story, WA Status & TikTok
 */

export type ShareCardFormat = "feed" | "story";

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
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
  while (out.length > 4 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out.trim()}…`;
}

export interface RouteShareCardOptions {
  origin: LocationPoint;
  destination: LocationPoint;
  viaPoints?: LocationPoint[];
  route: RouteOption;
  departureTime: Date | null;
  isLiftFriendly?: boolean;
  format?: ShareCardFormat;
  exitTip?: string | null;
}

export async function renderRouteCardPngBlob(
  opts: RouteShareCardOptions
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;

  const {
    origin,
    destination,
    viaPoints = [],
    route,
    departureTime,
    isLiftFriendly = false,
    format = "feed",
    exitTip = null,
  } = opts;

  const isStory = format === "story";
  const W = 1080;
  const H = isStory ? 1920 : 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const FONT =
    '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  // 1. Background canvas — warm parchment gradient + subtle dot grid
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#F7F6F2");
  bgGrad.addColorStop(1, "#ECEAE3");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(24,24,27,0.045)";
  for (let gx = 36; gx < W; gx += 36) {
    for (let gy = 36; gy < H; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle top Story safe-area label for 9:16 IG Story / WA Status
  const padX = 52;
  const padTop = isStory ? 118 : 48;
  const padBottom = isStory ? 110 : 48;
  const cardX = padX;
  const cardY = padTop;
  const cardW = W - padX * 2;
  const cardH = H - padTop - padBottom;

  if (isStory) {
    ctx.fillStyle = "#52525B";
    ctx.font = `800 22px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("PANDUAN RUTE TRANSUM JABODETABEK", W / 2, 74);
    ctx.textAlign = "left";
  }

  // 2. Main Boarding-Pass White Card Container
  ctx.save();
  ctx.shadowColor = "rgba(24,24,27,0.14)";
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = "#FFFFFF";
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 38);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#E4E4E7";
  ctx.lineWidth = 2;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 38);
  ctx.stroke();

  // 3. Dark Transit Header Band
  const headerH = isStory ? 162 : 144;
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 38);
  ctx.clip();
  const hdrGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + headerH);
  hdrGrad.addColorStop(0, "#141417");
  hdrGrad.addColorStop(1, "#27272A");
  ctx.fillStyle = hdrGrad;
  ctx.fillRect(cardX, cardY, cardW, headerH);

  // Subtle decorative rail lines in header corner
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cardX + cardW - 80, cardY + 30, 120, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cardX + cardW - 80, cardY + 30, 165, 0, Math.PI * 2);
  ctx.stroke();

  // Transit mode color accent bar at bottom of header
  const stripe = ctx.createLinearGradient(cardX, 0, cardX + cardW, 0);
  stripe.addColorStop(0, "#DC2626");
  stripe.addColorStop(0.32, "#0284C7");
  stripe.addColorStop(0.66, "#059669");
  stripe.addColorStop(1, "#D97706");
  ctx.fillStyle = stripe;
  ctx.fillRect(cardX, cardY + headerH - 7, cardW, 7);
  ctx.restore();

  // Brand icon + title inside header
  const innerX = cardX + 46;
  const innerW = cardW - 92;
  const logoY = cardY + (isStory ? 44 : 36);
  ctx.fillStyle = "#FFFFFF";
  roundRectPath(ctx, innerX, logoY, 64, 64, 16);
  ctx.fill();

  ctx.fillStyle = "#18181B";
  roundRectPath(ctx, innerX + 16, logoY + 12, 32, 34, 8);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  roundRectPath(ctx, innerX + 21, logoY + 18, 22, 13, 3);
  ctx.fill();
  ctx.fillStyle = "#10B981";
  ctx.beginPath();
  ctx.arc(innerX + 24, logoY + 38, 3.2, 0, Math.PI * 2);
  ctx.arc(innerX + 40, logoY + 38, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#18181B";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(innerX + 22, logoY + 49);
  ctx.lineTo(innerX + 17, logoY + 56);
  ctx.moveTo(innerX + 42, logoY + 49);
  ctx.lineTo(innerX + 47, logoY + 56);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText("JaboTransit", innerX + 82, logoY + 32);

  // Version pill beside title
  const verText = `v${APP_VERSION}`;
  ctx.font = `800 15px ${FONT}`;
  const titleW = 198;
  ctx.fillStyle = "rgba(16,185,129,0.22)";
  roundRectPath(ctx, innerX + 82 + titleW, logoY + 10, 62, 26, 8);
  ctx.fill();
  ctx.fillStyle = "#6EE7B7";
  ctx.textAlign = "center";
  ctx.fillText(verText, innerX + 82 + titleW + 31, logoY + 28);
  ctx.textAlign = "left";

  ctx.fillStyle = "#A1A1AA";
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText("jabotransit.vercel.app · Peta & Rute 2026", innerX + 82, logoY + 60);

  // Route tag pill on right side of header
  const tagText = route.tag.toUpperCase();
  ctx.font = `800 19px ${FONT}`;
  const tagW = Math.max(146, ctx.measureText(tagText).width + 40);
  const tagX = cardX + cardW - 46 - tagW;
  ctx.fillStyle = "#10B981";
  roundRectPath(ctx, tagX, logoY + 10, tagW, 44, 12);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.fillText(tagText, tagX + tagW / 2, logoY + 39);
  ctx.textAlign = "left";

  // 4. Origin -> (Via) -> Destination Hero Block
  let curY = cardY + headerH + (isStory ? 44 : 36);
  const stopsHero: Array<{
    badge: string;
    color: string;
    label: string;
    sub: string;
  }> = [
    {
      badge: "A",
      color: "#059669",
      label: origin.name,
      sub: "BERANGKAT",
    },
    ...viaPoints.map((vp, idx) => ({
      badge: String.fromCharCode(66 + idx),
      color: "#0284C7",
      label: vp.name,
      sub: "SINGGAH",
    })),
    {
      badge: String.fromCharCode(66 + viaPoints.length),
      color: "#DC2626",
      label: destination.name,
      sub: "TUJUAN",
    },
  ];

  const dotX = innerX + 20;
  const heroRowGap = stopsHero.length > 2 ? 58 : isStory ? 76 : 68;
  ctx.strokeStyle = "#D4D4D8";
  ctx.lineWidth = 4;
  ctx.setLineDash([5, 7]);
  ctx.beginPath();
  ctx.moveTo(dotX, curY + 24);
  ctx.lineTo(dotX, curY + (stopsHero.length - 1) * heroRowGap + 18);
  ctx.stroke();
  ctx.setLineDash([]);

  stopsHero.forEach((pt, i) => {
    const ry = curY + i * heroRowGap;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(dotX, ry + 20, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 19px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(pt.badge, dotX, ry + 27);
    ctx.textAlign = "left";

    ctx.fillStyle = "#71717A";
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(pt.sub, innerX + 54, ry + 11);

    ctx.fillStyle = "#18181B";
    ctx.font = `800 ${stopsHero.length > 2 ? 25 : 29}px ${FONT}`;
    ctx.fillText(truncateText(ctx, pt.label, innerW - 60), innerX + 54, ry + 41);
  });

  curY += (stopsHero.length - 1) * heroRowGap + 68;

  // 4B. Visual Corridor Chain Strip (e.g. [KRL B] → [TJ 9] → [8K])
  const chainBadges: Array<{ code: string; color: string }> = [];
  for (const leg of route.legs) {
    if (leg.type === "ride") {
      chainBadges.push({ code: leg.lineCode, color: leg.color });
    } else if (leg.type === "access" && leg.transportType === "gtfs_feeder") {
      chainBadges.push({
        code: leg.feederCode ?? "JAK",
        color: leg.feederColor ?? "#0F766E",
      });
    }
  }
  if (chainBadges.length > 0) {
    ctx.fillStyle = "#FAF9F7";
    roundRectPath(ctx, innerX, curY, innerW, 56, 14);
    ctx.fill();
    ctx.strokeStyle = "#E4E4E7";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    let cx = innerX + 16;
    ctx.font = `800 17px ${FONT}`;
    for (let i = 0; i < chainBadges.length; i++) {
      const b = chainBadges[i];
      const bw = Math.max(66, ctx.measureText(b.code).width + 26);
      if (cx + bw > innerX + innerW - 24) break;

      ctx.fillStyle = b.color;
      roundRectPath(ctx, cx, curY + 11, bw, 34, 9);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.fillText(b.code, cx + bw / 2, curY + 34);
      ctx.textAlign = "left";
      cx += bw;

      if (i < chainBadges.length - 1 && cx + 32 < innerX + innerW - 24) {
        ctx.fillStyle = "#A1A1AA";
        ctx.font = `800 20px ${FONT}`;
        ctx.fillText("→", cx + 8, curY + 35);
        ctx.font = `800 17px ${FONT}`;
        cx += 34;
      }
    }
    curY += 72;
  }

  // 5. Three Summary Metric Boxes (Waktu, Tarif, Transit & Jalan)
  const gap = 16;
  const boxW = (innerW - gap * 2) / 3;
  const boxH = isStory ? 126 : 114;
  const startClock = departureTime ? formatClockAdd(departureTime, 0) : null;
  const arrClock = departureTime
    ? formatClockAdd(departureTime, route.totalMinutes)
    : null;

  const metrics = [
    {
      title: "ESTIMASI WAKTU",
      value: formatDuration(route.totalMinutes),
      sub:
        startClock && arrClock
          ? `${startClock} – ${arrClock} WIB`
          : `${route.totalDistanceKm.toFixed(1)} km total`,
      valColor: "#18181B",
      bg: "#F6F5F1",
      border: "#E4E4E7",
    },
    {
      title: "ESTIMASI TARIF",
      value: formatRupiah(route.fare.finalTotal),
      sub: route.fare.isJaklingkoIntegrated
        ? "Tarif Integrasi JakLingko"
        : route.isMorningPromo
        ? "Termasuk Promo Pagi"
        : "Tarif reguler transum",
      valColor: "#047857",
      bg: "#ECFDF5",
      border: "#A7F3D0",
    },
    {
      title: "TRANSIT & JALAN",
      value:
        route.transferCount === 0
          ? "Langsung"
          : `${route.transferCount}× Transit`,
      sub: `${route.totalWalkMeters} m jalan · ${route.totalDistanceKm.toFixed(1)} km`,
      valColor: "#18181B",
      bg: "#F6F5F1",
      border: "#E4E4E7",
    },
  ];

  metrics.forEach((m, i) => {
    const bx = innerX + i * (boxW + gap);
    ctx.fillStyle = m.bg;
    roundRectPath(ctx, bx, curY, boxW, boxH, 18);
    ctx.fill();
    ctx.strokeStyle = m.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#71717A";
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText(m.title, bx + 18, curY + 30);

    ctx.fillStyle = m.valColor;
    ctx.font = `800 31px ${FONT}`;
    ctx.fillText(truncateText(ctx, m.value, boxW - 34), bx + 18, curY + 70);

    ctx.fillStyle = "#52525B";
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(truncateText(ctx, m.sub, boxW - 34), bx + 18, curY + (isStory ? 102 : 96));
  });

  curY += boxH + 18;

  // 6. Smart Feature / Savings / Covered-Transit Pill Strip
  const taxiSavings = Math.max(
    0,
    route.fare.estimatedTaxiComparison - route.fare.finalTotal
  );
  const transferLegs = route.legs.filter((l) => l.type === "transfer");
  const allTransfersCovered =
    transferLegs.length > 0 && transferLegs.every((t) => t.covered);
  const monthlyCo2Kg = Math.max(
    1,
    Math.round(route.totalDistanceKm * 0.145 * 44)
  );

  const pills: Array<{ text: string; bg: string; fg: string; border: string }> =
    [];
  if (allTransfersCovered) {
    pills.push({
      text: "Transit Beratap · Aman Hujan",
      bg: "#ECFDF5",
      fg: "#065F46",
      border: "#6EE7B7",
    });
  }
  if (taxiSavings >= 5000) {
    pills.push({
      text: `Hemat ±${formatRupiah(taxiSavings)} vs ojol`,
      bg: "#ECFDF5",
      fg: "#047857",
      border: "#A7F3D0",
    });
  }
  if (isLiftFriendly) {
    pills.push({
      text: "Ramah Lift",
      bg: "#F0FDF4",
      fg: "#166534",
      border: "#BBF7D0",
    });
  }
  if (monthlyCo2Kg >= 10) {
    pills.push({
      text: `-${monthlyCo2Kg} kg CO₂/bln`,
      bg: "#EFF6FF",
      fg: "#1E40AF",
      border: "#BFDBFE",
    });
  }

  if (pills.length > 0) {
    let px = innerX;
    ctx.font = `700 16px ${FONT}`;
    for (const p of pills) {
      const pw = ctx.measureText(p.text).width + 28;
      if (px + pw > innerX + innerW) break;
      ctx.fillStyle = p.bg;
      roundRectPath(ctx, px, curY, pw, 36, 10);
      ctx.fill();
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = p.fg;
      ctx.fillText(p.text, px + 14, curY + 24);
      px += pw + 10;
    }
    curY += 50;
  }

  // 6B. Boarding-Pass Ticket Perforation Divider (Notches + Dashed Line)
  const perfY = curY + 12;
  ctx.strokeStyle = "#D4D4D8";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([9, 9]);
  ctx.beginPath();
  ctx.moveTo(cardX + 24, perfY);
  ctx.lineTo(cardX + cardW - 24, perfY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Left & Right ticket punch notches
  ctx.fillStyle = "#F0EFE9";
  ctx.beginPath();
  ctx.arc(cardX, perfY, 20, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.strokeStyle = "#E4E4E7";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#F0EFE9";
  ctx.beginPath();
  ctx.arc(cardX + cardW, perfY, 20, Math.PI / 2, -Math.PI / 2);
  ctx.fill();
  ctx.strokeStyle = "#E4E4E7";
  ctx.lineWidth = 2;
  ctx.stroke();

  curY = perfY + 28;

  // 7. Section Title: Langkah Perjalanan
  ctx.fillStyle = "#71717A";
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText("LANGKAH PERJALANAN", innerX, curY + 12);
  curY += 30;

  type StepItem = {
    badge: string;
    badgeColor: string;
    title: string;
    detail: string;
    timeLabel: string;
  };
  const steps: StepItem[] = [];
  for (const leg of route.legs) {
    if (leg.type === "waypoint") {
      steps.push({
        badge: `TITIK ${leg.badge}`,
        badgeColor: "#0284C7",
        title: `Tiba di ${leg.pointName}`,
        detail: `Lanjut menuju ${leg.nextPointName}`,
        timeLabel: "Singgah",
      });
    } else if (leg.type === "access") {
      const modeLbl =
        leg.transportType === "gtfs_feeder"
          ? leg.feederCode ?? "FEEDER"
          : leg.transportType === "walk"
          ? "JALAN"
          : "AKSES";
      steps.push({
        badge: modeLbl,
        badgeColor:
          leg.transportType === "gtfs_feeder"
            ? leg.feederColor ?? "#0F766E"
            : "#3F3F46",
        title: `${leg.fromName} → ${leg.toName}`,
        detail:
          leg.transportType === "walk"
            ? `Jalan kaki ±${Math.round(leg.distanceKm * 1000)} m`
            : `${leg.transportLabel} (±${leg.distanceKm.toFixed(1)} km)`,
        timeLabel: `${leg.minutes} mnt`,
      });
    } else if (leg.type === "ride") {
      steps.push({
        badge: leg.lineCode,
        badgeColor: leg.color,
        title: `${leg.fromStationName} → ${leg.toStationName}`,
        detail: `${leg.lineName} · ${leg.stopCount} pemberhentian`,
        timeLabel: `${leg.rideMinutes} mnt`,
      });
    } else if (leg.type === "transfer") {
      steps.push({
        badge: leg.covered ? "TEDUH" : "TRANSIT",
        badgeColor: leg.covered ? "#059669" : "#D97706",
        title: `Pindah di ${leg.toStationName}`,
        detail: `Via ${leg.facility} · Jalan ±${leg.walkMinutes} mnt (${leg.distanceMeters} m)${
          leg.covered ? " · Beratap" : ""
        }`,
        timeLabel: `${leg.walkMinutes} mnt`,
      });
    }
  }

  const footerH = isStory ? 142 : 122;
  const footerTop = cardY + cardH - footerH;
  const exitTipReserve = isStory && exitTip ? 94 : 0;
  const availH = footerTop - exitTipReserve - curY - 12;
  const stepPitch = isStory ? 90 : 78;
  const rowH = isStory ? 80 : 70;
  const maxSteps = Math.max(3, Math.min(steps.length, Math.floor(availH / stepPitch)));
  const visibleSteps = steps.slice(0, maxSteps);
  const hiddenCount = steps.length - visibleSteps.length;

  visibleSteps.forEach((st, idx) => {
    const ry = curY + idx * stepPitch;

    ctx.fillStyle = "#FAF9F7";
    roundRectPath(ctx, innerX, ry, innerW, rowH, 16);
    ctx.fill();
    ctx.strokeStyle = "#E4E4E7";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Left colored mode pill
    ctx.font = `800 16px ${FONT}`;
    const pillW = Math.min(134, Math.max(88, ctx.measureText(st.badge).width + 24));
    ctx.fillStyle = st.badgeColor;
    roundRectPath(ctx, innerX + 14, ry + (rowH - 36) / 2, pillW, 36, 10);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.fillText(
      truncateText(ctx, st.badge, pillW - 12),
      innerX + 14 + pillW / 2,
      ry + rowH / 2 + 6
    );
    ctx.textAlign = "left";

    // Right duration badge
    ctx.font = `800 18px ${FONT}`;
    const durW = ctx.measureText(st.timeLabel).width + 14;
    ctx.fillStyle = "#18181B";
    ctx.textAlign = "right";
    ctx.fillText(st.timeLabel, innerX + innerW - 18, ry + rowH / 2 + 6);
    ctx.textAlign = "left";

    // Step title & subtitle
    const textX = innerX + 26 + pillW;
    const textMaxW = innerW - pillW - durW - 52;
    ctx.fillStyle = "#18181B";
    ctx.font = `800 ${isStory ? 20 : 19}px ${FONT}`;
    ctx.fillText(truncateText(ctx, st.title, textMaxW), textX, ry + (isStory ? 35 : 31));

    ctx.fillStyle = "#52525B";
    ctx.font = `600 15.5px ${FONT}`;
    ctx.fillText(truncateText(ctx, st.detail, textMaxW), textX, ry + (isStory ? 60 : 54));
  });

  if (hiddenCount > 0) {
    ctx.fillStyle = "#71717A";
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(
      `+ ${hiddenCount} langkah lainnya — buka rute lengkap di https://jabotransit.vercel.app`,
      innerX + 6,
      curY + visibleSteps.length * stepPitch + 14
    );
  }

  // Optional Destination Exit Tip strip on 9:16 Story card
  if (isStory && exitTip) {
    const tipY = footerTop - 86;
    ctx.fillStyle = "#F0FDF4";
    roundRectPath(ctx, innerX, tipY, innerW, 70, 14);
    ctx.fill();
    ctx.strokeStyle = "#BBF7D0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#166534";
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText("TIPS PINTU KELUAR TUJUAN", innerX + 18, tipY + 26);

    ctx.fillStyle = "#14532D";
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(truncateText(ctx, exitTip, innerW - 36), innerX + 18, tipY + 52);
  }

  // 8. Prominent Watermark Footer Bar with https://jabotransit.vercel.app
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 38);
  ctx.clip();
  ctx.fillStyle = "#18181B";
  ctx.fillRect(cardX, footerTop, cardW, footerH);
  ctx.restore();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 ${isStory ? 26 : 24}px ${FONT}`;
  ctx.fillText("https://jabotransit.vercel.app", innerX, footerTop + (isStory ? 56 : 50));

  ctx.fillStyle = "#A1A1AA";
  ctx.font = `600 ${isStory ? 18 : 16.5}px ${FONT}`;
  ctx.fillText(
    "Cek rute lengkap, peta 3D & alarm GPS anti-bablas — 100% gratis",
    innerX,
    footerTop + (isStory ? 90 : 80)
  );

  if (isStory) {
    ctx.fillStyle = "#6EE7B7";
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(
      "KRL · MRT · LRT · Transjakarta · Transjabodetabek · Mikrotrans · BisKita",
      innerX,
      footerTop + 118
    );
  }

  // Right pill: GRATIS · TANPA LOGIN
  const ctaText = "GRATIS · TANPA LOGIN";
  ctx.font = `800 15px ${FONT}`;
  const ctaW = ctx.measureText(ctaText).width + 28;
  const ctaX = innerX + innerW - ctaW;
  const ctaY = footerTop + (isStory ? 34 : 36);
  ctx.fillStyle = "rgba(16,185,129,0.2)";
  roundRectPath(ctx, ctaX, ctaY, ctaW, 38, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(110,231,183,0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#6EE7B7";
  ctx.textAlign = "center";
  ctx.fillText(ctaText, ctaX + ctaW / 2, ctaY + 25);
  ctx.textAlign = "left";

  if (isStory) {
    ctx.fillStyle = "#71717A";
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("Buka gratis di https://jabotransit.vercel.app", W / 2, H - 52);
    ctx.textAlign = "left";
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png", 0.95);
  });
}

function slugifyPart(s: string): string {
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24) || "rute"
  );
}

export async function shareOrDownloadRouteCardPng(
  opts: RouteShareCardOptions
): Promise<"shared" | "downloaded" | "error"> {
  const blob = await renderRouteCardPngBlob(opts);
  if (!blob) return "error";

  const fmtSuffix = opts.format === "story" ? "-story" : "";
  const filename = `JaboTransit-${slugifyPart(opts.origin.name)}-ke-${slugifyPart(
    opts.destination.name
  )}${fmtSuffix}.png`;

  try {
    if (
      typeof navigator !== "undefined" &&
      typeof File !== "undefined" &&
      typeof navigator.canShare === "function" &&
      typeof navigator.share === "function"
    ) {
      const file = new File([blob], filename, { type: "image/png" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `Rute ${opts.origin.name} → ${opts.destination.name}`,
          text: `Cek rute transum Jabodetabek gratis di https://jabotransit.vercel.app`,
          files: [file],
        });
        return "shared";
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return "shared";
    }
  }

  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return "downloaded";
  } catch {
    return "error";
  }
}
