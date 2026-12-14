"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import {
  Box,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  CreditCard,
  Crosshair,
  Flame,
  Gauge,
  Layers,
  Map as MapIcon,
  MapPin,
  Moon,
  Navigation,
  Play,
  Route,
  Sun,
  TrainFront,
  X,
} from "lucide-react";
import {
  buildLineCoordinates,
  buildSegmentCoordinates,
  hasCoreRoadShapes,
  LINE_MAP,
  MODE_META,
  MODE_ORDER,
  STATION_MAP,
  STATIONS,
  TRANSFER_LINKS,
  TRANSIT_LINES,
} from "@/lib/transitData";
import { LocationPoint, RouteOption, TransitMode } from "@/lib/types";
import {
  GtfsNetworkData,
  GtfsRouteItem,
  loadGtfsNetwork,
} from "@/lib/gtfsFeeders";
import { WAYPOINT_BADGES } from "@/lib/routing";
import {
  fetchLiveRoadPath,
  getCachedLiveRoadPath,
  loadCoreRoadShapes,
} from "@/lib/roadShapes";
import {
  buildSimulationTracks,
  computeSimulatedVehicles,
  getPaymentMethodsForMode,
  getVehicleStopTimeline,
  METERS_PER_DEG_LAT,
  METERS_PER_DEG_LNG,
  REAL_FLEET_SPECS,
  SimulatedVehicle,
  vehiclesToGeoJson,
} from "@/lib/vehicleSimulator";
import {
  createWebGL3DFleetLayer,
  Fleet3DLayerController,
} from "@/lib/webgl3dFleet";

export interface SelectedGtfsOverlay {
  route: GtfsRouteItem;
  stops: Array<{ name: string; lat: number; lng: number }>;
}

interface TransitMapProps {
  visibleModes: TransitMode[];
  selectedLineId: string | null;
  selectedGtfsRoute?: SelectedGtfsOverlay | null;
  selectedRoute: RouteOption | null;
  selectedStationId: string | null;
  waypoints: Array<LocationPoint | null>;
  userGps: { lat: number; lng: number } | null;
  mapPickLabel: string | null;
  focusTarget: { lat: number; lng: number; zoom?: number; ts: number } | null;
  onSelectStation: (stationId: string) => void;
  onSelectLine: (lineId: string) => void;
  onPickMapPoint: (lat: number, lng: number) => void;
  onCancelMapPick: () => void;
  onMapCenterChange?: (center: { lat: number; lng: number; zoom: number }) => void;
  onVehicleSelectChange?: (hasVehicle: boolean) => void;
  clearVehicleNonce?: number;
}

type MapTheme = "voyager" | "liberty" | "fiord";

const MAP_STYLES: Record<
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

const QUICK_AREAS: Array<{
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function drawRoundedRect(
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
function registerVehicleSprites(map: maplibregl.Map) {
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

function declutterOverviewBasemap(map: maplibregl.Map) {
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
    }
  }
}

function ensure3DBuildingsLayer(
  map: maplibregl.Map,
  enabled: boolean,
  isDark: boolean
) {
  const layerId = "jabotran-3d-buildings";
  const style = map.getStyle();
  if (!style || !style.sources) return;

  // Hide any built-in style fill-extrusion layer & flat 2D building fills during 3D
  // so 2D stays crisp flat 2D and 3D renders solid opaque buildings with zero bleed-through.
  for (const l of style.layers ?? []) {
    if (l.type === "fill-extrusion" && l.id !== layerId) {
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
            color: isDark ? "#cbd5e1" : "#fff9f0",
            intensity: isDark ? 0.35 : 0.48,
            position: [1.35, 200, 38],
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

  if (map.getLayer(layerId)) {
    map.setLayoutProperty(layerId, "visibility", enabled ? "visible" : "none");
    return;
  }

  if (!enabled) return;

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

  const firstSymbolId = style.layers?.find(
    (l) => l.type === "symbol" && l.layout && "text-field" in l.layout
  )?.id;

  const idBucket6: maplibregl.ExpressionSpecification = [
    "%",
    ["abs", ["floor", ["to-number", ["coalesce", ["id"], 0], 0]]],
    6,
  ];
  const idBucket4: maplibregl.ExpressionSpecification = [
    "%",
    ["abs", ["floor", ["to-number", ["coalesce", ["id"], 0], 0]]],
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

  try {
    map.addLayer(
      {
        id: layerId,
        type: "fill-extrusion",
        source: bldSource,
        "source-layer": bldSourceLayer,
        minzoom: 13.0,
        filter: [">=", ["coalesce", ["get", "layer"], 0], 0],
        paint: {
          "fill-extrusion-color": isDark
            ? [
                "interpolate",
                ["linear"],
                heightExpr,
                0,
                "#1e293b",
                24,
                "#334155",
                70,
                "#475569",
                130,
                "#64748b",
              ]
            : [
                "case",
                ["<", heightExpr, 11],
                [
                  "match",
                  idBucket6,
                  0,
                  "#E68A6E",
                  1,
                  "#F3B085",
                  2,
                  "#F6D5A7",
                  3,
                  "#E89F88",
                  4,
                  "#DCE7F0",
                  5,
                  "#F2C49B",
                  "#F3B085",
                ],
                ["<", heightExpr, 28],
                [
                  "match",
                  idBucket4,
                  0,
                  "#F2DFCA",
                  1,
                  "#E6C2A3",
                  2,
                  "#D5E4EE",
                  3,
                  "#E7E5E4",
                  "#E8D5C1",
                ],
                [
                  "interpolate",
                  ["linear"],
                  heightExpr,
                  28,
                  "#CBD5E1",
                  65,
                  "#A5C8E4",
                  125,
                  "#86B5DC",
                ],
              ],
          "fill-extrusion-height": [
            "interpolate",
            ["linear"],
            ["zoom"],
            13.0,
            0,
            14.0,
            heightExpr,
          ],
          "fill-extrusion-base": [
            "coalesce",
            ["get", "render_min_height"],
            ["get", "min_height"],
            0,
          ],
          "fill-extrusion-vertical-gradient": true,
          "fill-extrusion-opacity": 1,
        },
      },
      firstSymbolId
    );
  } catch {
    // Gracefully skip if style lacks a building source-layer
  }
}

function applySkyAtmosphere(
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

function lerpBearingDeg(fromDeg: number, toDeg: number, factor: number): number {
  const diff = ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
  return (fromDeg + diff * factor + 360) % 360;
}

function projectAheadLngLat(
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

function TransitMap({
  visibleModes,
  selectedLineId,
  selectedGtfsRoute = null,
  selectedRoute,
  selectedStationId,
  waypoints,
  userGps,
  mapPickLabel,
  focusTarget,
  onSelectStation,
  onSelectLine,
  onPickMapPoint,
  onCancelMapPick,
  onMapCenterChange,
  onVehicleSelectChange,
  clearVehicleNonce = 0,
}: TransitMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const htmlMarkersRef = useRef<maplibregl.Marker[]>([]);
  const gpsMarkerRef = useRef<maplibregl.Marker | null>(null);
  const lastFittedRouteIdRef = useRef<string | null>(null);

  const onSelectStationRef = useRef(onSelectStation);
  onSelectStationRef.current = onSelectStation;
  const onSelectLineRef = useRef(onSelectLine);
  onSelectLineRef.current = onSelectLine;
  const onPickMapPointRef = useRef(onPickMapPoint);
  onPickMapPointRef.current = onPickMapPoint;
  const onMapCenterChangeRef = useRef(onMapCenterChange);
  onMapCenterChangeRef.current = onMapCenterChange;
  const onVehicleSelectChangeRef = useRef(onVehicleSelectChange);
  onVehicleSelectChangeRef.current = onVehicleSelectChange;
  const mapPickModeRef = useRef(mapPickLabel);
  mapPickModeRef.current = mapPickLabel;

  const [mapTheme, setMapTheme] = useState<MapTheme>("voyager");
  const mapThemeRef = useRef<MapTheme>("voyager");
  mapThemeRef.current = mapTheme;
  const [mapReady, setMapReady] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [showAllGtfs, setShowAllGtfs] = useState(false);
  const [analysisMode, setAnalysisMode] = useState<"off" | "density" | "walk">(
    "off"
  );
  const [walkScope, setWalkScope] = useState<"rail" | "all">("rail");
  const [gtfsNetData, setGtfsNetData] = useState<GtfsNetworkData | null>(null);
  const [gtfsLoading, setGtfsLoading] = useState(false);
  const [is3D, setIs3D] = useState(false);
  const [currentZoom, setCurrentZoom] = useState<number>(QUICK_AREAS[0].zoom);
  const [showVehicles, setShowVehicles] = useState(false);
  const [simSpeed, setSimSpeed] = useState<1 | 5 | 10>(1);
  const [selectedVehicle, setSelectedVehicle] =
    useState<SimulatedVehicle | null>(null);
  const [mobileVehicleExpanded, setMobileVehicleExpanded] = useState(true);
  const mobileVehicleExpandedRef = useRef(true);
  mobileVehicleExpandedRef.current = mobileVehicleExpanded;
  const [followingVehicleId, setFollowingVehicleId] = useState<string | null>(
    null
  );
  const vehiclesMapRef = useRef<Map<string, SimulatedVehicle>>(new Map());
  const simTimeRef = useRef<number>(0);
  const followingIdRef = useRef<string | null>(null);
  followingIdRef.current = followingVehicleId;
  const followGraceUntilRef = useRef<number>(0);
  const chaseBearingRef = useRef<number | null>(null);
  const selectedVehicleIdRef = useRef<string | null>(null);
  selectedVehicleIdRef.current = selectedVehicle?.id ?? null;
  const is3DRef = useRef<boolean>(false);
  is3DRef.current = is3D;
  const fleet3dRef = useRef<Fleet3DLayerController | null>(null);
  if (!fleet3dRef.current) {
    fleet3dRef.current = createWebGL3DFleetLayer("jabotran-3d-fleet");
  }

  const [roadShapesVersion, setRoadShapesVersion] = useState(() =>
    hasCoreRoadShapes() ? 1 : 0
  );
  const [accessPathsVersion, setAccessPathsVersion] = useState(0);

  // Auto-enable lightweight vehicle simulation on first load (desktop & mobile;
  // adaptive 30 FPS + viewport culling keeps phone battery & CPU light).
  useEffect(() => {
    simTimeRef.current = Date.now();
    setShowVehicles(true);
  }, []);

  // Notify parent when a vehicle card opens/closes so mobile bottom sheet steps aside cleanly
  const hasSelectedVehicle = selectedVehicle !== null;
  useEffect(() => {
    onVehicleSelectChangeRef.current?.(hasSelectedVehicle);
  }, [hasSelectedVehicle]);

  // Dismiss vehicle card when parent switches mobile tab or selects a station
  const lastClearNonceRef = useRef(clearVehicleNonce);
  useEffect(() => {
    if (clearVehicleNonce === lastClearNonceRef.current) return;
    lastClearNonceRef.current = clearVehicleNonce;
    setSelectedVehicle(null);
    setFollowingVehicleId(null);
    chaseBearingRef.current = null;
    mapRef.current?.easeTo({
      padding: { top: 0, bottom: 0, left: 0, right: 0 },
      duration: 240,
    });
  }, [clearVehicleNonce]);

  // Lazy-load 11.3 KB gzipped real-street road shapes for all 31 bus/Mikrotrans corridors
  useEffect(() => {
    if (hasCoreRoadShapes()) return;
    let active = true;
    loadCoreRoadShapes().then((data) => {
      if (active && data) setRoadShapesVersion((v) => v + 1);
    });
    return () => {
      active = false;
    };
  }, []);

  // Lazy-load 241 GTFS official routes & 7,200+ stops ONLY when user toggles 241 Rute or Analisis
  useEffect(() => {
    if (!showAllGtfs && analysisMode === "off") return;
    if (gtfsNetData) return;
    let active = true;
    setGtfsLoading(true);
    loadGtfsNetwork().then((data) => {
      if (!active) return;
      setGtfsLoading(false);
      if (data) setGtfsNetData(data);
    });
    return () => {
      active = false;
    };
  }, [showAllGtfs, analysisMode, gtfsNetData]);

  // Fetch real street geometry asynchronously for custom non-GTFS first/last-mile access legs
  useEffect(() => {
    if (!selectedRoute) return;
    let active = true;
    const accessLegs = selectedRoute.legs.filter(
      (l) =>
        l.type === "access" &&
        l.transportType !== "gtfs_feeder" &&
        (!l.pathCoords || l.pathCoords.length < 3)
    );
    if (accessLegs.length === 0) return;

    Promise.all(
      accessLegs.map((leg) => {
        if (leg.type !== "access") return Promise.resolve(null);
        const profile = leg.transportType === "walk" ? "foot" : "driving";
        if (getCachedLiveRoadPath(leg.fromCoords, leg.toCoords, profile) !== undefined) {
          return Promise.resolve(null);
        }
        return fetchLiveRoadPath(leg.fromCoords, leg.toCoords, profile);
      })
    ).then((results) => {
      if (active && results.some((r) => Array.isArray(r) && r.length >= 2)) {
        setAccessPathsVersion((v) => v + 1);
      }
    });

    return () => {
      active = false;
    };
  }, [selectedRoute]);

  const precomputedLineCoords = useMemo(() => {
    const map: Record<string, [number, number][]> = {};
    for (const line of TRANSIT_LINES) {
      map[line.id] = buildLineCoordinates(line);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roadShapesVersion]);

  const isDark = MAP_STYLES[mapTheme].dark;
  const isDarkRef = useRef<boolean>(false);
  isDarkRef.current = isDark;

  // Network lines GeoJSON split into Rail/BRT (solid) and Mikrotrans/Transjabo
  const networkLines = useMemo(() => {
    const modeSet = new Set(visibleModes);
    const hasHighlight = Boolean(
      selectedRoute || selectedLineId || selectedGtfsRoute
    );

    const solidFeatures: GeoJSON.Feature[] = [];
    const feederFeatures: GeoJSON.Feature[] = [];

    for (const line of TRANSIT_LINES) {
      if (!modeSet.has(line.mode)) continue;
      const coords = precomputedLineCoords[line.id] ?? [];
      if (coords.length < 2) continue;

      const isFocused = selectedLineId === line.id;
      const isRail = MODE_META[line.mode].isRail;
      const baseWidth = isRail ? 3.8 : 2.9;

      const feature: GeoJSON.Feature = {
        type: "Feature",
        properties: {
          id: line.id,
          code: line.code,
          name: line.name,
          mode: line.mode,
          headway: line.headwayMinutes,
          color: line.color,
          offset: hasHighlight && isFocused ? 0 : line.mapOffset ?? 0,
          width: isFocused ? 6.2 : hasHighlight ? 2.1 : baseWidth,
          opacity: isFocused ? 1 : hasHighlight ? 0.18 : 0.85,
        },
        geometry: {
          type: "LineString",
          coordinates: coords,
        },
      };

      if (line.mode === "jaklingko") {
        feederFeatures.push(feature);
      } else {
        solidFeatures.push(feature);
      }
    }

    return {
      solid: { type: "FeatureCollection" as const, features: solidFeatures },
      feeder: { type: "FeatureCollection" as const, features: feederFeatures },
    };
  }, [
    visibleModes,
    selectedLineId,
    selectedGtfsRoute,
    selectedRoute,
    precomputedLineCoords,
  ]);

  // Selected GTFS Official Route Overlay (lazy-loaded Mikrotrans JAK / Non-BRT / etc.)
  const gtfsOverlay = useMemo(() => {
    const lineFeatures: GeoJSON.Feature[] = [];
    const stopFeatures: GeoJSON.Feature[] = [];

    if (selectedGtfsRoute && !selectedRoute) {
      const { route, stops } = selectedGtfsRoute;
      if (route.path.length >= 2) {
        lineFeatures.push({
          type: "Feature",
          properties: {
            code: route.code,
            name: route.name,
            color: route.color,
            isMikro: route.cat === "mikrotrans" ? 1 : 0,
          },
          geometry: {
            type: "LineString",
            coordinates: route.path,
          },
        });
      }
      stops.forEach((st, idx) => {
        stopFeatures.push({
          type: "Feature",
          properties: {
            name: st.name,
            code: route.code,
            color: route.color,
            isEndpoint: idx === 0 || idx === stops.length - 1 ? 1 : 0,
          },
          geometry: {
            type: "Point",
            coordinates: [st.lng, st.lat],
          },
        });
      });
    }

    return {
      line: { type: "FeatureCollection" as const, features: lineFeatures },
      stops: { type: "FeatureCollection" as const, features: stopFeatures },
    };
  }, [selectedGtfsRoute, selectedRoute]);

  // All 241 GTFS Official Non-BRT / Mikrotrans / Royaltrans Routes Overlay (lazy toggle)
  const allGtfsLinesGeoJson = useMemo(() => {
    if (!showAllGtfs || !gtfsNetData || selectedRoute) {
      return {
        type: "FeatureCollection" as const,
        features: [] as GeoJSON.Feature[],
      };
    }
    const features: GeoJSON.Feature[] = [];
    for (const r of gtfsNetData.routes) {
      if (!r.path || r.path.length < 2) continue;
      features.push({
        type: "Feature",
        properties: {
          id: r.id,
          code: r.code,
          name: r.name,
          cat: r.cat,
          color: r.color,
          fareLabel: r.fareLabel,
          hours: r.hours,
        },
        geometry: {
          type: "LineString",
          coordinates: r.path,
        },
      });
    }
    return { type: "FeatureCollection" as const, features };
  }, [showAllGtfs, gtfsNetData, selectedRoute]);

  // Top Transit Hubs ranked by number of serving core corridors (for Analisis legend)
  const topDensityHubs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const line of TRANSIT_LINES) {
      const seen = new Set<string>();
      for (const s of line.stops) {
        if (seen.has(s.stationId)) continue;
        seen.add(s.stationId);
        counts.set(s.stationId, (counts.get(s.stationId) ?? 0) + 1);
      }
    }
    return STATIONS.map((st) => ({
      id: st.id,
      name: st.hubName ?? st.name.replace(/^(Stasiun|Halte TJ)\s+/i, ""),
      lat: st.lat,
      lng: st.lng,
      count: counts.get(st.id) ?? 0,
      modesCount: st.modes.length,
    }))
      .sort((a, b) => b.count - a.count || b.modesCount - a.modesCount)
      .slice(0, 5);
  }, []);

  // Lightweight GPU Heatmap Dataset for Analisis mode (Kepadatan Layanan & Jarak Jalan ke Halte)
  const analysisGeoJson = useMemo(() => {
    if (analysisMode === "off") {
      return {
        type: "FeatureCollection" as const,
        features: [] as GeoJSON.Feature[],
      };
    }

    const features: GeoJSON.Feature[] = [];

    if (analysisMode === "density") {
      const lineCounts = new Map<string, number>();
      for (const line of TRANSIT_LINES) {
        for (const s of line.stops) {
          lineCounts.set(s.stationId, (lineCounts.get(s.stationId) ?? 0) + 1);
        }
      }
      for (const st of STATIONS) {
        const c = lineCounts.get(st.id) ?? 1;
        const w = Math.min(1, (c + (st.isHub ? 2 : 0)) / 9);
        features.push({
          type: "Feature",
          properties: { weight: w },
          geometry: { type: "Point", coordinates: [st.lng, st.lat] },
        });
      }
      if (gtfsNetData) {
        // Sample every 2nd GTFS stop for buttery-smooth GPU density rendering (~3,600 pts)
        for (let i = 0; i < gtfsNetData.stops.length; i += 2) {
          const [, lat, lng] = gtfsNetData.stops[i];
          features.push({
            type: "Feature",
            properties: { weight: 0.14 },
            geometry: { type: "Point", coordinates: [lng, lat] },
          });
        }
      }
    } else {
      // walk mode: proximity to nearest rail station or all transit stops
      for (const st of STATIONS) {
        const isRailStation = st.modes.some((m) => MODE_META[m].isRail);
        if (walkScope === "rail" && !isRailStation) continue;
        features.push({
          type: "Feature",
          properties: { weight: 1 },
          geometry: { type: "Point", coordinates: [st.lng, st.lat] },
        });
      }
      if (walkScope === "all" && gtfsNetData) {
        for (let i = 0; i < gtfsNetData.stops.length; i += 2) {
          const [, lat, lng] = gtfsNetData.stops[i];
          features.push({
            type: "Feature",
            properties: { weight: 0.72 },
            geometry: { type: "Point", coordinates: [lng, lat] },
          });
        }
      }
    }

    return { type: "FeatureCollection" as const, features };
  }, [analysisMode, walkScope, gtfsNetData]);

  const transferLinksGeoJson = useMemo(() => {
    const modeSet = new Set(visibleModes);
    const features = TRANSFER_LINKS.filter((link) => {
      const a = STATION_MAP[link.fromStationId];
      const b = STATION_MAP[link.toStationId];
      if (!a || !b) return false;
      return (
        a.modes.some((m) => modeSet.has(m)) &&
        b.modes.some((m) => modeSet.has(m))
      );
    }).map((link) => {
      const a = STATION_MAP[link.fromStationId];
      const b = STATION_MAP[link.toStationId];
      return {
        type: "Feature" as const,
        properties: { facility: link.facility },
        geometry: {
          type: "LineString" as const,
          coordinates: [
            [a.lng, a.lat],
            [b.lng, b.lat],
          ],
        },
      };
    });

    return { type: "FeatureCollection" as const, features };
  }, [visibleModes]);

  const stationsGeoJson = useMemo(() => {
    const modeSet = new Set(visibleModes);
    const hasHighlight = Boolean(selectedRoute || selectedLineId);

    const focusedLineStations = new Set<string>();
    if (selectedLineId) {
      const line = TRANSIT_LINES.find((l) => l.id === selectedLineId);
      line?.stops.forEach((s) => focusedLineStations.add(s.stationId));
    }

    const features = STATIONS.filter((st) =>
      st.modes.some((m) => modeSet.has(m))
    ).map((st) => {
      const isSelected = st.id === selectedStationId;
      const inFocusedLine = focusedLineStations.has(st.id);
      const primaryColor = MODE_META[st.modes[0]].color;

      const shortLabel = st.name
        .replace(/^Stasiun\s+/i, "")
        .replace(/^Halte TJ\s+/i, "")
        .replace(/^Halte Transjabodetabek\s+/i, "")
        .replace(/^Halte Mikrotrans\s+/i, "")
        .replace(/^MRT\s+/i, "")
        .replace(/^LRTJ\s+/i, "")
        .replace(/^LRT\s+/i, "");

      return {
        type: "Feature" as const,
        properties: {
          id: st.id,
          name: st.name,
          shortLabel,
          area: st.area,
          modesText: st.modes.map((m) => MODE_META[m].shortLabel).join(" / "),
          primaryColor,
          isHub: st.isHub ? 1 : 0,
          isSelected: isSelected ? 1 : 0,
          inFocusedLine: inFocusedLine ? 1 : 0,
          radius: isSelected
            ? 8
            : inFocusedLine
            ? 6
            : st.isHub
            ? 5.6
            : 3.6,
          opacity: isSelected || inFocusedLine ? 1 : hasHighlight ? 0.28 : 1,
        },
        geometry: {
          type: "Point" as const,
          coordinates: [st.lng, st.lat],
        },
      };
    });

    return { type: "FeatureCollection" as const, features };
  }, [visibleModes, selectedLineId, selectedRoute, selectedStationId]);

  // Active Route Overlay (ride + walking transfers + first/last-mile access + A/T/B pins)
  const routeOverlay = useMemo(() => {
    const rideFeatures: GeoJSON.Feature[] = [];
    const walkFeatures: GeoJSON.Feature[] = [];
    const accessFeatures: GeoJSON.Feature[] = [];
    const stopDots: GeoJSON.Feature[] = [];
    const pins: Array<{
      id?: string;
      lng: number;
      lat: number;
      badge: string;
      label: string;
      color: string;
    }> = [];

    if (selectedRoute) {
      const addedPinKeys = new Set<string>();

      selectedRoute.legs.forEach((leg) => {
        if (leg.type === "access") {
          const profile = leg.transportType === "walk" ? "foot" : "driving";
          const liveRoad =
            leg.transportType !== "gtfs_feeder"
              ? getCachedLiveRoadPath(leg.fromCoords, leg.toCoords, profile)
              : null;
          accessFeatures.push({
            type: "Feature",
            properties: {
              stage: leg.stage,
              transportType: leg.transportType,
              color:
                leg.transportType === "gtfs_feeder"
                  ? leg.feederColor ?? "#0F766E"
                  : "#18181b",
            },
            geometry: {
              type: "LineString",
              coordinates:
                leg.pathCoords && leg.pathCoords.length >= 2
                  ? leg.pathCoords
                  : liveRoad && liveRoad.length >= 2
                  ? [leg.fromCoords, ...liveRoad, leg.toCoords]
                  : [leg.fromCoords, leg.toCoords],
            },
          });
        } else if (leg.type === "ride") {
          const isRail = MODE_META[leg.mode].isRail;
          const rideCoords =
            !leg.lineId.startsWith("gtfs-") && roadShapesVersion > 0
              ? buildSegmentCoordinates(leg.lineId, leg.stationIds)
              : leg.coordinates;
          rideFeatures.push({
            type: "Feature",
            properties: {
              color: leg.color,
              code: leg.lineCode,
              isRail: isRail ? 1 : 0,
            },
            geometry: {
              type: "LineString",
              coordinates: rideCoords,
            },
          });

          leg.stationIds.forEach((id, i) => {
            const st = STATION_MAP[id];
            if (!st) return;
            if (i > 0 && i < leg.stationIds.length - 1) {
              stopDots.push({
                type: "Feature",
                properties: {
                  id: st.id,
                  name: st.name,
                  color: leg.color,
                },
                geometry: { type: "Point", coordinates: [st.lng, st.lat] },
              });
            }
          });
        } else if (leg.type === "transfer") {
          const a = STATION_MAP[leg.fromStationId];
          const b = STATION_MAP[leg.toStationId];
          if (a && b && a.id !== b.id) {
            walkFeatures.push({
              type: "Feature",
              properties: { facility: leg.facility },
              geometry: {
                type: "LineString",
                coordinates: [
                  [a.lng, a.lat],
                  [b.lng, b.lat],
                ],
              },
            });
          }
          if (a && !addedPinKeys.has(`T:${a.id}`)) {
            addedPinKeys.add(`T:${a.id}`);
            pins.push({
              id: a.id,
              lng: a.lng,
              lat: a.lat,
              badge: "T",
              label:
                a.hubName ??
                a.name.replace(/^(Stasiun|Halte TJ)\s+/i, ""),
              color: "#D97706",
            });
          }
        }
      });

      const totalWp = waypoints.length;
      waypoints.forEach((pt, idx) => {
        if (!pt) return;
        const badge = WAYPOINT_BADGES[idx] ?? String(idx + 1);
        const color =
          idx === 0
            ? "#15803D"
            : idx === totalWp - 1
            ? "#B91C1C"
            : "#0284C7";
        pins.push({
          id: pt.stationId,
          lng: pt.lng,
          lat: pt.lat,
          badge,
          label: pt.name.replace(
            /^(Stasiun|Halte TJ|Halte Transjabodetabek|Halte Mikrotrans)\s+/i,
            ""
          ),
          color,
        });
      });
    } else {
      // Even without a computed route yet, show custom A / B / C pins if placed
      const totalWp = waypoints.length;
      waypoints.forEach((pt, idx) => {
        if (!pt || pt.kind === "station") return;
        const badge = WAYPOINT_BADGES[idx] ?? String(idx + 1);
        const color =
          idx === 0
            ? "#15803D"
            : idx === totalWp - 1
            ? "#B91C1C"
            : "#0284C7";
        pins.push({
          lng: pt.lng,
          lat: pt.lat,
          badge,
          label: pt.name,
          color,
        });
      });
    }

    return {
      rides: { type: "FeatureCollection" as const, features: rideFeatures },
      walks: { type: "FeatureCollection" as const, features: walkFeatures },
      access: { type: "FeatureCollection" as const, features: accessFeatures },
      stopDots: { type: "FeatureCollection" as const, features: stopDots },
      pins,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRoute, waypoints, roadShapesVersion, accessPathsVersion]);

  const simulationTracks = useMemo(
    () => buildSimulationTracks(precomputedLineCoords),
    [precomputedLineCoords]
  );

  const latestDataRef = useRef({
    networkLines,
    transferLinksGeoJson,
    stationsGeoJson,
    routeOverlay,
    gtfsOverlay,
    allGtfsLinesGeoJson,
    analysisGeoJson,
    analysisMode,
    isDark,
    is3D,
  });
  latestDataRef.current = {
    networkLines,
    transferLinksGeoJson,
    stationsGeoJson,
    routeOverlay,
    gtfsOverlay,
    allGtfsLinesGeoJson,
    analysisGeoJson,
    analysisMode,
    isDark,
    is3D,
  };

  const attachLayers = (map: maplibregl.Map) => {
    const data = latestDataRef.current;
    const themeMeta = MAP_STYLES[mapThemeRef.current];
    const fontBold = [themeMeta.fontBold];
    const fontRegular = [themeMeta.fontRegular];
    const casingColor = data.isDark ? "#0f172a" : "#ffffff";
    const textColor = data.isDark ? "#f4f4f5" : "#18181b";
    const haloColor = data.isDark
      ? "rgba(15,23,42,0.9)"
      : "rgba(255,255,255,0.94)";

    declutterOverviewBasemap(map);
    registerVehicleSprites(map);
    ensure3DBuildingsLayer(map, data.is3D, data.isDark);
    applySkyAtmosphere(map, data.is3D, data.isDark);

    // Lightweight GPU Heatmap Layer (Analisis: Kepadatan Layanan & Jarak Jalan ke Halte)
    if (!map.getSource("jabotran-analysis")) {
      map.addSource("jabotran-analysis", {
        type: "geojson",
        data: data.analysisGeoJson,
      });
      map.addLayer({
        id: "jabotran-analysis-heatmap",
        type: "heatmap",
        source: "jabotran-analysis",
        paint: {
          "heatmap-weight": ["coalesce", ["get", "weight"], 0.5],
          "heatmap-intensity":
            data.analysisMode === "walk"
              ? ["interpolate", ["linear"], ["zoom"], 9.5, 1.1, 14, 1.8]
              : ["interpolate", ["linear"], ["zoom"], 9.5, 0.85, 14, 1.4],
          "heatmap-radius":
            data.analysisMode === "walk"
              ? [
                  "interpolate",
                  ["exponential", 2],
                  ["zoom"],
                  9.5,
                  10,
                  12,
                  26,
                  14,
                  68,
                  16,
                  140,
                ]
              : ["interpolate", ["linear"], ["zoom"], 9.5, 16, 12, 26, 15, 42],
          "heatmap-opacity": 0.72,
          "heatmap-color":
            data.analysisMode === "walk"
              ? [
                  "interpolate",
                  ["linear"],
                  ["heatmap-density"],
                  0,
                  "rgba(254, 240, 138, 0)",
                  0.16,
                  "rgba(253, 224, 71, 0.55)",
                  0.42,
                  "rgba(251, 146, 60, 0.72)",
                  0.68,
                  "rgba(239, 68, 68, 0.84)",
                  0.92,
                  "rgba(185, 28, 28, 0.92)",
                ]
              : [
                  "interpolate",
                  ["linear"],
                  ["heatmap-density"],
                  0,
                  "rgba(254, 249, 195, 0)",
                  0.15,
                  "rgba(254, 240, 138, 0.58)",
                  0.4,
                  "rgba(251, 146, 60, 0.76)",
                  0.7,
                  "rgba(220, 38, 38, 0.88)",
                  1,
                  "rgba(127, 29, 29, 0.95)",
                ],
        },
      });
    }

    // All 241 Official GTFS Non-BRT / Mikrotrans / Royaltrans Overlay (underneath 51 main corridors)
    if (!map.getSource("gtfs-all-lines")) {
      map.addSource("gtfs-all-lines", {
        type: "geojson",
        data: data.allGtfsLinesGeoJson,
      });
      map.addLayer({
        id: "gtfs-all-lines-layer",
        type: "line",
        source: "gtfs-all-lines",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            9.5,
            1.15,
            12.5,
            1.8,
            15,
            2.6,
          ],
          "line-opacity": 0.72,
        },
      });
    }

    if (!map.getSource("transfer-links")) {
      map.addSource("transfer-links", {
        type: "geojson",
        data: data.transferLinksGeoJson,
      });
      map.addLayer({
        id: "transfer-links-layer",
        type: "line",
        source: "transfer-links",
        layout: { "line-cap": "round" },
        paint: {
          "line-color": data.isDark ? "#94a3b8" : "#71717a",
          "line-width": 2.2,
          "line-dasharray": [1.5, 1.8],
          "line-opacity": 0.7,
        },
      });
    }

    if (!map.getSource("network-feeders")) {
      map.addSource("network-feeders", {
        type: "geojson",
        data: data.networkLines.feeder,
      });
      map.addLayer({
        id: "network-feeders-main",
        type: "line",
        source: "network-feeders",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["get", "width"],
          "line-dasharray": [2.2, 1.4],
          "line-opacity": ["get", "opacity"],
        },
      });
    }

    if (!map.getSource("network-lines")) {
      map.addSource("network-lines", {
        type: "geojson",
        data: data.networkLines.solid,
      });
      map.addLayer({
        id: "network-lines-casing",
        type: "line",
        source: "network-lines",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": casingColor,
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            9.5,
            ["+", ["get", "width"], 1.8],
            14,
            ["+", ["get", "width"], 3.4],
          ],
          "line-offset": ["get", "offset"],
          "line-opacity": ["*", ["get", "opacity"], 0.9],
        },
      });
      map.addLayer({
        id: "network-lines-main",
        type: "line",
        source: "network-lines",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            9.5,
            ["*", ["get", "width"], 0.85],
            14,
            ["*", ["get", "width"], 1.25],
          ],
          "line-offset": ["get", "offset"],
          "line-opacity": ["get", "opacity"],
        },
      });
      // Inline corridor code badges along transit lines (like KRL C, MRT M, TJ 1)
      map.addLayer({
        id: "network-lines-badges",
        type: "symbol",
        source: "network-lines",
        minzoom: 11.4,
        layout: {
          "symbol-placement": "line",
          "symbol-spacing": 560,
          "text-field": ["get", "code"],
          "text-font": fontBold,
          "text-size": 10,
          "text-rotation-alignment": "viewport",
          "text-pitch-alignment": "viewport",
          "text-padding": 6,
          "text-optional": true,
        },
        paint: {
          "text-color": "#ffffff",
          "text-halo-color": ["get", "color"],
          "text-halo-width": 2.4,
          "text-opacity": ["get", "opacity"],
        },
      });
    }

    if (!map.getSource("stations")) {
      map.addSource("stations", {
        type: "geojson",
        data: data.stationsGeoJson,
      });
      map.addLayer({
        id: "stations-circle",
        type: "circle",
        source: "stations",
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            9.5,
            ["*", ["get", "radius"], 0.72],
            13.5,
            ["*", ["get", "radius"], 1.15],
          ],
          "circle-color": [
            "case",
            ["==", ["get", "isSelected"], 1],
            "#18181b",
            "#ffffff",
          ],
          "circle-stroke-width": [
            "case",
            ["==", ["get", "isSelected"], 1],
            3,
            ["==", ["get", "isHub"], 1],
            2.6,
            1.8,
          ],
          "circle-stroke-color": [
            "case",
            ["==", ["get", "isSelected"], 1],
            "#ffffff",
            ["==", ["get", "isHub"], 1],
            "#18181b",
            ["get", "primaryColor"],
          ],
          "circle-opacity": ["get", "opacity"],
          "circle-stroke-opacity": ["get", "opacity"],
        },
      });

      map.addLayer({
        id: "stations-hub-labels",
        type: "symbol",
        source: "stations",
        minzoom: 11.2,
        filter: [
          "any",
          ["==", ["get", "isHub"], 1],
          ["==", ["get", "inFocusedLine"], 1],
        ],
        layout: {
          "text-field": ["get", "shortLabel"],
          "text-font": fontBold,
          "text-size": ["interpolate", ["linear"], ["zoom"], 11.2, 10.5, 14, 12],
          "text-offset": [0, 1.15],
          "text-anchor": "top",
          "text-max-width": 10,
          "text-optional": true,
        },
        paint: {
          "text-color": textColor,
          "text-halo-color": haloColor,
          "text-halo-width": 1.8,
          "text-opacity": ["get", "opacity"],
        },
      });

      map.addLayer({
        id: "stations-regular-labels",
        type: "symbol",
        source: "stations",
        minzoom: 12.8,
        filter: ["==", ["get", "isHub"], 0],
        layout: {
          "text-field": ["get", "shortLabel"],
          "text-font": fontRegular,
          "text-size": 10.5,
          "text-offset": [0, 1.05],
          "text-anchor": "top",
          "text-max-width": 9,
          "text-optional": true,
        },
        paint: {
          "text-color": data.isDark ? "#d4d4d8" : "#3f3f46",
          "text-halo-color": haloColor,
          "text-halo-width": 1.5,
          "text-opacity": ["get", "opacity"],
        },
      });
    }

    // Active First-Mile & Last-Mile Access Lines (from off-network GPS/address to nearest station)
    if (!map.getSource("route-access")) {
      map.addSource("route-access", {
        type: "geojson",
        data: data.routeOverlay.access,
      });
      map.addLayer({
        id: "route-access-casing",
        type: "line",
        source: "route-access",
        layout: { "line-cap": "round" },
        paint: {
          "line-color": "#ffffff",
          "line-width": 7.5,
          "line-opacity": 0.92,
        },
      });
      map.addLayer({
        id: "route-access-layer",
        type: "line",
        source: "route-access",
        layout: { "line-cap": "round" },
        paint: {
          "line-color": ["coalesce", ["get", "color"], "#18181b"],
          "line-width": 4.2,
          "line-dasharray": [1.8, 1.4],
        },
      });
    }

    // Selected GTFS Official Route (Mikrotrans JAK / Non-BRT / Royaltrans / Wisata)
    if (!map.getSource("gtfs-selected-line")) {
      map.addSource("gtfs-selected-line", {
        type: "geojson",
        data: data.gtfsOverlay.line,
      });
      map.addLayer({
        id: "gtfs-selected-casing",
        type: "line",
        source: "gtfs-selected-line",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#ffffff",
          "line-width": 8.5,
          "line-opacity": 0.94,
        },
      });
      map.addLayer({
        id: "gtfs-selected-main",
        type: "line",
        source: "gtfs-selected-line",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": 5,
          "line-opacity": 1,
        },
      });
    }

    if (!map.getSource("gtfs-selected-stops")) {
      map.addSource("gtfs-selected-stops", {
        type: "geojson",
        data: data.gtfsOverlay.stops,
      });
      map.addLayer({
        id: "gtfs-selected-stops-layer",
        type: "circle",
        source: "gtfs-selected-stops",
        paint: {
          "circle-radius": [
            "case",
            ["==", ["get", "isEndpoint"], 1],
            7,
            3.8,
          ],
          "circle-color": [
            "case",
            ["==", ["get", "isEndpoint"], 1],
            ["get", "color"],
            "#ffffff",
          ],
          "circle-stroke-color": [
            "case",
            ["==", ["get", "isEndpoint"], 1],
            "#ffffff",
            ["get", "color"],
          ],
          "circle-stroke-width": 2,
        },
      });
    }

    // Active Transit Ride Lines
    if (!map.getSource("route-rides")) {
      map.addSource("route-rides", {
        type: "geojson",
        data: data.routeOverlay.rides,
      });
      map.addLayer({
        id: "route-rides-shadow",
        type: "line",
        source: "route-rides",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "rgba(24,24,27,0.22)",
          "line-width": 12.5,
          "line-blur": 3,
        },
      });
      map.addLayer({
        id: "route-rides-casing",
        type: "line",
        source: "route-rides",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#ffffff",
          "line-width": 9.5,
          "line-opacity": 0.96,
        },
      });
      map.addLayer({
        id: "route-rides-main",
        type: "line",
        source: "route-rides",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": ["get", "color"],
          "line-width": 5.8,
          "line-opacity": 1,
        },
      });
      map.addLayer({
        id: "route-rides-center-ticks",
        type: "line",
        source: "route-rides",
        filter: ["==", ["get", "isRail"], 1],
        layout: { "line-join": "round", "line-cap": "butt" },
        paint: {
          "line-color": "rgba(255,255,255,0.42)",
          "line-width": 1.4,
          "line-dasharray": [2.2, 2.8],
        },
      });
    }

    // Active Route Walking Transfers
    if (!map.getSource("route-walks")) {
      map.addSource("route-walks", {
        type: "geojson",
        data: data.routeOverlay.walks,
      });
      map.addLayer({
        id: "route-walks-casing",
        type: "line",
        source: "route-walks",
        layout: { "line-cap": "round" },
        paint: {
          "line-color": "#ffffff",
          "line-width": 7,
          "line-opacity": 0.9,
        },
      });
      map.addLayer({
        id: "route-walks-layer",
        type: "line",
        source: "route-walks",
        layout: { "line-cap": "round" },
        paint: {
          "line-color": "#D97706",
          "line-width": 4.2,
          "line-dasharray": [1.2, 1.6],
        },
      });
    }

    // Intermediate Stops along Active Route
    if (!map.getSource("route-stop-dots")) {
      map.addSource("route-stop-dots", {
        type: "geojson",
        data: data.routeOverlay.stopDots,
      });
      map.addLayer({
        id: "route-stop-dots-layer",
        type: "circle",
        source: "route-stop-dots",
        paint: {
          "circle-radius": 4.2,
          "circle-color": "#ffffff",
          "circle-stroke-color": ["get", "color"],
          "circle-stroke-width": 2.2,
        },
      });
    }

    // Suppress built-in style 3D buildings when in 2D mode; add colorful 3D buildings when 3D is active
    ensure3DBuildingsLayer(map, is3DRef.current, isDarkRef.current);

    // Pure WebGL Procedural Low-Poly 3D Fleet & Elevated Viaducts (active in 3D mode at zoom >= 13.8)
    if (fleet3dRef.current && !map.getLayer("jabotran-3d-fleet")) {
      fleet3dRef.current.rebuildViaducts(simulationTracks);
      map.addLayer(fleet3dRef.current.layer);
    }

    // Schedule-Simulated Animated Fleet Layer:
    // - 2D mode: large, crisp, always-visible 2D sprites across ALL zooms (never shrink, easy to tap!)
    // - 3D mode: 2D sprites below zoom 13.8, seamless WebGL 3D low-poly models at zoom >= 13.8
    if (!map.getSource("sim-vehicles")) {
      map.addSource("sim-vehicles", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "sim-vehicles-layer",
        type: "symbol",
        source: "sim-vehicles",
        layout: {
          "icon-image": ["get", "iconName"],
          "icon-rotate": ["get", "bearing"],
          "icon-rotation-alignment": "map",
          "icon-pitch-alignment": "map",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "icon-size": [
            "interpolate",
            ["linear"],
            ["zoom"],
            9.5,
            0.46,
            11.2,
            0.72,
            12.5,
            0.94,
            15,
            1.12,
            18,
            1.22,
          ],
        },
        paint: {
          "icon-opacity": is3DRef.current
            ? ["step", ["zoom"], 1, 13.8, 0]
            : 1,
        },
      });
      map.addLayer({
        id: "sim-vehicles-hit",
        type: "circle",
        source: "sim-vehicles",
        paint: {
          "circle-radius": 28,
          "circle-opacity": 0,
        },
      });
      map.addLayer({
        id: "sim-vehicles-labels",
        type: "symbol",
        source: "sim-vehicles",
        minzoom: 11.8,
        layout: {
          "text-field": ["get", "lineCode"],
          "text-font": fontBold,
          "text-size": 10,
          "text-offset": [0, -1.55],
          "text-anchor": "bottom",
          "text-optional": true,
        },
        paint: {
          "text-color": "#ffffff",
          "text-halo-color": ["get", "color"],
          "text-halo-width": 2.5,
        },
      });
    }
  };

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLES.voyager.url,
      center: QUICK_AREAS[0].center,
      zoom: QUICK_AREAS[0].zoom,
      maxPitch: 74,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "bottom-right"
    );
    map.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      "bottom-left"
    );

    const popup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 12,
    });
    popupRef.current = popup;
    mapRef.current = map;

    map.on("load", () => {
      attachLayers(map);
      setMapReady(true);
    });

    // Global map click: if in Pick Mode, capture any arbitrary lat/lng
    map.on("click", (e) => {
      if (mapPickModeRef.current) {
        onPickMapPointRef.current(e.lngLat.lat, e.lngLat.lng);
      }
    });

    const handleStationClick = (
      e: maplibregl.MapMouseEvent & {
        features?: maplibregl.MapGeoJSONFeature[];
      }
    ) => {
      if (mapPickModeRef.current) return;
      const id = e.features?.[0]?.properties?.id;
      if (typeof id === "string") {
        onSelectStationRef.current(id);
      }
    };

    const handleLineClick = (
      e: maplibregl.MapMouseEvent & {
        features?: maplibregl.MapGeoJSONFeature[];
      }
    ) => {
      if (mapPickModeRef.current) return;
      const stationHits = map.queryRenderedFeatures(e.point, {
        layers: ["stations-circle", "route-stop-dots-layer"].filter((l) =>
          Boolean(map.getLayer(l))
        ),
      });
      if (stationHits.length > 0) return;
      const lineId = e.features?.[0]?.properties?.id;
      if (typeof lineId === "string") {
        onSelectLineRef.current(lineId);
      }
    };

    const handleStationHover = (
      e: maplibregl.MapMouseEvent & {
        features?: maplibregl.MapGeoJSONFeature[];
      }
    ) => {
      if (mapPickModeRef.current) return;
      map.getCanvas().style.cursor = "pointer";
      const f = e.features?.[0];
      if (!f || f.geometry.type !== "Point") return;
      const coords = f.geometry.coordinates as [number, number];
      const name = escapeHtml(String(f.properties?.name ?? ""));
      const area = escapeHtml(String(f.properties?.area ?? ""));
      const modesText = escapeHtml(String(f.properties?.modesText ?? ""));
      const isHub = Number(f.properties?.isHub) === 1;

      popup
        .setLngLat(coords)
        .setHTML(
          `<div style="padding:8px 11px;">
            <div style="font-size:12px;font-weight:700;color:#18181b;display:flex;align-items:center;gap:6px;">
              ${name}
              ${
                isHub
                  ? '<span style="font-size:9px;background:#18181b;color:#ffffff;padding:1px 5px;border-radius:4px;font-weight:700;">HUB</span>'
                  : ""
              }
            </div>
            <div style="font-size:10.5px;color:#52525b;margin-top:2px;">${modesText} | ${area}</div>
          </div>`
        )
        .addTo(map);
    };

    const handleLineHover = (
      e: maplibregl.MapMouseEvent & {
        features?: maplibregl.MapGeoJSONFeature[];
      }
    ) => {
      if (mapPickModeRef.current) return;
      const stationHits = map.queryRenderedFeatures(e.point, {
        layers: ["stations-circle"].filter((l) => Boolean(map.getLayer(l))),
      });
      if (stationHits.length > 0) return;

      map.getCanvas().style.cursor = "pointer";
      const f = e.features?.[0];
      if (!f) return;
      const code = escapeHtml(String(f.properties?.code ?? ""));
      const name = escapeHtml(String(f.properties?.name ?? ""));
      const rawColor = String(f.properties?.color ?? "#18181b");
      const color = /^#[0-9a-fA-F]{3,8}$/.test(rawColor) ? rawColor : "#18181b";
      const headway = escapeHtml(String(f.properties?.headway ?? ""));

      popup
        .setLngLat(e.lngLat)
        .setHTML(
          `<div style="padding:8px 11px;">
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="font-size:10px;font-weight:800;background:${color};color:#fff;padding:1.5px 6px;border-radius:4px;">${code}</span>
              <span style="font-size:11.5px;font-weight:700;color:#18181b;">${name}</span>
            </div>
            <div style="font-size:10.5px;color:#52525b;margin-top:3px;">Interval ±${headway} mnt | Klik untuk lihat stasiun</div>
          </div>`
        )
        .addTo(map);
    };

    const handleLeave = () => {
      map.getCanvas().style.cursor = mapPickModeRef.current ? "crosshair" : "";
      popup.remove();
    };

    map.on("click", "stations-circle", handleStationClick);
    map.on("click", "route-stop-dots-layer", handleStationClick);
    map.on("click", "network-lines-main", handleLineClick);
    map.on("click", "network-feeders-main", handleLineClick);

    map.on("mouseenter", "stations-circle", handleStationHover);
    map.on("mouseleave", "stations-circle", handleLeave);
    map.on("mouseenter", "route-stop-dots-layer", handleStationHover);
    map.on("mouseleave", "route-stop-dots-layer", handleLeave);

    map.on("mouseenter", "gtfs-selected-stops-layer", (e) => {
      if (mapPickModeRef.current) return;
      map.getCanvas().style.cursor = "pointer";
      const f = e.features?.[0];
      if (!f || f.geometry.type !== "Point") return;
      const coords = f.geometry.coordinates as [number, number];
      const name = escapeHtml(String(f.properties?.name ?? ""));
      const code = escapeHtml(String(f.properties?.code ?? ""));
      popup
        .setLngLat(coords)
        .setHTML(
          `<div style="padding:7px 10px;">
            <div style="font-size:11.5px;font-weight:700;color:#18181b;">${name}</div>
            <div style="font-size:10px;color:#52525b;margin-top:2px;">Halte / Plang ${code} (GTFS Resmi)</div>
          </div>`
        )
        .addTo(map);
    });
    map.on("mouseleave", "gtfs-selected-stops-layer", handleLeave);

    map.on("mousemove", "network-lines-main", handleLineHover);
    map.on("mouseleave", "network-lines-main", handleLeave);
    map.on("mousemove", "network-feeders-main", handleLineHover);
    map.on("mouseleave", "network-feeders-main", handleLeave);

    map.on("mousemove", "gtfs-all-lines-layer", (e) => {
      if (mapPickModeRef.current) return;
      const topHits = map.queryRenderedFeatures(e.point, {
        layers: [
          "stations-circle",
          "network-lines-main",
          "network-feeders-main",
        ].filter((l) => Boolean(map.getLayer(l))),
      });
      if (topHits.length > 0) return;

      map.getCanvas().style.cursor = "pointer";
      const f = e.features?.[0];
      if (!f) return;
      const code = escapeHtml(String(f.properties?.code ?? ""));
      const name = escapeHtml(String(f.properties?.name ?? ""));
      const rawColor = String(f.properties?.color ?? "#0F766E");
      const color = /^#[0-9a-fA-F]{3,8}$/.test(rawColor) ? rawColor : "#0F766E";
      const fareLabel = escapeHtml(String(f.properties?.fareLabel ?? ""));
      const hours = escapeHtml(String(f.properties?.hours ?? ""));

      popup
        .setLngLat(e.lngLat)
        .setHTML(
          `<div style="padding:8px 11px;max-width:250px;">
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="font-size:10px;font-weight:800;background:${color};color:#fff;padding:1.5px 6px;border-radius:4px;white-space:nowrap;">${code}</span>
              <span style="font-size:11.5px;font-weight:700;color:#18181b;">${name}</span>
            </div>
            <div style="font-size:10px;color:#52525b;margin-top:3px;">${fareLabel}${hours ? ` · ${hours} WIB` : ""} · GTFS Resmi</div>
          </div>`
        )
        .addTo(map);
    });
    map.on("mouseleave", "gtfs-all-lines-layer", handleLeave);

    // Click & hover on simulated animated trains/buses (both 2D icons, labels & 3D multi-car models)
    const handleVehicleClick = (
      e: maplibregl.MapMouseEvent & {
        features?: maplibregl.MapGeoJSONFeature[];
      }
    ) => {
      if (mapPickModeRef.current) return;
      const props = e.features?.[0]?.properties;
      const vid = props?.vid ?? props?.id;
      if (typeof vid === "string") {
        const found = vehiclesMapRef.current.get(vid);
        if (found) {
          setSelectedVehicle(found);
          setMobileVehicleExpanded(true);
        }
      }
    };
    const handleVehicleEnter = () => {
      if (!mapPickModeRef.current) map.getCanvas().style.cursor = "pointer";
    };

    map.on("click", "sim-vehicles-layer", handleVehicleClick);
    map.on("click", "sim-vehicles-hit", handleVehicleClick);
    map.on("click", "sim-vehicles-labels", handleVehicleClick);
    map.on("mouseenter", "sim-vehicles-layer", handleVehicleEnter);
    map.on("mouseleave", "sim-vehicles-layer", handleLeave);
    map.on("mouseenter", "sim-vehicles-hit", handleVehicleEnter);
    map.on("mouseleave", "sim-vehicles-hit", handleLeave);
    map.on("mouseenter", "sim-vehicles-labels", handleVehicleEnter);
    map.on("mouseleave", "sim-vehicles-labels", handleLeave);

    // Stop auto-follow if user drags the map manually
    map.on("dragstart", () => {
      if (followingIdRef.current) {
        setFollowingVehicleId(null);
        chaseBearingRef.current = null;
        map.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 250 });
      }
    });

    // Track zoom level & debounced center for Nearby Stops explorer
    let centerTimer: ReturnType<typeof setTimeout> | null = null;
    const emitCamera = () => {
      const z = Math.round(map.getZoom() * 10) / 10;
      setCurrentZoom(z);
      if (centerTimer) clearTimeout(centerTimer);
      centerTimer = setTimeout(() => {
        const c = map.getCenter();
        onMapCenterChangeRef.current?.({ lat: c.lat, lng: c.lng, zoom: z });
      }, 300);
    };
    map.on("moveend", emitCamera);
    map.on("zoom", () => {
      setCurrentZoom(Math.round(map.getZoom() * 10) / 10);
    });

    return () => {
      if (centerTimer) clearTimeout(centerTimer);
      htmlMarkersRef.current.forEach((m) => m.remove());
      htmlMarkersRef.current = [];
      gpsMarkerRef.current?.remove();
      popup.remove();
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update cursor when entering/leaving mapPickMode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = mapPickLabel ? "crosshair" : "";
    if (mapPickLabel) popupRef.current?.remove();
  }, [mapPickLabel]);

  // Style switching
  const isFirstThemeRender = useRef(true);
  useEffect(() => {
    if (isFirstThemeRender.current) {
      isFirstThemeRender.current = false;
      return;
    }
    const map = mapRef.current;
    if (!map) return;
    setMapReady(false);
    map.setStyle(MAP_STYLES[mapTheme].url);
    map.once("style.load", () => {
      attachLayers(map);
      setMapReady(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapTheme]);

  // Sync GeoJSON sources
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const setData = (id: string, data: GeoJSON.FeatureCollection) => {
      const src = map.getSource(id) as maplibregl.GeoJSONSource | undefined;
      if (src) src.setData(data);
    };

    setData("network-lines", networkLines.solid);
    setData("network-feeders", networkLines.feeder);
    setData("transfer-links", transferLinksGeoJson);
    setData("stations", stationsGeoJson);
    setData("route-access", routeOverlay.access);
    setData("route-rides", routeOverlay.rides);
    setData("route-walks", routeOverlay.walks);
    setData("route-stop-dots", routeOverlay.stopDots);
    setData("gtfs-selected-line", gtfsOverlay.line);
    setData("gtfs-selected-stops", gtfsOverlay.stops);
    setData("gtfs-all-lines", allGtfsLinesGeoJson);
    setData("jabotran-analysis", analysisGeoJson);

    if (map.getLayer("jabotran-analysis-heatmap")) {
      map.setPaintProperty(
        "jabotran-analysis-heatmap",
        "heatmap-intensity",
        analysisMode === "walk"
          ? ["interpolate", ["linear"], ["zoom"], 9.5, 1.1, 14, 1.8]
          : ["interpolate", ["linear"], ["zoom"], 9.5, 0.85, 14, 1.4]
      );
      map.setPaintProperty(
        "jabotran-analysis-heatmap",
        "heatmap-radius",
        analysisMode === "walk"
          ? [
              "interpolate",
              ["exponential", 2],
              ["zoom"],
              9.5,
              10,
              12,
              26,
              14,
              68,
              16,
              140,
            ]
          : ["interpolate", ["linear"], ["zoom"], 9.5, 16, 12, 26, 15, 42]
      );
      map.setPaintProperty(
        "jabotran-analysis-heatmap",
        "heatmap-color",
        analysisMode === "walk"
          ? [
              "interpolate",
              ["linear"],
              ["heatmap-density"],
              0,
              "rgba(254, 240, 138, 0)",
              0.16,
              "rgba(253, 224, 71, 0.55)",
              0.42,
              "rgba(251, 146, 60, 0.72)",
              0.68,
              "rgba(239, 68, 68, 0.84)",
              0.92,
              "rgba(185, 28, 28, 0.92)",
            ]
          : [
              "interpolate",
              ["linear"],
              ["heatmap-density"],
              0,
              "rgba(254, 249, 195, 0)",
              0.15,
              "rgba(254, 240, 138, 0.58)",
              0.4,
              "rgba(251, 146, 60, 0.76)",
              0.7,
              "rgba(220, 38, 38, 0.88)",
              1,
              "rgba(127, 29, 29, 0.95)",
            ]
      );
    }
  }, [
    mapReady,
    networkLines,
    transferLinksGeoJson,
    stationsGeoJson,
    routeOverlay,
    gtfsOverlay,
    allGtfsLinesGeoJson,
    analysisGeoJson,
    analysisMode,
  ]);

  // Render A / T / B pin badges
  useEffect(() => {
    htmlMarkersRef.current.forEach((m) => m.remove());
    htmlMarkersRef.current = [];

    const map = mapRef.current;
    if (!map || !mapReady || routeOverlay.pins.length === 0) return;

    routeOverlay.pins.forEach((pin) => {
      const el = document.createElement("div");
      el.className = "route-pin-badge";

      const dot = document.createElement("span");
      dot.className = "route-pin-dot";
      dot.style.backgroundColor = pin.color;
      dot.textContent = pin.badge;

      const labelSpan = document.createElement("span");
      labelSpan.textContent = pin.label;

      el.appendChild(dot);
      el.appendChild(labelSpan);

      if (pin.id) {
        el.addEventListener("click", (ev) => {
          ev.stopPropagation();
          onSelectStationRef.current(pin.id!);
        });
      }

      const marker = new maplibregl.Marker({
        element: el,
        anchor: "bottom",
        offset: [0, -8],
      })
        .setLngLat([pin.lng, pin.lat])
        .addTo(map);

      htmlMarkersRef.current.push(marker);
    });

    return () => {
      htmlMarkersRef.current.forEach((m) => m.remove());
      htmlMarkersRef.current = [];
    };
  }, [mapReady, routeOverlay.pins]);

  // Render user GPS location marker
  useEffect(() => {
    gpsMarkerRef.current?.remove();
    gpsMarkerRef.current = null;
    const map = mapRef.current;
    if (!map || !mapReady || !userGps) return;

    const el = document.createElement("div");
    el.style.width = "16px";
    el.style.height = "16px";
    el.style.borderRadius = "9999px";
    el.style.background = "#0284C7";
    el.style.border = "3px solid #ffffff";
    el.style.boxShadow = "0 0 0 6px rgba(2, 132, 199, 0.25)";

    gpsMarkerRef.current = new maplibregl.Marker({ element: el })
      .setLngLat([userGps.lng, userGps.lat])
      .addTo(map);

    return () => {
      gpsMarkerRef.current?.remove();
      gpsMarkerRef.current = null;
    };
  }, [mapReady, userGps]);

  // Fit bounds when route changes (keyed by route ID so 60s clock ticks don't jerk camera)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedRoute) {
      if (!selectedRoute) lastFittedRouteIdRef.current = null;
      return;
    }
    if (lastFittedRouteIdRef.current === selectedRoute.id) return;
    lastFittedRouteIdRef.current = selectedRoute.id;

    const bounds = new maplibregl.LngLatBounds();
    let count = 0;
    selectedRoute.legs.forEach((leg) => {
      if (leg.type === "ride") {
        leg.coordinates.forEach(([lng, lat]) => {
          bounds.extend([lng, lat]);
          count++;
        });
      } else if (leg.type === "access") {
        bounds.extend(leg.fromCoords);
        bounds.extend(leg.toCoords);
        count += 2;
      }
    });

    if (count >= 2) {
      map.fitBounds(bounds, {
        padding: { top: 115, bottom: 110, left: 60, right: 60 },
        maxZoom: 13.8,
        duration: 650,
      });
    }
  }, [selectedRoute, mapReady]);

  // Fit bounds when transit line is selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedLineId || selectedRoute) return;
    const line = TRANSIT_LINES.find((l) => l.id === selectedLineId);
    if (!line) return;

    const bounds = new maplibregl.LngLatBounds();
    (precomputedLineCoords[line.id] ?? []).forEach(([lng, lat]) =>
      bounds.extend([lng, lat])
    );
    map.fitBounds(bounds, {
      padding: { top: 105, bottom: 105, left: 60, right: 60 },
      maxZoom: 13.2,
      duration: 650,
    });
  }, [selectedLineId, selectedRoute, mapReady, precomputedLineCoords]);

  // Fit bounds when a GTFS official route is focused
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !selectedGtfsRoute || selectedRoute) return;
    if (selectedGtfsRoute.route.path.length < 2) return;

    const bounds = new maplibregl.LngLatBounds();
    selectedGtfsRoute.route.path.forEach(([lng, lat]) =>
      bounds.extend([lng, lat])
    );
    map.fitBounds(bounds, {
      padding: { top: 105, bottom: 105, left: 60, right: 60 },
      maxZoom: 14.0,
      duration: 650,
    });
  }, [selectedGtfsRoute, selectedRoute, mapReady]);

  // Fly to focus target
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !focusTarget) return;
    map.flyTo({
      center: [focusTarget.lng, focusTarget.lat],
      zoom: focusTarget.zoom ?? 14.2,
      duration: 600,
    });
  }, [focusTarget, mapReady]);

  // Toggle native 3D buildings, elevated viaducts, sky fog & perspective pitch
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    ensure3DBuildingsLayer(map, is3D, isDark);
    applySkyAtmosphere(map, is3D, isDark);
    if (map.getLayer("sim-vehicles-layer")) {
      map.setPaintProperty(
        "sim-vehicles-layer",
        "icon-opacity",
        is3D ? ["step", ["zoom"], 1, 13.8, 0] : 1
      );
    }
    fleet3dRef.current?.setState(
      simulationTracks,
      Array.from(vehiclesMapRef.current.values()),
      showVehicles && is3D,
      is3D,
      isDark
    );
    map.triggerRepaint();
    if (is3D) {
      if (followingIdRef.current) return;
      map.easeTo({
        pitch: 58,
        bearing: map.getBearing() === 0 ? -16 : map.getBearing(),
        zoom: Math.max(map.getZoom(), 14.8),
        duration: 750,
      });
    } else {
      map.easeTo({
        pitch: 0,
        bearing: 0,
        duration: 550,
      });
    }
  }, [is3D, mapReady, isDark, showVehicles, simulationTracks]);

  // Silky 60 FPS requestAnimationFrame vehicle animation loop (pure WebGL 3D low-poly + auto-pause)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const src2d = map.getSource("sim-vehicles") as
      | maplibregl.GeoJSONSource
      | undefined;
    if (!src2d) return;

    const emptyCollection: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [],
    };

    if (!showVehicles) {
      src2d.setData(emptyCollection);
      fleet3dRef.current?.setState(
        simulationTracks,
        [],
        false,
        is3DRef.current,
        isDarkRef.current
      );
      map.triggerRepaint();
      vehiclesMapRef.current.clear();
      setSelectedVehicle(null);
      setFollowingVehicleId(null);
      chaseBearingRef.current = null;
      return;
    }

    if (simTimeRef.current === 0) {
      simTimeRef.current = Date.now();
    }

    let rafId = 0;
    let active = true;
    let lastRealTick = performance.now();
    let lastPaintAt = 0;
    let lastReactSync = 0;

    const animateFrame = (nowPerf: number) => {
      if (!active) return;

      if (typeof document !== "undefined" && document.hidden) {
        lastRealTick = nowPerf;
        rafId = requestAnimationFrame(animateFrame);
        return;
      }

      // Adaptive smooth frame pacing: 30 FPS at 1× normal browsing (cuts CPU/battery ~50%),
      // full 60 FPS whenever following a vehicle or running at 5×/10× speed.
      const folId = followingIdRef.current;
      const minFrameGapMs = simSpeed === 1 && !folId ? 32 : 0;
      if (minFrameGapMs > 0 && nowPerf - lastPaintAt < minFrameGapMs) {
        rafId = requestAnimationFrame(animateFrame);
        return;
      }
      lastPaintAt = nowPerf;

      const dtMs = Math.min(100, Math.max(0, nowPerf - lastRealTick));
      lastRealTick = nowPerf;
      simTimeRef.current += dtMs * simSpeed;

      const vehicles = computeSimulatedVehicles(
        simulationTracks,
        visibleModes,
        simTimeRef.current
      );

      // Reuse Map in-place to avoid per-frame GC allocations
      const mapLookup = vehiclesMapRef.current;
      mapLookup.clear();
      for (let i = 0; i < vehicles.length; i++) {
        mapLookup.set(vehicles[i].id, vehicles[i]);
      }

      const zoom = map.getZoom();
      const vpBounds =
        zoom >= 12.2
          ? (() => {
              const b = map.getBounds();
              return {
                west: b.getWest(),
                south: b.getSouth(),
                east: b.getEast(),
                north: b.getNorth(),
              };
            })()
          : null;

      const live2d = map.getSource("sim-vehicles") as
        | maplibregl.GeoJSONSource
        | undefined;
      if (live2d) {
        live2d.setData(vehiclesToGeoJson(vehicles, vpBounds));
      }

      fleet3dRef.current?.setState(
        simulationTracks,
        vehicles,
        is3DRef.current,
        is3DRef.current,
        isDarkRef.current
      );
      if (is3DRef.current && zoom >= 13.8) {
        map.triggerRepaint();
      }

      // Throttle React info-card updates to ~2 Hz so smooth WebGL never triggers React re-render overhead
      const selId = selectedVehicleIdRef.current;
      if (selId && nowPerf - lastReactSync >= 450) {
        lastReactSync = nowPerf;
        const updatedSel = mapLookup.get(selId);
        if (updatedSel) {
          setSelectedVehicle(updatedSel);
        }
      }

      // Cinematic third-person Chase Camera follow (locks behind & rotates smoothly with heading!)
      if (folId && nowPerf >= followGraceUntilRef.current) {
        const target = mapLookup.get(folId);
        if (target) {
          chaseBearingRef.current = lerpBearingDeg(
            chaseBearingRef.current ?? target.bearing,
            target.bearing,
            0.09
          );
          const aheadCenter = projectAheadLngLat(
            target.lng,
            target.lat,
            chaseBearingRef.current,
            target.isRail ? 34 : 20
          );
          const mapW = map.getCanvas().clientWidth;
          const isWide = typeof window !== "undefined" && window.innerWidth >= 768;
          const panelW = typeof window !== "undefined" && window.innerWidth >= 1280 ? 304 : 262;
          const chasePadding = isWide
            ? { top: 45, bottom: 25, left: 0, right: Math.min(panelW + 16, Math.floor(mapW * 0.56)) }
            : { top: 20, bottom: mobileVehicleExpandedRef.current ? 260 : 120, left: 0, right: 0 };
          map.jumpTo({
            center: aheadCenter,
            bearing: chaseBearingRef.current,
            padding: chasePadding,
          });
        }
      }

      rafId = requestAnimationFrame(animateFrame);
    };

    rafId = requestAnimationFrame(animateFrame);
    return () => {
      active = false;
      cancelAnimationFrame(rafId);
    };
  }, [mapReady, showVehicles, simSpeed, simulationTracks, visibleModes]);

  const selectedLineMeta = selectedVehicle
    ? LINE_MAP[selectedVehicle.lineId] ?? null
    : null;
  const selectedPaymentMethods = selectedVehicle
    ? getPaymentMethodsForMode(selectedVehicle.mode)
    : [];
  const selectedStopTimeline = useMemo(
    () =>
      selectedVehicle
        ? getVehicleStopTimeline(simulationTracks, selectedVehicle)
        : [],
    [simulationTracks, selectedVehicle]
  );

  const jumpToArea = (center: [number, number], zoom: number) => {
    setFollowingVehicleId(null);
    chaseBearingRef.current = null;
    mapRef.current?.flyTo({
      center,
      zoom,
      pitch: is3D ? 52 : 0,
      duration: 600,
    });
  };

  const handleCompassReset = () => {
    const map = mapRef.current;
    if (!map) return;
    if (Math.abs(map.getBearing()) > 2 && !followingIdRef.current) {
      map.easeTo({ bearing: 0, duration: 400 });
      return;
    }
    setIs3D(false);
    setFollowingVehicleId(null);
    chaseBearingRef.current = null;
    map.flyTo({
      center: QUICK_AREAS[0].center,
      zoom: QUICK_AREAS[0].zoom,
      pitch: 0,
      bearing: 0,
      duration: 600,
    });
  };

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />

      {/* Pick-on-Map Instruction Banner */}
      {mapPickLabel && (
        <div className="absolute top-[104px] md:top-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 bg-zinc-900 text-white px-4 py-2.5 rounded-xl shadow-xl border border-zinc-700 text-xs font-semibold max-w-[92vw]">
          <Crosshair className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Klik titik mana saja di peta untuk {mapPickLabel}</span>
          <button
            type="button"
            onClick={onCancelMapPick}
            className="p-1 rounded-md hover:bg-zinc-800 text-zinc-300 hover:text-white"
            aria-label="Batalkan pilih di peta"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top-right Map Style, 3D, Animated Fleet & Compass Controls */}
      {/* Mobile (< md): 1 ultra-clean compact horizontal bar so phone maps stay spacious */}
      <div className="md:hidden absolute top-[54px] right-2.5 z-20 flex items-center gap-1">
        <button
          type="button"
          onClick={() =>
            setMapTheme((prev) =>
              prev === "voyager"
                ? "liberty"
                : prev === "liberty"
                ? "fiord"
                : "voyager"
            )
          }
          title={`Ganti tema peta (Saat ini: ${MAP_STYLES[mapTheme].label})`}
          aria-label="Ganti tema peta"
          className="p-2 rounded-xl bg-white/95 backdrop-blur border border-zinc-200 shadow-sm text-zinc-800 active:scale-95 transition"
        >
          {mapTheme === "voyager" ? (
            <Sun className="w-3.5 h-3.5" />
          ) : mapTheme === "liberty" ? (
            <MapIcon className="w-3.5 h-3.5" />
          ) : (
            <Moon className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setIs3D((v) => !v)}
          title="Mode Gedung 3D"
          aria-pressed={is3D}
          className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border shadow-sm text-[11px] font-extrabold active:scale-95 transition ${
            is3D
              ? "bg-zinc-900 border-zinc-900 text-white"
              : "bg-white/95 backdrop-blur border-zinc-200 text-zinc-800"
          }`}
        >
          <Box className="w-3.5 h-3.5" />
          <span>3D</span>
        </button>

        <button
          type="button"
          onClick={() => setShowAllGtfs((v) => !v)}
          title="Tampilkan seluruh 241 rute Mikrotrans & Non-BRT GTFS di peta"
          aria-pressed={showAllGtfs}
          aria-label="Tampilkan 241 rute GTFS"
          className={`p-2 rounded-xl border shadow-sm active:scale-95 transition ${
            showAllGtfs
              ? "bg-teal-700 border-teal-700 text-white"
              : "bg-white/95 backdrop-blur border-zinc-200 text-zinc-800"
          }`}
        >
          <Route className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() =>
            setAnalysisMode((prev) => (prev === "off" ? "density" : "off"))
          }
          title="Analisis Peta (Kepadatan Rute & Jarak Jalan)"
          aria-pressed={analysisMode !== "off"}
          aria-label="Analisis Peta"
          className={`p-2 rounded-xl border shadow-sm active:scale-95 transition ${
            analysisMode !== "off"
              ? "bg-orange-600 border-orange-600 text-white"
              : "bg-white/95 backdrop-blur border-zinc-200 text-zinc-800"
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setShowVehicles((v) => !v)}
          title="Animasi Armada (Simulasi Jadwal)"
          aria-pressed={showVehicles}
          className={`p-2 rounded-xl border shadow-sm active:scale-95 transition ${
            showVehicles
              ? "bg-emerald-700 border-emerald-700 text-white"
              : "bg-white/95 backdrop-blur border-zinc-200 text-zinc-800"
          }`}
          aria-label="Animasi Armada"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
        </button>

        {showVehicles && (
          <button
            type="button"
            onClick={() =>
              setSimSpeed((prev) => (prev === 1 ? 5 : prev === 5 ? 10 : 1))
            }
            title="Kecepatan simulasi (1× / 5× / 10×)"
            className="px-2 py-2 rounded-xl bg-white/95 backdrop-blur border border-zinc-200 shadow-sm text-[11px] font-extrabold text-zinc-800 tabular-nums active:scale-95 transition"
          >
            {simSpeed}×
          </button>
        )}

        <button
          type="button"
          onClick={handleCompassReset}
          title="Reset tampilan peta"
          aria-label="Reset tampilan peta"
          className="p-2 bg-white/95 backdrop-blur border border-zinc-200 rounded-xl shadow-sm text-zinc-700 active:scale-95 transition"
        >
          <Compass className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Desktop (>= md): Full labeled style switcher + compact 3D / Armada / Compass stack */}
      <div className="hidden md:flex absolute top-14 right-3 z-20 flex-col items-end gap-1.5">
        <div className="bg-white/95 backdrop-blur border border-zinc-200 rounded-xl p-1 shadow-sm flex items-center gap-0.5">
          {(
            [
              { id: "voyager", label: "Bersih", icon: Sun },
              { id: "liberty", label: "Detail", icon: MapIcon },
              { id: "fiord", label: "Malam", icon: Moon },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = mapTheme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMapTheme(id)}
                title={`Peta ${label}`}
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                  active
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">{label}</span>
              </button>
            );
          })}
        </div>

        {/* 3D + Animated Fleet + Speed + Compass Strip */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIs3D((v) => !v)}
            title="Mode Gedung 3D & Perspektif"
            aria-pressed={is3D}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border shadow-sm text-[11px] font-extrabold transition ${
              is3D
                ? "bg-zinc-900 border-zinc-900 text-white"
                : "bg-white/95 backdrop-blur border-zinc-200 text-zinc-700 hover:border-zinc-900"
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>3D</span>
          </button>

          <button
            type="button"
            onClick={() => setShowVehicles((v) => !v)}
            title="Animasi Armada KRL/MRT/LRT/TJ (Simulasi Jadwal)"
            aria-pressed={showVehicles}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border shadow-sm text-[11px] font-bold transition ${
              showVehicles
                ? "bg-emerald-700 border-emerald-700 text-white"
                : "bg-white/95 backdrop-blur border-zinc-200 text-zinc-700 hover:border-zinc-900"
            }`}
          >
            <Play className="w-3 h-3 fill-current" />
            <span>Armada</span>
          </button>
        </div>

        {/* 241 GTFS Overlay + Analisis Heatmap Strip */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowAllGtfs((v) => !v)}
            title="Tampilkan seluruh 241 rute Mikrotrans JAK, Non-BRT & Royaltrans di peta"
            aria-pressed={showAllGtfs}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border shadow-sm text-[11px] font-bold transition ${
              showAllGtfs
                ? "bg-teal-700 border-teal-700 text-white"
                : "bg-white/95 backdrop-blur border-zinc-200 text-zinc-700 hover:border-zinc-900"
            }`}
          >
            <Route className="w-3.5 h-3.5" />
            <span>{gtfsLoading && showAllGtfs ? "Muat..." : "241 Rute"}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setAnalysisMode((prev) => (prev === "off" ? "density" : "off"))
            }
            title="Analisis Peta: Kepadatan Layanan & Jarak Jalan ke Halte"
            aria-pressed={analysisMode !== "off"}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border shadow-sm text-[11px] font-bold transition ${
              analysisMode !== "off"
                ? "bg-orange-600 border-orange-600 text-white"
                : "bg-white/95 backdrop-blur border-zinc-200 text-zinc-700 hover:border-zinc-900"
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Analisis</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          {showVehicles && (
            <button
              type="button"
              onClick={() =>
                setSimSpeed((prev) => (prev === 1 ? 5 : prev === 5 ? 10 : 1))
              }
              title="Kecepatan simulasi jadwal armada (1× / 5× / 10×)"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white/95 backdrop-blur border border-zinc-200 hover:border-zinc-900 shadow-sm text-[11px] font-extrabold text-zinc-800 tabular-nums transition"
            >
              <Gauge className="w-3.5 h-3.5 text-zinc-500" />
              <span>{simSpeed}×</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCompassReset}
            title="Luruskan arah Utara / Reset tampilan Jabodetabek"
            className="p-2 bg-white/95 backdrop-blur border border-zinc-200 rounded-xl shadow-sm hover:border-zinc-900 text-zinc-700 transition"
          >
            <Compass className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Selected Simulated Vehicle Info, Chase Camera & Live Stops Timeline Panel */}
      {selectedVehicle && (
        <div
          className={`fixed md:absolute bottom-[56px] md:top-[214px] md:bottom-[130px] left-0 right-0 md:left-auto md:right-3 md:w-[254px] xl:w-[296px] ${
            mobileVehicleExpanded ? "max-h-[54dvh]" : "max-h-none"
          } md:max-h-none z-40 md:z-30 bg-white/98 md:bg-white/95 backdrop-blur border-t md:border border-zinc-200 rounded-t-2xl md:rounded-2xl shadow-2xl md:shadow-xl p-3 flex flex-col gap-2 overflow-hidden`}
        >
          {/* Mobile Subtle Grabber Indicator */}
          <div className="md:hidden w-10 h-1 rounded-full bg-zinc-300 mx-auto -mt-0.5 shrink-0" />

          {/* Header */}
          <div className="flex items-start justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-extrabold text-white"
                  style={{ backgroundColor: selectedVehicle.color }}
                >
                  <TrainFront className="w-3 h-3" />
                  {selectedVehicle.lineCode}
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900">
                  Simulasi Jadwal
                </span>
              </div>
              <div className="text-xs font-extrabold text-zinc-900 mt-1 truncate">
                {selectedVehicle.lineName}
              </div>
              {mobileVehicleExpanded && (
                <>
                  <div className="text-[10.5px] font-semibold text-zinc-500 truncate">
                    {selectedVehicle.fleetLabel}
                  </div>
                  <div className="text-[11px] text-zinc-600 truncate">
                    Arah {selectedVehicle.destinationName}
                  </div>
                </>
              )}
              {!mobileVehicleExpanded && (
                <div className="hidden md:block">
                  <div className="text-[10.5px] font-semibold text-zinc-500 truncate">
                    {selectedVehicle.fleetLabel}
                  </div>
                  <div className="text-[11px] text-zinc-600 truncate">
                    Arah {selectedVehicle.destinationName}
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setMobileVehicleExpanded((v) => !v)}
                aria-label={
                  mobileVehicleExpanded
                    ? "Ringkas info armada"
                    : "Perluas info armada"
                }
                className="md:hidden inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-[#F6F5F1] border border-zinc-200 text-[10.5px] font-bold text-zinc-700"
              >
                {mobileVehicleExpanded ? (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Ringkas</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Detail</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedVehicle(null);
                  setFollowingVehicleId(null);
                  chaseBearingRef.current = null;
                  mapRef.current?.easeTo({
                    padding: { top: 0, bottom: 0, left: 0, right: 0 },
                    duration: 280,
                  });
                }}
                aria-label="Tutup info armada"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 shrink-0"
              >
                <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>
            </div>
          </div>

          {/* Chase View Action + Detail Jalur */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (followingVehicleId === selectedVehicle.id) {
                  setFollowingVehicleId(null);
                  chaseBearingRef.current = null;
                  mapRef.current?.easeTo({
                    padding: { top: 0, bottom: 0, left: 0, right: 0 },
                    duration: 300,
                  });
                } else {
                  followGraceUntilRef.current = performance.now() + 720;
                  followingIdRef.current = selectedVehicle.id;
                  chaseBearingRef.current = selectedVehicle.bearing;
                  setFollowingVehicleId(selectedVehicle.id);
                  if (!is3D) setIs3D(true);
                  const isWide =
                    typeof window !== "undefined" && window.innerWidth >= 768;
                  if (!isWide) {
                    setMobileVehicleExpanded(false);
                  }
                  const aheadCenter = projectAheadLngLat(
                    selectedVehicle.lng,
                    selectedVehicle.lat,
                    selectedVehicle.bearing,
                    selectedVehicle.isRail ? 34 : 20
                  );
                  const mapW = mapRef.current?.getCanvas().clientWidth ?? 800;
                  const panelW =
                    typeof window !== "undefined" && window.innerWidth >= 1280
                      ? 304
                      : 262;
                  const chasePadding = isWide
                    ? {
                        top: 45,
                        bottom: 25,
                        left: 0,
                        right: Math.min(panelW + 16, Math.floor(mapW * 0.56)),
                      }
                    : { top: 20, bottom: 120, left: 0, right: 0 };
                  mapRef.current?.easeTo({
                    center: aheadCenter,
                    zoom: 17.8,
                    pitch: 66,
                    bearing: selectedVehicle.bearing,
                    padding: chasePadding,
                    duration: 680,
                  });
                }
              }}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 md:py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition ${
                followingVehicleId === selectedVehicle.id
                  ? "bg-emerald-700 text-white hover:bg-emerald-800"
                  : "bg-zinc-900 text-white hover:bg-zinc-800"
              }`}
            >
              <Navigation className="w-3 h-3" />
              {followingVehicleId === selectedVehicle.id
                ? "Mengikuti · Berhenti"
                : "Ikuti Armada 3D"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedVehicle(null);
                setFollowingVehicleId(null);
                chaseBearingRef.current = null;
                onSelectLineRef.current(selectedVehicle.lineId);
              }}
              className="px-2.5 py-2 md:py-1.5 rounded-lg bg-[#F6F5F1] border border-zinc-200 hover:border-zinc-900 text-[11px] font-bold text-zinc-800 transition shrink-0"
            >
              Detail Jalur
            </button>
          </div>

          {/* Next Stop Highlight Pill */}
          <div className="rounded-lg bg-emerald-50/80 border border-emerald-200 px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2 shrink-0">
            <span className="text-emerald-950 truncate">
              Berikutnya:{" "}
              <strong className="font-extrabold">
                {selectedVehicle.nextStopName}
              </strong>
            </span>
            <span className="font-extrabold text-emerald-700 tabular-nums shrink-0">
              ±{selectedVehicle.etaNextStopMin} mnt
            </span>
          </div>

          {/* Schedule, Fare & Payment Methods + Vertical Live Stops Timeline */}
          <div
            className={`${
              mobileVehicleExpanded ? "block" : "hidden md:block"
            } flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2.5 pt-0.5 pb-1 pr-0.5`}
          >
            {selectedLineMeta && (
              <div className="rounded-lg bg-[#F6F5F1] border border-zinc-200 p-2 space-y-1.5 text-[10.5px]">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-zinc-500 flex items-center gap-1">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>Jadwal</span>
                    </div>
                    <div className="font-bold text-zinc-900 tabular-nums mt-0.5">
                      {selectedLineMeta.firstDeparture}–
                      {selectedLineMeta.lastDeparture} WIB
                    </div>
                    <div className="text-zinc-500">
                      Tiap ±{selectedLineMeta.headwayMinutes} mnt
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500 flex items-center gap-1">
                      <CreditCard className="w-3 h-3 shrink-0" />
                      <span>Tarif</span>
                    </div>
                    <div className="font-bold text-emerald-800 mt-0.5 leading-snug">
                      {selectedLineMeta.fareNote}
                    </div>
                  </div>
                </div>
                {selectedPaymentMethods.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1 border-t border-zinc-200/80">
                    {selectedPaymentMethods.map((pm) => (
                      <span
                        key={pm}
                        className="px-1.5 py-0.5 rounded bg-white border border-zinc-200 text-[9.5px] font-semibold text-zinc-700"
                      >
                        {pm}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Vertical Live Stops Timeline */}
            {selectedStopTimeline.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  <span>Daftar Pemberhentian</span>
                  <span>{selectedStopTimeline.length} titik</span>
                </div>
                <div className="relative pl-3 space-y-0.5">
                  <span
                    className="absolute left-[5px] top-2 bottom-2 w-0.5 rounded-full opacity-35"
                    style={{ backgroundColor: selectedVehicle.color }}
                  />
                  {selectedStopTimeline.map((st, sIdx) => (
                    <button
                      key={`${st.stationId}-${sIdx}`}
                      type="button"
                      onClick={() => onSelectStationRef.current(st.stationId)}
                      className={`w-full flex items-center justify-between gap-2 py-1 px-1.5 rounded-md text-left transition ${
                        st.status === "next"
                          ? "bg-emerald-50 border border-emerald-200"
                          : "hover:bg-[#F6F5F1]"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`relative z-10 w-2.5 h-2.5 rounded-full shrink-0 border-2 ${
                            st.status === "next"
                              ? "bg-emerald-600 border-white ring-2 ring-emerald-400/50"
                              : st.status === "passed"
                              ? "bg-zinc-300 border-white"
                              : "bg-white"
                          }`}
                          style={
                            st.status === "upcoming"
                              ? { borderColor: selectedVehicle.color }
                              : undefined
                          }
                        />
                        <span
                          className={`text-[11px] truncate ${
                            st.status === "next"
                              ? "font-extrabold text-emerald-950"
                              : st.status === "passed"
                              ? "text-zinc-400"
                              : "font-medium text-zinc-800"
                          }`}
                        >
                          {st.name}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] tabular-nums shrink-0 inline-flex items-center gap-0.5 ${
                          st.status === "next"
                            ? "font-extrabold text-emerald-700"
                            : st.status === "passed"
                            ? "text-zinc-400"
                            : "text-zinc-500 font-semibold"
                        }`}
                      >
                        {st.status === "next" ? (
                          <>
                            <MapPin className="w-2.5 h-2.5" />
                            ±{st.etaMinutes}m
                          </>
                        ) : st.status === "upcoming" ? (
                          `+${st.etaMinutes}m`
                        ) : (
                          "Lewat"
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Analisis Mode Card (Kepadatan Layanan & Jarak Jalan ke Halte) */}
      {analysisMode !== "off" && (
        <div className="absolute top-[102px] md:top-auto md:bottom-[86px] left-2.5 right-2.5 md:left-3 md:right-auto md:w-[292px] z-20 bg-white/95 backdrop-blur border border-zinc-200 rounded-2xl shadow-lg p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-orange-600 shrink-0" />
              <span className="text-xs font-extrabold text-zinc-900">
                Analisis Peta Transum
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAnalysisMode("off")}
              aria-label="Tutup analisis peta"
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 bg-[#F6F5F1] p-1 rounded-xl border border-zinc-200">
            <button
              type="button"
              onClick={() => setAnalysisMode("density")}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition ${
                analysisMode === "density"
                  ? "bg-zinc-900 text-white shadow-xs"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Kepadatan Rute
            </button>
            <button
              type="button"
              onClick={() => setAnalysisMode("walk")}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition ${
                analysisMode === "walk"
                  ? "bg-zinc-900 text-white shadow-xs"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Jarak Jalan
            </button>
          </div>

          {analysisMode === "density" ? (
            <div className="space-y-2">
              <div className="space-y-1">
                <div className="h-2 rounded-full bg-gradient-to-r from-yellow-200 via-orange-400 to-red-800" />
                <div className="flex items-center justify-between text-[10px] font-semibold text-zinc-500">
                  <span>Sedikit rute</span>
                  <span>Banyak rute &amp; hub</span>
                </div>
              </div>
              <div className="space-y-1 pt-0.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Hub Paling Padat (Klik untuk fokus)
                </div>
                <div className="space-y-1">
                  {topDensityHubs.map((hub) => (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => jumpToArea([hub.lng, hub.lat], 14.2)}
                      className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[#F6F5F1] hover:bg-zinc-200/70 text-[11px] transition text-left"
                    >
                      <span className="font-semibold text-zinc-800 truncate">
                        {hub.name}
                      </span>
                      <span className="font-extrabold text-red-700 tabular-nums shrink-0">
                        {hub.count} koridor
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setWalkScope("rail")}
                  className={`flex-1 py-1 px-2 rounded-lg border text-[10.5px] font-bold transition ${
                    walkScope === "rail"
                      ? "bg-orange-50 border-orange-300 text-orange-900"
                      : "bg-white border-zinc-200 text-zinc-600 hover:border-zinc-400"
                  }`}
                >
                  Stasiun Rel
                </button>
                <button
                  type="button"
                  onClick={() => setWalkScope("all")}
                  className={`flex-1 py-1 px-2 rounded-lg border text-[10.5px] font-bold transition ${
                    walkScope === "all"
                      ? "bg-orange-50 border-orange-300 text-orange-900"
                      : "bg-white border-zinc-200 text-zinc-600 hover:border-zinc-400"
                  }`}
                >
                  Semua Halte (7.200+)
                </button>
              </div>
              <div className="space-y-1">
                <div className="grid grid-cols-3 gap-1 h-2">
                  <span className="rounded-l-full bg-red-700" />
                  <span className="bg-orange-400" />
                  <span className="rounded-r-full bg-yellow-300" />
                </div>
                <div className="grid grid-cols-3 text-[10px] font-semibold text-zinc-600">
                  <span>0–5 mnt</span>
                  <span className="text-center">5–10 mnt</span>
                  <span className="text-right">10–20 mnt</span>
                </div>
              </div>
              <p className="text-[10.5px] text-zinc-500 leading-snug">
                Area tanpa warna berjarak &gt;20 menit jalan kaki dari{" "}
                {walkScope === "rail"
                  ? "stasiun KRL/MRT/LRT/KA Bandara."
                  : "stasiun maupun halte Mikrotrans/TJ."}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Subtle Zoom Level Indicator (Desktop cleanly stacked right above +/- zoom buttons) */}
      <div className="hidden md:flex items-center gap-1.5 absolute bottom-[88px] right-3 z-10 px-2 py-1 rounded-lg bg-zinc-900/85 text-white text-[10.5px] font-bold tabular-nums pointer-events-none shadow-sm">
        <span>Zoom {currentZoom.toFixed(1)}</span>
        {is3D && <span className="text-emerald-400">· 3D</span>}
        {showVehicles && (
          <span className="text-amber-300">· Sim {simSpeed}×</span>
        )}
      </div>

      {/* Bottom-left Quick Area Focus & Collapsible Legend (1 sleek row above attribution) */}
      <div className="hidden md:flex flex-col items-start gap-1.5 absolute bottom-9 left-3 right-14 z-10 pointer-events-none">
        {showLegend && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-white/95 backdrop-blur border border-zinc-200 rounded-xl px-3 py-1.5 shadow-sm text-[11px] text-zinc-600 pointer-events-auto max-w-full">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-1 rounded-full bg-zinc-800" />
              Rel / BRT
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-teal-700" />
              Mikrotrans
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-amber-600" />
              Transit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-zinc-900" />
              Akses Awal/Akhir
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto max-w-full">
          <div className="flex flex-wrap items-center gap-0.5 bg-white/95 backdrop-blur border border-zinc-200 rounded-xl p-1 shadow-sm">
            {QUICK_AREAS.map((area) => (
              <button
                key={area.label}
                type="button"
                onClick={() => jumpToArea(area.center, area.zoom)}
                className="px-2 py-1 rounded-lg text-[11px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 transition"
              >
                {area.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowLegend((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border shadow-sm text-[11px] font-semibold transition ${
              showLegend
                ? "bg-zinc-900 border-zinc-900 text-white"
                : "bg-white/95 backdrop-blur border-zinc-200 text-zinc-700 hover:border-zinc-400 hover:text-zinc-900"
            }`}
            title="Tampilkan atau sembunyikan legenda garis peta"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Legenda</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default React.memo(TransitMap);
