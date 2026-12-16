import { Station } from "./types";
import {
  IndexedLineTrack,
  METERS_PER_DEG_LAT,
  METERS_PER_DEG_LNG,
  sampleTrackAtMeters,
} from "./vehicleSimulator";

/**
 * Clean, deterministic spatial anchor index for JaboTransit Living 3D World:
 * - Roadside trees (Trembesi, Ketapang Kencana, Palem Raja)
 * - Curved street lamps (road edges) & LAA catenary poles (rail edges)
 * - Sidewalk walking commuter anchors (along streets & near stations!)
 * - Station/Halte 3D canopy anchors with left/right fallback so NO halte ever covers rail tracks!
 * - Non-elevated road track list for lane-locked ambient Jakarta cars & scooters (NEVER on rail!)
 */

export type WorldPropKind =
  | "tree-shady"
  | "tree-ketapang"
  | "tree-palm"
  | "lamp-road"
  | "pole-catenary"
  | "sign-crosswalk"
  | "sign-busway";

export interface WorldPropAnchor {
  uid: number;
  kind: WorldPropKind;
  lng: number;
  lat: number;
  bearing: number;
  scale: number;
  seed: number;
}

export interface ZebraCrossingAnchor {
  uid: number;
  lng: number;
  lat: number;
  bearing: number;
  /** Light pole position right on the sidewalk edge beside the zebra cross */
  poleLng: number;
  poleLat: number;
  poleBearing: number;
  /** Yellow crosswalk sign on opposite sidewalk */
  signLng: number;
  signLat: number;
  /** Phase offset in seconds so nearby intersections cycle naturally */
  phaseOffsetSec: number;
  personaIndex: number;
  seed: number;
}

export interface SidewalkWalkerAnchor {
  uid: number;
  lng: number;
  lat: number;
  bearing: number;
  personaIndex: number;
  seed: number;
}

export interface StationCanopyAnchor {
  uid: number;
  id: string;
  lng: number;
  lat: number;
  bearing: number;
  isRail: boolean;
  elevM: number;
  nearViaduct?: boolean;
  seed: number;
}

export interface AmbientRoadTrack {
  trackIndex: number;
  totalMeters: number;
  seed: number;
}

export interface World3DSceneIndex {
  props: WorldPropAnchor[];
  crossings: ZebraCrossingAnchor[];
  walkers: SidewalkWalkerAnchor[];
  canopies: StationCanopyAnchor[];
  roadTracks: AmbientRoadTrack[];
}

function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function buildWorld3DSceneIndex(
  tracks: IndexedLineTrack[],
  stations: Station[],
  elevatedHeights: Record<string, { heightM: number; maxFraction?: number }>
): World3DSceneIndex {
  const props: WorldPropAnchor[] = [];
  const crossings: ZebraCrossingAnchor[] = [];
  const walkers: SidewalkWalkerAnchor[] = [];
  const roadTracks: AmbientRoadTrack[] = [];
  let nextUid = 1;
  let crossingUid = 200_000;
  let walkerUid = 300_000;

  const occupiedCell = new Set<string>();
  const crossingCell = new Set<string>();
  const cellKey = (lng: number, lat: number) =>
    `${Math.round(lng * 5600)}:${Math.round(lat * 5600)}`;
  const crossingKey = (lng: number, lat: number) =>
    `${Math.round(lng * 1400)}:${Math.round(lat * 1400)}`;

  // Pre-build a fast 22m spatial grid of EVERY road & rail track centerline across all 54 corridors
  // so trees, lamps, signs, and sidewalk walkers NEVER land on an intersecting road or parallel lane!
  const GRID_SCALE = 4500; // ~24m cells
  const trackGrid = new Map<
    string,
    Array<{ lng: number; lat: number; isRail: boolean }>
  >();
  for (let tIdx = 0; tIdx < tracks.length; tIdx++) {
    const tr = tracks[tIdx];
    const step = 12;
    for (let d = 0; d <= tr.totalMeters; d += step) {
      const s = sampleTrackAtMeters(tr, d, false);
      const gx = Math.floor(s.lng * GRID_SCALE);
      const gy = Math.floor(s.lat * GRID_SCALE);
      const gk = `${gx}:${gy}`;
      let arr = trackGrid.get(gk);
      if (!arr) {
        arr = [];
        trackGrid.set(gk, arr);
      }
      arr.push({ lng: s.lng, lat: s.lat, isRail: tr.isRail });
    }
  }

  const isClearOfAllTracks = (
    lng: number,
    lat: number,
    minRoadM: number,
    minRailM: number
  ): boolean => {
    const gx = Math.floor(lng * GRID_SCALE);
    const gy = Math.floor(lat * GRID_SCALE);
    const roadR2 = minRoadM * minRoadM;
    const railR2 = minRailM * minRailM;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const arr = trackGrid.get(`${gx + dx}:${gy + dy}`);
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const pt = arr[k];
          const mx = (lng - pt.lng) * METERS_PER_DEG_LNG;
          const my = (lat - pt.lat) * METERS_PER_DEG_LAT;
          const d2 = mx * mx + my * my;
          if (pt.isRail ? d2 < railR2 : d2 < roadR2) {
            return false;
          }
        }
      }
    }
    return true;
  };

  for (let tIdx = 0; tIdx < tracks.length; tIdx++) {
    const track = tracks[tIdx];
    if (track.totalMeters < 200) continue;

    const elevCfg = elevatedHeights[track.line.id];
    const isFullyElevated = Boolean(elevCfg && elevCfg.maxFraction === undefined);

    // Strictly road corridors ONLY for ambient Jakarta cars & scooters!
    if (!track.isRail && !isFullyElevated) {
      roadTracks.push({
        trackIndex: tIdx,
        totalMeters: track.totalMeters,
        seed: tIdx * 17.3 + 5.1,
      });
    }

    const stepM = track.isRail ? 58 : 48;
    let cursor = 24 + (tIdx % 5) * 8;

    while (cursor < track.totalMeters - 24) {
      const frac = cursor / track.totalMeters;
      const onViaduct = Boolean(
        elevCfg && (elevCfg.maxFraction === undefined || frac <= elevCfg.maxFraction)
      );

      const sample = sampleTrackAtMeters(track, cursor, false);
      const rad = (sample.bearing * Math.PI) / 180;
      const sinB = Math.sin(rad);
      const cosB = Math.cos(rad);
      const seed = hash01(tIdx * 1009 + cursor * 0.37);
      const stepNum = Math.floor(cursor / stepM);
      const sideSign = stepNum % 2 === 0 ? 1 : -1;

      // 1. Infrastructure poles: LAA masts on rail outer edge, curved lamps on road sidewalk
      if (!onViaduct) {
        const poleOffM = track.isRail ? 6.6 : 6.8;
        const pLng = sample.lng + (sideSign * poleOffM * cosB) / METERS_PER_DEG_LNG;
        const pLat = sample.lat - (sideSign * poleOffM * sinB) / METERS_PER_DEG_LAT;
        const pKey = cellKey(pLng, pLat);
        if (
          !occupiedCell.has(pKey) &&
          isClearOfAllTracks(pLng, pLat, 5.8, 6.0)
        ) {
          occupiedCell.add(pKey);
          props.push({
            uid: nextUid++,
            kind: track.isRail ? "pole-catenary" : "lamp-road",
            lng: pLng,
            lat: pLat,
            bearing: sideSign > 0 ? (sample.bearing + 180) % 360 : sample.bearing,
            scale: 0.94 + seed * 0.14,
            seed,
          });
        }
      }

      // 2. Realistic Jakarta roadside trees STRICTLY outside all intersecting roads & rail tracks
      const treeSide = -sideSign;
      const treeOffM = (track.isRail ? 11.2 : 10.4) + seed * 2.0;
      const tLng = sample.lng + (treeSide * treeOffM * cosB) / METERS_PER_DEG_LNG;
      const tLat = sample.lat - (treeSide * treeOffM * sinB) / METERS_PER_DEG_LAT;
      const tKey = cellKey(tLng, tLat);
      if (
        !occupiedCell.has(tKey) &&
        isClearOfAllTracks(tLng, tLat, 8.8, 9.6)
      ) {
        occupiedCell.add(tKey);
        const treeKind: WorldPropKind =
          seed < 0.38 ? "tree-shady" : seed < 0.7 ? "tree-ketapang" : "tree-palm";
        props.push({
          uid: nextUid++,
          kind: treeKind,
          lng: tLng,
          lat: tLat,
          bearing: Math.round(seed * 360),
          scale: 0.88 + seed * 0.26,
          seed,
        });
      }

      // 3. Indonesian Busway / Regulatory Roadside Sign every ~240m on road corridors
      if (!track.isRail && !onViaduct && stepNum % 5 === 2) {
        const signOffM = 6.8;
        const sLng = sample.lng + (treeSide * signOffM * cosB) / METERS_PER_DEG_LNG;
        const sLat = sample.lat - (treeSide * signOffM * sinB) / METERS_PER_DEG_LAT;
        const sKey = cellKey(sLng, sLat);
        if (
          !occupiedCell.has(sKey) &&
          isClearOfAllTracks(sLng, sLat, 5.8, 6.2)
        ) {
          occupiedCell.add(sKey);
          props.push({
            uid: nextUid++,
            kind: "sign-busway",
            lng: sLng,
            lat: sLat,
            bearing: sample.bearing,
            scale: 1.0,
            seed,
          });
        }
      }

      // 4. Authentic Zebra Crossing + Cantilevered Traffic Light + Crosswalk Sign every ~190m on non-elevated roads
      //    Strictly away from railway tracks!
      if (!track.isRail && !onViaduct && stepNum % 4 === 1) {
        const ck = crossingKey(sample.lng, sample.lat);
        if (
          !crossingCell.has(ck) &&
          isClearOfAllTracks(sample.lng, sample.lat, 0, 16)
        ) {
          crossingCell.add(ck);
          const poleSide = -1; // Left sidewalk edge with boom extending right (+X) over road!
          const poleOffM = 5.4;
          const poleLng = sample.lng + (poleSide * poleOffM * cosB) / METERS_PER_DEG_LNG;
          const poleLat = sample.lat - (poleSide * poleOffM * sinB) / METERS_PER_DEG_LAT;
          const signLng = sample.lng + (-poleSide * 5.6 * cosB) / METERS_PER_DEG_LNG;
          const signLat = sample.lat - (-poleSide * 5.6 * sinB) / METERS_PER_DEG_LAT;
          crossings.push({
            uid: crossingUid++,
            lng: sample.lng,
            lat: sample.lat,
            bearing: sample.bearing,
            poleLng,
            poleLat,
            poleBearing: sample.bearing,
            signLng,
            signLat,
            phaseOffsetSec: Math.round(seed * 26),
            personaIndex: Math.floor(seed * 6) % 6,
            seed,
          });
        }
      }

      // 5. Sidewalk pedestrians strictly on outer sidewalk edge (validated clear of ALL roads/tracks at both stroll ends!)
      if (!onViaduct && stepNum % 3 === 0) {
        const walkOffM = track.isRail ? 9.8 : 9.2;
        const wLng = sample.lng + (treeSide * walkOffM * cosB) / METERS_PER_DEG_LNG;
        const wLat = sample.lat - (treeSide * walkOffM * sinB) / METERS_PER_DEG_LAT;
        const wFwdLng = wLng + (3.4 * sinB) / METERS_PER_DEG_LNG;
        const wFwdLat = wLat + (3.4 * cosB) / METERS_PER_DEG_LAT;
        const wBackLng = wLng - (3.4 * sinB) / METERS_PER_DEG_LNG;
        const wBackLat = wLat - (3.4 * cosB) / METERS_PER_DEG_LAT;
        if (
          isClearOfAllTracks(wLng, wLat, 7.6, 8.6) &&
          isClearOfAllTracks(wFwdLng, wFwdLat, 7.4, 8.4) &&
          isClearOfAllTracks(wBackLng, wBackLat, 7.4, 8.4)
        ) {
          walkers.push({
            uid: walkerUid++,
            lng: wLng,
            lat: wLat,
            bearing: sample.bearing,
            personaIndex: Math.floor(seed * 6) % 6,
            seed,
          });
        }
      }

      cursor += stepM;
    }
  }

  // Final cleanup: ensure NO tree, lamp, or sign ever stands right on top of a zebra crossing!
  const filteredProps = props.filter((p) => {
    for (let i = 0; i < crossings.length; i++) {
      const cr = crossings[i];
      const mx = (p.lng - cr.lng) * METERS_PER_DEG_LNG;
      const my = (p.lat - cr.lat) * METERS_PER_DEG_LAT;
      if (mx * mx + my * my < 10.5 * 10.5) return false;
    }
    return true;
  });
  props.length = 0;
  props.push(...filteredProps);

  // Underground MRT Jakarta stations (Senayan → Bundaran HI) sit beneath Jalan Sudirman
  // and should NOT spawn bulky surface railway shelter canopies across Sudirman!
  const UNDERGROUND_STATION_IDS = new Set([
    "mrt-senayan",
    "mrt-istora",
    "mrt-benhil",
    "mrt-setiabudi-astra",
    "mrt-dukuh-atas",
    "mrt-bundaran-hi",
  ]);

  // 4. 3D Station / Halte Canopy anchors snapped directly to the primary track centerline
  //    Prioritize elevated tracks -> ground rail tracks -> bus tracks so shared hubs align cleanly!
  const prioritizedTracks = [...tracks].sort((a, b) => {
    const score = (t: IndexedLineTrack) =>
      (elevatedHeights[t.line.id] ? 4 : 0) + (t.isRail ? 2 : 0);
    return score(b) - score(a);
  });

  // Pre-collect elevated viaduct centerline points to keep ground BRT shelters clear of viaduct decks
  const elevatedSamples: Array<[number, number]> = [];
  for (const track of tracks) {
    const cfg = elevatedHeights[track.line.id];
    if (!cfg) continue;
    const maxD =
      cfg.maxFraction !== undefined
        ? track.totalMeters * (cfg.maxFraction + 0.04)
        : track.totalMeters;
    for (let d = 0; d <= maxD; d += 25) {
      const s = sampleTrackAtMeters(track, d, false);
      elevatedSamples.push([s.lng, s.lat]);
    }
  }
  const isNearElevatedViaduct = (lng: number, lat: number): boolean => {
    for (let i = 0; i < elevatedSamples.length; i++) {
      const dx = (lng - elevatedSamples[i][0]) * METERS_PER_DEG_LNG;
      const dy = (lat - elevatedSamples[i][1]) * METERS_PER_DEG_LAT;
      if (dx * dx + dy * dy < 15 * 15) return true;
    }
    return false;
  };

  const stationHeading = new Map<
    string,
    { lng: number; lat: number; bearing: number; elevM: number; isRail: boolean }
  >();
  for (const track of prioritizedTracks) {
    const elevCfg = elevatedHeights[track.line.id];
    for (let sIdx = 0; sIdx < track.stopFractions.length; sIdx++) {
      const stop = track.stopFractions[sIdx];
      if (stationHeading.has(stop.stationId)) continue;
      const frac = stop.frac;
      const dist = frac * track.totalMeters;
      const sample = sampleTrackAtMeters(track, dist, false);
      const elevM =
        elevCfg && (elevCfg.maxFraction === undefined || frac <= elevCfg.maxFraction)
          ? elevCfg.heightM
          : 0;
      stationHeading.set(stop.stationId, {
        lng: sample.lng,
        lat: sample.lat,
        bearing: sample.bearing,
        elevM,
        isRail: track.isRail,
      });
    }
  }

  const canopies: StationCanopyAnchor[] = [];
  for (let idx = 0; idx < stations.length; idx++) {
    const st = stations[idx];
    if (UNDERGROUND_STATION_IDS.has(st.id)) continue;
    const info = stationHeading.get(st.id);
    const isRail = info
      ? info.isRail
      : st.modes.some(
          (m) =>
            m === "krl" ||
            m === "mrt" ||
            m === "lrt_jabodebek" ||
            m === "lrt_jakarta" ||
            m === "ka_bandara"
        );
    const stLng = info?.lng ?? st.lng;
    const stLat = info?.lat ?? st.lat;
    const elevM = info?.elevM ?? 0;
    canopies.push({
      uid: 100_000 + idx,
      id: st.id,
      lng: stLng,
      lat: stLat,
      bearing: info?.bearing ?? 0,
      isRail,
      elevM,
      nearViaduct: elevM === 0 && !isRail && isNearElevatedViaduct(stLng, stLat),
      seed: hash01(idx * 37.7 + 1.9),
    });
  }

  return { props, crossings, walkers, canopies, roadTracks };
}
