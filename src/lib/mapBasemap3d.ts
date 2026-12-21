import maplibregl from "maplibre-gl";
import { MODE_META, MODE_ORDER } from "./transitData";
import {
  METERS_PER_DEG_LAT,
  METERS_PER_DEG_LNG,
  REAL_FLEET_SPECS,
} from "./vehicleSimulator";

export type MapTheme = "voyager" | "liberty" | "fiord";

export const MAP_STYLES: Record<
  MapTheme,
  {
    label: string;
    url: string;
    dark: boolean;
    fontBold: string;
    fontRegular: string;
  }
> = {
  voyager: {
    label: "Bersih",
    url: "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json",
    dark: false,
    fontBold: "Open Sans Bold",
    fontRegular: "Open Sans Regular",
  },
  liberty: {
    label: "Detail",
    url: "https://tiles.openfreemap.org/styles/liberty",
    dark: false,
    fontBold: "Noto Sans Bold",
    fontRegular: "Noto Sans Regular",
  },
  fiord: {
    label: "Malam",
    url: "https://tiles.openfreemap.org/styles/fiord",
    dark: true,
    fontBold: "Noto Sans Bold",
    fontRegular: "Noto Sans Regular",
  },
};

export const QUICK_AREAS: Array<{
  label: string;
  center: [number, number];
  zoom: number;
}> = [
  { label: "Jabodetabek", center: [106.8272, -6.2297], zoom: 10.6 },
  { label: "Pusat", center: [106.823, -6.208], zoom: 13.0 },
  { label: "Depok / Bogor", center: [106.815, -6.45], zoom: 11.3 },
  { label: "Bekasi", center: [106.985, -6.245], zoom: 12.0 },
  { label: "Tangerang", center: [106.685, -6.185], zoom: 11.7 },
];

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates sharp HiDPI authentic-livery 2D top-down vehicle sprites (for zoom < 13.7;
 * at zoom >= 13.6, full native WebGL 3D multi-car extruded models take over seamlessly).
 */
export function registerVehicleSprites(map: maplibregl.Map) {
  if (typeof document === "undefined") return;

  for (const mode of MODE_ORDER) {
    const iconId = `veh-${mode}`;
    if (map.hasImage(iconId)) continue;

    const meta = MODE_META[mode];
    const spec = REAL_FLEET_SPECS[mode];
    const isRail = meta.isRail;
    const width = 30;
    const height = isRail ? 86 : mode === "jaklingko" ? 32 : 46;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    if (isRail) {
      // Multi-car top-down silhouette scaled proportionally by real car count (2, 6, or 10 cars)
      const visualCars = spec.carCount >= 8 ? 4 : spec.carCount >= 4 ? 3 : 2;
      const gap = 2.5;
      const startY = 4;
      const availH = height - 8 - gap * (visualCars - 1);
      const carH = Math.floor(availH / visualCars);

      for (let c = 0; c < visualCars; c++) {
        const cy = startY + c * (carH + gap);
        // High-contrast dark drop shadow + crisp white badge halo so 2D trains pop on colorful maps
        ctx.fillStyle = "rgba(15,23,42,0.35)";
        drawRoundedRect(ctx, 3.5, cy + 1.2, 23, carH + 2.5, c === 0 ? 7.5 : 4);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        drawRoundedRect(ctx, 4.5, cy - 1, 21, carH + 2, c === 0 ? 7 : 3.8);
        ctx.fill();

        // Main roof shell
        ctx.fillStyle = spec.roofColor;
        drawRoundedRect(ctx, 6, cy, 18, carH, c === 0 ? 6 : 3);
        ctx.fill();

        // Iconic side livery trim stripes
        ctx.fillStyle = spec.stripeColor;
        ctx.fillRect(6, cy + 2, 2.5, carH - 4);
        ctx.fillRect(21.5, cy + 2, 2.5, carH - 4);

        // Roof AC unit pods
        ctx.fillStyle = spec.acColor;
        drawRoundedRect(ctx, 11, cy + carH * 0.28, 8, carH * 0.44, 1.8);
        ctx.fill();

        // Lead & tail nose livery cap
        if (c === 0) {
          ctx.fillStyle = spec.noseColor;
          drawRoundedRect(ctx, 6, cy, 18, 6.5, 5);
          ctx.fill();
          // Dark cab windshield
          ctx.fillStyle = "#090D16";
          drawRoundedRect(ctx, 8.5, cy + 2.5, 13, 3.8, 1.6);
          ctx.fill();
          // Headlights
          ctx.fillStyle = "#FEF08A";
          ctx.fillRect(8.5, cy + 0.6, 3.2, 1.5);
          ctx.fillRect(18.3, cy + 0.6, 3.2, 1.5);
        } else if (c === visualCars - 1) {
          ctx.fillStyle = spec.noseColor;
          drawRoundedRect(ctx, 6, cy + carH - 4.5, 18, 4.5, 2.5);
          ctx.fill();
        }
      }
    } else {
      // Authentic bus / Mikrotrans van top-down silhouette facing North
      const padY = 3;
      const bodyH = height - padY * 2;
      ctx.fillStyle = "rgba(15,23,42,0.35)";
      drawRoundedRect(ctx, 3.5, padY + 1.2, 23, bodyH + 2, 7.5);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      drawRoundedRect(ctx, 4.5, padY - 1, 21, bodyH + 2, 7);
      ctx.fill();

      // White roof with livery sides
      ctx.fillStyle = spec.lowerColor;
      drawRoundedRect(ctx, 6, padY, 18, bodyH, 6);
      ctx.fill();

      ctx.fillStyle = spec.roofColor;
      drawRoundedRect(ctx, 8.2, padY + 6, 13.6, bodyH - 9, 3);
      ctx.fill();

      // Center racing stripe + roof AC unit
      ctx.fillStyle = spec.stripeColor;
      ctx.fillRect(14, padY + 7.5, 2, bodyH - 12);

      if (mode !== "jaklingko") {
        ctx.fillStyle = spec.acColor;
        drawRoundedRect(ctx, 10.5, padY + bodyH * 0.44, 9, 10, 2);
        ctx.fill();
      }

      // Panoramic front windshield
      ctx.fillStyle = "#090D16";
      drawRoundedRect(ctx, 8, padY + 2.2, 14, 4.8, 2);
      ctx.fill();

      // Headlights
      ctx.fillStyle = "#FEF08A";
      ctx.fillRect(8.2, padY + 0.5, 3, 1.4);
      ctx.fillRect(18.8, padY + 0.5, 3, 1.4);
    }

    const imgData = ctx.getImageData(0, 0, width, height);
    map.addImage(iconId, imgData, { pixelRatio: 2 });
  }
}

export function declutterOverviewBasemap(map: maplibregl.Map, isDark = false) {
  const style = map.getStyle();
  if (!style?.layers) return;
  for (const l of style.layers) {
    // Push noisy highway shield boxes ([1], [17], [11]) to zoom >= 12.5 so Jabodetabek overview stays clean
    if (/shield|ref/i.test(l.id) && l.type === "symbol") {
      try {
        map.setLayerZoomRange(l.id, 12.5, 24);
      } catch {
        // ignore immutable layers
      }
      continue;
    }

    // Restyle basemap roads in Light/3D mode so asphalt (slate gray) contrasts clearly
    // against crisp bright sidewalk curbs & dashed lane markings (zero extra CPU cost!)
    if (
      !isDark &&
      l.type === "line" &&
      !l.id.startsWith("network-") &&
      !l.id.startsWith("jabotran-") &&
      !l.id.startsWith("route-") &&
      !l.id.startsWith("gtfs-")
    ) {
      const idLow = l.id.toLowerCase();
      const srcLayer =
        "source-layer" in l && typeof l["source-layer"] === "string"
          ? l["source-layer"].toLowerCase()
          : "";
      const isRoadLayer =
        /road|street|highway|motorway|trunk|primary|secondary|tertiary|tunnel|bridge/.test(
          idLow
        ) || srcLayer === "transportation";
      if (!isRoadLayer || /rail|ferry|path|foot|cycle|track|pier/.test(idLow)) {
        continue;
      }

      try {
        if (/casing|outline|border/.test(idLow)) {
          // Bright concrete sidewalk / curb border framing the darker asphalt roadway
          map.setPaintProperty(
            l.id,
            "line-color",
            /motorway|trunk|primary/.test(idLow) ? "#FFFFFF" : "#F8FAFC"
          );
        } else if (/motorway|trunk/.test(idLow)) {
          map.setPaintProperty(l.id, "line-color", "#7E8A9C");
        } else if (/primary/.test(idLow)) {
          map.setPaintProperty(l.id, "line-color", "#8F9BAD");
        } else if (/secondary|tertiary/.test(idLow)) {
          map.setPaintProperty(l.id, "line-color", "#A5B0C0");
        } else {
          map.setPaintProperty(l.id, "line-color", "#BCC5D2");
        }
      } catch {
        // ignore immutable paint expressions
      }
    }
  }

  // Inject crisp GPU-native sidewalk halo & dashed white asphalt lane markings at close zoom (z >= 15.5)
  if (!isDark) {
    let firstRoadLayerId: string | undefined;
    let lastRoadLayerId: string | undefined;
    let roadSourceId: string | undefined;
    let roadSourceLayer: string | undefined;

    for (const l of style.layers) {
      if (
        l.type !== "line" ||
        l.id.startsWith("network-") ||
        l.id.startsWith("jabotran-") ||
        l.id.startsWith("route-") ||
        l.id.startsWith("gtfs-")
      ) {
        continue;
      }
      const idLow = l.id.toLowerCase();
      const srcLayer =
        "source-layer" in l && typeof l["source-layer"] === "string"
          ? l["source-layer"]
          : "";
      if (
        srcLayer.toLowerCase() === "transportation" &&
        !/rail|ferry|path|foot|cycle|track|pier/.test(idLow)
      ) {
        if (!firstRoadLayerId) {
          firstRoadLayerId = l.id;
          roadSourceId = "source" in l && typeof l.source === "string" ? l.source : undefined;
          roadSourceLayer = srcLayer;
        }
        lastRoadLayerId = l.id;
      }
    }

    if (roadSourceId && roadSourceLayer && firstRoadLayerId && lastRoadLayerId) {
      // 1. Concrete Sidewalk (Trotoar) apron right beneath road asphalt at close zoom!
      if (!map.getLayer("jabotran-road-sidewalk-outer")) {
        try {
          map.addLayer(
            {
              id: "jabotran-road-sidewalk-outer",
              type: "line",
              source: roadSourceId,
              "source-layer": roadSourceLayer,
              minzoom: 15.2,
              filter: [
                "in",
                ["get", "class"],
                ["literal", ["motorway", "trunk", "primary", "secondary", "tertiary", "minor"]],
              ],
              layout: { "line-join": "round", "line-cap": "round" },
              paint: {
                "line-color": "#D4D2C8",
                "line-width": [
                  "interpolate",
                  ["exponential", 1.7],
                  ["zoom"],
                  15.5,
                  ["match", ["get", "class"], ["motorway", "trunk", "primary"], 12, ["secondary", "tertiary"], 9.5, 6.5],
                  18,
                  ["match", ["get", "class"], ["motorway", "trunk", "primary"], 30, ["secondary", "tertiary"], 23, 15],
                  20,
                  ["match", ["get", "class"], ["motorway", "trunk", "primary"], 64, ["secondary", "tertiary"], 48, 30],
                ],
                "line-opacity": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  15.2,
                  0,
                  16.2,
                  0.92,
                ],
              },
            },
            firstRoadLayerId
          );
          map.addLayer(
            {
              id: "jabotran-road-sidewalk-inner",
              type: "line",
              source: roadSourceId,
              "source-layer": roadSourceLayer,
              minzoom: 15.2,
              filter: [
                "in",
                ["get", "class"],
                ["literal", ["motorway", "trunk", "primary", "secondary", "tertiary", "minor"]],
              ],
              layout: { "line-join": "round", "line-cap": "round" },
              paint: {
                "line-color": "#F3F2EC",
                "line-width": [
                  "interpolate",
                  ["exponential", 1.7],
                  ["zoom"],
                  15.5,
                  ["match", ["get", "class"], ["motorway", "trunk", "primary"], 10.6, ["secondary", "tertiary"], 8.2, 5.4],
                  18,
                  ["match", ["get", "class"], ["motorway", "trunk", "primary"], 27, ["secondary", "tertiary"], 20.5, 13],
                  20,
                  ["match", ["get", "class"], ["motorway", "trunk", "primary"], 58, ["secondary", "tertiary"], 43, 26],
                ],
                "line-opacity": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  15.2,
                  0,
                  16.2,
                  0.98,
                ],
              },
            },
            firstRoadLayerId
          );
        } catch {
          // ignore if tile schema differs
        }
      }

      // 2. Crisp dashed white lane markings (Marka Jalan) right on top of major asphalt roads!
      const afterLastIdx = style.layers.findIndex((x) => x.id === lastRoadLayerId) + 1;
      const beforeMarkingsId = style.layers[afterLastIdx]?.id;
      if (!map.getLayer("jabotran-road-markings")) {
        try {
          map.addLayer(
            {
              id: "jabotran-road-markings",
              type: "line",
              source: roadSourceId,
              "source-layer": roadSourceLayer,
              minzoom: 16.0,
              filter: [
                "in",
                ["get", "class"],
                ["literal", ["motorway", "trunk", "primary", "secondary"]],
              ],
              layout: { "line-join": "round", "line-cap": "butt" },
              paint: {
                "line-color": "#FFFFFF",
                "line-width": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  16,
                  0.9,
                  18.5,
                  1.8,
                  20,
                  2.6,
                ],
                "line-dasharray": [3.5, 4.5],
                "line-opacity": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  16.0,
                  0,
                  17.0,
                  0.78,
                ],
              },
            },
            beforeMarkingsId
          );
        } catch {
          // ignore if tile schema differs
        }
      }
    }
  }
}

export function ensure3DBuildingsLayer(
  map: maplibregl.Map,
  enabled: boolean,
  isDark: boolean
) {
  const layerId = "jabotran-3d-buildings";
  const roofLayerId = "jabotran-3d-roofs";
  const resLayerId = "jabotran-3d-res-walls";
  const resRoofLayerId = "jabotran-3d-res-roofs";
  const managedIds = new Set([layerId, roofLayerId, resLayerId, resRoofLayerId]);
  const style = map.getStyle();
  if (!style || !style.sources) return;

  // Hide any built-in style fill-extrusion layer & flat 2D building fills during 3D
  // so 2D stays crisp flat 2D and 3D renders solid two-tone buildings with pastel rooftops.
  for (const l of style.layers ?? []) {
    if (l.type === "fill-extrusion" && !managedIds.has(l.id)) {
      try {
        map.setLayoutProperty(l.id, "visibility", "none");
      } catch {
        // ignore immutable layers
      }
    } else if (
      l.type === "fill" &&
      (l.id === "building" || l.id === "building-top")
    ) {
      try {
        map.setLayoutProperty(l.id, "visibility", enabled ? "none" : "visible");
      } catch {
        // ignore immutable layers
      }
    }
  }

  // Apply crisp angled directional sunlight in 3D so walls & roofs have distinct sunlit/shaded depth
  try {
    map.setLight(
      enabled
        ? {
            anchor: "viewport",
            color: isDark ? "#cbd5e1" : "#fffbf5",
            intensity: isDark ? 0.35 : 0.42,
            position: [1.35, 200, 40],
          }
        : {
            anchor: "viewport",
            color: "#ffffff",
            intensity: 0.15,
            position: [1.15, 210, 30],
          }
    );
  } catch {
    // ignore if light unsupported
  }

  if (!enabled) {
    // Fully detach 3D walls, 3D pastel roofs & auxiliary OpenFreeMap source in 2D mode
    // so 2D browsing downloads ZERO extra planet tiles and uses minimum GPU/RAM!
    for (const lid of [resRoofLayerId, resLayerId, roofLayerId, layerId]) {
      if (map.getLayer(lid)) {
        try {
          map.removeLayer(lid);
        } catch {
          // ignore
        }
      }
    }
    if (map.getSource("jabotran-ofm-3d")) {
      try {
        map.removeSource("jabotran-ofm-3d");
      } catch {
        // ignore
      }
    }
    return;
  }

  if (map.getLayer(layerId)) {
    for (const lid of [layerId, roofLayerId, resLayerId, resRoofLayerId]) {
      if (map.getLayer(lid)) {
        map.setLayoutProperty(lid, "visibility", "visible");
      }
    }
    return;
  }

  const vectorSourceId = Object.keys(style.sources).find((key) => {
    const src = style.sources[key];
    return src && src.type === "vector";
  });
  if (!vectorSourceId) return;

  // Best of both worlds: on CARTO ("Bersih") basemaps whose Protomaps tiles lack real
  // Jakarta building heights, lazily attach OpenFreeMap's vector tile source ONLY when 3D
  // is activated so 3D skyscrapers & houses have crisp real OSM heights on top of the clean CARTO map!
  let bldSource = vectorSourceId;
  let bldSourceLayer = "building";

  const hasProtomaps = Boolean(style.sources.protomaps);
  if (hasProtomaps) {
    const ofmSourceId = "jabotran-ofm-3d";
    if (!map.getSource(ofmSourceId)) {
      try {
        map.addSource(ofmSourceId, {
          type: "vector",
          url: "https://tiles.openfreemap.org/planet",
        });
      } catch {
        // Fallback gracefully to Protomaps if offline
      }
    }
    if (map.getSource(ofmSourceId)) {
      bldSource = ofmSourceId;
      bldSourceLayer = "building";
    } else {
      bldSource = "protomaps";
      bldSourceLayer = "buildings";
    }
  } else {
    const refBldLayer = style.layers?.find(
      (l) =>
        "source-layer" in l &&
        (l["source-layer"] === "building" || l["source-layer"] === "buildings")
    );
    bldSource =
      (refBldLayer &&
      "source" in refBldLayer &&
      typeof refBldLayer.source === "string"
        ? refBldLayer.source
        : null) || vectorSourceId;
    bldSourceLayer =
      (refBldLayer &&
      "source-layer" in refBldLayer &&
      typeof refBldLayer["source-layer"] === "string"
        ? refBldLayer["source-layer"]
        : null) || "building";
  }

  // Place 3D buildings & pastel roofs ABOVE all basemap road/bridge layers (so roads NEVER cut across skyscrapers!)
  // while keeping station labels & our 3D WebGL fleet cleanly visible on top.
  const insertBeforeId = map.getLayer("jabotran-3d-fleet")
    ? "jabotran-3d-fleet"
    : map.getLayer("stations-hub-labels")
    ? "stations-hub-labels"
    : style.layers?.find(
        (l) => l.type === "symbol" && l.layout && "text-field" in l.layout
      )?.id;

  const idBucket6: maplibregl.ExpressionSpecification = [
    "%",
    [
      "abs",
      [
        "floor",
        [
          "+",
          ["to-number", ["coalesce", ["id"], 0], 0],
          ["*", ["to-number", ["coalesce", ["get", "render_height"], 7], 7], 3],
        ],
      ],
    ],
    6,
  ];
  const idBucket4: maplibregl.ExpressionSpecification = [
    "%",
    [
      "abs",
      [
        "floor",
        [
          "+",
          ["to-number", ["coalesce", ["id"], 0], 0],
          ["*", ["to-number", ["coalesce", ["get", "render_height"], 15], 15], 3],
        ],
      ],
    ],
    4,
  ];
  const fallbackResidentialHeight: maplibregl.ExpressionSpecification = [
    "match",
    idBucket6,
    0,
    5.5,
    1,
    7.0,
    2,
    8.5,
    3,
    6.2,
    4,
    9.5,
    5,
    7.8,
    7.0,
  ];
  const heightExpr: maplibregl.ExpressionSpecification = [
    "coalesce",
    ["get", "render_height"],
    ["get", "height"],
    fallbackResidentialHeight,
  ];

  const baseHeightExpr: maplibregl.ExpressionSpecification = [
    "coalesce",
    ["get", "render_min_height"],
    ["get", "min_height"],
    0,
  ];
  const wallTopExpr: maplibregl.ExpressionSpecification = [
    "max",
    baseHeightExpr,
    ["-", heightExpr, 0.55],
  ];

  const useSplitHybrid = hasProtomaps && bldSource === "jabotran-ofm-3d";
  const protomapsBucket6: maplibregl.ExpressionSpecification = [
    "%",
    ["abs", ["floor", ["to-number", ["coalesce", ["id"], 0], 0]]],
    6,
  ];
  const protomapsResH: maplibregl.ExpressionSpecification = [
    "coalesce",
    ["get", "height"],
    [
      "match",
      protomapsBucket6,
      0,
      5.4,
      1,
      6.8,
      2,
      8.2,
      3,
      6.0,
      4,
      9.0,
      5,
      7.4,
      6.6,
    ],
  ];
  const protomapsWallTop: maplibregl.ExpressionSpecification = [
    "max",
    0,
    ["-", protomapsResH, 0.55],
  ];

  try {
    // 0. Hybrid residential pastel houses from Protomaps (every house has unique OSM id -> true 6-color pastel roof mix!)
    if (useSplitHybrid) {
      map.addLayer(
        {
          id: resLayerId,
          type: "fill-extrusion",
          source: "protomaps",
          "source-layer": "buildings",
          minzoom: 14.2,
          filter: ["<", ["coalesce", ["get", "height"], 6], 11],
          paint: {
            "fill-extrusion-color": isDark ? "#1e293b" : "#F3F0E8",
            "fill-extrusion-height": [
              "interpolate",
              ["linear"],
              ["zoom"],
              13.2,
              0,
              14.2,
              protomapsWallTop,
            ],
            "fill-extrusion-base": 0,
            "fill-extrusion-vertical-gradient": true,
            "fill-extrusion-opacity": 1,
          },
        },
        insertBeforeId
      );
      map.addLayer(
        {
          id: resRoofLayerId,
          type: "fill-extrusion",
          source: "protomaps",
          "source-layer": "buildings",
          minzoom: 14.2,
          filter: ["<", ["coalesce", ["get", "height"], 6], 11],
          paint: {
            "fill-extrusion-color": isDark
              ? "#334155"
              : [
                  "match",
                  protomapsBucket6,
                  0,
                  "#F28B72",
                  1,
                  "#98D8AA",
                  2,
                  "#FCE1A6",
                  3,
                  "#F7B787",
                  4,
                  "#C7CEEA",
                  5,
                  "#B8D8EE",
                  "#F28B72",
                ],
            "fill-extrusion-height": [
              "interpolate",
              ["linear"],
              ["zoom"],
              13.2,
              0,
              14.2,
              protomapsResH,
            ],
            "fill-extrusion-base": [
              "interpolate",
              ["linear"],
              ["zoom"],
              13.2,
              0,
              14.2,
              protomapsWallTop,
            ],
            "fill-extrusion-vertical-gradient": false,
            "fill-extrusion-opacity": 1,
          },
        },
        insertBeforeId
      );
    }

    // 1. Mid-rise & tall Jakarta skyscrapers from OpenFreeMap (real 11–260m heights!)
    map.addLayer(
      {
        id: layerId,
        type: "fill-extrusion",
        source: bldSource,
        "source-layer": bldSourceLayer,
        minzoom: 14.2,
        filter: useSplitHybrid
          ? [
              "all",
              [">=", ["coalesce", ["get", "layer"], 0], 0],
              [">=", ["coalesce", ["get", "render_height"], ["get", "height"], 0], 11],
            ]
          : [">=", ["coalesce", ["get", "layer"], 0], 0],
        paint: {
          "fill-extrusion-color": isDark
            ? [
                "interpolate",
                ["linear"],
                heightExpr,
                0,
                "#1e293b",
                26,
                "#334155",
                80,
                "#475569",
              ]
            : [
                "case",
                ["<", heightExpr, 18],
                [
                  "match",
                  idBucket4,
                  0,
                  "#F4F1EA",
                  1,
                  "#EFECE4",
                  2,
                  "#EDF1F5",
                  3,
                  "#F5EFE6",
                  "#F4F1EA",
                ],
                ["<", heightExpr, 34],
                "#E5EAF0",
                [
                  "interpolate",
                  ["linear"],
                  heightExpr,
                  34,
                  "#D5E1EC",
                  75,
                  "#B4CFE6",
                  130,
                  "#8DB9DE",
                ],
              ],
          "fill-extrusion-height": [
            "interpolate",
            ["linear"],
            ["zoom"],
            13.2,
            0,
            14.2,
            wallTopExpr,
          ],
          "fill-extrusion-base": baseHeightExpr,
          "fill-extrusion-vertical-gradient": true,
          "fill-extrusion-opacity": 1,
        },
      },
      insertBeforeId
    );

    // 2. Crisp contrasting pastel rooftop caps for mid-rise & skyscrapers
    map.addLayer(
      {
        id: roofLayerId,
        type: "fill-extrusion",
        source: bldSource,
        "source-layer": bldSourceLayer,
        minzoom: 14.2,
        filter: useSplitHybrid
          ? [
              "all",
              [">=", ["coalesce", ["get", "layer"], 0], 0],
              [">=", ["coalesce", ["get", "render_height"], ["get", "height"], 0], 11],
            ]
          : [">=", ["coalesce", ["get", "layer"], 0], 0],
        paint: {
          "fill-extrusion-color": isDark
            ? [
                "interpolate",
                ["linear"],
                heightExpr,
                0,
                "#334155",
                26,
                "#475569",
                80,
                "#64748b",
              ]
            : [
                "case",
                ["<", heightExpr, 22],
                [
                  "match",
                  idBucket6,
                  0,
                  "#F28B72",
                  1,
                  "#98D8AA",
                  2,
                  "#FCE1A6",
                  3,
                  "#F7B787",
                  4,
                  "#C7CEEA",
                  5,
                  "#B8D8EE",
                  "#F28B72",
                ],
                ["<", heightExpr, 38],
                [
                  "match",
                  idBucket4,
                  0,
                  "#E6C7A8",
                  1,
                  "#B5DEC1",
                  2,
                  "#C5D7EA",
                  3,
                  "#E2D4C5",
                  "#C5D7EA",
                ],
                "#94BFE0",
              ],
          "fill-extrusion-height": [
            "interpolate",
            ["linear"],
            ["zoom"],
            13.2,
            0,
            14.2,
            heightExpr,
          ],
          "fill-extrusion-base": [
            "interpolate",
            ["linear"],
            ["zoom"],
            13.2,
            0,
            14.2,
            wallTopExpr,
          ],
          "fill-extrusion-vertical-gradient": false,
          "fill-extrusion-opacity": 1,
        },
      },
      insertBeforeId
    );
  } catch {
    // Gracefully skip if style lacks a building source-layer
  }
}

export function applySkyAtmosphere(
  map: maplibregl.Map,
  enabled: boolean,
  isDark: boolean
) {
  try {
    if (!enabled) {
      map.setSky({
        "fog-ground-blend": 0,
        "horizon-fog-blend": 0,
        "sky-horizon-blend": 0,
        "atmosphere-blend": 0,
      });
      return;
    }
    map.setSky(
      isDark
        ? {
            "sky-color": "#0f172a",
            "horizon-color": "#1e293b",
            "fog-color": "#1e293b",
            "fog-ground-blend": 0.65,
            "horizon-fog-blend": 0.72,
            "sky-horizon-blend": 0.6,
          }
        : {
            "sky-color": "#bae6fd",
            "horizon-color": "#f8fafc",
            "fog-color": "#f8fafc",
            "fog-ground-blend": 0.55,
            "horizon-fog-blend": 0.85,
            "sky-horizon-blend": 0.65,
          }
    );
  } catch {
    // Gracefully skip if style does not support sky
  }
}

export function lerpBearingDeg(fromDeg: number, toDeg: number, factor: number): number {
  const diff = ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
  return (fromDeg + diff * factor + 360) % 360;
}

export function projectAheadLngLat(
  lng: number,
  lat: number,
  bearingDeg: number,
  aheadMeters: number
): [number, number] {
  const rad = (bearingDeg * Math.PI) / 180;
  return [
    lng + (Math.sin(rad) * aheadMeters) / METERS_PER_DEG_LNG,
    lat + (Math.cos(rad) * aheadMeters) / METERS_PER_DEG_LAT,
  ];
}

