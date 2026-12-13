import { LocationPoint, RouteOption } from "./types";
import { formatClockAdd, formatDuration, formatRupiah } from "./routing";

/**
 * Pure HTML5 Canvas 2D high-DPI PNG route share card renderer (0 external libraries!).
 * Generates a crisp 1080×1350 (4:5 portrait) card ideal for WhatsApp, IG Story, X & Threads.
 */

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
  } = opts;

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const FONT = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  // 1. Warm parchment background + subtle dot grid texture
  ctx.fillStyle = "#F6F5F1";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(24,24,27,0.045)";
  for (let gx = 36; gx < W; gx += 36) {
    for (let gy = 36; gy < H; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Main elevated white card container
  const pad = 54;
  const cardX = pad;
  const cardY = pad;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;

  ctx.save();
  ctx.shadowColor = "rgba(24,24,27,0.12)";
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = "#FFFFFF";
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "#E4E4E7";
  ctx.lineWidth = 2;
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.stroke();

  // 3. Dark Header Band
  const headerH = 148;
  ctx.save();
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.clip();
  ctx.fillStyle = "#18181B";
  ctx.fillRect(cardX, cardY, cardW, headerH);
  // Subtle accent strip along bottom of header
  const grad = ctx.createLinearGradient(cardX, 0, cardX + cardW, 0);
  grad.addColorStop(0, "#DC2626");
  grad.addColorStop(0.35, "#0284C7");
  grad.addColorStop(0.7, "#059669");
  grad.addColorStop(1, "#D97706");
  ctx.fillStyle = grad;
  ctx.fillRect(cardX, cardY + headerH - 6, cardW, 6);
  ctx.restore();

  // Brand mark inside header
  const innerX = cardX + 48;
  const innerW = cardW - 96;
  ctx.fillStyle = "#FFFFFF";
  roundRectPath(ctx, innerX, cardY + 38, 64, 64, 16);
  ctx.fill();

  // Stylized crisp train glyph inside brand mark
  ctx.fillStyle = "#18181B";
  roundRectPath(ctx, innerX + 16, cardY + 50, 32, 34, 8);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  roundRectPath(ctx, innerX + 21, cardY + 56, 22, 13, 3);
  ctx.fill();
  ctx.fillStyle = "#10B981";
  ctx.beginPath();
  ctx.arc(innerX + 24, cardY + 76, 3.2, 0, Math.PI * 2);
  ctx.arc(innerX + 40, cardY + 76, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#18181B";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(innerX + 22, cardY + 87);
  ctx.lineTo(innerX + 17, cardY + 94);
  ctx.moveTo(innerX + 42, cardY + 87);
  ctx.lineTo(innerX + 47, cardY + 94);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 34px ${FONT}`;
  ctx.fillText("JaboTransit", innerX + 82, cardY + 72);
  ctx.fillStyle = "#A1A1AA";
  ctx.font = `600 20px ${FONT}`;
  ctx.fillText("Peta & Rute Transum Jabodetabek 2026", innerX + 82, cardY + 102);

  // Route tag pill on right side of header
  const tagText = route.tag.toUpperCase();
  ctx.font = `800 20px ${FONT}`;
  const tagW = Math.max(146, ctx.measureText(tagText).width + 44);
  const tagX = cardX + cardW - 48 - tagW;
  ctx.fillStyle = "#10B981";
  roundRectPath(ctx, tagX, cardY + 50, tagW, 46, 12);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.fillText(tagText, tagX + tagW / 2, cardY + 80);
  ctx.textAlign = "left";

  // 4. Origin -> (Via) -> Destination Hero Block
  let curY = cardY + headerH + 46;
  const stopsHero: Array<{ badge: string; color: string; label: string; sub: string }> = [
    {
      badge: "A",
      color: "#059669",
      label: origin.name,
      sub: "Titik Asal",
    },
    ...viaPoints.map((vp, idx) => ({
      badge: String.fromCharCode(66 + idx),
      color: "#0284C7",
      label: vp.name,
      sub: "Singgah",
    })),
    {
      badge: String.fromCharCode(66 + viaPoints.length),
      color: "#DC2626",
      label: destination.name,
      sub: "Tujuan",
    },
  ];

  // Vertical dotted connector behind A -> B dots
  const dotX = innerX + 20;
  const heroRowGap = stopsHero.length > 2 ? 62 : 76;
  ctx.strokeStyle = "#D4D4D8";
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 8]);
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
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(pt.badge, dotX, ry + 27);
    ctx.textAlign = "left";

    ctx.fillStyle = "#71717A";
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(pt.sub.toUpperCase(), innerX + 54, ry + 11);

    ctx.fillStyle = "#18181B";
    ctx.font = `800 ${stopsHero.length > 2 ? 26 : 30}px ${FONT}`;
    ctx.fillText(truncateText(ctx, pt.label, innerW - 60), innerX + 54, ry + 42);
  });

  curY += (stopsHero.length - 1) * heroRowGap + 74;

  // 5. Three Summary Metric Boxes (Waktu, Ongkos, Transit)
  const gap = 18;
  const boxW = (innerW - gap * 2) / 3;
  const boxH = 122;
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
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(m.title, bx + 20, curY + 32);

    ctx.fillStyle = m.valColor;
    ctx.font = `800 32px ${FONT}`;
    ctx.fillText(truncateText(ctx, m.value, boxW - 36), bx + 20, curY + 74);

    ctx.fillStyle = "#52525B";
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(truncateText(ctx, m.sub, boxW - 36), bx + 20, curY + 102);
  });

  curY += boxH + 22;

  // 6. Smart Feature / Savings Pill Strip
  const taxiSavings = Math.max(
    0,
    route.fare.estimatedTaxiComparison - route.fare.finalTotal
  );
  const pills: Array<{ text: string; bg: string; fg: string; border: string }> = [];
  if (taxiSavings >= 5000) {
    pills.push({
      text: `Hemat ±${formatRupiah(taxiSavings)} vs ojol/taksi`,
      bg: "#ECFDF5",
      fg: "#065F46",
      border: "#A7F3D0",
    });
  }
  if (isLiftFriendly) {
    pills.push({
      text: "Ramah Lift / Aksesibel",
      bg: "#F0FDF4",
      fg: "#166534",
      border: "#BBF7D0",
    });
  }
  if (route.fare.isJaklingkoIntegrated) {
    pills.push({
      text: "Integrasi Maks Rp 10rb",
      bg: "#EFF6FF",
      fg: "#1E40AF",
      border: "#BFDBFE",
    });
  }

  if (pills.length > 0) {
    let px = innerX;
    ctx.font = `700 17px ${FONT}`;
    for (const p of pills) {
      const pw = ctx.measureText(p.text).width + 32;
      if (px + pw > innerX + innerW) break;
      ctx.fillStyle = p.bg;
      roundRectPath(ctx, px, curY, pw, 38, 10);
      ctx.fill();
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = p.fg;
      ctx.fillText(p.text, px + 16, curY + 25);
      px += pw + 12;
    }
    curY += 56;
  }

  // 7. Section Title: Ringkasan Langkah Perjalanan
  ctx.fillStyle = "#71717A";
  ctx.font = `800 17px ${FONT}`;
  ctx.fillText("LANGKAH PERJALANAN", innerX, curY + 14);
  curY += 32;

  // Flatten displayable steps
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
        badge: "TRANSIT",
        badgeColor: "#D97706",
        title: `Pindah di ${leg.toStationName}`,
        detail: `Via ${leg.facility} (${leg.distanceMeters} m)`,
        timeLabel: `${leg.walkMinutes} mnt`,
      });
    }
  }

  const footerTop = cardY + cardH - 110;
  const availH = footerTop - curY - 14;
  const maxSteps = Math.max(3, Math.min(steps.length, Math.floor(availH / 84)));
  const visibleSteps = steps.slice(0, maxSteps);
  const hiddenCount = steps.length - visibleSteps.length;

  visibleSteps.forEach((st, idx) => {
    const rowH = 74;
    const ry = curY + idx * 82;

    ctx.fillStyle = "#FAF9F7";
    roundRectPath(ctx, innerX, ry, innerW, rowH, 16);
    ctx.fill();
    ctx.strokeStyle = "#E4E4E7";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Left colored pill
    ctx.font = `800 17px ${FONT}`;
    const pillW = Math.min(138, Math.max(92, ctx.measureText(st.badge).width + 26));
    ctx.fillStyle = st.badgeColor;
    roundRectPath(ctx, innerX + 14, ry + 18, pillW, 38, 10);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.fillText(
      truncateText(ctx, st.badge, pillW - 14),
      innerX + 14 + pillW / 2,
      ry + 43
    );
    ctx.textAlign = "left";

    // Right duration badge
    ctx.font = `800 18px ${FONT}`;
    const durW = ctx.measureText(st.timeLabel).width + 12;
    ctx.fillStyle = "#18181B";
    ctx.textAlign = "right";
    ctx.fillText(st.timeLabel, innerX + innerW - 18, ry + 43);
    ctx.textAlign = "left";

    // Step title & subtitle
    const textX = innerX + 28 + pillW;
    const textMaxW = innerW - pillW - durW - 56;
    ctx.fillStyle = "#18181B";
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText(truncateText(ctx, st.title, textMaxW), textX, ry + 34);

    ctx.fillStyle = "#52525B";
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(truncateText(ctx, st.detail, textMaxW), textX, ry + 58);
  });

  if (hiddenCount > 0) {
    ctx.fillStyle = "#71717A";
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(
      `+ ${hiddenCount} langkah lanjutan lainnya — cek rute lengkap di jabotransit.vercel.app`,
      innerX + 8,
      curY + visibleSteps.length * 82 + 16
    );
  }

  // 8. Clean Watermark Footer Bar
  ctx.fillStyle = "#F6F5F1";
  ctx.fillRect(cardX + 2, footerTop, cardW - 4, 108);
  ctx.strokeStyle = "#E4E4E7";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX, footerTop);
  ctx.lineTo(cardX + cardW, footerTop);
  ctx.stroke();

  ctx.fillStyle = "#18181B";
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText("jabotransit.vercel.app", innerX, footerTop + 48);

  ctx.fillStyle = "#52525B";
  ctx.font = `600 17px ${FONT}`;
  ctx.fillText(
    "Gratis tanpa login · KRL · MRT · LRT · Transjakarta · Mikrotrans",
    innerX,
    footerTop + 78
  );

  ctx.fillStyle = "#059669";
  ctx.font = `800 18px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText("OPEN SOURCE", innerX + innerW, footerTop + 62);
  ctx.textAlign = "left";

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

  const filename = `JaboTransit-${slugifyPart(opts.origin.name)}-ke-${slugifyPart(
    opts.destination.name
  )}.png`;

  // On mobile devices with Web Share Level 2 file sharing, open native share sheet (WA / IG Story / X!)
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
          text: `Cek rute transum Jabodetabek di https://jabotransit.vercel.app`,
          files: [file],
        });
        return "shared";
      }
    }
  } catch (err) {
    // If user canceled native share dialog, don't force download
    if (err instanceof DOMException && err.name === "AbortError") {
      return "shared";
    }
  }

  // Fallback: instant crisp PNG download (desktop & browsers without Web Share files)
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
