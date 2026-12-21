import { ImageResponse } from "next/og";
import { SITE_HOST } from "@/lib/siteConfig";

export const alt = "JaboTransit — Peta & Panduan Transportasi Umum Jabodetabek";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const MODE_BADGES = [
  { label: "KRL", color: "#C81E3A" },
  { label: "MRT", color: "#0C4A6E" },
  { label: "LRT JBD", color: "#3730A3" },
  { label: "LRT JKT", color: "#C2410C" },
  { label: "TJ BRT 1-14", color: "#0369A1" },
  { label: "Transjabodetabek", color: "#B45309" },
  { label: "KA Bandara", color: "#6D28D9" },
  { label: "Mikrotrans", color: "#0F766E" },
];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#FAF9F7",
          padding: "56px 68px",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Top multi-mode transit stripe */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 12,
            display: "flex",
          }}
        >
          {MODE_BADGES.map((m) => (
            <div
              key={m.label}
              style={{
                flex: 1,
                height: "100%",
                background: m.color,
              }}
            />
          ))}
        </div>

        {/* Brand header */}
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <div
            style={{
              width: 108,
              height: 108,
              borderRadius: 24,
              background: "#18181B",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              width="62"
              height="62"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M8 3.1V7a4 4 0 0 0 8 0V3.1" />
              <path d="m9 15-1-1" />
              <path d="m15 15 1-1" />
              <path d="M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z" />
              <path d="m8 19-2 3" />
              <path d="m16 19 2 3" />
            </svg>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  fontSize: 64,
                  fontWeight: 800,
                  color: "#18181B",
                  letterSpacing: "-0.03em",
                  lineHeight: 1,
                }}
              >
                JaboTransit
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: "#3F3F46",
                  background: "#FFFFFF",
                  border: "2px solid #E4E4E7",
                  padding: "6px 16px",
                  borderRadius: 10,
                }}
              >
                UPDATE 2026
              </div>
            </div>
            <div
              style={{
                fontSize: 28,
                fontWeight: 600,
                color: "#52525B",
              }}
            >
              Peta & Panduan Rute Transportasi Umum Jabodetabek
            </div>
          </div>
        </div>

        {/* Mode badges */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: "#71717A",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            8 Moda Terpadu • 144 Stasiun & Halte • 43 Koridor
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {MODE_BADGES.map((m) => (
              <div
                key={m.label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  background: m.color,
                  color: "#FFFFFF",
                  fontSize: 22,
                  fontWeight: 700,
                  padding: "10px 20px",
                  borderRadius: 12,
                }}
              >
                <div
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 999,
                    background: "#FFFFFF",
                  }}
                />
                <span>{m.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Footer info bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            paddingTop: 24,
            borderTop: "2px solid #E4E4E7",
            fontSize: 22,
            color: "#3F3F46",
            fontWeight: 600,
          }}
        >
          <span>Rute Door-to-Door • Jarak, Waktu & Tarif JakLingko • Cuaca Live</span>
          <span style={{ color: "#18181B", fontWeight: 800 }}>
            {SITE_HOST}
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
