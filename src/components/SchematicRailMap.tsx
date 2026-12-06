"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Compass,
  Map as MapIcon,
  Minus,
  Moon,
  Plus,
  Sun,
  TrainFront,
} from "lucide-react";
import { STATION_MAP, TRANSIT_LINES } from "@/lib/transitData";
import { WAYPOINT_BADGES } from "@/lib/routing";
import {
  LocationPoint,
  RideLeg,
  RouteOption,
  TransitMode,
} from "@/lib/types";

interface SchematicRailMapProps {
  visibleModes: TransitMode[];
  selectedLineId: string | null;
  selectedRoute: RouteOption | null;
  selectedStationId: string | null;
  waypoints: Array<LocationPoint | null>;
  onSelectStation: (stationId: string) => void;
  onSelectLine: (lineId: string) => void;
  onSwitchToGeoMap: () => void;
}

interface NodeCoord {
  x: number;
  y: number;
  label?: string;
  labelDx?: number;
  labelDy?: number;
  anchor?: "start" | "middle" | "end";
  major?: boolean;
  brtBadge?: string;
}

// Octilinear 45/90-degree schematic coordinates for all core Jabodetabek rail stations
const SCHEMATIC_NODES: Record<string, NodeCoord> = {
  // ===== NORTH & TANJUNG PRIOK =====
  "krl-kampung-bandan": {
    x: 525,
    y: 92,
    label: "Kampung Bandan",
    labelDx: 0,
    labelDy: -14,
    anchor: "middle",
    major: true,
  },
  "krl-jakarta-kota": {
    x: 525,
    y: 146,
    label: "Jakarta Kota",
    labelDx: -14,
    labelDy: 4,
    anchor: "end",
    major: true,
    brtBadge: "TJ 1",
  },
  "krl-ancol": {
    x: 635,
    y: 92,
    label: "Ancol",
    labelDx: 0,
    labelDy: -12,
    anchor: "middle",
  },
  "krl-tanjung-priok": {
    x: 735,
    y: 92,
    label: "Tanjung Priok",
    labelDx: 10,
    labelDy: 4,
    anchor: "start",
    major: true,
  },

  // ===== KRL TANGERANG & KA BANDARA =====
  "kab-soetta": {
    x: 110,
    y: 122,
    label: "Bandara Soetta",
    labelDx: 14,
    labelDy: 4,
    anchor: "start",
    major: true,
  },
  "krl-tangerang": {
    x: 34,
    y: 224,
    label: "Tangerang",
    labelDx: 0,
    labelDy: -14,
    anchor: "start",
    major: true,
  },
  "krl-tanah-tinggi": {
    x: 72,
    y: 224,
    label: "Tn. Tinggi",
    labelDx: 0,
    labelDy: 18,
    anchor: "middle",
  },
  "krl-batu-ceper": {
    x: 110,
    y: 224,
    label: "Batu Ceper",
    labelDx: 8,
    labelDy: -13,
    anchor: "start",
    major: true,
  },
  "krl-poris": {
    x: 140,
    y: 224,
    label: "Poris",
    labelDx: 0,
    labelDy: 18,
    anchor: "middle",
  },
  "krl-kalideres": {
    x: 168,
    y: 224,
    label: "Kalideres",
    labelDx: 0,
    labelDy: -12,
    anchor: "middle",
  },
  "krl-rawa-buaya": {
    x: 196,
    y: 224,
    label: "Rawa Buaya",
    labelDx: 0,
    labelDy: 18,
    anchor: "middle",
  },
  "krl-bojong-indah": {
    x: 224,
    y: 224,
    label: "Bj. Indah",
    labelDx: 0,
    labelDy: -12,
    anchor: "middle",
  },
  "krl-taman-kota": {
    x: 250,
    y: 224,
    label: "Tmn. Kota",
    labelDx: 0,
    labelDy: 18,
    anchor: "middle",
  },
  "krl-pesing": {
    x: 274,
    y: 224,
    label: "Pesing",
    labelDx: 0,
    labelDy: -12,
    anchor: "middle",
  },
  "krl-grogol": {
    x: 298,
    y: 224,
    label: "Grogol",
    labelDx: 0,
    labelDy: 18,
    anchor: "middle",
  },
  "krl-duri": {
    x: 325,
    y: 224,
    label: "Duri",
    labelDx: -14,
    labelDy: -10,
    anchor: "end",
    major: true,
  },
  "krl-angke": {
    x: 390,
    y: 158,
    label: "Angke",
    labelDx: -10,
    labelDy: -4,
    anchor: "end",
  },

  // ===== CENTRAL SPINE (TANAH ABANG — DUKUH ATAS — MANGGARAI — CIKARANG) =====
  "krl-tanah-abang": {
    x: 325,
    y: 320,
    label: "Tanah Abang",
    labelDx: -14,
    labelDy: -8,
    anchor: "end",
    major: true,
  },
  "krl-karet": {
    x: 382,
    y: 320,
    label: "Karet",
    labelDx: 0,
    labelDy: -13,
    anchor: "middle",
  },
  "kab-bni-city": {
    x: 438,
    y: 320,
    label: "BNI City",
    labelDx: 0,
    labelDy: -14,
    anchor: "middle",
    major: true,
  },
  "krl-sudirman": {
    x: 502,
    y: 320,
    label: "Dukuh Atas / Sudirman",
    labelDx: -14,
    labelDy: -15,
    anchor: "end",
    major: true,
    brtBadge: "TJ 1/4/6",
  },
  "mrt-dukuh-atas": {
    x: 502,
    y: 344,
    major: true,
  },
  "lrtjbd-dukuh-atas": {
    x: 534,
    y: 356,
    major: true,
  },
  "krl-manggarai": {
    x: 668,
    y: 320,
    label: "Manggarai",
    labelDx: -14,
    labelDy: -14,
    anchor: "end",
    major: true,
    brtBadge: "TJ 4",
  },
  "krl-matraman": {
    x: 742,
    y: 320,
    label: "Matraman",
    labelDx: 0,
    labelDy: 20,
    anchor: "middle",
  },
  "krl-jatinegara": {
    x: 816,
    y: 320,
    label: "Jatinegara",
    labelDx: 0,
    labelDy: 20,
    anchor: "middle",
    major: true,
  },
  "krl-pondok-jati": {
    x: 800,
    y: 274,
    label: "Pd. Jati",
    labelDx: 10,
    labelDy: 4,
    anchor: "start",
  },
  "krl-kramat": {
    x: 772,
    y: 242,
    label: "Kramat",
    labelDx: 10,
    labelDy: 4,
    anchor: "start",
  },
  "krl-gang-sentiong": {
    x: 742,
    y: 210,
    label: "Gg. Sentiong",
    labelDx: 10,
    labelDy: 4,
    anchor: "start",
  },
  "krl-pasar-senen": {
    x: 706,
    y: 178,
    label: "Pasar Senen",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
    major: true,
  },
  "krl-kemayoran": {
    x: 676,
    y: 148,
    label: "Kemayoran",
    labelDx: 10,
    labelDy: 4,
    anchor: "start",
  },
  "krl-rajawali": {
    x: 646,
    y: 118,
    label: "Rajawali",
    labelDx: 10,
    labelDy: 4,
    anchor: "start",
  },
  "krl-klender": {
    x: 858,
    y: 320,
    label: "Klender",
    labelDx: 0,
    labelDy: -12,
    anchor: "middle",
  },
  "krl-buaran": {
    x: 894,
    y: 320,
    label: "Buaran",
    labelDx: 0,
    labelDy: 19,
    anchor: "middle",
  },
  "krl-klender-baru": {
    x: 930,
    y: 320,
    label: "Klender Baru",
    labelDx: 0,
    labelDy: -12,
    anchor: "middle",
  },
  "krl-cakung": {
    x: 966,
    y: 320,
    label: "Cakung",
    labelDx: 0,
    labelDy: 19,
    anchor: "middle",
  },
  "krl-kranji": {
    x: 1000,
    y: 320,
    label: "Kranji",
    labelDx: 0,
    labelDy: -12,
    anchor: "middle",
  },
  "krl-bekasi": {
    x: 1034,
    y: 320,
    label: "Bekasi",
    labelDx: 0,
    labelDy: 20,
    anchor: "middle",
    major: true,
  },
  "krl-bekasi-timur": {
    x: 1068,
    y: 320,
    label: "Bks. Timur",
    labelDx: 0,
    labelDy: -12,
    anchor: "middle",
  },
  "krl-tambun": {
    x: 1102,
    y: 320,
    label: "Tambun",
    labelDx: 0,
    labelDy: 19,
    anchor: "middle",
  },
  "krl-cibitung": {
    x: 1136,
    y: 320,
    label: "Cibitung",
    labelDx: 0,
    labelDy: -12,
    anchor: "middle",
  },
  "krl-metland-telagamurni": {
    x: 1170,
    y: 320,
    label: "Metland",
    labelDx: 0,
    labelDy: 19,
    anchor: "middle",
  },
  "krl-cikarang": {
    x: 1204,
    y: 320,
    label: "Cikarang",
    labelDx: 0,
    labelDy: -13,
    anchor: "middle",
    major: true,
  },

  // ===== KRL RANGKASBITUNG (SW) =====
  "krl-palmerah": {
    x: 292,
    y: 364,
    label: "Palmerah",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-kebayoran": {
    x: 262,
    y: 404,
    label: "Kebayoran",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
    major: true,
    brtBadge: "TJ 8/13",
  },
  "krl-pondok-ranji": {
    x: 232,
    y: 444,
    label: "Pd. Ranji",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-jurangmangu": {
    x: 202,
    y: 484,
    label: "Jurangmangu",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-sudimara": {
    x: 172,
    y: 524,
    label: "Sudimara",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-rawa-buntu": {
    x: 142,
    y: 564,
    label: "Rawa Buntu",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-serpong": {
    x: 158,
    y: 544,
    label: "Serpong",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
    major: true,
  },
  "krl-cisauk": {
    x: 138,
    y: 572,
    label: "Cisauk",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-cicayur": {
    x: 118,
    y: 600,
    label: "Cicayur",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-jatake": {
    x: 98,
    y: 628,
    label: "Jatake (BSD)",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
    major: true,
  },
  "krl-parung-panjang": {
    x: 78,
    y: 656,
    label: "Parung Panjang",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
    major: true,
  },
  "krl-cilejit": {
    x: 58,
    y: 684,
    label: "Cilejit",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
  },
  "krl-daru": {
    x: 42,
    y: 706,
  },
  "krl-tenjo": {
    x: 34,
    y: 720,
  },
  "krl-tigaraksa": {
    x: 68,
    y: 734,
    label: "Tigaraksa",
    labelDx: 0,
    labelDy: 18,
    anchor: "middle",
  },
  "krl-cikoya": {
    x: 114,
    y: 734,
  },
  "krl-maja": {
    x: 158,
    y: 734,
    label: "Maja",
    labelDx: 0,
    labelDy: 18,
    anchor: "middle",
  },
  "krl-citeras": {
    x: 200,
    y: 734,
  },
  "krl-rangkasbitung": {
    x: 248,
    y: 734,
    label: "Rangkasbitung",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
    major: true,
  },

  // ===== MRT JAKARTA (NORTH–SOUTH) =====
  "mrt-bundaran-hi": {
    x: 502,
    y: 244,
    label: "Bundaran HI",
    labelDx: -13,
    labelDy: 4,
    anchor: "end",
    major: true,
    brtBadge: "TJ 1",
  },
  "mrt-setiabudi-astra": {
    x: 502,
    y: 382,
    label: "Setiabudi Astra",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "mrt-benhil": {
    x: 502,
    y: 416,
    label: "Bendungan Hilir",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "mrt-istora": {
    x: 502,
    y: 450,
    label: "Istora Mandiri",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "mrt-senayan": {
    x: 502,
    y: 484,
    label: "Senayan",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "mrt-asean": {
    x: 502,
    y: 518,
    label: "ASEAN (CSW)",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
    major: true,
    brtBadge: "TJ 13",
  },
  "mrt-blok-m": {
    x: 502,
    y: 552,
    label: "Blok M BCA",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
    major: true,
  },
  "mrt-blok-a": {
    x: 502,
    y: 586,
    label: "Blok A",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "mrt-haji-nawi": {
    x: 472,
    y: 620,
    label: "Haji Nawi",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "mrt-cipete-raya": {
    x: 438,
    y: 652,
    label: "Cipete Raya",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "mrt-fatmawati": {
    x: 392,
    y: 682,
    label: "Fatmawati",
    labelDx: 0,
    labelDy: 20,
    anchor: "middle",
  },
  "mrt-lebak-bulus": {
    x: 320,
    y: 682,
    label: "Lebak Bulus",
    labelDx: 0,
    labelDy: 20,
    anchor: "middle",
    major: true,
  },

  // ===== KRL BOGOR & CABANG NAMBO =====
  "krl-jayakarta": {
    x: 546,
    y: 160,
    label: "Jayakarta",
    labelDx: 10,
    labelDy: 4,
    anchor: "start",
  },
  "krl-mangga-besar": {
    x: 568,
    y: 180,
    label: "Mangga Besar",
    labelDx: 10,
    labelDy: 4,
    anchor: "start",
  },
  "krl-sawah-besar": {
    x: 598,
    y: 202,
    label: "Sawah Besar",
    labelDx: 10,
    labelDy: 4,
    anchor: "start",
  },
  "krl-juanda": {
    x: 632,
    y: 230,
    label: "Juanda",
    labelDx: 10,
    labelDy: 4,
    anchor: "start",
  },
  "krl-gondangdia": {
    x: 668,
    y: 258,
    label: "Gondangdia",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-cikini": {
    x: 668,
    y: 288,
    label: "Cikini",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-tebet": {
    x: 668,
    y: 374,
    label: "Tebet",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
  },
  "krl-cawang": {
    x: 668,
    y: 446,
    label: "Cawang",
    labelDx: -14,
    labelDy: 4,
    anchor: "end",
    major: true,
  },
  "krl-kalibata": {
    x: 668,
    y: 478,
    label: "Duren Kalibata",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-pasar-minggu-baru": {
    x: 668,
    y: 504,
    label: "Ps. Minggu Baru",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-pasar-minggu": {
    x: 668,
    y: 530,
    label: "Pasar Minggu",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-tanjung-barat": {
    x: 668,
    y: 556,
    label: "Tanjung Barat",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-lenteng-agung": {
    x: 668,
    y: 582,
    label: "Lenteng Agung",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-universitas-pancasila": {
    x: 668,
    y: 604,
    label: "Univ. Pancasila",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-ui": {
    x: 668,
    y: 626,
    label: "Univ. Indonesia",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-pondok-cina": {
    x: 668,
    y: 648,
    label: "Pondok Cina",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-depok-baru": {
    x: 668,
    y: 676,
    label: "Depok Baru",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-depok": {
    x: 668,
    y: 704,
    label: "Depok",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
  },
  "krl-citayam": {
    x: 668,
    y: 734,
    label: "Citayam",
    labelDx: 0,
    labelDy: 20,
    anchor: "middle",
    major: true,
  },
  "krl-bojong-gede": {
    x: 598,
    y: 734,
    label: "Bojong Gede",
    labelDx: 0,
    labelDy: 20,
    anchor: "middle",
  },
  "krl-cilebut": {
    x: 530,
    y: 734,
    label: "Cilebut",
    labelDx: 0,
    labelDy: -12,
    anchor: "middle",
  },
  "krl-bogor": {
    x: 462,
    y: 734,
    label: "Bogor",
    labelDx: -12,
    labelDy: 4,
    anchor: "end",
    major: true,
  },
  "krl-pondok-rajeg": {
    x: 754,
    y: 734,
    label: "Pd. Rajeg",
    labelDx: 0,
    labelDy: 20,
    anchor: "middle",
  },
  "krl-cibinong": {
    x: 842,
    y: 734,
    label: "Cibinong",
    labelDx: 0,
    labelDy: -12,
    anchor: "middle",
  },
  "krl-nambo": {
    x: 924,
    y: 734,
    label: "Nambo",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
    major: true,
  },

  // ===== LRT JABODEBEK (CIBUBUR & BEKASI) =====
  "lrtjbd-setiabudi": {
    x: 562,
    y: 382,
    label: "Setiabudi",
    labelDx: 10,
    labelDy: -6,
    anchor: "start",
  },
  "lrtjbd-rasuna-said": {
    x: 586,
    y: 408,
    label: "Rasuna Said",
    labelDx: 10,
    labelDy: -4,
    anchor: "start",
  },
  "lrtjbd-kuningan": {
    x: 586,
    y: 446,
    label: "Kuningan",
    labelDx: -10,
    labelDy: 16,
    anchor: "end",
  },
  "lrtjbd-pancoran": {
    x: 626,
    y: 468,
    label: "Pancoran",
    labelDx: -10,
    labelDy: 16,
    anchor: "end",
  },
  "lrtjbd-cikoko": {
    x: 702,
    y: 446,
    label: "Cikoko",
    labelDx: 0,
    labelDy: -13,
    anchor: "middle",
    major: true,
  },
  "lrtjbd-ciliwung": {
    x: 738,
    y: 446,
    label: "Ciliwung",
    labelDx: 0,
    labelDy: 19,
    anchor: "middle",
  },
  "lrtjbd-cawang": {
    x: 778,
    y: 446,
    label: "LRT Cawang",
    labelDx: 0,
    labelDy: -14,
    anchor: "middle",
    major: true,
  },
  "lrtjbd-halim": {
    x: 856,
    y: 446,
    label: "Halim (Whoosh)",
    labelDx: 0,
    labelDy: -14,
    anchor: "middle",
    major: true,
  },
  "lrtjbd-jatibening-baru": {
    x: 928,
    y: 446,
    label: "Jatibening",
    labelDx: 0,
    labelDy: 20,
    anchor: "middle",
  },
  "lrtjbd-cikunir-1": {
    x: 984,
    y: 446,
    label: "Cikunir 1",
    labelDx: 0,
    labelDy: -13,
    anchor: "middle",
  },
  "lrtjbd-cikunir-2": {
    x: 1038,
    y: 446,
    label: "Cikunir 2",
    labelDx: 0,
    labelDy: 20,
    anchor: "middle",
  },
  "lrtjbd-bekasi-barat": {
    x: 1102,
    y: 446,
    label: "Bekasi Barat",
    labelDx: 0,
    labelDy: -14,
    anchor: "middle",
    major: true,
  },
  "lrtjbd-jatimulya": {
    x: 1178,
    y: 446,
    label: "Jatimulya",
    labelDx: 0,
    labelDy: 20,
    anchor: "middle",
    major: true,
  },
  "lrtjbd-tmii": {
    x: 834,
    y: 506,
    label: "TMII",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
  },
  "lrtjbd-kampung-rambutan": {
    x: 834,
    y: 556,
    label: "Kp. Rambutan",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
  },
  "lrtjbd-ciracas": {
    x: 834,
    y: 604,
    label: "Ciracas",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
  },
  "lrtjbd-harjamukti": {
    x: 834,
    y: 654,
    label: "Harjamukti (Cibubur)",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
    major: true,
  },

  // ===== LRT JAKARTA FASE 1A + 1B (KELAPA GADING – MANGGARAI) =====
  "lrtjkt-pegangsaan-dua": {
    x: 1126,
    y: 86,
    label: "Pegangsaan Dua",
    labelDx: 0,
    labelDy: -14,
    anchor: "middle",
    major: true,
  },
  "lrtjkt-boulevard-utara": {
    x: 1068,
    y: 118,
    label: "Kelapa Gading",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
    major: true,
  },
  "lrtjkt-boulevard-selatan": {
    x: 1020,
    y: 144,
    label: "Blvd. Selatan",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
  },
  "lrtjkt-pulomas": {
    x: 974,
    y: 168,
    label: "Pulomas",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
  },
  "lrtjkt-equestrian": {
    x: 932,
    y: 192,
    label: "Equestrian",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
  },
  "lrtjkt-velodrome": {
    x: 888,
    y: 216,
    label: "Velodrome",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
    major: true,
  },
  "lrtjkt-rawamangun": {
    x: 844,
    y: 240,
    label: "Rawamangun",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
  },
  "lrtjkt-pramuka": {
    x: 800,
    y: 264,
    label: "Pramuka",
    labelDx: 12,
    labelDy: 4,
    anchor: "start",
  },
  "lrtjkt-kayu-manis": {
    x: 756,
    y: 284,
    label: "Kayu Manis",
    labelDx: -10,
    labelDy: -8,
    anchor: "end",
  },
  "lrtjkt-matraman": {
    x: 712,
    y: 300,
    label: "LRT Matraman",
    labelDx: -10,
    labelDy: -10,
    anchor: "end",
  },
};

const RAIL_MODES: TransitMode[] = [
  "krl",
  "mrt",
  "lrt_jabodebek",
  "lrt_jakarta",
  "ka_bandara",
];

// Interchange visual connectors between adjacent rail hub stations
const INTERCHANGE_BRIDGES: Array<[string, string]> = [
  ["krl-sudirman", "mrt-dukuh-atas"],
  ["mrt-dukuh-atas", "lrtjbd-dukuh-atas"],
  ["krl-cawang", "lrtjbd-cikoko"],
  ["krl-matraman", "lrtjkt-matraman"],
];

function buildLinePolyline(lineId: string, stationIds: string[]): string {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < stationIds.length; i++) {
    const id = stationIds[i];
    const node = SCHEMATIC_NODES[id];
    if (!node) continue;

    // Slight parallel offset so overlapping shared trunks remain distinct
    let dx = 0;
    let dy = 0;
    if (lineId === "lrtjbd-bekasi" && i <= 7) {
      dy = 3.2;
    } else if (lineId === "lrtjbd-cibubur" && i <= 7) {
      dy = -3.2;
    } else if (lineId === "ka-bandara-soetta") {
      dy = -6;
    }

    // Add clean octilinear bends on long diagonal transitions
    if (
      lineId === "krl-cikarang-manggarai" &&
      stationIds[i - 1] === "krl-angke" &&
      id === "krl-kampung-bandan"
    ) {
      pts.push([457, 92]);
    }
    if (
      lineId === "krl-cikarang-senen" &&
      stationIds[i - 1] === "krl-rajawali" &&
      id === "krl-kampung-bandan"
    ) {
      pts.push([615, 92]);
    }
    if (
      lineId === "ka-bandara-soetta" &&
      stationIds[i - 1] === "kab-bni-city" &&
      id === "krl-duri"
    ) {
      pts.push([325, 314]);
    }

    pts.push([node.x + dx, node.y + dy]);
  }
  return pts.map(([x, y]) => `${x},${y}`).join(" ");
}

// Precompute static rail polylines and station primary colors once at module load
const RAIL_LINES_STATIC = TRANSIT_LINES.filter((l) =>
  RAIL_MODES.includes(l.mode)
);
const PRECOMPUTED_RAIL_POLYLINES: Record<string, string> = {};
const STATION_LINE_COLOR_MAP: Record<string, string> = {};
for (const line of RAIL_LINES_STATIC) {
  PRECOMPUTED_RAIL_POLYLINES[line.id] = buildLinePolyline(
    line.id,
    line.stops.map((s) => s.stationId)
  );
  for (const stop of line.stops) {
    if (!STATION_LINE_COLOR_MAP[stop.stationId]) {
      STATION_LINE_COLOR_MAP[stop.stationId] = line.color;
    }
  }
}

function SchematicRailMap({
  visibleModes,
  selectedLineId,
  selectedRoute,
  selectedStationId,
  waypoints,
  onSelectStation,
  onSelectLine,
  onSwitchToGeoMap,
}: SchematicRailMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [darkTheme, setDarkTheme] = useState(false);
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [isInteracting, setIsInteracting] = useState(false);

  const pointersRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const [hoveredStationId, setHoveredStationId] = useState<string | null>(null);

  const MIN_SCALE = 0.7;
  const MAX_SCALE = 4.2;

  const clampScale = (s: number) =>
    Math.max(MIN_SCALE, Math.min(MAX_SCALE, s));

  // Native non-passive wheel + touch (1-finger pan, 2-finger pinch-zoom, double-tap)
  // Using native TouchEvent guarantees reliable multi-touch on all Android Chrome & iOS Safari devices.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let touchPan: {
      startX: number;
      startY: number;
      origX: number;
      origY: number;
    } | null = null;
    let touchPinch: {
      startDist: number;
      startMidRelX: number;
      startMidRelY: number;
      startScale: number;
      startX: number;
      startY: number;
    } | null = null;
    let touchMoved = false;
    let wasMultiTouch = false;
    let lastTap: { time: number; x: number; y: number } | null = null;

    const getRel = (clientX: number, clientY: number) => {
      const rect = el.getBoundingClientRect();
      return {
        relX: clientX - (rect.left + rect.width / 2),
        relY: clientY - (rect.top + rect.height / 2),
      };
    };

    const startPinch = (t1: Touch, t2: Touch) => {
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const midX = (t1.clientX + t2.clientX) / 2;
      const midY = (t1.clientY + t2.clientY) / 2;
      const { relX, relY } = getRel(midX, midY);
      const cur = viewRef.current;
      touchPinch = {
        startDist: Math.max(10, dist),
        startMidRelX: relX,
        startMidRelY: relY,
        startScale: cur.scale,
        startX: cur.x,
        startY: cur.y,
      };
      touchPan = null;
      wasMultiTouch = true;
      touchMoved = true;
      suppressClickRef.current = true;
      setIsInteracting(true);
    };

    const onTouchStart = (e: TouchEvent) => {
      if ((e.target as HTMLElement | null)?.closest("button")) return;

      if (e.touches.length >= 2) {
        e.preventDefault();
        startPinch(e.touches[0], e.touches[1]);
        return;
      }

      if (e.touches.length === 1) {
        const t = e.touches[0];
        const cur = viewRef.current;
        touchPan = {
          startX: t.clientX,
          startY: t.clientY,
          origX: cur.x,
          origY: cur.y,
        };
        touchPinch = null;
        touchMoved = false;
        wasMultiTouch = false;
        suppressClickRef.current = false;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        if (!touchPinch) {
          startPinch(t1, t2);
          return;
        }
        const currDist = Math.hypot(
          t2.clientX - t1.clientX,
          t2.clientY - t1.clientY
        );
        const currMidX = (t1.clientX + t2.clientX) / 2;
        const currMidY = (t1.clientY + t2.clientY) / 2;
        const { relX: currMidRelX, relY: currMidRelY } = getRel(
          currMidX,
          currMidY
        );

        const nextScale = Math.max(
          MIN_SCALE,
          Math.min(MAX_SCALE, touchPinch.startScale * (currDist / touchPinch.startDist))
        );
        const nextX =
          currMidRelX -
          ((touchPinch.startMidRelX - touchPinch.startX) /
            touchPinch.startScale) *
            nextScale;
        const nextY =
          currMidRelY -
          ((touchPinch.startMidRelY - touchPinch.startY) /
            touchPinch.startScale) *
            nextScale;

        const next = { scale: nextScale, x: nextX, y: nextY };
        viewRef.current = next;
        setView(next);
        return;
      }

      if (e.touches.length === 1 && touchPan) {
        const t = e.touches[0];
        const dx = t.clientX - touchPan.startX;
        const dy = t.clientY - touchPan.startY;
        if (!touchMoved && Math.hypot(dx, dy) > 6) {
          touchMoved = true;
          suppressClickRef.current = true;
          setIsInteracting(true);
        }
        if (touchMoved) {
          e.preventDefault();
          const next = {
            scale: viewRef.current.scale,
            x: touchPan.origX + dx,
            y: touchPan.origY + dy,
          };
          viewRef.current = next;
          setView(next);
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        startPinch(e.touches[0], e.touches[1]);
        return;
      }
      if (e.touches.length === 1) {
        // Seamless transition from 2-finger pinch back to 1-finger pan
        touchPinch = null;
        const t = e.touches[0];
        const cur = viewRef.current;
        touchPan = {
          startX: t.clientX,
          startY: t.clientY,
          origX: cur.x,
          origY: cur.y,
        };
        touchMoved = true;
        return;
      }

      // All fingers lifted
      const finishedMoved = touchMoved;
      const finishedMulti = wasMultiTouch;
      touchPinch = null;
      touchPan = null;
      setIsInteracting(false);

      // Double-tap empty canvas to smoothly zoom in (or reset if already zoomed in)
      if (
        !finishedMoved &&
        !finishedMulti &&
        e.changedTouches.length === 1 &&
        !(e.target as HTMLElement | null)?.closest("[data-station-node]") &&
        !(e.target as HTMLElement | null)?.closest("button")
      ) {
        const t = e.changedTouches[0];
        const now = Date.now();
        if (
          lastTap &&
          now - lastTap.time < 300 &&
          Math.hypot(t.clientX - lastTap.x, t.clientY - lastTap.y) < 36
        ) {
          lastTap = null;
          const cur = viewRef.current;
          if (cur.scale > 2.4) {
            const reset = { scale: 1, x: 0, y: 0 };
            viewRef.current = reset;
            setView(reset);
          } else {
            const nextScale = Math.max(
              MIN_SCALE,
              Math.min(MAX_SCALE, cur.scale * 1.6)
            );
            const { relX, relY } = getRel(t.clientX, t.clientY);
            const nextX = relX - ((relX - cur.x) / cur.scale) * nextScale;
            const nextY = relY - ((relY - cur.y) / cur.scale) * nextScale;
            const next = { scale: nextScale, x: nextX, y: nextY };
            viewRef.current = next;
            setView(next);
          }
        } else {
          lastTap = { time: now, x: t.clientX, y: t.clientY };
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cur = viewRef.current;
      const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
      const nextScale = Math.max(
        MIN_SCALE,
        Math.min(MAX_SCALE, cur.scale * factor)
      );
      const { relX, relY } = getRel(e.clientX, e.clientY);
      const nextX = relX - ((relX - cur.x) / cur.scale) * nextScale;
      const nextY = relY - ((relY - cur.y) / cur.scale) * nextScale;
      const next = { scale: nextScale, x: nextX, y: nextY };
      viewRef.current = next;
      setView(next);
    };

    el.addEventListener("touchstart", onTouchStart, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("wheel", onWheel);
    };
  }, []);

  const railLines = RAIL_LINES_STATIC;

  const visibleModeSet = useMemo(() => new Set(visibleModes), [visibleModes]);

  const activeRouteRailLegs = useMemo<RideLeg[]>(() => {
    if (!selectedRoute) return [];
    return selectedRoute.legs.filter(
      (l): l is RideLeg => l.type === "ride" && RAIL_MODES.includes(l.mode)
    );
  }, [selectedRoute]);

  const routeUsesNonRail = useMemo(() => {
    if (!selectedRoute) return false;
    return selectedRoute.legs.some(
      (l) =>
        (l.type === "ride" && !RAIL_MODES.includes(l.mode)) ||
        (l.type === "access" && l.transportType === "gtfs_feeder")
    );
  }, [selectedRoute]);

  const highlightedStationSet = useMemo(() => {
    const set = new Set<string>();
    activeRouteRailLegs.forEach((leg) =>
      leg.stationIds.forEach((id) => set.add(id))
    );
    if (selectedLineId && !selectedRoute) {
      const line = railLines.find((l) => l.id === selectedLineId);
      line?.stops.forEach((s) => set.add(s.stationId));
    }
    return set;
  }, [activeRouteRailLegs, selectedLineId, selectedRoute, railLines]);

  const waypointMarkers = useMemo(() => {
    const markers: Array<{
      badge: string;
      x: number;
      y: number;
      color: string;
      name: string;
    }> = [];
    const total = waypoints.length;
    waypoints.forEach((pt, idx) => {
      if (!pt?.stationId) return;
      const coord = SCHEMATIC_NODES[pt.stationId];
      if (!coord) return;
      const color =
        idx === 0
          ? "#15803D"
          : idx === total - 1
          ? "#B91C1C"
          : "#0284C7";
      markers.push({
        badge: WAYPOINT_BADGES[idx] ?? String(idx + 1),
        x: coord.x,
        y: coord.y,
        color,
        name: pt.name,
      });
    });
    return markers;
  }, [waypoints]);

  const hasHighlight = Boolean(
    activeRouteRailLegs.length > 0 ||
      (selectedLineId && railLines.some((l) => l.id === selectedLineId))
  );

  // Mouse / Pen drag-to-pan (touch gestures handled natively via TouchEvent above)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    if ((e.target as HTMLElement).closest("button")) return;

    suppressClickRef.current = false;
    const cur = viewRef.current;
    pointersRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: cur.x,
      origY: cur.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    if (!pointersRef.current || pointersRef.current.pointerId !== e.pointerId) {
      return;
    }

    const dx = e.clientX - pointersRef.current.startX;
    const dy = e.clientY - pointersRef.current.startY;
    if (!suppressClickRef.current && Math.hypot(dx, dy) > 5) {
      suppressClickRef.current = true;
      setIsInteracting(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    if (suppressClickRef.current) {
      const next = {
        scale: viewRef.current.scale,
        x: pointersRef.current.origX + dx,
        y: pointersRef.current.origY + dy,
      };
      viewRef.current = next;
      setView(next);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    pointersRef.current = null;
    setIsInteracting(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const zoomByStep = (delta: number) => {
    const cur = viewRef.current;
    const nextScale = clampScale(+(cur.scale + delta).toFixed(2));
    const ratio = nextScale / cur.scale;
    const next = { scale: nextScale, x: cur.x * ratio, y: cur.y * ratio };
    viewRef.current = next;
    setView(next);
  };

  const resetView = () => {
    const next = { scale: 1, x: 0, y: 0 };
    viewRef.current = next;
    setView(next);
  };

  const bgClass = darkTheme ? "bg-[#0F172A]" : "bg-[#FAF9F7]";
  const textColor = darkTheme ? "#F1F5F9" : "#18181B";
  const mutedTextColor = darkTheme ? "#94A3B8" : "#52525B";
  const nodeFill = darkTheme ? "#0F172A" : "#FFFFFF";
  const gridStroke = darkTheme
    ? "rgba(255,255,255,0.045)"
    : "rgba(24,24,27,0.05)";

  const hoveredStation = hoveredStationId
    ? STATION_MAP[hoveredStationId] ?? null
    : null;

  // Memoize SVG scene so 60fps pinch-zoom & pan only updates GPU transform (0 SVG reconciliation)
  const svgDiagram = useMemo(
    () => (
      <svg
        viewBox="0 0 1265 785"
        style={{ touchAction: "none" }}
        className="w-full h-full max-w-[1440px] max-h-[92vh]"
        role="img"
        aria-label="Diagram Skematik Jaringan Rel Jabodetabek"
      >
        <defs>
          <pattern
            id="schematic-grid"
            width="36"
            height="36"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 36 0 L 0 0 0 36"
              fill="none"
              stroke={gridStroke}
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="1265" height="785" fill="url(#schematic-grid)" />

        {/* Subtle Compass / Region Watermarks */}
        <text
          x="44"
          y="60"
          fontSize="11"
          fontWeight="700"
          letterSpacing="1.6"
          fill={mutedTextColor}
          opacity="0.5"
        >
          TANGERANG &amp; SOETTA
        </text>
        <text
          x="1040"
          y="60"
          fontSize="11"
          fontWeight="700"
          letterSpacing="1.6"
          fill={mutedTextColor}
          opacity="0.5"
        >
          JAKARTA UTARA
        </text>
        <text
          x="1090"
          y="376"
          fontSize="11"
          fontWeight="700"
          letterSpacing="1.6"
          fill={mutedTextColor}
          opacity="0.5"
        >
          BEKASI &amp; CIKARANG
        </text>
        <text
          x="44"
          y="485"
          fontSize="11"
          fontWeight="700"
          letterSpacing="1.6"
          fill={mutedTextColor}
          opacity="0.5"
        >
          SERPONG &amp; RANGKASBITUNG
        </text>

        {/* Base Rail Lines */}
        {railLines.map((line) => {
          if (!visibleModeSet.has(line.mode)) return null;
          const pointsStr = PRECOMPUTED_RAIL_POLYLINES[line.id];
          if (!pointsStr) return null;

          const isFocusedLine = !selectedRoute && selectedLineId === line.id;
          const dimmed = hasHighlight && !isFocusedLine;

          return (
            <g
              key={line.id}
              onClick={(e) => {
                e.stopPropagation();
                if (suppressClickRef.current) return;
                onSelectLine(line.id);
              }}
              className="cursor-pointer"
              opacity={dimmed ? 0.16 : 0.92}
            >
              <polyline
                points={pointsStr}
                fill="none"
                stroke={line.color}
                strokeWidth={isFocusedLine ? 7 : 5}
                strokeDasharray={
                  line.mode === "ka_bandara" ? "9 6" : undefined
                }
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })}

        {/* Interchange Hub Bridges */}
        {INTERCHANGE_BRIDGES.map(([aId, bId]) => {
          const a = SCHEMATIC_NODES[aId];
          const b = SCHEMATIC_NODES[bId];
          if (!a || !b) return null;
          return (
            <line
              key={`${aId}-${bId}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={textColor}
              strokeWidth="7"
              strokeLinecap="round"
              opacity={hasHighlight ? 0.25 : 0.85}
            />
          );
        })}

        {/* Highlighted Active Route Rail Segments */}
        {activeRouteRailLegs.map((leg, idx) => {
          const pts = buildLinePolyline(leg.lineId, leg.stationIds);
          if (!pts) return null;
          return (
            <g key={`active-leg-${idx}`}>
              <polyline
                points={pts}
                fill="none"
                stroke={nodeFill}
                strokeWidth="12"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points={pts}
                fill="none"
                stroke={leg.color}
                strokeWidth="7.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          );
        })}

        {/* Station Nodes & Labels */}
        {Object.entries(SCHEMATIC_NODES).map(([stId, node]) => {
          const station = STATION_MAP[stId];
          if (!station) return null;
          const visible = station.modes.some((m) => visibleModeSet.has(m));
          if (!visible) return null;

          const isSelected = selectedStationId === stId;
          const isHighlighted = highlightedStationSet.has(stId);
          const dimmed = hasHighlight && !isHighlighted && !isSelected;
          const strokeColor = isSelected
            ? "#18181B"
            : node.major
            ? textColor
            : STATION_LINE_COLOR_MAP[stId] ?? textColor;

          return (
            <g
              key={stId}
              data-station-node="true"
              onClick={(e) => {
                e.stopPropagation();
                if (suppressClickRef.current) return;
                onSelectStation(stId);
              }}
              onMouseEnter={() => setHoveredStationId(stId)}
              onMouseLeave={() => setHoveredStationId(null)}
              className="cursor-pointer"
              opacity={dimmed ? 0.24 : 1}
            >
              {/* Invisible generous hit area for touch/mouse */}
              <circle cx={node.x} cy={node.y} r="13" fill="transparent" />

              {node.major ? (
                <rect
                  x={node.x - 6.5}
                  y={node.y - 6.5}
                  width="13"
                  height="13"
                  rx="6.5"
                  fill={isSelected ? "#18181B" : nodeFill}
                  stroke={isSelected ? "#FFFFFF" : strokeColor}
                  strokeWidth={isSelected ? 3 : 2.6}
                />
              ) : (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={isSelected ? 6.5 : isHighlighted ? 5.2 : 4.2}
                  fill={isSelected ? "#18181B" : nodeFill}
                  stroke={isSelected ? "#FFFFFF" : strokeColor}
                  strokeWidth={isSelected ? 2.8 : 2.2}
                />
              )}

              {node.label && (
                <text
                  x={node.x + (node.labelDx ?? 0)}
                  y={node.y + (node.labelDy ?? -12)}
                  textAnchor={node.anchor ?? "middle"}
                  fontSize={node.major ? "11.5" : "10"}
                  fontWeight={node.major || isHighlighted ? "700" : "500"}
                  fill={node.major || isHighlighted ? textColor : mutedTextColor}
                  paintOrder="stroke"
                  stroke={nodeFill}
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                >
                  {node.label}
                </text>
              )}

              {node.brtBadge && !dimmed && (
                <g transform={`translate(${node.x + 10}, ${node.y + 8})`}>
                  <rect
                    x="0"
                    y="0"
                    width={node.brtBadge.length * 5.6 + 8}
                    height="13"
                    rx="3"
                    fill="#0284C7"
                    opacity="0.92"
                  />
                  <text
                    x="4"
                    y="9.5"
                    fontSize="8.5"
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {node.brtBadge}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Multi-Stop Waypoint Pins (A, B, C, D, E) */}
        {waypointMarkers.map((wp) => (
          <g key={`wp-pin-${wp.badge}-${wp.x}-${wp.y}`}>
            <circle
              cx={wp.x}
              cy={wp.y - 16}
              r="11"
              fill={wp.color}
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            <text
              x={wp.x}
              y={wp.y - 12}
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill="#FFFFFF"
            >
              {wp.badge}
            </text>
          </g>
        ))}
      </svg>
    ),
    [
      railLines,
      visibleModeSet,
      selectedLineId,
      selectedRoute,
      activeRouteRailLegs,
      highlightedStationSet,
      waypointMarkers,
      selectedStationId,
      hasHighlight,
      gridStroke,
      mutedTextColor,
      textColor,
      nodeFill,
      onSelectLine,
      onSelectStation,
    ]
  );

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{ touchAction: "none" }}
      className={`relative w-full h-full overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing ${bgClass} transition-colors duration-200`}
    >
      {/* Interactive Pan/Zoom SVG Stage */}
      <div
        className="w-full h-full flex items-center justify-center will-change-transform"
        style={{
          touchAction: "none",
          transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
          transformOrigin: "center center",
          transition: isInteracting ? "none" : "transform 160ms ease-out",
        }}
      >
        {svgDiagram}
      </div>

      {/* Top-right Theme & Zoom Controls (Row 2 right on mobile, below Peta/Skematik on desktop) */}
      <div className="absolute top-[54px] md:top-14 right-3 z-20 flex flex-col items-end gap-1.5">
        <div className="bg-white/95 backdrop-blur border border-zinc-200 rounded-xl p-1 shadow-sm flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => setDarkTheme((d) => !d)}
            title={darkTheme ? "Tema Terang" : "Tema Gelap"}
            className="p-2 rounded-lg text-zinc-700 hover:bg-zinc-100 transition"
          >
            {darkTheme ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => zoomByStep(0.35)}
            title="Perbesar diagram"
            className="p-2 rounded-lg text-zinc-700 hover:bg-zinc-100 transition"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => zoomByStep(-0.35)}
            title="Perkecil diagram"
            className="p-2 rounded-lg text-zinc-700 hover:bg-zinc-100 transition"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetView}
            title="Reset posisi & zoom diagram"
            className="p-2 rounded-lg text-zinc-700 hover:bg-zinc-100 transition"
          >
            <Compass className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom-left Compact Legend + Hover Readout + Non-Rail Helper */}
      <div className="hidden md:flex flex-col items-start gap-2 absolute bottom-6 left-3 right-14 z-20 max-w-[680px] pointer-events-none">
        {routeUsesNonRail && (
          <div className="flex items-center gap-2 bg-white/95 backdrop-blur border border-amber-300 rounded-xl px-3 py-1.5 shadow-sm text-[11px] text-amber-950 pointer-events-auto">
            <span>
              Rute aktif juga memakai koridor Transjakarta / Mikrotrans.
            </span>
            <button
              type="button"
              onClick={onSwitchToGeoMap}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 text-white font-bold text-[10.5px] shrink-0"
            >
              <MapIcon className="w-3 h-3" />
              Lihat di Peta Jalan
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-white/95 backdrop-blur border border-zinc-200 rounded-xl px-3 py-2 shadow-sm text-[11px] text-zinc-700 pointer-events-auto">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-zinc-900">
            <TrainFront className="w-3.5 h-3.5" />
            Skematik Rel (SVG 100% Lokal)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-1 rounded-full bg-[#C81E3A]" />
            KRL Bogor
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-1 rounded-full bg-[#0284C7]" />
            KRL Cikarang
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-1 rounded-full bg-[#15803D]" />
            Rangkasbitung
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-1 rounded-full bg-[#B45309]" />
            Tangerang
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-1 rounded-full bg-[#0C4A6E]" />
            MRT
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-1 rounded-full bg-[#3730A3]" />
            LRT JBD
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-1 rounded-full bg-[#C2410C]" />
            LRT JKT 1B
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 border-t-2 border-dashed border-[#6D28D9]" />
            KA Bandara
          </span>
        </div>

        {hoveredStation && (
          <div className="bg-zinc-900 text-white rounded-lg px-3 py-1.5 text-[11px] font-semibold shadow-md">
            {hoveredStation.name}{" "}
            <span className="text-zinc-400 font-normal">
              · {hoveredStation.area} (klik untuk detail &amp; jadikan rute)
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export default React.memo(SchematicRailMap);
