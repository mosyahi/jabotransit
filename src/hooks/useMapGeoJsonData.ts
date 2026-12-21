"use client";

import { useMemo } from "react";
import {
  buildLineCoordinates,
  buildSegmentCoordinates,
  LINE_MAP,
  MODE_META,
  STATION_MAP,
  STATIONS,
  TRANSFER_LINKS,
  TRANSIT_LINES,
} from "@/lib/transitData";
import { GtfsNetworkData } from "@/lib/gtfsFeeders";
import { WAYPOINT_BADGES } from "@/lib/routing";
import { getCachedLiveRoadPath } from "@/lib/roadShapes";
import { buildSimulationTracks } from "@/lib/vehicleSimulator";
import { LocationPoint, RouteOption, TransitMode } from "@/lib/types";
import type { SelectedGtfsOverlay } from "@/components/TransitMap";

export interface UseMapGeoJsonDataParams {
  visibleModes: TransitMode[];
  selectedLineId: string | null;
  selectedGtfsRoute: SelectedGtfsOverlay | null;
  selectedRoute: RouteOption | null;
  selectedStationId: string | null;
  waypoints: Array<LocationPoint | null>;
  gtfsNetData: GtfsNetworkData | null;
  showAllGtfs: boolean;
  analysisMode: "off" | "density" | "walk";
  walkScope: "rail" | "all";
  roadShapesVersion: number;
  accessPathsVersion: number;
  isDark: boolean;
}

export function useMapGeoJsonData({
  visibleModes,
  selectedLineId,
  selectedGtfsRoute,
  selectedRoute,
  selectedStationId,
  waypoints,
  gtfsNetData,
  showAllGtfs,
  analysisMode,
  walkScope,
  roadShapesVersion,
  accessPathsVersion,
  isDark,
}: UseMapGeoJsonDataParams) {
  const precomputedLineCoords = useMemo(() => {
    const map: Record<string, [number, number][]> = {};
    for (const line of TRANSIT_LINES) {
      map[line.id] = buildLineCoordinates(line);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roadShapesVersion]);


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
          isRail: isRail ? 1 : 0,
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


  return {
    precomputedLineCoords,
    networkLines,
    gtfsOverlay,
    allGtfsLinesGeoJson,
    topDensityHubs,
    analysisGeoJson,
    transferLinksGeoJson,
    stationsGeoJson,
    routeOverlay,
    simulationTracks,
  };
}
