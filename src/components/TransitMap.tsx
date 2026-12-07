"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import {
  Compass,
  Crosshair,
  Layers,
  Map as MapIcon,
  Moon,
  Sun,
  X,
} from "lucide-react";
import {
  buildLineCoordinates,
  buildSegmentCoordinates,
  hasCoreRoadShapes,
  MODE_META,
  STATION_MAP,
  STATIONS,
  TRANSFER_LINKS,
  TRANSIT_LINES,
} from "@/lib/transitData";
import { LocationPoint, RouteOption, TransitMode } from "@/lib/types";
import { GtfsRouteItem } from "@/lib/gtfsFeeders";
import { WAYPOINT_BADGES } from "@/lib/routing";
import {
  fetchLiveRoadPath,
  getCachedLiveRoadPath,
  loadCoreRoadShapes,
} from "@/lib/roadShapes";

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
}

type MapTheme = "positron" | "liberty" | "fiord";

const MAP_STYLES: Record<MapTheme, { label: string; url: string; dark: boolean }> = {
  positron: {
    label: "Bersih",
    url: "https://tiles.openfreemap.org/styles/positron",
    dark: false,
  },
  liberty: {
    label: "Detail",
    url: "https://tiles.openfreemap.org/styles/liberty",
    dark: false,
  },
  fiord: {
    label: "Malam",
    url: "https://tiles.openfreemap.org/styles/fiord",
    dark: true,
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
  const mapPickModeRef = useRef(mapPickLabel);
  mapPickModeRef.current = mapPickLabel;

  const [mapTheme, setMapTheme] = useState<MapTheme>("positron");
  const [mapReady, setMapReady] = useState(false);
  const [showLegend, setShowLegend] = useState(false);
  const [roadShapesVersion, setRoadShapesVersion] = useState(() =>
    hasCoreRoadShapes() ? 1 : 0
  );
  const [accessPathsVersion, setAccessPathsVersion] = useState(0);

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
            !isRail && roadShapesVersion > 0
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

  const latestDataRef = useRef({
    networkLines,
    transferLinksGeoJson,
    stationsGeoJson,
    routeOverlay,
    gtfsOverlay,
    isDark,
  });
  latestDataRef.current = {
    networkLines,
    transferLinksGeoJson,
    stationsGeoJson,
    routeOverlay,
    gtfsOverlay,
    isDark,
  };

  const attachLayers = (map: maplibregl.Map) => {
    const data = latestDataRef.current;
    const casingColor = data.isDark ? "#0f172a" : "#ffffff";
    const textColor = data.isDark ? "#f4f4f5" : "#18181b";
    const haloColor = data.isDark
      ? "rgba(15,23,42,0.9)"
      : "rgba(255,255,255,0.94)";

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
          "text-font": ["Noto Sans Bold"],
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
          "text-font": ["Noto Sans Regular"],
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
  };

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLES.positron.url,
      center: QUICK_AREAS[0].center,
      zoom: QUICK_AREAS[0].zoom,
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

    return () => {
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
  }, [
    mapReady,
    networkLines,
    transferLinksGeoJson,
    stationsGeoJson,
    routeOverlay,
    gtfsOverlay,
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

  const jumpToArea = (center: [number, number], zoom: number) => {
    mapRef.current?.flyTo({ center, zoom, duration: 600 });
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

      {/* Top-right Map Style & Reset Controls (Row 2 right on mobile, below Peta/Skematik on desktop) */}
      <div className="absolute top-[54px] md:top-14 right-3 z-20 flex flex-col items-end gap-2">
        <div className="bg-white/95 backdrop-blur border border-zinc-200 rounded-xl p-1 shadow-sm flex items-center gap-0.5">
          {(
            [
              { id: "positron", label: "Bersih", icon: Sun },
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

        <button
          type="button"
          onClick={() => jumpToArea(QUICK_AREAS[0].center, QUICK_AREAS[0].zoom)}
          title="Reset tampilan seluruh Jabodetabek"
          className="p-2 bg-white/95 backdrop-blur border border-zinc-200 rounded-xl shadow-sm hover:bg-zinc-50 text-zinc-700 transition"
        >
          <Compass className="w-4 h-4" />
        </button>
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
