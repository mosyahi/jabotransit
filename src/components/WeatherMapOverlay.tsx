"use client";

import React, { useEffect, useRef } from "react";

interface WeatherMapOverlayProps {
  weatherCode: number | null;
  enabled: boolean;
  active?: boolean;
  isDark?: boolean;
}

export function getWeatherEffectKind(
  code: number | null | undefined
): "none" | "drizzle" | "rain" | "storm" {
  if (typeof code !== "number") return "none";
  if (code >= 95) return "storm";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if (code >= 51 && code <= 57) return "drizzle";
  return "none";
}

/**
 * Feather-light HTML5 Canvas rain/drizzle/storm overlay synced to live Open-Meteo WMO codes.
 * Zero DOM particles, 1x DPR, capped ~30 FPS, deferred until user interaction & auto-pauses when hidden.
 */
export default function WeatherMapOverlay({
  weatherCode,
  enabled,
  active = true,
  isDark = false,
}: WeatherMapOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const kind = enabled && active ? getWeatherEffectKind(weatherCode) : "none";

  useEffect(() => {
    if (kind === "none") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = width;
      canvas.height = height;
    };
    resize();

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(resize)
        : null;
    ro?.observe(canvas);

    const dropCount =
      kind === "storm" ? 105 : kind === "rain" ? 75 : 42;
    const baseSpeed =
      kind === "storm" ? 15 : kind === "rain" ? 11.5 : 7.5;
    const baseLen =
      kind === "storm" ? 20 : kind === "rain" ? 15 : 10;

    const drops = Array.from({ length: dropCount }, () => ({
      x: Math.random() * Math.max(300, width),
      y: Math.random() * Math.max(300, height),
      len: baseLen + Math.random() * 8,
      speed: baseSpeed + Math.random() * 5,
      alpha: 0.22 + Math.random() * 0.26,
    }));

    let rafId = 0;
    let alive = true;
    let lastDraw = 0;
    let nextFlashAt = performance.now() + 4500 + Math.random() * 5000;
    let flashAlpha = 0;

    const tick = (now: number) => {
      if (!alive || (typeof document !== "undefined" && document.hidden)) {
        rafId = 0;
        return;
      }
      if (now - lastDraw < 33) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastDraw = now;

      ctx.clearRect(0, 0, width, height);

      // Subtle cool rain tint + occasional soft storm flash
      if (kind === "storm") {
        if (now >= nextFlashAt) {
          flashAlpha = 0.16;
          nextFlashAt = now + 5500 + Math.random() * 6500;
        }
        if (flashAlpha > 0.005) {
          ctx.fillStyle = `rgba(226, 232, 240, ${flashAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, width, height);
          flashAlpha *= 0.82;
        }
      }

      const strokeRgb = isDark ? "186, 230, 253" : "56, 114, 178";
      ctx.lineWidth = kind === "drizzle" ? 1 : 1.25;
      ctx.lineCap = "round";

      const windX = kind === "storm" ? -2.6 : -1.5;

      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        ctx.strokeStyle = `rgba(${strokeRgb}, ${d.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + windX * (d.len / 12), d.y + d.len);
        ctx.stroke();

        d.x += windX;
        d.y += d.speed;
        if (d.y > height + 20) {
          d.y = -d.len - Math.random() * 40;
          d.x = Math.random() * (width + 60);
        } else if (d.x < -20) {
          d.x = width + 20;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!alive || document.hidden || rafId !== 0) return;
      rafId = requestAnimationFrame(tick);
    };
    const stopLoop = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    startLoop();
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisibility);
      stopLoop();
      ro?.disconnect();
    };
  }, [kind, isDark]);

  if (kind === "none") return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-10"
    />
  );
}
