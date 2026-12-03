import React, { useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  ActiveSession,
  AppMode,
  ArchitectDraft,
  BreachTool,
  sectorInQuadrant,
  sectorLabel,
} from "../types/game";
import {
  BuildingSpriteKey,
  PropSpriteKey,
  SpriteAtlas,
  getBiomeThemedSprite,
  isBiomeSpritesWarmed,
  loadSpriteAtlas,
  prewarmBiomeSpritesAsync,
} from "../lib/sprites";

export interface WorldHudSettings {
  showMinimap: boolean;
  showControlsHint: boolean;
  showQuestsBar: boolean;
  showWindAndWeather: boolean;
  minimalMode: boolean;
}

interface VillageTilemapEngineProps {
  vaultId: number;
  vaultName?: string;
  entered: boolean;
  cameraResetNonce: number;
  breachingSector: number | null;
  mode: AppMode;
  session: ActiveSession | null;
  selectedSector: number | null;
  onSelectSector: (sector: number) => void;
  selectedTool: BreachTool;
  hoverQuadrant: number | null;
  hoverLine: { isRow: boolean; index: number } | null;
  architectDraft: ArchitectDraft;
  scanPulse: { id: number; color: string } | null;
  breachFlash: { sector: number; color: string; id: number } | null;
  onInteractLandmark?: (landmarkId: string) => void;
  focusLandmarkRequest?: { id: string; nonce: number } | null;
  onTravelRealm?: (direction: "prev" | "next") => void;
  hudSettings?: WorldHudSettings;
  modalOpen?: boolean;
}

export interface RealmBiome {
  id: string;
  title: string;
  subtitle: string;
  bgFallback: string;
  grass: [string, string, string];
  northGrass: [string, string, string];
  southGrass: [string, string, string];
  bladeColor: string;
  roadShoulder: string;
  roadBase: string;
  roadCenter: string;
  paverA: string;
  paverB: string;
  yardFill: string;
  yardInner: string;
  pondRim: string;
  pondShallow: string;
  pondDeep: string;
  weather: "pollen" | "leaves" | "snow" | "fireflies";
  sunColor: string;
  ambientTint: string | null;
}

export const REALM_BIOMES: RealmBiome[] = [
  {
    id: "spring",
    title: "Oakhaven Glade",
    subtitle: "Sunlit Spring Woodland",
    bgFallback: "#5d8c42",
    grass: ["#8ebd5e", "#83b257", "#78a750"],
    northGrass: ["#6a9a4a", "#76a650", "#5d8c42"],
    southGrass: ["#b8a954", "#9eae56", "#c69e4d"],
    bladeColor: "#5a863e",
    roadShoulder: "#b59a66",
    roadBase: "#e6cfa2",
    roadCenter: "#efe0bc",
    paverA: "#d8c398",
    paverB: "#cbb68a",
    yardFill: "#94c262",
    yardInner: "#a4d170",
    pondRim: "#d9c292",
    pondShallow: "#6ec7d1",
    pondDeep: "#48a6bb",
    weather: "pollen",
    sunColor: "rgba(255, 244, 196, 0.13)",
    ambientTint: null,
  },
  {
    id: "autumn",
    title: "Belltower Highlands",
    subtitle: "Amber Autumn Ridge",
    bgFallback: "#8c6d32",
    grass: ["#c89b4b", "#bc8d42", "#b0823b"],
    northGrass: ["#a67938", "#b3833e", "#94692f"],
    southGrass: ["#d18c45", "#c47c3b", "#b87035"],
    bladeColor: "#855c25",
    roadShoulder: "#8f7556",
    roadBase: "#d6c2a3",
    roadCenter: "#e3d4ba",
    paverA: "#c2ae93",
    paverB: "#b39d82",
    yardFill: "#cfa355",
    yardInner: "#ddb264",
    pondRim: "#c2a278",
    pondShallow: "#5a9eb8",
    pondDeep: "#3d7a96",
    weather: "leaves",
    sunColor: "rgba(255, 196, 112, 0.16)",
    ambientTint: "rgba(180, 92, 32, 0.06)",
  },
  {
    id: "winter",
    title: "Eldermill Frostvale",
    subtitle: "Moonlit Winter Snows",
    bgFallback: "#9ab5c4",
    grass: ["#dce8ef", "#cfe0ea", "#c3d7e3"],
    northGrass: ["#b7cedb", "#c5d9e6", "#a8c2d1"],
    southGrass: ["#e3edf2", "#d4e3ec", "#c9dce8"],
    bladeColor: "#8da9ba",
    roadShoulder: "#8f9fa8",
    roadBase: "#c7cfd4",
    roadCenter: "#d7dfe3",
    paverA: "#aeb9c0",
    paverB: "#9ba8b0",
    yardFill: "#e4eef4",
    yardInner: "#f0f6fa",
    pondRim: "#b4c9d6",
    pondShallow: "#88d0e3",
    pondDeep: "#5fa8c4",
    weather: "snow",
    sunColor: "rgba(210, 238, 255, 0.15)",
    ambientTint: "rgba(42, 74, 116, 0.08)",
  },
  {
    id: "twilight",
    title: "Mossglow Sanctuary",
    subtitle: "Enchanted Twilight Grove",
    bgFallback: "#3a5c4b",
    grass: ["#5b8a6b", "#517d61", "#477057"],
    northGrass: ["#3f6650", "#49735b", "#365946"],
    southGrass: ["#648c6e", "#567d62", "#4c7058"],
    bladeColor: "#335440",
    roadShoulder: "#6e7366",
    roadBase: "#b5b8a6",
    roadCenter: "#c6c9b8",
    paverA: "#9ca190",
    paverB: "#8c9180",
    yardFill: "#659676",
    yardInner: "#74a886",
    pondRim: "#8f9988",
    pondShallow: "#56b8a8",
    pondDeep: "#368c82",
    weather: "fireflies",
    sunColor: "rgba(128, 245, 212, 0.12)",
    ambientTint: "rgba(24, 34, 62, 0.14)",
  },
];

export function getBiomeForVault(vaultId: number): RealmBiome {
  return REALM_BIOMES[Math.max(0, vaultId - 1) % REALM_BIOMES.length];
}

// Expansive Multi-Biome Overworld (strictly clamped camera = ZERO blank edges ever!)
const WORLD_W = 4600;
const WORLD_H = 3200;
const PIXEL_SCALE = 4; // Crisp 4:1 pixel-art terrain grid (1150x800 native pixel canvas!)
// Cozy RPG playable camera scale so buildings tower grandly over your Rogue!
const SAFE_W = 1680;
const SAFE_H = 945;

const PLAZA_CX = Math.round(WORLD_W / 2);
const PLAZA_CY = Math.round(WORLD_H / 2);

interface OrganicPlot {
  pos: number;
  cx: number;
  cy: number;
  footY: number;
  hitR: number;
  yardRx: number;
  yardRy: number;
}

/**
 * Generates 16 organically scattered, NON-SYMMETRICAL building positions for each Realm!
 * No rigid grid boxes, no straight waffle lanes — each cottage sits naturally in its quadrant
 * with generous breathing room and unique winding footpaths per Realm!
 */
function buildOrganicPlots(vaultId: number, biomeId: string): OrganicPlot[] {
  let seed = vaultId * 104729 + biomeId.charCodeAt(0) * 7919 + 31337;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Generous neighborhood centers for grand 340-425px RPG buildings!
  const colAnchors = [PLAZA_CX - 940, PLAZA_CX - 430, PLAZA_CX + 430, PLAZA_CX + 940];
  const rowAnchors = [PLAZA_CY - 730, PLAZA_CY - 305, PLAZA_CY + 305, PLAZA_CY + 730];

  const plots: OrganicPlot[] = [];
  for (let pos = 0; pos < 16; pos++) {
    const row = Math.floor(pos / 4);
    const col = pos % 4;

    // Large organic scatter so NO two buildings sit in a rigid aligned row or column!
    const scatterX = (rand() - 0.5) * 210 + (row % 2 === 0 ? -48 : 48);
    const scatterY = (rand() - 0.5) * 145 + (col % 2 === 0 ? -40 : 40);

    let cx = Math.round(colAnchors[col] + scatterX);
    let cy = Math.round(rowAnchors[row] + scatterY);

    // Keep clear of the central Village Plaza circle
    const distPlaza = Math.hypot(cx - PLAZA_CX, cy - PLAZA_CY);
    if (distPlaza < 330) {
      const ang = Math.atan2(cy - PLAZA_CY, cx - PLAZA_CX);
      cx = Math.round(PLAZA_CX + Math.cos(ang) * 340);
      cy = Math.round(PLAZA_CY + Math.sin(ang) * 340);
    }

    plots.push({
      pos,
      cx,
      cy,
      footY: cy + 108,
      hitR: 152,
      yardRx: 152 + Math.round(rand() * 32),
      yardRy: 108 + Math.round(rand() * 24),
    });
  }

  // Gentle repulsion pass so grand 340-425px buildings NEVER crowd or overlap each other!
  for (let iter = 0; iter < 8; iter++) {
    for (let i = 0; i < plots.length; i++) {
      for (let j = i + 1; j < plots.length; j++) {
        const dx = plots[j].cx - plots[i].cx;
        const dy = plots[j].cy - plots[i].cy;
        const dist = Math.hypot(dx, dy);
        const minDist = 425;
        if (dist < minDist && dist > 0.1) {
          const push = (minDist - dist) * 0.52;
          const nx = dx / dist;
          const ny = dy / dist;
          plots[i].cx = Math.round(plots[i].cx - nx * push);
          plots[i].cy = Math.round(plots[i].cy - ny * push);
          plots[j].cx = Math.round(plots[j].cx + nx * push);
          plots[j].cy = Math.round(plots[j].cy + ny * push);
        }
      }
    }
  }
  for (const pl of plots) {
    pl.footY = pl.cy + 108;
  }
  return plots;
}

interface InteractiveLandmark {
  id: string;
  label: string;
  x: number;
  y: number;
  radius: number;
}

function getInteractiveLandmarks(biomeId: string): InteractiveLandmark[] {
  const travelGates: InteractiveLandmark[] = [
    { id: "travelWest", label: "← Travel to Prev Land", x: 340, y: PLAZA_CY, radius: 120 },
    { id: "travelEast", label: "Travel to Next Land →", x: WORLD_W - 340, y: PLAZA_CY, radius: 120 },
  ];
  if (biomeId === "autumn") {
    return [
      { id: "waystone", label: "Highland Waystone", x: PLAZA_CX, y: PLAZA_CY - 1020, radius: 118 },
      { id: "noticeBoard", label: "Guild Quest Board", x: PLAZA_CX + 185, y: PLAZA_CY + 920, radius: 105 },
      { id: "well", label: "Autumn Hearth Plaza", x: PLAZA_CX, y: PLAZA_CY, radius: 92 },
      { id: "scarecrow", label: "Old Strawhat", x: PLAZA_CX - 1340, y: PLAZA_CY - 440, radius: 110 },
      ...travelGates,
    ];
  }
  if (biomeId === "winter") {
    return [
      { id: "waystone", label: "Glacial Island Waystone", x: PLAZA_CX, y: PLAZA_CY - 1140, radius: 125 },
      { id: "noticeBoard", label: "Frostvale Guild Board", x: PLAZA_CX - 185, y: PLAZA_CY + 920, radius: 105 },
      { id: "well", label: "Runestone Square", x: PLAZA_CX, y: PLAZA_CY, radius: 92 },
      ...travelGates,
    ];
  }
  if (biomeId === "twilight") {
    return [
      { id: "waystone", label: "Twilight Waystone", x: PLAZA_CX - 1320, y: PLAZA_CY - 380, radius: 118 },
      { id: "noticeBoard", label: "Sanctuary Guild Board", x: PLAZA_CX - 175, y: PLAZA_CY - 900, radius: 105 },
      { id: "well", label: "Mossglow Shrine Plaza", x: PLAZA_CX, y: PLAZA_CY, radius: 92 },
      ...travelGates,
    ];
  }
  return [
    { id: "waystone", label: "Ancient Waystone", x: PLAZA_CX, y: PLAZA_CY - 1060, radius: 118 },
    { id: "noticeBoard", label: "Guild Quest Board", x: PLAZA_CX - 180, y: PLAZA_CY + 920, radius: 105 },
    { id: "well", label: "Wishing Well", x: PLAZA_CX, y: PLAZA_CY, radius: 90 },
    { id: "scarecrow", label: "Old Strawhat", x: PLAZA_CX + 1480, y: PLAZA_CY - 560, radius: 110 },
    ...travelGates,
  ];
}

// 16 completely unique grand modular village buildings (ZERO duplicates!)
const BASE_BUILDING_SLOTS: BuildingSpriteKey[] = [
  "bellTower",
  "windmill",
  "bakery",
  "library",
  "apothecary",
  "inn",
  "conservatory",
  "blacksmith",
  "market",
  "gazebo",
  "tavern",
  "campOutpost",
  "shrine",
  "stable",
  "apiary",
  "cottage",
];

const SLOT_DISPLAY_NAMES: Record<BuildingSpriteKey, string> = {
  bellTower: "Bell Tower",
  windmill: "Old Windmill",
  bakery: "Stone Bakery",
  library: "Sage Library",
  apothecary: "Herb Apothecary",
  inn: "Golden Stag Inn",
  conservatory: "Glass Conservatory",
  blacksmith: "Blacksmith Forge",
  market: "Market Pavilion",
  gazebo: "Vine Gazebo",
  tavern: "Cider Tavern",
  campOutpost: "Campfire Outpost",
  shrine: "Mossy Shrine",
  stable: "Timber Stable",
  apiary: "Honey Apiary",
  cottage: "Woodland Cottage",
};

function getVaultBuildingSlots(vaultId: number): BuildingSpriteKey[] {
  const arr = [...BASE_BUILDING_SLOTS];
  if (vaultId <= 1) return arr;
  let s = vaultId * 7919 + 1337;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface TerrainBundle {
  canvas: HTMLCanvasElement;
  waterMask: Uint8Array;
  solidMask: Uint8Array;
  pw: number;
  ph: number;
}

const terrainBundleCache = new Map<string, TerrainBundle>();

function hexToAbgr(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (255 << 24) | (b << 16) | (g << 8) | r;
}

/**
 * Bakes the entire 4600x3200 Multi-Biome Kingdom onto a native 1150x800 CRISP PIXEL-ART canvas,
 * PLUS exact 2D waterMask & solidMask collision physics (blocking water, bridge railings & buildings)!
 */
function buildPixelTerrainBundle(
  vaultId: number,
  biome: RealmBiome,
  plots: OrganicPlot[]
): TerrainBundle {
  const cacheKey = `${vaultId}:${biome.id}`;
  const cached = terrainBundleCache.get(cacheKey);
  if (cached) return cached;

  const pw = Math.floor(WORLD_W / PIXEL_SCALE);
  const ph = Math.floor(WORLD_H / PIXEL_SCALE);
  const c = document.createElement("canvas");
  c.width = pw;
  c.height = ph;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  const waterMask = new Uint8Array(pw * ph);
  const solidMask = new Uint8Array(pw * ph);

  const p = (v: number) => Math.round(v / PIXEL_SCALE);

  let seed = 424242 + biome.id.charCodeAt(0) * 1337;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // 1. Ultra-Fast Direct ImageData Pixel-Art Meadow (~4ms instead of 450ms!)
  const southStartY = p(PLAZA_CY + 980);
  const northEndY = p(PLAZA_CY - 960);
  const grassU32 = biome.grass.map(hexToAbgr);
  const northU32 = biome.northGrass.map(hexToAbgr);
  const southU32 = biome.southGrass.map(hexToAbgr);

  const imgData = ctx.createImageData(pw, ph);
  const buf32 = new Uint32Array(imgData.data.buffer);
  for (let y = 0; y < ph; y += 2) {
    const rowOff0 = y * pw;
    const rowOff1 = (y + 1) * pw;
    const hasRow1 = y + 1 < ph;
    for (let x = 0; x < pw; x += 2) {
      const wave =
        Math.sin(x * 0.032 + y * 0.018) * 0.45 +
        Math.cos(x * 0.015 - y * 0.028) * 0.35 +
        Math.sin((x + y) * 0.055) * 0.2;
      const bayer = (((x >> 1) + (y >> 1)) & 1) === 0 ? 0.08 : -0.08;
      const v = wave + bayer;
      const pal =
        y >= southStartY + Math.sin(x * 0.03) * 14
          ? southU32
          : y <= northEndY + Math.cos(x * 0.025) * 14
          ? northU32
          : grassU32;
      const col = v > 0.22 ? pal[0] : v < -0.22 ? pal[2] : pal[1];
      buf32[rowOff0 + x] = col;
      if (x + 1 < pw) buf32[rowOff0 + x + 1] = col;
      if (hasRow1) {
        buf32[rowOff1 + x] = col;
        if (x + 1 < pw) buf32[rowOff1 + x + 1] = col;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // 1B. Soft organic turf variation patches & snowdrift contours (breaks up flat meadow uniformity!)
  const patchLight =
    biome.id === "winter"
      ? "rgba(255, 255, 255, 0.34)"
      : biome.id === "autumn"
      ? "rgba(232, 186, 102, 0.22)"
      : biome.id === "twilight"
      ? "rgba(104, 186, 168, 0.16)"
      : "rgba(186, 224, 114, 0.22)";
  const patchShade =
    biome.id === "winter"
      ? "rgba(154, 188, 210, 0.24)"
      : biome.id === "autumn"
      ? "rgba(130, 82, 34, 0.18)"
      : biome.id === "twilight"
      ? "rgba(24, 52, 62, 0.24)"
      : "rgba(74, 122, 54, 0.18)";
  for (let i = 0; i < 280; i++) {
    const px = Math.floor(rand() * (pw - 24)) + 12;
    const py = Math.floor(rand() * (ph - 20)) + 10;
    const rx = 5 + Math.floor(rand() * 11);
    const ry = 3 + Math.floor(rand() * 7);
    ctx.fillStyle = i % 2 === 0 ? patchLight : patchShade;
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const d2 = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
        if (d2 < 0.85 && (((px + dx + py + dy) & 1) === 0 || d2 < 0.45)) {
          ctx.fillRect(px + dx, py + dy, 1, 1);
        }
      }
    }
  }

  // 1C. Rich hand-crafted pixel grass clumps, clover rosettes, sunlit tips, mossy pebbles & snowdrifts
  const tipHighlight =
    biome.id === "winter"
      ? "#f4fafd"
      : biome.id === "autumn"
      ? "#ecc26c"
      : biome.id === "twilight"
      ? "#76c9b4"
      : "#c6e37a";
  for (let i = 0; i < 2900; i++) {
    const gx = Math.floor(rand() * (pw - 8)) + 4;
    const gy = Math.floor(rand() * (ph - 8)) + 4;
    const kind = rand();
    if (biome.id === "winter") {
      if (kind < 0.48) {
        // Crisp wind-carved snowdrift ripple
        const len = 4 + Math.floor(rand() * 5);
        ctx.fillStyle = "rgba(146, 178, 200, 0.55)";
        ctx.fillRect(gx, gy + 1, len, 1);
        ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
        ctx.fillRect(gx + 1, gy, len - 1, 1);
      } else if (kind < 0.76) {
        // Frosted alpine grass tuft poking through snow
        ctx.fillStyle = biome.bladeColor;
        ctx.fillRect(gx, gy, 1, 2);
        ctx.fillRect(gx + 2, gy - 1, 1, 3);
        ctx.fillStyle = tipHighlight;
        ctx.fillRect(gx + 2, gy - 1, 1, 1);
      } else {
        // Frost-dusted stone pebble
        ctx.fillStyle = "rgba(92, 114, 130, 0.45)";
        ctx.fillRect(gx, gy, 2, 2);
        ctx.fillStyle = "#eef6fa";
        ctx.fillRect(gx, gy, 2, 1);
      }
    } else if (kind < 0.42) {
      // Rich 3-to-4 blade meadow grass clump with root shadow & sunlit tip
      ctx.fillStyle = "rgba(38, 62, 28, 0.24)";
      ctx.fillRect(gx, gy + 2, 5, 1);
      ctx.fillStyle = biome.bladeColor;
      ctx.fillRect(gx, gy, 1, 2);
      ctx.fillRect(gx + 2, gy - 1, 1, 3);
      ctx.fillRect(gx + 4, gy, 1, 2);
      ctx.fillStyle = tipHighlight;
      ctx.fillRect(gx + 2, gy - 1, 1, 1);
      if (rand() > 0.5) ctx.fillRect(gx + 4, gy, 1, 1);
    } else if (kind < 0.66) {
      // Lush 4-leaf clover rosette
      ctx.fillStyle = biome.bladeColor;
      ctx.fillRect(gx, gy, 1, 1);
      ctx.fillRect(gx + 2, gy, 1, 1);
      ctx.fillRect(gx + 1, gy - 1, 1, 1);
      ctx.fillRect(gx + 1, gy + 1, 1, 1);
      ctx.fillStyle = tipHighlight;
      ctx.fillRect(gx + 1, gy, 1, 1);
    } else if (kind < 0.84) {
      // Soft mossy stone pebble with sunlit top edge
      ctx.fillStyle = "rgba(62, 54, 42, 0.34)";
      ctx.fillRect(gx, gy + 1, 3, 1);
      ctx.fillStyle = "rgba(146, 138, 122, 0.45)";
      ctx.fillRect(gx, gy, 2, 1);
    } else if (kind < 0.94) {
      // Fine short turf blades
      ctx.fillStyle = biome.bladeColor;
      ctx.fillRect(gx, gy, 1, 2);
      ctx.fillStyle = tipHighlight;
      ctx.fillRect(gx + 1, gy, 1, 1);
    } else {
      // Tiny woodland twig or forest toadstool speck
      ctx.fillStyle = "rgba(92, 66, 44, 0.48)";
      ctx.fillRect(gx, gy, 3, 1);
      ctx.fillRect(gx + 2, gy + 1, 2, 1);
    }
  }

  // Rich variety of meadow wildflowers (daisies, lavender spikes, tulips, poppies, buttercups, forget-me-nots, snowdrops)
  const meadowSpecies =
    biome.id === "winter"
      ? [
          { type: "snowdrop", petal: "#f4fbff", center: "#94cde6" },
          { type: "holly", petal: "#c93b3b", center: "#f7887e" },
          { type: "crystal", petal: "#d6eefc", center: "#ffffff" },
        ]
      : biome.id === "autumn"
      ? [
          { type: "leaf", petal: "#d96b38", center: "#f0a64f" },
          { type: "leaf", petal: "#e89c3a", center: "#ffd166" },
          { type: "heather", petal: "#a84c7c", center: "#e08eb8" },
          { type: "marigold", petal: "#f0b429", center: "#a84a18" },
          { type: "daisy", petal: "#fff3d6", center: "#d9822b" },
        ]
      : biome.id === "twilight"
      ? [
          { type: "lavender", petal: "#b594ff", center: "#e8dcff" },
          { type: "daisy", petal: "#78f0d0", center: "#e0fff7" },
          { type: "tulip", petal: "#6ec4ff", center: "#d4f0ff" },
          { type: "daisy", petal: "#fff4c8", center: "#f2c14e" },
        ]
      : [
          { type: "daisy", petal: "#fff7df", center: "#e8a324" },
          { type: "poppy", petal: "#e64f45", center: "#3b231e" },
          { type: "lavender", petal: "#9d7be8", center: "#d4c2ff" },
          { type: "tulip", petal: "#f593b2", center: "#ffd1e0" },
          { type: "buttercup", petal: "#ffd447", center: "#c97a16" },
          { type: "forgetmenot", petal: "#7ec8ff", center: "#fff3a1" },
        ];

  for (let i = 0; i < 1150; i++) {
    const fx = Math.floor(rand() * (pw - 10)) + 5;
    const fy = Math.floor(rand() * (ph - 10)) + 5;
    const sp = meadowSpecies[Math.floor(rand() * meadowSpecies.length)];
    const cluster = rand() > 0.68 ? 3 : rand() > 0.36 ? 2 : 1;
    for (let k = 0; k < cluster; k++) {
      const cx = fx + (k === 1 ? 3 : k === 2 ? -3 : 0);
      const cy = fy + (k === 1 ? 2 : k === 2 ? 3 : 0);
      if (sp.type === "leaf" || sp.type === "crystal") {
        ctx.fillStyle = sp.petal;
        ctx.fillRect(cx, cy, 2, 1);
        ctx.fillRect(cx + 1, cy + 1, 2, 1);
      } else if (sp.type === "lavender" || sp.type === "heather") {
        // Tall upright spike blossom
        ctx.fillStyle = biome.bladeColor;
        ctx.fillRect(cx, cy + 1, 1, 2);
        ctx.fillStyle = sp.petal;
        ctx.fillRect(cx, cy - 2, 1, 3);
        ctx.fillRect(cx - 1, cy - 1, 3, 1);
        ctx.fillStyle = sp.center;
        ctx.fillRect(cx, cy - 2, 1, 1);
      } else if (sp.type === "tulip" || sp.type === "snowdrop") {
        // Cupped bell/tulip blossom on slender stem
        ctx.fillStyle = biome.bladeColor;
        ctx.fillRect(cx, cy + 1, 1, 2);
        ctx.fillRect(cx + 1, cy + 2, 1, 1);
        ctx.fillStyle = sp.petal;
        ctx.fillRect(cx - 1, cy - 1, 3, 2);
        ctx.fillStyle = sp.center;
        ctx.fillRect(cx, cy - 1, 1, 1);
      } else if (sp.type === "holly") {
        // Frostvale winter holly berry cluster
        ctx.fillStyle = "#3c694d";
        ctx.fillRect(cx - 1, cy, 3, 2);
        ctx.fillStyle = sp.petal;
        ctx.fillRect(cx, cy, 1, 1);
        ctx.fillRect(cx + 1, cy - 1, 1, 1);
      } else {
        // Classic 4-petal wildflower with stem & center
        ctx.fillStyle = biome.bladeColor;
        ctx.fillRect(cx, cy + 1, 1, 2);
        ctx.fillStyle = sp.petal;
        ctx.fillRect(cx - 1, cy, 3, 1);
        ctx.fillRect(cx, cy - 1, 1, 3);
        ctx.fillStyle = sp.center;
        ctx.fillRect(cx, cy, 1, 1);
      }
    }
  }

  // Helper: Organic wobbly pixel-art blob (ZERO geometric ovals! Optional waterMask write)
  const drawOrganicPixelBlob = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    wobbleSeed: number,
    fill: string,
    outline?: string,
    markWater?: 0 | 1
  ) => {
    const padX = Math.ceil(rx * 1.25);
    const padY = Math.ceil(ry * 1.25);
    for (let dy = -padY; dy <= padY; dy++) {
      for (let dx = -padX; dx <= padX; dx++) {
        const ang = Math.atan2(dy, dx);
        const mod =
          1 +
          0.11 * Math.sin(ang * 3 + wobbleSeed) +
          0.07 * Math.cos(ang * 5 - wobbleSeed * 1.4) +
          0.04 * Math.sin(ang * 7 + wobbleSeed * 0.7);
        const nx = dx / (rx * mod);
        const ny = dy / (ry * mod);
        const d2 = nx * nx + ny * ny;
        if (d2 <= 1) {
          const px = Math.round(cx + dx);
          const py = Math.round(cy + dy);
          ctx.fillStyle = outline && d2 >= 0.89 ? outline : fill;
          ctx.fillRect(px, py, 1, 1);
          if (markWater !== undefined && px >= 0 && px < pw && py >= 0 && py < ph) {
            waterMask[py * pw + px] = markWater;
            solidMask[py * pw + px] = markWater;
          }
        }
      }
    }
  };

  // Helper: Organic winding pixel-art path/stream ribbon (optional waterMask write)
  const drawPixelRibbon = (
    pts: [number, number][],
    halfWidth: number,
    fill: string,
    outline?: string,
    addPavers = false,
    markWater?: 0 | 1
  ) => {
    const drawDisc = (x: number, y: number, r: number, col: string) => {
      const r2 = r * r;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r2) {
            const px = Math.round(x + dx);
            const py = Math.round(y + dy);
            ctx.fillStyle = col;
            ctx.fillRect(px, py, 1, 1);
            if (markWater !== undefined && px >= 0 && px < pw && py >= 0 && py < ph) {
              waterMask[py * pw + px] = markWater;
              solidMask[py * pw + px] = markWater;
            }
          }
        }
      }
    };
    const samplePath = (radius: number, col: string) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        const steps = Math.max(4, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 0.8));
        for (let s = 0; s <= steps; s++) {
          const f = s / steps;
          drawDisc(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, radius, col);
        }
      }
    };
    if (outline) samplePath(halfWidth + 2, outline);
    samplePath(halfWidth, fill);
    if (addPavers) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[i + 1];
        const dist = Math.hypot(x2 - x1, y2 - y1);
        const count = Math.floor(dist / 6);
        for (let k = 0; k < count; k++) {
          const f = rand();
          const ox = (rand() - 0.5) * (halfWidth * 1.4);
          const oy = (rand() - 0.5) * (halfWidth * 1.4);
          const sx = Math.round(x1 + (x2 - x1) * f + ox);
          const sy = Math.round(y1 + (y2 - y1) * f + oy);
          ctx.fillStyle = "#7a6343";
          ctx.fillRect(sx, sy, 4, 3);
          ctx.fillStyle = rand() > 0.5 ? biome.paverA : biome.paverB;
          ctx.fillRect(sx, sy, 3, 2);
        }
      }
    }
  };

  // 2. SEAMLESS 2-PASS ROAD NETWORK (ALL shoulders first, ALL fills second -> ZERO seams, EVERY path meets cleanly!)
  const roadSegments: { pts: [number, number][]; hw: number }[] = [
    // Main East-West Country Road
    {
      hw: 14,
      pts: [
        [0, p(PLAZA_CY)],
        [p(PLAZA_CX - 1200), p(PLAZA_CY)],
        [p(PLAZA_CX), p(PLAZA_CY)],
        [p(PLAZA_CX + 1200), p(PLAZA_CY)],
        [pw, p(PLAZA_CY)],
      ],
    },
    // Main North-South Country Road
    {
      hw: 14,
      pts: [
        [p(PLAZA_CX), biome.id === "winter" ? p(PLAZA_CY - 815) : 0],
        [p(PLAZA_CX), p(PLAZA_CY)],
        [p(PLAZA_CX), ph],
      ],
    },
  ];

  // Organic winding footpaths connecting EVERY building doorstep cleanly (zero redundant double-parallel tracks!)
  for (const pl of plots) {
    const row = Math.floor(pl.pos / 4);
    const col = pl.pos % 4;
    const doorX = p(pl.cx);
    const doorY = p(pl.footY + 6);
    const isInnerRow = row === 1 || row === 2;
    const isInnerCol = col === 1 || col === 2;

    if (isInnerRow) {
      // Connect cleanly into the East-West Main Road
      const midY = Math.round((doorY + p(PLAZA_CY)) / 2);
      roadSegments.push({
        hw: 5,
        pts: [
          [doorX, doorY],
          [doorX + Math.round((rand() - 0.5) * 10), midY],
          [doorX, p(PLAZA_CY)],
        ],
      });
    } else if (isInnerCol) {
      // Connect cleanly into the North-South Main Road
      const midX = Math.round((doorX + p(PLAZA_CX)) / 2);
      roadSegments.push({
        hw: 5,
        pts: [
          [doorX, doorY],
          [midX, doorY + Math.round((rand() - 0.5) * 8)],
          [p(PLAZA_CX), doorY],
        ],
      });
    } else {
      // Outer corner cottages connect organically to their adjacent inner-column neighbor's lane!
      const neighborPos = row * 4 + (col === 0 ? 1 : 2);
      const nb = plots[neighborPos];
      const targetX = p(nb.cx);
      const targetY = p(nb.footY + 6);
      roadSegments.push({
        hw: 5,
        pts: [
          [doorX, doorY],
          [Math.round((doorX + targetX) / 2), Math.round((doorY + targetY) / 2 + (rand() - 0.5) * 10)],
          [targetX, targetY],
        ],
      });
    }
  }

  // Pass 1: Draw ALL road & plaza shoulders
  for (const seg of roadSegments) {
    drawPixelRibbon(seg.pts, seg.hw + 2, biome.roadShoulder);
  }
  drawOrganicPixelBlob(p(PLAZA_CX), p(PLAZA_CY), 32, 28, 0.5, biome.roadShoulder);

  // Pass 2: Draw ALL road & plaza cream fills (merges every intersection seamlessly with ZERO cut seams!)
  for (const seg of roadSegments) {
    drawPixelRibbon(seg.pts, seg.hw, biome.roadBase);
  }
  drawOrganicPixelBlob(p(PLAZA_CX), p(PLAZA_CY), 29, 25, 0.5, biome.roadBase);
  drawOrganicPixelBlob(p(PLAZA_CX), p(PLAZA_CY), 20, 17, 0.5, biome.roadCenter, biome.paverB);

  // Pass 3: Crisp pixel cobblestone pavers scattered uniformly over the merged road network
  for (const seg of roadSegments) {
    drawPixelRibbon(seg.pts, seg.hw, biome.roadBase, undefined, true);
  }

  // Soft sunlit organic grass yards & clustered flowerbeds around each scattered building
  for (const pl of plots) {
    drawOrganicPixelBlob(p(pl.cx), p(pl.cy + 20), p(pl.yardRx), p(pl.yardRy), pl.pos * 1.7, biome.yardFill);
    drawOrganicPixelBlob(
      p(pl.cx),
      p(pl.cy + 16),
      Math.round(p(pl.yardRx) * 0.72),
      Math.round(p(pl.yardRy) * 0.72),
      pl.pos * 1.7,
      biome.yardInner
    );
    // Tiny doorstep stepping stones leading onto the footpath
    const sx = p(pl.cx);
    const sy = p(pl.footY + 2);
    ctx.fillStyle = "#7a6343";
    ctx.fillRect(sx - 4, sy, 8, 3);
    ctx.fillStyle = biome.roadCenter;
    ctx.fillRect(sx - 3, sy, 6, 2);
  }

  // 3. NATURAL MULTI-LAYERED PIXEL WATER GEOGRAPHIES (NO harsh black outline — mossy bank -> sand -> foam -> shallow -> deep!)
  const foamColor = biome.id === "winter" ? "#dff4fa" : "#a8ecee";
  const bankDark = biome.bladeColor;

  if (biome.id === "spring") {
    const pondPx = p(PLAZA_CX - 1460);
    const pondPy = p(PLAZA_CY - 235);
    const bridgePx = p(PLAZA_CX - 1780);
    const creekPts: [number, number][] = [
      [pondPx - 12, pondPy + 22],
      [pondPx - 48, pondPy + 40],
      [bridgePx, p(PLAZA_CY - 35)],
      [bridgePx, p(PLAZA_CY + 35)],
      [bridgePx - 16, p(PLAZA_CY + 145)],
      [bridgePx - 44, ph + 15],
    ];
    drawPixelRibbon(creekPts, 13, bankDark);
    drawPixelRibbon(creekPts, 11, biome.pondRim);
    drawPixelRibbon(creekPts, 9, foamColor, undefined, false, 1);
    drawPixelRibbon(creekPts, 8, biome.pondShallow);
    drawPixelRibbon(creekPts, 5, biome.pondDeep);

    drawOrganicPixelBlob(pondPx, pondPy, 52, 44, 1.3, bankDark);
    drawOrganicPixelBlob(pondPx, pondPy, 48, 40, 1.3, biome.pondRim);
    drawOrganicPixelBlob(pondPx, pondPy, 43, 36, 1.3, foamColor, undefined, 1);
    drawOrganicPixelBlob(pondPx, pondPy, 40, 33, 1.3, biome.pondShallow);
    drawOrganicPixelBlob(pondPx, pondPy + 2, 30, 23, 1.3, biome.pondDeep);

    // Subtle pixel water wave ripples baked inside the deep pond
    ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
    for (let w = 0; w < 9; w++) {
      const wx = pondPx - 26 + Math.floor(rand() * 48);
      const wy = pondPy - 18 + Math.floor(rand() * 36);
      ctx.fillRect(wx, wy, 4 + Math.floor(rand() * 4), 1);
    }
  } else if (biome.id === "autumn") {
    const riverPts: [number, number][] = [
      [pw + 20, 80],
      [p(PLAZA_CX + 1460), p(PLAZA_CY - 640)],
      [p(PLAZA_CX + 1220), p(PLAZA_CY)],
      [p(PLAZA_CX + 1120), p(PLAZA_CY + 580)],
      [p(PLAZA_CX + 560), p(PLAZA_CY + 960)],
      [p(PLAZA_CX), p(PLAZA_CY + 1040)],
      [p(PLAZA_CX - 660), p(PLAZA_CY + 1140)],
      [-20, ph + 20],
    ];
    drawPixelRibbon(riverPts, 23, bankDark);
    drawPixelRibbon(riverPts, 20, biome.pondRim);
    drawPixelRibbon(riverPts, 17, foamColor, undefined, false, 1);
    drawPixelRibbon(riverPts, 15, biome.pondShallow);
    drawPixelRibbon(riverPts, 10, biome.pondDeep);
  } else if (biome.id === "winter") {
    const lakeCx = p(PLAZA_CX);
    const lakeCy = p(PLAZA_CY - 1120);
    drawOrganicPixelBlob(lakeCx, lakeCy, 230, 92, 2.7, bankDark);
    drawOrganicPixelBlob(lakeCx, lakeCy, 224, 87, 2.7, biome.pondRim);
    drawOrganicPixelBlob(lakeCx, lakeCy, 216, 81, 2.7, foamColor, undefined, 1);
    drawOrganicPixelBlob(lakeCx, lakeCy, 211, 77, 2.7, biome.pondShallow);
    drawOrganicPixelBlob(lakeCx, lakeCy, 180, 60, 2.7, biome.pondDeep);
    // Snow Island in center is WALKABLE (markWater = 0)!
    drawOrganicPixelBlob(lakeCx, lakeCy - 4, 54, 36, 4.1, biome.pondRim, undefined, 0);
    drawOrganicPixelBlob(lakeCx, lakeCy - 4, 48, 31, 4.1, "#e4eef4", "#9ab5c4", 0);
  } else {
    const lagoonPts: [number, number][] = [
      [p(PLAZA_CX + 1220), p(PLAZA_CY - 420)],
      [p(PLAZA_CX + 1250), p(PLAZA_CY + 160)],
      [p(PLAZA_CX + 1080), p(PLAZA_CY + 840)],
      [p(PLAZA_CX + 460), p(PLAZA_CY + 1040)],
      [p(PLAZA_CX - 180), p(PLAZA_CY + 1020)],
      [p(PLAZA_CX - 980), p(PLAZA_CY + 860)],
    ];
    drawPixelRibbon(lagoonPts, 25, bankDark);
    drawPixelRibbon(lagoonPts, 22, biome.pondRim);
    drawPixelRibbon(lagoonPts, 19, foamColor, undefined, false, 1);
    drawPixelRibbon(lagoonPts, 17, biome.pondShallow);
    drawPixelRibbon(lagoonPts, 11, biome.pondDeep);
  }

  // 3B. 3D RECESSED WATER DEPTH PASS (2-tier sunken embankment + cast shadow + shoreline foam + caustics + submerged river stones!)
  const wallTopColor = biome.id === "winter" ? "#5f7c91" : "#543d25";
  const wallFaceColor = biome.id === "winter" ? "#89a5b8" : "#7a5b38";
  const shadowColor = biome.id === "winter" ? "rgba(32, 74, 106, 0.36)" : "rgba(14, 56, 78, 0.34)";
  const causticColor =
    biome.id === "winter"
      ? "rgba(225, 246, 255, 0.24)"
      : biome.id === "twilight"
      ? "rgba(118, 238, 218, 0.2)"
      : "rgba(186, 246, 250, 0.24)";
  const shoreFoamHighlight = biome.id === "winter" ? "rgba(244, 251, 255, 0.72)" : "rgba(228, 252, 252, 0.65)";

  for (let y = 5; y < ph - 2; y++) {
    const rowOff = y * pw;
    for (let x = 2; x < pw - 2; x++) {
      if (waterMask[rowOff + x] !== 1) continue;
      const landN1 = waterMask[(y - 1) * pw + x] === 0;
      const landN2 = waterMask[(y - 2) * pw + x] === 0;
      const landN3 = waterMask[(y - 3) * pw + x] === 0;
      const landN4 = waterMask[(y - 4) * pw + x] === 0;
      const landS1 = waterMask[(y + 1) * pw + x] === 0;
      const landW1 = waterMask[rowOff + x - 1] === 0;
      const landE1 = waterMask[rowOff + x + 1] === 0;

      if (landN1) {
        // Dark undercut bank lip directly below north grass edge
        ctx.fillStyle = wallTopColor;
        ctx.fillRect(x, y, 1, 1);
      } else if (landN2) {
        // Sunken vertical earthen/ice cliff face
        ctx.fillStyle = wallFaceColor;
        ctx.fillRect(x, y, 1, 1);
      } else if (landN3 || landN4) {
        // Soft water-surface cast shadow beneath north embankment
        ctx.fillStyle = shadowColor;
        ctx.fillRect(x, y, 1, 1);
      } else if (landS1 || landW1 || landE1) {
        // Crisp broken shoreline foam crest lapping the east/west/south edges
        if (((x * 3 + y * 5) & 3) < 2) {
          ctx.fillStyle = shoreFoamHighlight;
          ctx.fillRect(x, y, 1, 1);
        }
      } else {
        // Luminous underwater caustic light lattice in open water
        const caustic =
          Math.sin(x * 0.19 + y * 0.13) + Math.cos(x * 0.11 - y * 0.23) + Math.sin((x - y) * 0.08);
        if (caustic > 1.72) {
          ctx.fillStyle = causticColor;
          ctx.fillRect(x, y, 1, 1);
        } else if (rand() > 0.992) {
          // Smooth submerged river stone (dark underwater base + soft sunlit top)
          ctx.fillStyle = "rgba(24, 68, 82, 0.44)";
          ctx.fillRect(x, y + 1, 3, 1);
          ctx.fillStyle = "rgba(96, 154, 166, 0.48)";
          ctx.fillRect(x, y, 2, 1);
        }
      }
    }
  }

  // 3C. CARVE WALKABLE BRIDGE & DOCK DECKS + SOLID BRIDGE RAILINGS (Can't walk off bridge into water!)
  const fillSolidRect = (wx1: number, wy1: number, wx2: number, wy2: number, val: 0 | 1) => {
    const x0 = Math.max(0, p(Math.min(wx1, wx2)));
    const x1 = Math.min(pw - 1, p(Math.max(wx1, wx2)));
    const y0 = Math.max(0, p(Math.min(wy1, wy2)));
    const y1 = Math.min(ph - 1, p(Math.max(wy1, wy2)));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        solidMask[y * pw + x] = val;
      }
    }
  };

  const carveHorizontalBridge = (bx: number, by: number, halfLen: number, deckHalfH: number) => {
    // Walkable plank deck
    fillSolidRect(bx - halfLen, by - deckHalfH, bx + halfLen, by + deckHalfH, 0);
    // Solid Top & Bottom Wooden Railings (prevents stepping vertically off the bridge into water!)
    fillSolidRect(bx - halfLen + 8, by - deckHalfH - 18, bx + halfLen - 8, by - deckHalfH - 2, 1);
    fillSolidRect(bx - halfLen + 8, by + deckHalfH + 2, bx + halfLen - 8, by + deckHalfH + 18, 1);
  };
  const drawVerticalTimberBridge = (bx: number, yTop: number, yBottom: number, deckHalfW: number) => {
    // Carve exact walkable deck & solid left/right railings
    fillSolidRect(bx - deckHalfW, yTop - 10, bx + deckHalfW, yBottom + 10, 0);
    fillSolidRect(bx - deckHalfW - 18, yTop + 6, bx - deckHalfW - 2, yBottom - 6, 1);
    fillSolidRect(bx + deckHalfW + 2, yTop + 6, bx + deckHalfW + 18, yBottom - 6, 1);

    const cx = p(bx);
    const ty = p(yTop);
    const by = p(yBottom);
    const hw = p(deckHalfW);
    const isWinter = biome.id === "winter";
    const outline = "#2b2019";
    const woodDark = isWinter ? "#594333" : "#5c3b22";
    const woodMid = isWinter ? "#8c694b" : "#9c673b";
    const woodLit = isWinter ? "#ad8662" : "#bd8552";
    const postTop = isWinter ? "#edf6fa" : "#cfa06e";
    const railColor = isWinter ? "#7a5b40" : "#80502a";
    const snowEdge = "#eaf4fa";
    const snowShade = "#c4dae8";

    // 1. Cast shadow onto water beneath the bridge
    ctx.fillStyle = isWinter ? "rgba(24, 58, 84, 0.36)" : "rgba(18, 44, 58, 0.34)";
    ctx.fillRect(cx - hw - 2, ty + 2, hw * 2 + 7, by - ty - 1);

    // 2. Submerged timber pilings with crisp water-line foam rings
    for (let py = ty + 8; py <= by - 8; py += 14) {
      for (const side of [-1, 1]) {
        const px = cx + side * (hw + 1);
        ctx.fillStyle = outline;
        ctx.fillRect(px - 1, py, 3, 5);
        ctx.fillStyle = woodDark;
        ctx.fillRect(px, py, 1, 4);
        ctx.fillStyle = isWinter ? "rgba(235, 248, 255, 0.8)" : "rgba(216, 250, 252, 0.72)";
        ctx.fillRect(px - 2, py + 4, 5, 1);
      }
    }

    // 3. Stone/earth anchor abutments at both north & south banks
    for (const ay of [ty - 2, by - 1]) {
      ctx.fillStyle = outline;
      ctx.fillRect(cx - hw - 3, ay, hw * 2 + 6, 4);
      ctx.fillStyle = isWinter ? "#8fa2b0" : "#8f8578";
      ctx.fillRect(cx - hw - 2, ay + 1, hw * 2 + 4, 2);
      ctx.fillStyle = isWinter ? "#d7e6f0" : "#b8ae9e";
      ctx.fillRect(cx - hw - 1, ay + 1, hw * 2 + 2, 1);
    }

    // 4. Outer timber stringer beams & weathered horizontal planks
    ctx.fillStyle = outline;
    ctx.fillRect(cx - hw - 2, ty, hw * 2 + 4, by - ty + 1);
    for (let y = ty + 1; y < by; y++) {
      const plankIdx = Math.floor((y - ty) / 3);
      const isSeam = (y - ty) % 3 === 0;
      if (isSeam) {
        ctx.fillStyle = woodDark;
        ctx.fillRect(cx - hw - 1, y, hw * 2 + 2, 1);
      } else {
        const isLitRow = (y - ty) % 3 === 1;
        ctx.fillStyle = isLitRow
          ? plankIdx % 2 === 0
            ? woodLit
            : woodMid
          : woodMid;
        ctx.fillRect(cx - hw - 1, y, hw * 2 + 2, 1);
        // Subtle plank grain variation + iron nail dots near railing edges
        if (isLitRow) {
          ctx.fillStyle = woodDark;
          ctx.fillRect(cx - hw + 1, y, 1, 1);
          ctx.fillRect(cx + hw - 2, y, 1, 1);
          if (isWinter) {
            // Crisp snowdrift tucked along both outer edges of the planks
            ctx.fillStyle = snowEdge;
            ctx.fillRect(cx - hw, y, 2 + (plankIdx % 2), 1);
            ctx.fillRect(cx + hw - 2 - ((plankIdx + 1) % 2), y, 2 + ((plankIdx + 1) % 2), 1);
          }
        }
      }
    }

    // 5. Left & right sturdy timber railings with posts & snow caps
    for (const side of [-1, 1]) {
      const rx = side === -1 ? cx - hw - 2 : cx + hw;
      // Continuous handrail beam
      ctx.fillStyle = outline;
      ctx.fillRect(rx, ty - 2, 3, by - ty + 3);
      ctx.fillStyle = railColor;
      ctx.fillRect(rx + 1, ty - 1, 1, by - ty + 1);
      if (isWinter) {
        // Snow resting along the top of the handrail
        for (let sy = ty; sy < by; sy += 2) {
          ctx.fillStyle = sy % 4 === 0 ? snowEdge : snowShade;
          ctx.fillRect(rx + 1, sy, 1, 1);
        }
      }
      // Heavy vertical railing posts spaced evenly from bank to bank
      for (let py = ty; py <= by; py += 12) {
        ctx.fillStyle = outline;
        ctx.fillRect(rx - 1, py - 3, 5, 6);
        ctx.fillStyle = woodMid;
        ctx.fillRect(rx, py - 2, 3, 4);
        ctx.fillStyle = postTop;
        ctx.fillRect(rx, py - 2, 3, isWinter ? 2 : 1);
      }
    }
  };

  if (biome.id === "spring") {
    carveHorizontalBridge(PLAZA_CX - 1780, PLAZA_CY, 140, 32);
    // Walkable wooden fishing pier jutting over the east pond edge
    fillSolidRect(PLAZA_CX - 1375, PLAZA_CY - 235, PLAZA_CX - 1255, PLAZA_CY - 185, 0);
  } else if (biome.id === "autumn") {
    carveHorizontalBridge(PLAZA_CX + 1220, PLAZA_CY, 145, 34);
    drawVerticalTimberBridge(PLAZA_CX, PLAZA_CY + 935, PLAZA_CY + 1155, 42);
  } else if (biome.id === "winter") {
    // Bank-to-bank snow-capped timber bridge connecting the south snow shore to the north snow island!
    drawVerticalTimberBridge(PLAZA_CX, PLAZA_CY - 1016, PLAZA_CY - 764, 42);
  } else {
    carveHorizontalBridge(PLAZA_CX + 1250, PLAZA_CY, 145, 34);
    drawVerticalTimberBridge(PLAZA_CX, PLAZA_CY + 920, PLAZA_CY + 1140, 42);
  }

  // Mark solid building foundation footprints (leaving the front doorstep cleanly walkable!)
  for (const pl of plots) {
    fillSolidRect(pl.cx - 98, pl.footY - 128, pl.cx + 98, pl.footY - 14, 1);
  }

  // 4. Biome-Specific Stone Clearings, Wheat Fields, Farms & Fences
  const drawWheatField = (gx: number, gy: number, gw: number, gh: number) => {
    const wx0 = p(gx);
    const wy0 = p(gy);
    const ww = p(gw);
    const wh = p(gh);
    ctx.fillStyle = "#7a5c28";
    ctx.fillRect(wx0 - 2, wy0 - 2, ww + 4, wh + 4);
    ctx.fillStyle = "#c9a54f";
    ctx.fillRect(wx0, wy0, ww, wh);
    for (let wy = wy0 + 3; wy < wy0 + wh - 2; wy += 5) {
      for (let wx = wx0 + 3; wx < wx0 + ww - 4; wx += 4) {
        ctx.fillStyle = rand() > 0.45 ? "#f2d266" : "#d9a336";
        ctx.fillRect(wx, wy, 2, 3);
        ctx.fillStyle = "#a87924";
        ctx.fillRect(wx, wy + 2, 2, 1);
      }
    }
  };

  const drawPixelFarm = (gx: number, gy: number, gw: number, gh: number) => {
    const x = p(gx);
    const y = p(gy);
    const w = p(gw);
    const h = p(gh);
    // Mossy timber raised-bed frame with sturdy corner posts
    ctx.fillStyle = "#2b231d";
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = "#94663b";
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = "#b58250";
    ctx.fillRect(x - 2, y - 2, w + 4, 1);
    // Rich dark tilled loam soil
    ctx.fillStyle = "#7a4e2c";
    ctx.fillRect(x, y, w, h);

    // Subtle organic soil pebbles & damp mulch specks
    for (let s = 0; s < 36; s++) {
      ctx.fillStyle = s % 2 === 0 ? "#633d20" : "#8f603a";
      ctx.fillRect(x + 2 + Math.floor(rand() * (w - 4)), y + 2 + Math.floor(rand() * (h - 4)), 2, 1);
    }

    // 5 Rich Multi-Crop Pixel Garden Rows (Carrots, Layered Cabbages, Staked Red Tomatoes, Strawberries!)
    for (let rowIdx = 0; rowIdx < 5; rowIdx++) {
      const fy = y + 6 + rowIdx * 8;
      // Dark irrigated soil furrow
      ctx.fillStyle = "#59361b";
      ctx.fillRect(x + 3, fy, w - 6, 4);
      ctx.fillStyle = "#6e4424";
      ctx.fillRect(x + 3, fy + 1, w - 6, 1);

      for (let colIdx = 0; colIdx < 5; colIdx++) {
        const sx = x + 6 + colIdx * 7;
        if (rowIdx === 0 || rowIdx === 3) {
          // Bright Orange Carrots peeking out of dark soil with feathery green fronds!
          ctx.fillStyle = "#2b231d";
          ctx.fillRect(sx - 1, fy - 2, 5, 5);
          ctx.fillStyle = "#f07c29";
          ctx.fillRect(sx, fy, 3, 2);
          ctx.fillStyle = "#ffaa4c";
          ctx.fillRect(sx, fy, 1, 1);
          ctx.fillStyle = "#4d9e3f";
          ctx.fillRect(sx, fy - 2, 1, 2);
          ctx.fillRect(sx + 2, fy - 2, 1, 2);
          ctx.fillStyle = "#8ce063";
          ctx.fillRect(sx + 1, fy - 3, 1, 2);
        } else if (rowIdx === 1) {
          // Plump Multi-Layered Leafy Cabbages!
          ctx.fillStyle = "#2b231d";
          ctx.fillRect(sx - 1, fy - 2, 6, 5);
          ctx.fillStyle = "#3f8738";
          ctx.fillRect(sx, fy - 1, 4, 3);
          ctx.fillStyle = "#68bd52";
          ctx.fillRect(sx + 1, fy - 1, 3, 2);
          ctx.fillStyle = "#b4ed8a";
          ctx.fillRect(sx + 1, fy - 1, 1, 1);
        } else if (rowIdx === 2) {
          // Staked Red Tomato Vines!
          ctx.fillStyle = "#7a5330";
          ctx.fillRect(sx + 1, fy - 4, 1, 6);
          ctx.fillStyle = "#3d8236";
          ctx.fillRect(sx - 1, fy - 2, 5, 3);
          ctx.fillStyle = "#e04638";
          ctx.fillRect(sx, fy - 1, 2, 2);
          ctx.fillRect(sx + 2, fy - 2, 1, 1);
          ctx.fillStyle = "#ff998a";
          ctx.fillRect(sx, fy - 1, 1, 1);
        } else {
          // Blooming Berry & Herb Row!
          ctx.fillStyle = "#2b231d";
          ctx.fillRect(sx - 1, fy - 1, 5, 4);
          ctx.fillStyle = "#4d9442";
          ctx.fillRect(sx, fy - 1, 3, 3);
          ctx.fillStyle = colIdx % 2 === 0 ? "#f2556a" : "#fff5cc";
          ctx.fillRect(sx + 1, fy, 1, 1);
        }
      }
    }

    // Sturdy corner timber posts
    [
      [x - 3, y - 3],
      [x + w, y - 3],
      [x - 3, y + h],
      [x + w, y + h],
    ].forEach(([cxp, cyp]) => {
      ctx.fillStyle = "#2b231d";
      ctx.fillRect(cxp, cyp, 3, 3);
      ctx.fillStyle = "#c4925e";
      ctx.fillRect(cxp + 1, cyp + 1, 1, 1);
    });
  };

  const drawPixelFence = (x1: number, y1: number, x2: number, y2: number) => {
    const px1 = p(x1);
    const py1 = p(y1);
    const px2 = p(x2);
    const py2 = p(y2);
    const steps = Math.max(2, Math.floor(Math.hypot(px2 - px1, py2 - py1) / 7));
    const isHoriz = Math.abs(px2 - px1) >= Math.abs(py2 - py1);
    if (isHoriz) {
      ctx.fillStyle = "#2b231d";
      ctx.fillRect(Math.min(px1, px2), py1 - 3, Math.abs(px2 - px1) + 1, 3);
      ctx.fillStyle = "#b07f4d";
      ctx.fillRect(Math.min(px1, px2), py1 - 2, Math.abs(px2 - px1) + 1, 1);
    } else {
      ctx.fillStyle = "#2b231d";
      ctx.fillRect(px1 - 1, Math.min(py1, py2), 3, Math.abs(py2 - py1) + 1);
      ctx.fillStyle = "#b07f4d";
      ctx.fillRect(px1, Math.min(py1, py2), 1, Math.abs(py2 - py1) + 1);
    }
    for (let i = 0; i <= steps; i++) {
      const fx = Math.round(px1 + ((px2 - px1) * i) / steps);
      const fy = Math.round(py1 + ((py2 - py1) * i) / steps);
      ctx.fillStyle = "#2b231d";
      ctx.fillRect(fx - 1, fy - 5, 3, 6);
      ctx.fillStyle = "#94663b";
      ctx.fillRect(fx, fy - 4, 1, 4);
    }
  };

  if (biome.id === "spring") {
    drawOrganicPixelBlob(p(PLAZA_CX), p(PLAZA_CY - 1060), 34, 30, 1.1, "#c8bc99");
    drawOrganicPixelBlob(p(PLAZA_CX), p(PLAZA_CY - 1060), 27, 23, 1.1, "#dfd3b2", "#7a6e54");
    drawWheatField(PLAZA_CX + 1320, PLAZA_CY - 700, 360, 260);
    drawPixelFarm(PLAZA_CX + 1180, PLAZA_CY - 360, 260, 196);
    drawPixelFarm(PLAZA_CX + 1180, PLAZA_CY + 140, 260, 196);
    const penX = PLAZA_CX + 1510;
    const penY = PLAZA_CY + 140;
    drawPixelFence(penX, penY, penX + 340, penY);
    drawPixelFence(penX, penY + 250, penX + 340, penY + 250);
    drawPixelFence(penX, penY, penX, penY + 250);
    drawPixelFence(penX + 340, penY, penX + 340, penY + 250);
  } else if (biome.id === "autumn") {
    drawOrganicPixelBlob(p(PLAZA_CX), p(PLAZA_CY - 1020), 38, 32, 2.2, "#baa888");
    drawOrganicPixelBlob(p(PLAZA_CX), p(PLAZA_CY - 1020), 30, 25, 2.2, "#d4c3a1", "#6e5a3e");
    drawWheatField(PLAZA_CX - 1520, PLAZA_CY - 580, 380, 270);
    drawWheatField(PLAZA_CX - 1500, PLAZA_CY + 140, 340, 240);
    drawPixelFarm(PLAZA_CX - 1460, PLAZA_CY - 220, 260, 196);
    const penX = PLAZA_CX + 1500;
    const penY = PLAZA_CY - 360;
    drawPixelFence(penX, penY, penX + 340, penY);
    drawPixelFence(penX, penY + 250, penX + 340, penY + 250);
    drawPixelFence(penX, penY, penX, penY + 250);
    drawPixelFence(penX + 340, penY, penX + 340, penY + 250);
  } else if (biome.id === "winter") {
    drawOrganicPixelBlob(p(PLAZA_CX), p(PLAZA_CY + 1120), 42, 34, 3.1, "#b5c4cf");
    drawOrganicPixelBlob(p(PLAZA_CX), p(PLAZA_CY + 1120), 34, 27, 3.1, "#cfdce6", "#6b8091");
    drawPixelFence(PLAZA_CX - 1420, PLAZA_CY + 240, PLAZA_CX - 1140, PLAZA_CY + 240);
    drawPixelFence(PLAZA_CX + 1140, PLAZA_CY + 240, PLAZA_CX + 1420, PLAZA_CY + 240);
  } else {
    drawOrganicPixelBlob(p(PLAZA_CX - 1320), p(PLAZA_CY - 380), 36, 30, 4.4, "#889c8a");
    drawOrganicPixelBlob(p(PLAZA_CX - 1320), p(PLAZA_CY - 380), 28, 23, 4.4, "#aebfa8", "#475c4b");
    drawPixelFarm(PLAZA_CX + 1360, PLAZA_CY - 520, 260, 196);
  }

  const bundle: TerrainBundle = { canvas: c, waterMask, solidMask, pw, ph };
  if (terrainBundleCache.size > 12) {
    const firstKey = terrainBundleCache.keys().next().value;
    if (firstKey) terrainBundleCache.delete(firstKey);
  }
  terrainBundleCache.set(cacheKey, bundle);
  return bundle;
}

interface YEntity {
  footY: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

interface DustPuff {
  x: number;
  y: number;
  born: number;
}

/** Animated 16-bit pixel-art postcard diorama for the realm loading overlay */
const RealmPreviewDiorama: React.FC<{ biome: RealmBiome; atlas: SpriteAtlas | null }> = ({
  biome,
  atlas,
}) => {
  const previewRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 160;
    const H = 80;
    let raf = 0;

    const skyBands: Record<string, [string, string, string, string]> = {
      spring: ["#58a8d8", "#7ec4e6", "#b3e0f2", "#dcf2f7"],
      autumn: ["#b85d3b", "#d98245", "#edb064", "#f7d494"],
      winter: ["#7a9eb8", "#9ec0d6", "#c6deeb", "#e3f0f7"],
      twilight: ["#141c33", "#1e2c4a", "#2a4163", "#385b75"],
    };
    const bands = skyBands[biome.id] ?? skyBands.spring;

    const drawFrame = (now: number) => {
      const t = now * 0.001;
      ctx.imageSmoothingEnabled = false;

      // 1. Multi-band dithered pixel sky
      const bandH = 14;
      for (let b = 0; b < 4; b++) {
        ctx.fillStyle = bands[b];
        ctx.fillRect(0, b * bandH, W, bandH + 2);
        if (b < 3) {
          // 1px dithered horizon blend between sky bands
          ctx.fillStyle = bands[b + 1];
          for (let x = 0; x < W; x += 2) {
            ctx.fillRect(x, (b + 1) * bandH - 1, 1, 1);
            ctx.fillRect(x + 1, (b + 1) * bandH - 2, 1, 1);
          }
        }
      }

      // 2. Celestial body & drifting pixel clouds / twilight stars
      if (biome.id === "twilight") {
        // Twinkling pixel stars & crescent moon
        for (let i = 0; i < 18; i++) {
          const sx = (i * 29 + 7) % (W - 6);
          const sy = (i * 13 + 3) % 30;
          const tw = Math.sin(t * 3 + i * 1.7);
          ctx.fillStyle = tw > 0.2 ? "#fff8d6" : "#8fb3d9";
          ctx.fillRect(sx, sy, 1, 1);
        }
        ctx.fillStyle = "#fff4c2";
        ctx.fillRect(130, 8, 7, 7);
        ctx.fillStyle = bands[0];
        ctx.fillRect(133, 7, 5, 5);
      } else {
        // Warm sun / crisp winter sun glow
        const sunX = biome.id === "autumn" ? 124 : 132;
        const sunY = biome.id === "autumn" ? 20 : 12;
        ctx.fillStyle = biome.id === "winter" ? "rgba(255,255,255,0.28)" : "rgba(255,244,186,0.32)";
        ctx.fillRect(sunX - 4, sunY - 4, 15, 15);
        ctx.fillStyle = biome.id === "winter" ? "#f4fbff" : "#fff2b2";
        ctx.fillRect(sunX, sunY, 7, 7);

        // Drifting pixel cumulus clouds
        for (let c = 0; c < 3; c++) {
          const cx = Math.floor(((c * 58 + t * (4 + c)) % (W + 36)) - 22);
          const cy = 9 + c * 7;
          ctx.fillStyle = biome.id === "autumn" ? "rgba(255, 224, 184, 0.78)" : "rgba(255, 255, 255, 0.82)";
          ctx.fillRect(cx + 3, cy, 12, 3);
          ctx.fillRect(cx, cy + 2, 18, 3);
          ctx.fillStyle = "rgba(180, 200, 220, 0.45)";
          ctx.fillRect(cx + 1, cy + 5, 16, 1);
        }
      }

      // 3. Layered mountain silhouette ridge (plus real pixel-art mountains when atlas is loaded)
      ctx.fillStyle = biome.id === "winter" ? "#89a5b8" : biome.id === "twilight" ? "#1c334a" : biome.northGrass[2];
      for (let x = 0; x < W; x++) {
        const ridge = Math.round(
          38 - Math.abs(Math.sin(x * 0.032) * 14 + Math.cos(x * 0.068) * 6)
        );
        ctx.fillRect(x, ridge, 1, H - ridge);
      }

      // 4. Rolling pixel meadow + shimmering water reflection band + cobblestone path
      ctx.fillStyle = biome.grass[1];
      ctx.fillRect(0, 44, W, 36);
      ctx.fillStyle = biome.grass[0];
      for (let y = 46; y < H; y += 2) {
        for (let x = (y & 2); x < W; x += 4) {
          ctx.fillRect(x, y, 2, 1);
        }
      }

      // Pond / river band in midground
      ctx.fillStyle = biome.pondRim;
      ctx.fillRect(0, 52, W, 11);
      ctx.fillStyle = biome.pondShallow;
      ctx.fillRect(0, 53, W, 9);
      ctx.fillStyle = biome.pondDeep;
      ctx.fillRect(0, 55, W, 5);
      // Animated pixel water glints
      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
      for (let w = 0; w < 8; w++) {
        const wx = Math.floor(((w * 23 + t * 8) % (W - 6)) + 2);
        const wy = 55 + (w % 3) * 2;
        ctx.fillRect(wx, wy, 4, 1);
      }

      // Foreground cobblestone path
      ctx.fillStyle = biome.roadShoulder;
      ctx.fillRect(0, 67, W, 9);
      ctx.fillStyle = biome.roadBase;
      ctx.fillRect(0, 68, W, 7);
      ctx.fillStyle = biome.paverA;
      for (let px = 4; px < W; px += 9) {
        ctx.fillRect(px, 70 + (px % 2), 4, 2);
      }

      // 5. Real Pixel-Art Sprites from Atlas (buildings, pines, mountains, walking rogue!)
      const drawTiny = (img: HTMLCanvasElement, cx: number, footY: number, dh: number) => {
        const dw = Math.round((img.width / img.height) * dh);
        ctx.drawImage(img, Math.round(cx - dw / 2), Math.round(footY - dh), dw, dh);
      };

      if (atlas) {
        // Distant mountains
        drawTiny(atlas.props.mountain, 28, 49, 28);
        drawTiny(atlas.props.mountain, 132, 48, 30);

        // Hero village building on the scenic shore
        const bKey: BuildingSpriteKey =
          biome.id === "winter"
            ? "tavern"
            : biome.id === "autumn"
            ? "windmill"
            : biome.id === "twilight"
            ? "library"
            : "inn";
        drawTiny(atlas.buildings[bKey], 82, 54, 34);

        // Warm rising chimney smoke puffs
        for (let s = 0; s < 3; s++) {
          const sp = (t * 0.45 + s * 0.33) % 1;
          ctx.fillStyle = `rgba(245, 242, 232, ${((1 - sp) * 0.72).toFixed(2)})`;
          ctx.fillRect(Math.round(88 + Math.sin(sp * 5 + s) * 2), Math.round(23 - sp * 14), 3, 2);
        }

        // Framing trees
        const tLeft: PropSpriteKey = biome.id === "winter" ? "cedarTree" : "mapleTree";
        const tRight: PropSpriteKey = biome.id === "winter" ? "pineTree" : "cedarTree";
        drawTiny(atlas.props[tLeft], 16, 66, 26);
        drawTiny(atlas.props.pineTree, 36, 54, 20);
        drawTiny(atlas.props[tRight], 144, 67, 27);
        drawTiny(atlas.props.pineTree, 122, 54, 20);

        // Walking Rogue trotting along the foreground trail!
        const rogueX = Math.floor(((t * 22) % (W + 24)) - 12);
        const bob = Math.abs(Math.sin(t * 9)) * 1.6;
        drawTiny(atlas.props.rogueSide, rogueX, Math.round(74 - bob), 14);
      } else {
        // Crisp fallback pixel pines while atlas is still fetching on initial boot
        for (const [tx, ty] of [[18, 64], [34, 52], [126, 53], [144, 65]]) {
          ctx.fillStyle = "#4f3727";
          ctx.fillRect(tx - 1, ty - 4, 2, 4);
          ctx.fillStyle = biome.id === "autumn" ? "#c96228" : "#2f6148";
          ctx.fillRect(tx - 5, ty - 8, 10, 4);
          ctx.fillRect(tx - 4, ty - 12, 8, 4);
          ctx.fillRect(tx - 2, ty - 16, 4, 4);
          ctx.fillRect(tx - 1, ty - 18, 2, 2);
        }
      }

      // 6. Animated Biome Weather Motes (snowflakes / autumn leaves / fireflies / golden pollen)
      for (let m = 0; m < 16; m++) {
        const mx = Math.floor(((m * 19 + t * (biome.id === "winter" ? 10 : 7) + Math.sin(t * 2 + m) * 5) % W + W) % W);
        const my = Math.floor(((m * 11 + t * (biome.id === "twilight" ? -4 : 11)) % H + H) % H);
        ctx.fillStyle =
          biome.id === "winter"
            ? "#ffffff"
            : biome.id === "autumn"
            ? m % 2 === 0
              ? "#e87a35"
              : "#f2c14e"
            : biome.id === "twilight"
            ? "#8ef7d8"
            : "#fff5b8";
        ctx.fillRect(mx, my, 1, 1);
      }

      raf = requestAnimationFrame(drawFrame);
    };

    raf = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(raf);
  }, [biome, atlas]);

  return (
    <canvas
      ref={previewRef}
      width={160}
      height={80}
      style={{ imageRendering: "pixelated" }}
      className="w-full h-full block"
    />
  );
};

export const VillageTilemapEngine: React.FC<VillageTilemapEngineProps> = ({
  vaultId,
  vaultName,
  entered,
  cameraResetNonce,
  breachingSector,
  mode,
  session,
  selectedSector,
  onSelectSector,
  hoverQuadrant,
  hoverLine,
  architectDraft,
  breachFlash,
  onInteractLandmark,
  focusLandmarkRequest,
  onTravelRealm,
  hudSettings = {
    showMinimap: true,
    showControlsHint: true,
    showQuestsBar: true,
    showWindAndWeather: true,
    minimalMode: false,
  },
  modalOpen = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const [atlas, setAtlas] = useState<SpriteAtlas | null>(null);
  const [hoveredSector, setHoveredSector] = useState<number | null>(null);
  const [hoveredLandmark, setHoveredLandmark] = useState<string | null>(null);
  const [nearbySector, setNearbySector] = useState<number | null>(null);
  const [nearbyLandmark, setNearbyLandmark] = useState<string | null>(null);
  const [realmBanner, setRealmBanner] = useState<{ title: string; subtitle: string } | null>(null);

  const biome = useMemo(() => getBiomeForVault(vaultId), [vaultId]);
  const landmarks = useMemo(() => getInteractiveLandmarks(biome.id), [biome.id]);
  const plots = useMemo(() => buildOrganicPlots(vaultId, biome.id), [vaultId, biome.id]);
  const buildingSlots = useMemo(() => getVaultBuildingSlots(vaultId), [vaultId]);

  const activeRealmKey = `${vaultId}:${biome.id}`;
  const [readyTerrain, setReadyTerrain] = useState<{ key: string; bundle: TerrainBundle } | null>(() => {
    const cached = terrainBundleCache.get(activeRealmKey);
    return cached && isBiomeSpritesWarmed(biome.id) ? { key: activeRealmKey, bundle: cached } : null;
  });
  const [loadingInfo, setLoadingInfo] = useState<{
    biome: RealmBiome;
    progress: number;
    stage: string;
  } | null>(null);

  // Non-blocking async terrain & biome sprite preparation (0ms instant switch when cached!)
  useEffect(() => {
    const signal = { cancelled: false };

    if (!atlas) {
      setLoadingInfo({ biome, progress: 14, stage: "Loading woodland sprites..." });
      return () => {
        signal.cancelled = true;
      };
    }

    const cachedBundle = terrainBundleCache.get(activeRealmKey);
    if (cachedBundle && isBiomeSpritesWarmed(biome.id)) {
      setReadyTerrain({ key: activeRealmKey, bundle: cachedBundle });
      setLoadingInfo(null);
      return () => {
        signal.cancelled = true;
      };
    }

    // Uncached map: paint loading preview immediately, then prepare terrain + themed sprites without freezing
    setLoadingInfo({ biome, progress: 18, stage: "Charting terrain & trails..." });

    const run = async () => {
      // Yield 2 animation frames so the loading overlay & spinner paint immediately before heavy work
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
      if (signal.cancelled) return;

      const bundle = buildPixelTerrainBundle(vaultId, biome, plots);
      if (signal.cancelled) return;

      if (!isBiomeSpritesWarmed(biome.id)) {
        setLoadingInfo({
          biome,
          progress: 40,
          stage: biome.id === "winter" ? "Snow-capping roofs & pines..." : "Styling realm foliage...",
        });
        await new Promise<void>((r) => requestAnimationFrame(() => r()));
        await prewarmBiomeSpritesAsync(
          atlas,
          biome.id,
          (ratio, stage) => {
            if (!signal.cancelled) {
              setLoadingInfo({
                biome,
                progress: 40 + Math.round(ratio * 58),
                stage,
              });
            }
          },
          signal
        );
      }

      if (signal.cancelled) return;
      setReadyTerrain({ key: activeRealmKey, bundle });
      setLoadingInfo(null);
    };

    run();
    return () => {
      signal.cancelled = true;
    };
  }, [atlas, activeRealmKey, vaultId, biome, plots]);

  const terrainBundle = readyTerrain?.key === activeRealmKey ? readyTerrain.bundle : null;
  const terrainCanvas = terrainBundle?.canvas ?? null;

  useEffect(() => {
    if (!entered || loadingInfo) return;
    setRealmBanner({
      title: vaultName ? `${vaultName} · ${biome.title}` : biome.title,
      subtitle: biome.subtitle,
    });
    const timer = setTimeout(() => setRealmBanner(null), 2600);
    return () => clearTimeout(timer);
  }, [vaultId, vaultName, biome, entered, loadingInfo]);

  const camRef = useRef({ zoom: 1, targetZoom: 1, panX: 0, panY: 0, targetPanX: 0, targetPanY: 0 });
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const rogueRef = useRef({
    x: PLAZA_CX,
    y: PLAZA_CY + 145,
    vx: 0,
    vy: 0,
    dir: "down" as "down" | "up" | "left" | "right",
    lastTurnAt: 0,
  });
  const controlModeRef = useRef<"click" | "keyboard">("click");
  const keysRef = useRef<Record<string, boolean>>({});
  const dustRef = useRef<DustPuff[]>([]);
  const lastDustRef = useRef(0);
  const nearbySectorRef = useRef<number | null>(null);
  const nearbyLandmarkRef = useRef<string | null>(null);
  const breachBurstRef = useRef<{ sector: number; color: string; start: number; cracked: boolean } | null>(
    null
  );

  useEffect(() => {
    loadSpriteAtlas().then(setAtlas).catch(console.error);
  }, []);

  useEffect(() => {
    camRef.current.targetZoom = 1;
    camRef.current.targetPanX = 0;
    camRef.current.targetPanY = 0;
    controlModeRef.current = "click";
    rogueRef.current.x = PLAZA_CX;
    rogueRef.current.y = PLAZA_CY + 145;
    breachBurstRef.current = null;
  }, [cameraResetNonce, entered, vaultId]);

  useEffect(() => {
    if (!focusLandmarkRequest) return;
    const lm = landmarks.find((l) => l.id === focusLandmarkRequest.id);
    const canvas = canvasRef.current;
    if (!lm || !canvas) return;
    const { scale, maxPanX, maxPanY } = getCameraMetrics(canvas.clientWidth, canvas.clientHeight);
    camRef.current.targetPanX = Math.max(-maxPanX, Math.min(maxPanX, (WORLD_W / 2 - lm.x) * scale));
    camRef.current.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, (WORLD_H / 2 - lm.y) * scale));
    controlModeRef.current = "keyboard";
    rogueRef.current.x = lm.x;
    rogueRef.current.y = lm.y + 84;
  }, [focusLandmarkRequest, landmarks]);

  useEffect(() => {
    if (selectedSector !== null && mode === "crew") {
      controlModeRef.current = "click";
    }
  }, [selectedSector, mode]);

  useEffect(() => {
    if (breachFlash) {
      breachBurstRef.current = {
        sector: breachFlash.sector,
        color: breachFlash.color,
        start: performance.now(),
        cracked: session?.outcomeCode === 6,
      };
    }
  }, [breachFlash, session?.outcomeCode]);

  // Clear held movement keys whenever a modal or realm loading overlay opens
  useEffect(() => {
    if (modalOpen || loadingInfo) {
      keysRef.current = {};
    }
  }, [modalOpen, loadingInfo]);

  // WASD + Arrow Keys movement + [E]/[Space]/[Enter] interact
  useEffect(() => {
    const isTyping = () => {
      const el = document.activeElement;
      return el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT");
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!entered || modalOpen || loadingInfo || isTyping()) return;
      const k = e.key.toLowerCase();
      if (
        k === "w" ||
        k === "a" ||
        k === "s" ||
        k === "d" ||
        k === "arrowup" ||
        k === "arrowdown" ||
        k === "arrowleft" ||
        k === "arrowright" ||
        k === "shift"
      ) {
        keysRef.current[k] = true;
        if (k !== "shift") controlModeRef.current = "keyboard";
      } else if (k === "e" || k === " " || k === "enter") {
        if (nearbyLandmarkRef.current === "travelWest" && onTravelRealm) {
          e.preventDefault();
          onTravelRealm("prev");
        } else if (nearbyLandmarkRef.current === "travelEast" && onTravelRealm) {
          e.preventDefault();
          onTravelRealm("next");
        } else if (nearbyLandmarkRef.current && onInteractLandmark) {
          e.preventDefault();
          onInteractLandmark(nearbyLandmarkRef.current);
        } else if (nearbySectorRef.current !== null) {
          e.preventDefault();
          onSelectSector(nearbySectorRef.current);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (keysRef.current[k]) keysRef.current[k] = false;
    };
    const onBlur = () => {
      keysRef.current = {};
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [entered, modalOpen, loadingInfo, onSelectSector, onInteractLandmark, onTravelRealm]);

  const { quadStatus, lineHeat } = useMemo(() => {
    const qMap: Record<number, "hit" | "miss"> = {};
    const rowHeat: Record<number, number> = {};
    const colHeat: Record<number, number> = {};
    if (session && mode === "crew") {
      for (const c of session.clues) {
        if (c.type === "ping") qMap[c.index] = c.decryptedValue ? "hit" : "miss";
        else if (c.type === "thermal-row")
          rowHeat[c.index] = Math.max(rowHeat[c.index] ?? 0, Number(c.decryptedValue));
        else if (c.type === "thermal-col")
          colHeat[c.index] = Math.max(colHeat[c.index] ?? 0, Number(c.decryptedValue));
      }
    }
    return { quadStatus: qMap, lineHeat: { rowHeat, colHeat } };
  }, [session, mode]);

  // Distinct handcrafted props, bridges, camps & forests per Realm
  const perimeterDecor = useMemo((): { key: PropSpriteKey; x: number; y: number; h: number }[] => {
    const shared: { key: PropSpriteKey; x: number; y: number; h: number }[] = [
      // West & East Realm Travel Waystones
      { key: "waystone", x: 340, y: PLAZA_CY - 48, h: 142 },
      { key: "lantern", x: 340, y: PLAZA_CY + 96, h: 86 },
      { key: "waystone", x: WORLD_W - 340, y: PLAZA_CY - 48, h: 142 },
      { key: "lantern", x: WORLD_W - 340, y: PLAZA_CY + 96, h: 86 },
      // Central Plaza Symmetrical Lanterns
      { key: "lantern", x: PLAZA_CX - 82, y: PLAZA_CY - 58, h: 82 },
      { key: "lantern", x: PLAZA_CX + 82, y: PLAZA_CY - 58, h: 82 },
      { key: "lantern", x: PLAZA_CX - 82, y: PLAZA_CY + 84, h: 82 },
      { key: "lantern", x: PLAZA_CX + 82, y: PLAZA_CY + 84, h: 82 },
      // Northern Mountain Horizon Ridge framing every Realm!
      { key: "mountain", x: 520, y: 245, h: 390 },
      { key: "mountain", x: 1180, y: 215, h: 430 },
      { key: "mountain", x: 1740, y: 230, h: 375 },
      { key: "mountain", x: 2880, y: 225, h: 385 },
      { key: "mountain", x: 3440, y: 215, h: 435 },
      { key: "mountain", x: 4080, y: 250, h: 390 },
      // Biome-accurate perimeter forest framing every Realm
      ...(biome.id === "winter"
        ? ([
            { key: "cedarTree", x: 260, y: 420, h: 325 },
            { key: "pineTree", x: 760, y: 390, h: 275 },
            { key: "cedarTree", x: 3820, y: 410, h: 325 },
            { key: "pineTree", x: 4280, y: 450, h: 275 },
            { key: "cedarTree", x: 210, y: 1020, h: 315 },
            { key: "pineTree", x: 260, y: 1840, h: 280 },
            { key: "cedarTree", x: 280, y: 2420, h: 295 },
            { key: "cedarTree", x: 680, y: 2680, h: 310 },
            { key: "pineTree", x: 310, y: 2940, h: 270 },
            { key: "pineTree", x: 4320, y: 1740, h: 280 },
            { key: "cedarTree", x: 4280, y: 2220, h: 315 },
            { key: "pineTree", x: 4330, y: 2780, h: 275 },
            { key: "cedarTree", x: 3860, y: 2960, h: 300 },
            { key: "pineTree", x: 1480, y: 2860, h: 265 },
            { key: "cedarTree", x: 3120, y: 2860, h: 310 },
          ] as { key: PropSpriteKey; x: number; y: number; h: number }[])
        : biome.id === "autumn"
        ? ([
            { key: "cedarTree", x: 260, y: 420, h: 320 },
            { key: "mapleTree", x: 760, y: 390, h: 275 },
            { key: "cedarTree", x: 3820, y: 410, h: 320 },
            { key: "mapleTree", x: 4280, y: 450, h: 275 },
            { key: "mapleTree", x: 210, y: 1020, h: 280 },
            { key: "pineTree", x: 260, y: 1840, h: 265 },
            { key: "mapleTree", x: 280, y: 2420, h: 270 },
            { key: "cedarTree", x: 680, y: 2680, h: 310 },
            { key: "mapleTree", x: 310, y: 2940, h: 270 },
            { key: "mapleTree", x: 4320, y: 1740, h: 265 },
            { key: "cedarTree", x: 4280, y: 2220, h: 315 },
            { key: "pineTree", x: 4330, y: 2780, h: 275 },
            { key: "mapleTree", x: 3860, y: 2960, h: 270 },
            { key: "pineTree", x: 1480, y: 2860, h: 260 },
            { key: "mapleTree", x: 3120, y: 2860, h: 275 },
          ] as { key: PropSpriteKey; x: number; y: number; h: number }[])
        : biome.id === "twilight"
        ? ([
            { key: "cedarTree", x: 260, y: 420, h: 325 },
            { key: "mapleTree", x: 760, y: 390, h: 275 },
            { key: "cedarTree", x: 3820, y: 410, h: 325 },
            { key: "mapleTree", x: 4280, y: 450, h: 275 },
            { key: "cedarTree", x: 210, y: 1020, h: 315 },
            { key: "pineTree", x: 260, y: 1840, h: 275 },
            { key: "mapleTree", x: 280, y: 2420, h: 265 },
            { key: "cedarTree", x: 680, y: 2680, h: 310 },
            { key: "pineTree", x: 310, y: 2940, h: 270 },
            { key: "mapleTree", x: 4320, y: 1740, h: 275 },
            { key: "cedarTree", x: 4280, y: 2220, h: 315 },
            { key: "pineTree", x: 4330, y: 2780, h: 275 },
            { key: "mapleTree", x: 3860, y: 2960, h: 270 },
            { key: "pineTree", x: 1480, y: 2860, h: 260 },
            { key: "cedarTree", x: 3120, y: 2860, h: 310 },
          ] as { key: PropSpriteKey; x: number; y: number; h: number }[])
        : ([
            { key: "cedarTree", x: 260, y: 420, h: 325 },
            { key: "mapleTree", x: 760, y: 390, h: 265 },
            { key: "cedarTree", x: 3820, y: 410, h: 325 },
            { key: "mapleTree", x: 4280, y: 450, h: 265 },
            { key: "cedarTree", x: 210, y: 1020, h: 315 },
            { key: "pineTree", x: 260, y: 1840, h: 275 },
            { key: "mapleTree", x: 280, y: 2420, h: 265 },
            { key: "cedarTree", x: 680, y: 2680, h: 310 },
            { key: "pineTree", x: 310, y: 2940, h: 270 },
            { key: "mapleTree", x: 4320, y: 1740, h: 275 },
            { key: "cedarTree", x: 4280, y: 2220, h: 315 },
            { key: "pineTree", x: 4330, y: 2780, h: 275 },
            { key: "mapleTree", x: 3860, y: 2960, h: 265 },
            { key: "mapleTree", x: 1480, y: 2860, h: 260 },
            { key: "cedarTree", x: 3120, y: 2860, h: 310 },
          ] as { key: PropSpriteKey; x: number; y: number; h: number }[])),
    ];

    if (biome.id === "autumn") {
      return [
        ...shared,
        { key: "noticeBoard", x: PLAZA_CX + 185, y: PLAZA_CY + 935, h: 120 },
        { key: "bench", x: PLAZA_CX - 185, y: PLAZA_CY + 925, h: 82 },
        { key: "signpost", x: PLAZA_CX + 130, y: PLAZA_CY + 145, h: 98 },
        { key: "wideBridge", x: PLAZA_CX + 1220, y: PLAZA_CY + 66, h: 162 },
        { key: "reeds", x: PLAZA_CX + 1150, y: PLAZA_CY - 125, h: 92 },
        { key: "reeds", x: PLAZA_CX + 1290, y: PLAZA_CY + 150, h: 88 },
        { key: "scarecrow", x: PLAZA_CX - 1340, y: PLAZA_CY - 430, h: 144 },
        { key: "hayTrough", x: PLAZA_CX - 1150, y: PLAZA_CY - 135, h: 84 },
        { key: "pumpkins", x: PLAZA_CX - 1310, y: PLAZA_CY - 125, h: 74 },
        { key: "pumpkins", x: PLAZA_CX - 1255, y: PLAZA_CY - 68, h: 68 },
        { key: "wagon", x: PLAZA_CX - 1180, y: PLAZA_CY - 310, h: 126 },
        { key: "wagon", x: PLAZA_CX - 1340, y: PLAZA_CY + 275, h: 122 },
        { key: "barrels", x: PLAZA_CX - 1110, y: PLAZA_CY + 125, h: 74 },
        { key: "waystone", x: PLAZA_CX, y: PLAZA_CY - 1015, h: 158 },
        { key: "campfire", x: PLAZA_CX - 175, y: PLAZA_CY - 960, h: 118 },
        { key: "firewood", x: PLAZA_CX + 195, y: PLAZA_CY - 970, h: 98 },
        { key: "lantern", x: PLAZA_CX - 102, y: PLAZA_CY - 920, h: 82 },
        { key: "lantern", x: PLAZA_CX + 102, y: PLAZA_CY - 920, h: 82 },
        { key: "mapleTree", x: 1520, y: 310, h: 250 },
        { key: "mapleTree", x: 3080, y: 320, h: 250 },
        { key: "cedarTree", x: 540, y: 740, h: 285 },
        { key: "mapleTree", x: 3920, y: 860, h: 255 },
        { key: "berryBush", x: PLAZA_CX - 1140, y: PLAZA_CY - 600, h: 84 },
        { key: "berryBush", x: PLAZA_CX + 1680, y: PLAZA_CY + 60, h: 84 },
      ];
    }

    if (biome.id === "winter") {
      return [
        ...shared,
        { key: "noticeBoard", x: PLAZA_CX - 185, y: PLAZA_CY + 935, h: 120 },
        { key: "bench", x: PLAZA_CX + 185, y: PLAZA_CY + 925, h: 82 },
        { key: "signpost", x: PLAZA_CX - 135, y: PLAZA_CY + 145, h: 98 },
        { key: "waystone", x: PLAZA_CX, y: PLAZA_CY - 1135, h: 162 },
        { key: "lantern", x: PLAZA_CX - 105, y: PLAZA_CY - 1085, h: 84 },
        { key: "lantern", x: PLAZA_CX + 105, y: PLAZA_CY - 1085, h: 84 },
        { key: "campfire", x: PLAZA_CX, y: PLAZA_CY + 1135, h: 132 },
        { key: "firewood", x: PLAZA_CX - 175, y: PLAZA_CY + 1125, h: 102 },
        { key: "firewood", x: PLAZA_CX + 185, y: PLAZA_CY + 1140, h: 98 },
        { key: "wagon", x: PLAZA_CX - 310, y: PLAZA_CY + 1030, h: 124 },
        { key: "barrels", x: PLAZA_CX + 290, y: PLAZA_CY + 1045, h: 74 },
        { key: "campfire", x: PLAZA_CX - 1260, y: PLAZA_CY - 140, h: 118 },
        { key: "campfire", x: PLAZA_CX + 1280, y: PLAZA_CY - 140, h: 118 },
        { key: "firewood", x: PLAZA_CX - 1280, y: PLAZA_CY + 340, h: 98 },
        { key: "pineTree", x: PLAZA_CX - 1560, y: PLAZA_CY - 520, h: 255 },
        { key: "pineTree", x: PLAZA_CX - 1760, y: PLAZA_CY + 360, h: 260 },
        { key: "pineTree", x: PLAZA_CX + 1580, y: PLAZA_CY - 480, h: 255 },
        { key: "pineTree", x: PLAZA_CX + 1740, y: PLAZA_CY + 440, h: 260 },
        { key: "pineTree", x: 1780, y: 2880, h: 255 },
        { key: "pineTree", x: 2820, y: 2880, h: 255 },
      ];
    }

    if (biome.id === "twilight") {
      return [
        ...shared,
        { key: "noticeBoard", x: PLAZA_CX - 175, y: PLAZA_CY - 890, h: 120 },
        { key: "bench", x: PLAZA_CX + 175, y: PLAZA_CY - 890, h: 82 },
        { key: "signpost", x: PLAZA_CX + 135, y: PLAZA_CY - 135, h: 98 },
        { key: "wideBridge", x: PLAZA_CX + 1250, y: PLAZA_CY + 66, h: 162 },
        { key: "lilyPads", x: PLAZA_CX + 1240, y: PLAZA_CY + 240, h: 86 },
        { key: "reeds", x: PLAZA_CX + 1150, y: PLAZA_CY - 130, h: 94 },
        { key: "waystone", x: PLAZA_CX - 1320, y: PLAZA_CY - 375, h: 158 },
        { key: "lantern", x: PLAZA_CX - 1430, y: PLAZA_CY - 315, h: 84 },
        { key: "lantern", x: PLAZA_CX - 1210, y: PLAZA_CY - 315, h: 84 },
        { key: "bench", x: PLAZA_CX - 1320, y: PLAZA_CY - 205, h: 80 },
        { key: "pumpkins", x: PLAZA_CX + 1495, y: PLAZA_CY - 425, h: 74 },
        { key: "barrels", x: PLAZA_CX + 1320, y: PLAZA_CY - 360, h: 72 },
        { key: "mapleTree", x: 1580, y: 280, h: 250 },
        { key: "pineTree", x: 2300, y: 250, h: 255 },
        { key: "mapleTree", x: 3020, y: 280, h: 250 },
      ];
    }

    // Spring Oakhaven Glade: Proper Long Open-Railing Bridge, Fishing Pier, Cattail Reeds, Lily Pads & Village Details!
    return [
      ...shared,
      { key: "noticeBoard", x: PLAZA_CX - 180, y: PLAZA_CY + 935, h: 120 },
      { key: "bench", x: PLAZA_CX + 185, y: PLAZA_CY + 925, h: 82 },
      { key: "signpost", x: PLAZA_CX - 145, y: PLAZA_CY + 135, h: 98 },
      { key: "waystone", x: PLAZA_CX, y: PLAZA_CY - 1055, h: 158 },
      { key: "lantern", x: PLAZA_CX - 110, y: PLAZA_CY - 990, h: 82 },
      { key: "lantern", x: PLAZA_CX + 110, y: PLAZA_CY - 990, h: 82 },
      { key: "firewood", x: PLAZA_CX - 430, y: PLAZA_CY - 920, h: 98 },
      { key: "barrels", x: PLAZA_CX - 320, y: PLAZA_CY - 890, h: 72 },
      { key: "berryBush", x: PLAZA_CX + 340, y: PLAZA_CY - 940, h: 86 },
      // Wide sturdy wooden bridge spanning bank-to-bank across the creek!
      { key: "wideBridge", x: PLAZA_CX - 1780, y: PLAZA_CY + 66, h: 174 },
      // Real Pond Waterfront: Wooden Fishing Pier, Cattail Reeds & Detailed Blooming Lily Pads!
      { key: "dock", x: PLAZA_CX - 1315, y: PLAZA_CY - 205, h: 108 },
      { key: "reeds", x: PLAZA_CX - 1605, y: PLAZA_CY - 315, h: 96 },
      { key: "reeds", x: PLAZA_CX - 1345, y: PLAZA_CY - 345, h: 92 },
      { key: "reeds", x: PLAZA_CX - 1615, y: PLAZA_CY - 125, h: 88 },
      { key: "lilyPads", x: PLAZA_CX - 1510, y: PLAZA_CY - 245, h: 82 },
      { key: "lilyPads", x: PLAZA_CX - 1410, y: PLAZA_CY - 165, h: 74 },
      { key: "bench", x: PLAZA_CX - 1190, y: PLAZA_CY - 240, h: 80 },
      { key: "firewood", x: PLAZA_CX - 1680, y: PLAZA_CY - 420, h: 96 },
      { key: "berryBush", x: PLAZA_CX - 1240, y: PLAZA_CY + 240, h: 84 },
      { key: "mossRock", x: PLAZA_CX - 1220, y: PLAZA_CY - 385, h: 82 },
      { key: "fernPatch", x: PLAZA_CX - 1550, y: PLAZA_CY + 165, h: 74 },
      // East Harvest Valley Details
      { key: "hayTrough", x: PLAZA_CX + 1140, y: PLAZA_CY + 150, h: 84 },
      { key: "pumpkins", x: PLAZA_CX + 1345, y: PLAZA_CY - 275, h: 74 },
      { key: "pumpkins", x: PLAZA_CX + 1395, y: PLAZA_CY - 210, h: 68 },
      { key: "pumpkins", x: PLAZA_CX + 1345, y: PLAZA_CY + 225, h: 76 },
      { key: "pumpkins", x: PLAZA_CX + 1395, y: PLAZA_CY + 290, h: 70 },
      { key: "wagon", x: PLAZA_CX + 1580, y: PLAZA_CY - 135, h: 126 },
      { key: "scarecrow", x: PLAZA_CX + 1480, y: PLAZA_CY - 550, h: 142 },
      { key: "barrels", x: PLAZA_CX + 1130, y: PLAZA_CY - 120, h: 72 },
      { key: "wagon", x: PLAZA_CX - 310, y: PLAZA_CY + 1120, h: 122 },
      { key: "bench", x: PLAZA_CX + 260, y: PLAZA_CY + 1150, h: 80 },
      { key: "pineTree", x: 1580, y: 290, h: 250 },
      { key: "mapleTree", x: 3040, y: 280, h: 245 },
      { key: "pineTree", x: 1820, y: 2880, h: 250 },
      { key: "mapleTree", x: 2780, y: 2880, h: 245 },
    ];
  }, [biome.id]);

  // Procedural lush woodland canopy (~78 extra trees, bushes & cozy details with strict clearance!)
  const lushForestDecor = useMemo((): { key: PropSpriteKey; x: number; y: number; h: number }[] => {
    let seed = biome.id.charCodeAt(0) * 19937 + vaultId * 3571 + 888;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const extra: { key: PropSpriteKey; x: number; y: number; h: number }[] = [];
    const isClear = (x: number, y: number, minBuildDist: number): boolean => {
      // Keep main East-West & North-South roads clear
      if (Math.abs(y - PLAZA_CY) < 155) return false;
      if (Math.abs(x - PLAZA_CX) < 155) return false;
      // Keep central plaza clear
      if (Math.hypot(x - PLAZA_CX, y - PLAZA_CY) < 280) return false;
      // Keep all 16 buildings clear
      for (const pl of plots) {
        if (Math.hypot(x - pl.cx, y - pl.cy) < minBuildDist) return false;
      }
      // Keep interactive landmarks & existing handcrafted props clear
      for (const lm of landmarks) {
        if (Math.hypot(x - lm.x, y - lm.y) < 210) return false;
      }
      for (const d of perimeterDecor) {
        if (Math.hypot(x - d.x, y - d.y) < 165) return false;
      }
      for (const e of extra) {
        if (Math.hypot(x - e.x, y - e.y) < 155) return false;
      }
      // Keep biome water bodies & farm fields clear
      if (biome.id === "spring") {
        if (Math.hypot(x - (PLAZA_CX - 1460), y - (PLAZA_CY - 235)) < 290) return false;
        if (x > PLAZA_CX + 1080 && x < PLAZA_CX + 1920 && y > PLAZA_CY - 760 && y < PLAZA_CY + 440)
          return false;
      } else if (biome.id === "winter") {
        if (y < PLAZA_CY - 760 && Math.abs(x - PLAZA_CX) < 980) return false;
      } else if (biome.id === "autumn") {
        if (x < PLAZA_CX - 1080 && x > PLAZA_CX - 1650 && y > PLAZA_CY - 640 && y < PLAZA_CY + 440)
          return false;
        if (x > PLAZA_CX + 980 && x < PLAZA_CX + 1480 && y > PLAZA_CY - 700 && y < PLAZA_CY + 1150)
          return false;
      } else if (biome.id === "twilight") {
        if (x > PLAZA_CX + 980 && x < PLAZA_CX + 1460 && y > PLAZA_CY - 500 && y < PLAZA_CY + 1150)
          return false;
        if (y > PLAZA_CY + 840 && y < PLAZA_CY + 1220 && x > PLAZA_CX - 1050 && x < PLAZA_CX + 1350)
          return false;
      }
      return true;
    };

    // Scatter crisp woodland trees, lush bushes, fern wildflower patches & mossy boulders!
    for (let attempt = 0; attempt < 640 && extra.length < 122; attempt++) {
      const x = 160 + Math.round(rand() * (WORLD_W - 320));
      const y = 180 + Math.round(rand() * (WORLD_H - 340));
      const isOuter = Math.hypot(x - PLAZA_CX, y - PLAZA_CY) > 960;
      const roll = rand();
      // Biome-accurate procedural woodland flora (crisp 16-bit pines, cedars & biome-tinted maples only)
      const key: PropSpriteKey =
        biome.id === "winter"
          ? roll < 0.35
            ? "pineTree"
            : roll < 0.66
            ? "cedarTree"
            : roll < 0.8
            ? "mossRock"
            : roll < 0.9
            ? "berryBush"
            : roll < 0.96
            ? "firewood"
            : "barrels"
          : biome.id === "autumn"
          ? roll < 0.34
            ? "mapleTree"
            : roll < 0.52
            ? "cedarTree"
            : roll < 0.66
            ? "pineTree"
            : roll < 0.82
            ? "berryBush"
            : roll < 0.93
            ? "mossRock"
            : "barrels"
          : biome.id === "twilight"
          ? roll < 0.25
            ? "mapleTree"
            : roll < 0.46
            ? "cedarTree"
            : roll < 0.62
            ? "pineTree"
            : roll < 0.78
            ? "fernPatch"
            : roll < 0.89
            ? "berryBush"
            : roll < 0.96
            ? "mossRock"
            : "barrels"
          : roll < 0.26
          ? "mapleTree"
          : roll < 0.44
          ? "cedarTree"
          : roll < 0.58
          ? "pineTree"
          : roll < 0.74
          ? "fernPatch"
          : roll < 0.88
          ? "berryBush"
          : roll < 0.96
          ? "mossRock"
          : "barrels";
      const isSmall =
        key === "fernPatch" ||
        key === "mossRock" ||
        key === "berryBush" ||
        key === "barrels" ||
        key === "firewood";
      const minD = isSmall ? 185 : isOuter ? 255 : 295;
      if (!isClear(x, y, minD)) continue;
      const h =
        key === "cedarTree"
          ? 275 + Math.round(rand() * 60)
          : key === "mapleTree"
          ? 235 + Math.round(rand() * 46)
          : key === "pineTree"
          ? 235 + Math.round(rand() * 48)
          : key === "fernPatch"
          ? 64 + Math.round(rand() * 18)
          : key === "mossRock"
          ? 68 + Math.round(rand() * 18)
          : key === "berryBush"
          ? 70 + Math.round(rand() * 20)
          : 64;
      extra.push({ key, x, y, h });
    }
    return extra;
  }, [biome.id, vaultId, plots, landmarks, perimeterDecor]);

  const allDecor = useMemo(() => [...perimeterDecor, ...lushForestDecor], [perimeterDecor, lushForestDecor]);

  // Scenic meadow tall-grass & wildflower pockets that sway gently in the coherent wind gusts
  const tallGrassPockets = useMemo(() => {
    let seed = biome.id.charCodeAt(0) * 7919 + vaultId * 1237 + 404;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const pockets: {
      x: number;
      y: number;
      blades: { dx: number; dy: number; h: number; flowerColor: string | null }[];
    }[] = [];
    const flowerPalette =
      biome.id === "winter"
        ? ["#f2f9fd", "#b8dff2", "#d14747"]
        : biome.id === "autumn"
        ? ["#f0b429", "#d96b38", "#b55282", "#fff3d6"]
        : biome.id === "twilight"
        ? ["#78f0d0", "#c4a8ff", "#7ec8ff"]
        : ["#fff7df", "#ffd447", "#e64f45", "#a382eb", "#f593b2", "#7ec8ff"];

    for (let attempt = 0; attempt < 260 && pockets.length < 24; attempt++) {
      const x = 240 + Math.round(rand() * (WORLD_W - 480));
      const y = 260 + Math.round(rand() * (WORLD_H - 480));
      if (Math.abs(y - PLAZA_CY) < 150 || Math.abs(x - PLAZA_CX) < 150) continue;
      if (Math.hypot(x - PLAZA_CX, y - PLAZA_CY) < 280) continue;
      if (plots.some((pl) => Math.hypot(x - pl.cx, y - pl.cy) < 225)) continue;
      if (pockets.some((pk) => Math.hypot(x - pk.x, y - pk.y) < 260)) continue;
      if (biome.id === "winter" && y < PLAZA_CY - 730 && Math.abs(x - PLAZA_CX) < 980) continue;
      if (biome.id === "spring" && Math.hypot(x - (PLAZA_CX - 1460), y - (PLAZA_CY - 235)) < 290) continue;

      const count = 9 + Math.floor(rand() * 7);
      const blades: { dx: number; dy: number; h: number; flowerColor: string | null }[] = [];
      for (let b = 0; b < count; b++) {
        blades.push({
          dx: Math.round((rand() - 0.5) * 96),
          dy: Math.round((rand() - 0.5) * 56),
          h: 12 + Math.round(rand() * 10),
          flowerColor: rand() > 0.66 ? flowerPalette[Math.floor(rand() * flowerPalette.length)] : null,
        });
      }
      pockets.push({ x, y, blades });
    }
    return pockets;
  }, [biome.id, vaultId, plots]);

  const getCameraMetrics = (cw: number, ch: number) => {
    const baseScale = Math.max(cw / WORLD_W, ch / WORLD_H, Math.min(cw / SAFE_W, ch / SAFE_H));
    const minZoom = Math.max(cw / WORLD_W, ch / WORLD_H) / baseScale;
    const zoom = Math.max(minZoom, Math.min(2.2, camRef.current.zoom));
    const scale = baseScale * (entered ? zoom : Math.max(minZoom, 0.96));
    const maxPanX = Math.max(0, (WORLD_W * scale - cw) / 2);
    const maxPanY = Math.max(0, (WORLD_H * scale - ch) / 2);
    return { baseScale, minZoom, scale, maxPanX, maxPanY };
  };

  const screenToWorld = (clientX: number, clientY: number): [number, number] => {
    const canvas = canvasRef.current;
    if (!canvas) return [0, 0];
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const { scale, maxPanX, maxPanY } = getCameraMetrics(rect.width, rect.height);
    const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, camRef.current.panX));
    const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, camRef.current.panY));
    const cx = rect.width / 2 + clampedPanX;
    const cy = rect.height / 2 + clampedPanY;
    return [(sx - cx) / scale + WORLD_W / 2, (sy - cy) / scale + WORLD_H / 2];
  };

  const hitTestSector = (wx: number, wy: number, pad = 0): number | null => {
    let best: number | null = null;
    let bestDist = Infinity;
    for (const pl of plots) {
      const d = Math.hypot(wx - pl.cx, wy - (pl.cy - 10));
      if (d <= pl.hitR + pad && d < bestDist) {
        best = pl.pos;
        bestDist = d;
      }
    }
    return best;
  };

  const hitTestLandmark = (wx: number, wy: number, extraRadius = 0): string | null => {
    for (const lm of landmarks) {
      if (Math.hypot(wx - lm.x, wy - lm.y) <= lm.radius + extraRadius) {
        return lm.id;
      }
    }
    return null;
  };

  // Main 60fps Crisp Pixel-Art Living RPG Overworld Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !terrainBundle || !terrainCanvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const butterflies = [
      { cx: PLAZA_CX - 480, cy: PLAZA_CY - 320, r: 115, speed: 0.72, phase: 0.3, color: "#ffd95e" },
      { cx: PLAZA_CX + 520, cy: PLAZA_CY - 220, r: 120, speed: 0.6, phase: 2.2, color: "#f598aa" },
      { cx: PLAZA_CX - 220, cy: PLAZA_CY + 440, r: 105, speed: 0.7, phase: 4.1, color: "#8ee6d4" },
      { cx: PLAZA_CX + 680, cy: PLAZA_CY + 380, r: 110, speed: 0.8, phase: 1.4, color: "#ffe98c" },
      { cx: PLAZA_CX - 1100, cy: PLAZA_CY - 80, r: 105, speed: 0.65, phase: 3.1, color: "#b5e6ff" },
      { cx: PLAZA_CX + 180, cy: PLAZA_CY + 940, r: 115, speed: 0.7, phase: 5.0, color: "#f7b267" },
    ];
    const weatherMotes = Array.from({ length: 54 }, (_, i) => ({
      x: 160 + ((i * 313) % (WORLD_W - 320)),
      y: 120 + ((i * 211) % (WORLD_H - 240)),
      speed: 8 + (i % 5) * 3,
      phase: i * 1.1,
      size: 3 + (i % 2) * 1.5,
    }));

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }

      const cam = camRef.current;
      const baseScale = Math.max(cw / WORLD_W, ch / WORLD_H, Math.min(cw / SAFE_W, ch / SAFE_H));
      const minZoom = Math.max(cw / WORLD_W, ch / WORLD_H) / baseScale;
      cam.targetZoom = Math.max(minZoom, Math.min(2.2, cam.targetZoom));
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.14;

      const scale = baseScale * (entered ? cam.zoom : Math.max(minZoom, 0.96));
      const maxPanX = Math.max(0, (WORLD_W * scale - cw) / 2);
      const maxPanY = Math.max(0, (WORLD_H * scale - ch) / 2);

      // Collision & Water Physics Helpers (fast O(1) Uint8Array mask lookups + solid tree/mountain trunks!)
      const isWaterAt = (wx: number, wy: number): boolean => {
        const px = Math.round(wx / PIXEL_SCALE);
        const py = Math.round(wy / PIXEL_SCALE);
        if (px < 0 || px >= terrainBundle.pw || py < 0 || py >= terrainBundle.ph) return false;
        return terrainBundle.waterMask[py * terrainBundle.pw + px] === 1;
      };

      const isBlockedAt = (wx: number, wy: number): boolean => {
        if (wx < 150 || wx > WORLD_W - 150 || wy < 170 || wy > WORLD_H - 130) return true;
        // Sample Rogue's boot footprint (center + left/right/top/bottom 12px) against solidMask (water, railings, buildings!)
        const offsets = [
          [0, 0],
          [-12, 0],
          [12, 0],
          [0, -10],
          [0, 6],
        ];
        for (const [ox, oy] of offsets) {
          const px = Math.round((wx + ox) / PIXEL_SCALE);
          const py = Math.round((wy + oy) / PIXEL_SCALE);
          if (px < 0 || px >= terrainBundle.pw || py < 0 || py >= terrainBundle.ph) return true;
          if (terrainBundle.solidMask[py * terrainBundle.pw + px] === 1) return true;
        }
        // Solid tree trunks, mountain bases & stone waystones
        for (const d of allDecor) {
          if (
            d.key === "oakTree" ||
            d.key === "pineTree" ||
            d.key === "willowTree" ||
            d.key === "mapleTree" ||
            d.key === "cedarTree"
          ) {
            if (Math.hypot(wx - d.x, wy - (d.y - 10)) < 32) return true;
          } else if (d.key === "mountain") {
            if (Math.hypot(wx - d.x, (wy - (d.y - 45)) * 1.4) < 125) return true;
          } else if (d.key === "waystone" || d.key === "mossRock") {
            if (Math.hypot(wx - d.x, wy - (d.y - 12)) < 36) return true;
          }
        }
        return false;
      };

      // Silky Smooth WASD Velocity Inertia + Shift Sprint + Sliding Collision Physics + Turn-Rate Hysteresis!
      let rogueMoving = false;
      let isSprinting = false;
      if (entered && controlModeRef.current === "keyboard") {
        let ix = 0;
        let iy = 0;
        if (keysRef.current["w"] || keysRef.current["arrowup"]) iy -= 1;
        if (keysRef.current["s"] || keysRef.current["arrowdown"]) iy += 1;
        if (keysRef.current["a"] || keysRef.current["arrowleft"]) ix -= 1;
        if (keysRef.current["d"] || keysRef.current["arrowright"]) ix += 1;

        isSprinting = Boolean(keysRef.current["shift"]) && (ix !== 0 || iy !== 0);
        const maxSpeed = isSprinting ? 510 : 355;
        let tvx = 0;
        let tvy = 0;
        if (ix !== 0 || iy !== 0) {
          const len = Math.hypot(ix, iy);
          tvx = (ix / len) * maxSpeed;
          tvy = (iy / len) * maxSpeed;

          // Smooth directional turn-rate hysteresis (prevents jerky sprite flicker on diagonal taps!)
          const desiredDir: "down" | "up" | "left" | "right" =
            Math.abs(ix) > Math.abs(iy) + 0.15
              ? ix < 0
                ? "left"
                : "right"
              : Math.abs(iy) > Math.abs(ix) + 0.15
              ? iy < 0
                ? "up"
                : "down"
              : rogueRef.current.dir;
          if (desiredDir !== rogueRef.current.dir && now - rogueRef.current.lastTurnAt > 70) {
            rogueRef.current.dir = desiredDir;
            rogueRef.current.lastTurnAt = now;
          }
        }

        const accel = ix !== 0 || iy !== 0 ? 0.24 : 0.18;
        rogueRef.current.vx += (tvx - rogueRef.current.vx) * accel;
        rogueRef.current.vy += (tvy - rogueRef.current.vy) * accel;
        if (Math.hypot(rogueRef.current.vx, rogueRef.current.vy) < 4) {
          rogueRef.current.vx = 0;
          rogueRef.current.vy = 0;
        }

        if (rogueRef.current.vx !== 0 || rogueRef.current.vy !== 0) {
          // Axis-separated sliding collision so Rogue glides smoothly along bridge railings, water & walls!
          const nextX = rogueRef.current.x + rogueRef.current.vx * dt;
          if (!isBlockedAt(nextX, rogueRef.current.y)) {
            rogueRef.current.x = nextX;
          } else {
            rogueRef.current.vx = 0;
          }
          const nextY = rogueRef.current.y + rogueRef.current.vy * dt;
          if (!isBlockedAt(rogueRef.current.x, nextY)) {
            rogueRef.current.y = nextY;
          } else {
            rogueRef.current.vy = 0;
          }

          rogueMoving = Math.hypot(rogueRef.current.vx, rogueRef.current.vy) > 12;
          // Subtle camera look-ahead in walking direction for natural indie RPG feel!
          const lookAheadX = rogueRef.current.vx * 0.16;
          const lookAheadY = rogueRef.current.vy * 0.14;
          cam.targetPanX = (WORLD_W / 2 - (rogueRef.current.x + lookAheadX)) * scale;
          cam.targetPanY = (WORLD_H / 2 - (rogueRef.current.y + lookAheadY)) * scale;
          if (rogueMoving && now - lastDustRef.current > (isSprinting ? 85 : 135)) {
            lastDustRef.current = now;
            dustRef.current.push({ x: rogueRef.current.x, y: rogueRef.current.y - 2, born: now });
          }
        }

        const nearLm = hitTestLandmark(rogueRef.current.x, rogueRef.current.y - 20, 24);
        if (nearLm !== nearbyLandmarkRef.current) {
          nearbyLandmarkRef.current = nearLm;
          setNearbyLandmark(nearLm);
        }
        const near = nearLm ? null : hitTestSector(rogueRef.current.x, rogueRef.current.y - 16, 26);
        if (near !== nearbySectorRef.current) {
          nearbySectorRef.current = near;
          setNearbySector(near);
        }
      } else {
        if (nearbySectorRef.current !== null) {
          nearbySectorRef.current = null;
          setNearbySector(null);
        }
        if (nearbyLandmarkRef.current !== null) {
          nearbyLandmarkRef.current = null;
          setNearbyLandmark(null);
        }
        rogueRef.current.vx = 0;
        rogueRef.current.vy = 0;
        const selPlot = selectedSector !== null ? plots[selectedSector] : null;
        const target =
          selPlot && mode === "crew"
            ? { x: selPlot.cx + 58, y: selPlot.footY + 26 }
            : { x: PLAZA_CX, y: PLAZA_CY + 145 };

        const dx = target.x - rogueRef.current.x;
        const dy = target.y - rogueRef.current.y;
        rogueRef.current.x += dx * 0.09;
        rogueRef.current.y += dy * 0.09;
        const moveDist = Math.hypot(dx, dy);
        if (moveDist > 4) {
          if (Math.abs(dx) >= Math.abs(dy)) {
            rogueRef.current.dir = dx < 0 ? "left" : "right";
          } else {
            rogueRef.current.dir = dy < 0 ? "up" : "down";
          }
        } else {
          rogueRef.current.dir = "down";
        }
        rogueMoving = moveDist > 4;

        // Gently pan toward selected building if user clicked one near the edge
        if (selPlot && mode === "crew" && !dragRef.current.active) {
          const desiredX = (WORLD_W / 2 - selPlot.cx) * scale;
          const desiredY = (WORLD_H / 2 - selPlot.cy) * scale;
          cam.targetPanX += (desiredX - cam.targetPanX) * 0.035;
          cam.targetPanY += (desiredY - cam.targetPanY) * 0.035;
        }
      }

      cam.targetPanX = Math.max(-maxPanX, Math.min(maxPanX, cam.targetPanX));
      cam.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, cam.targetPanY));
      cam.panX += (cam.targetPanX - cam.panX) * 0.12;
      cam.panY += (cam.targetPanY - cam.panY) * 0.12;

      const titleDriftX = entered ? 0 : Math.sin(t * 0.24) * Math.min(54, maxPanX);
      const titleDriftY = entered ? 0 : Math.cos(t * 0.19) * Math.min(28, maxPanY);
      const finalPanX = Math.max(-maxPanX, Math.min(maxPanX, cam.panX + titleDriftX));
      const finalPanY = Math.max(-maxPanY, Math.min(maxPanY, cam.panY + titleDriftY));

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = biome.bgFallback;
      ctx.fillRect(0, 0, cw, ch);

      ctx.translate(cw / 2 + finalPanX, ch / 2 + finalPanY);
      ctx.scale(scale, scale);
      ctx.translate(-WORLD_W / 2, -WORLD_H / 2);

      // 1. Draw Crisp Pixel-Art Multi-Biome Terrain (with organic water & winding footpaths!)
      ctx.drawImage(terrainCanvas, 0, 0, WORLD_W, WORLD_H);

      // 2. LIVE 60FPS WATER PHYSICS (Flowing Downstream Currents, Bridge Eddies, Fish Splashes & Ripples!)
      ctx.save();
      const drawPixelRipple = (rx: number, ry: number, radX: number, radY: number, alpha: number) => {
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(Math.round(rx), Math.round(ry), radX, radY, 0, 0, Math.PI * 2);
        ctx.stroke();
      };

      if (biome.id === "spring") {
        const pondCx = PLAZA_CX - 1460;
        const pondCy = PLAZA_CY - 235;
        const bridgeX = PLAZA_CX - 1780;

        // Animated pond surface caustics & gentle wave glints
        for (let i = 0; i < 6; i++) {
          const phase = t * 1.9 + i * 1.3;
          const glint = Math.sin(phase);
          if (glint > -0.2) {
            const gx = Math.round(pondCx - 110 + ((i * 53) % 210) + Math.sin(t + i) * 6);
            const gy = Math.round(pondCy - 80 + ((i * 41) % 155));
            ctx.fillStyle = `rgba(235, 252, 255, ${(0.25 + glint * 0.35).toFixed(2)})`;
            ctx.fillRect(gx, gy, 18 + Math.round(glint * 8), 4);
          }
        }

        // Periodic jumping fish splash + expanding concentric ripples on the pond!
        const splashCycle = (t * 0.32) % 1;
        if (splashCycle < 0.55) {
          const sp = splashCycle / 0.55;
          const sx = pondCx + 42;
          const sy = pondCy - 44;
          drawPixelRipple(sx, sy, 8 + sp * 46, 5 + sp * 28, (1 - sp) * 0.65);
          if (sp > 0.18) {
            const sp2 = (sp - 0.18) / 0.82;
            drawPixelRipple(sx, sy, 6 + sp2 * 36, 4 + sp2 * 22, (1 - sp2) * 0.45);
          }
          if (sp < 0.28) {
            // Tiny shimmering leaping fish droplets
            const arcY = Math.sin((sp / 0.28) * Math.PI) * 26;
            ctx.fillStyle = "#e8fbff";
            ctx.fillRect(Math.round(sx - 4), Math.round(sy - arcY), 8, 6);
            ctx.fillRect(Math.round(sx - 12), Math.round(sy - arcY * 0.6), 4, 4);
            ctx.fillRect(Math.round(sx + 10), Math.round(sy - arcY * 0.7), 4, 4);
          }
        }

        // Flowing downstream creek current streaks STRICTLY clipped inside waterMask (ZERO streaks on land!)
        const creekWaypoints: [number, number][] = [
          [pondCx - 48, pondCy + 88],
          [pondCx - 192, pondCy + 160],
          [bridgeX, PLAZA_CY - 140],
          [bridgeX, PLAZA_CY + 140],
          [bridgeX - 64, PLAZA_CY + 580],
          [bridgeX - 176, WORLD_H + 40],
        ];
        for (let s = 0; s < 16; s++) {
          const u = (t * 0.2 + s / 16) % 1;
          const segF = u * (creekWaypoints.length - 1);
          const idx = Math.min(creekWaypoints.length - 2, Math.floor(segF));
          const f = segF - idx;
          const [x1, y1] = creekWaypoints[idx];
          const [x2, y2] = creekWaypoints[idx + 1];
          const laneOff = ((s % 3) - 1) * 10;
          const fx = x1 + (x2 - x1) * f + laneOff;
          const fy = y1 + (y2 - y1) * f;
          const ang = Math.atan2(y2 - y1, x2 - x1);
          const dxEnd = Math.cos(ang) * 10;
          const dyEnd = Math.sin(ang) * 10;
          // Strictly verify center AND both endpoints are inside actual waterMask!
          if (!isWaterAt(fx, fy) || !isWaterAt(fx - dxEnd, fy - dyEnd) || !isWaterAt(fx + dxEnd, fy + dyEnd)) {
            continue;
          }
          ctx.save();
          ctx.translate(Math.round(fx), Math.round(fy));
          ctx.rotate(ang);
          ctx.fillStyle = s % 3 === 0 ? "rgba(255, 255, 255, 0.72)" : "rgba(182, 244, 248, 0.58)";
          ctx.fillRect(-10, -2, 20, 4);
          ctx.restore();
        }

        // White foam eddies swirling right below the wooden bridge pilings
        for (let e = 0; e < 3; e++) {
          const ep = (t * 0.8 + e * 0.33) % 1;
          ctx.fillStyle = `rgba(255, 255, 255, ${((1 - ep) * 0.6).toFixed(2)})`;
          ctx.fillRect(
            Math.round(bridgeX - 24 + e * 22 + Math.sin(t * 4 + e) * 4),
            Math.round(PLAZA_CY + 62 + ep * 36),
            12,
            4
          );
        }

        // Interactive shore ripple when Rogue walks onto the Fishing Pier or pond bank!
        const distToPond = Math.hypot(rogueRef.current.x - pondCx, rogueRef.current.y - pondCy);
        if (distToPond < 250 && rogueMoving) {
          const rp = (t * 1.4) % 1;
          drawPixelRipple(pondCx + 95, pondCy + 10, 8 + rp * 34, 5 + rp * 20, (1 - rp) * 0.5);
        }

        // Twinkling diamond sun-sparkles across pond & creek (strictly in-water!)
        for (let s = 0; s < 14; s++) {
          const pulse = Math.sin(t * 2.8 + s * 1.7);
          if (pulse < 0.35) continue;
          const sx = Math.round(pondCx - 165 + ((s * 73) % 320) + Math.sin(t * 0.9 + s) * 8);
          const sy = Math.round(pondCy - 115 + ((s * 59) % 230));
          if (!isWaterAt(sx, sy)) continue;
          ctx.fillStyle = `rgba(255, 255, 255, ${((pulse - 0.35) * 1.35).toFixed(2)})`;
          ctx.fillRect(sx - 4, sy, 10, 2);
          ctx.fillRect(sx, sy - 4, 2, 10);
        }
      } else if (biome.id === "winter") {
        // Crystalline winter lake glints & drifting ice-water shimmer (strictly in-water!)
        for (let i = 0; i < 16; i++) {
          const g = Math.sin(t * 2.2 + i * 1.35);
          if (g < 0.15) continue;
          const lx = Math.round(PLAZA_CX - 760 + ((i * 113) % 1520) + Math.sin(t * 0.5 + i) * 12);
          const ly = Math.round(PLAZA_CY - 1340 + ((i * 79) % 440));
          if (!isWaterAt(lx, ly)) continue;
          ctx.fillStyle = `rgba(244, 252, 255, ${(g * 0.72).toFixed(2)})`;
          ctx.fillRect(lx, ly, 22, 4);
          if (g > 0.6) {
            ctx.fillRect(lx + 8, ly - 4, 4, 12);
          }
        }
      } else if (biome.id === "autumn" || biome.id === "twilight") {
        // Flowing river / lagoon current streaks + twinkling sparkles (strictly in-water!)
        for (let i = 0; i < 18; i++) {
          const u = (t * 0.14 + i / 18) % 1;
          const rx = Math.round(PLAZA_CX + 1250 - u * 440 + Math.sin(u * 5 + i) * 18);
          const ry = Math.round(PLAZA_CY - 420 + u * 1380);
          if (!isWaterAt(rx, ry)) continue;
          ctx.fillStyle =
            i % 2 === 0
              ? biome.id === "twilight"
                ? "rgba(154, 248, 230, 0.58)"
                : "rgba(255, 250, 232, 0.58)"
              : "rgba(180, 238, 244, 0.48)";
          ctx.fillRect(rx, ry, 22, 4);
          if (Math.sin(t * 3.1 + i * 2.1) > 0.65) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
            ctx.fillRect(rx + 8, ry - 4, 4, 12);
          }
        }
      }

      // 2C. Living Pixel-Art Swimming Fish Schools + Occasional Breaching Jumps (strictly in-water!)
      const fishSchools: {
        cx: number;
        cy: number;
        rx: number;
        ry: number;
        speed: number;
        phase: number;
        body: string;
        stripe: string;
      }[] =
        biome.id === "spring"
          ? [
              { cx: PLAZA_CX - 1465, cy: PLAZA_CY - 235, rx: 105, ry: 68, speed: 0.42, phase: 0.2, body: "#e87838", stripe: "#fff3d6" },
              { cx: PLAZA_CX - 1455, cy: PLAZA_CY - 225, rx: 88, ry: 54, speed: -0.36, phase: 1.9, body: "#f2b84b", stripe: "#d9562b" },
              { cx: PLAZA_CX - 1470, cy: PLAZA_CY - 245, rx: 122, ry: 78, speed: 0.31, phase: 3.7, body: "#2f6b7d", stripe: "#76b8c4" },
              { cx: PLAZA_CX - 1440, cy: PLAZA_CY - 215, rx: 66, ry: 44, speed: 0.48, phase: 4.9, body: "#e35a3c", stripe: "#ffffff" },
              { cx: PLAZA_CX - 1785, cy: PLAZA_CY + 145, rx: 14, ry: 62, speed: 0.55, phase: 1.1, body: "#356f82", stripe: "#8ed0dc" },
            ]
          : biome.id === "winter"
          ? [
              { cx: PLAZA_CX - 430, cy: PLAZA_CY - 1120, rx: 165, ry: 95, speed: 0.34, phase: 0.4, body: "#366982", stripe: "#b8e4f5" },
              { cx: PLAZA_CX + 440, cy: PLAZA_CY - 1110, rx: 160, ry: 92, speed: -0.32, phase: 2.1, body: "#457d96", stripe: "#d6f2fc" },
              { cx: PLAZA_CX - 260, cy: PLAZA_CY - 1225, rx: 110, ry: 52, speed: 0.4, phase: 3.5, body: "#2c5870", stripe: "#9cd4eb" },
              { cx: PLAZA_CX + 290, cy: PLAZA_CY - 1215, rx: 115, ry: 55, speed: -0.38, phase: 5.0, body: "#c46b45", stripe: "#f0d4b8" },
              { cx: PLAZA_CX - 340, cy: PLAZA_CY - 965, rx: 120, ry: 48, speed: 0.44, phase: 1.4, body: "#3c728c", stripe: "#c4eaf7" },
              { cx: PLAZA_CX + 340, cy: PLAZA_CY - 960, rx: 118, ry: 46, speed: -0.41, phase: 4.2, body: "#3c728c", stripe: "#c4eaf7" },
            ]
          : biome.id === "autumn"
          ? [
              { cx: PLAZA_CX + 1230, cy: PLAZA_CY - 220, rx: 32, ry: 115, speed: 0.38, phase: 0.5, body: "#c96e32", stripe: "#f7d488" },
              { cx: PLAZA_CX + 1140, cy: PLAZA_CY + 440, rx: 38, ry: 105, speed: -0.35, phase: 2.4, body: "#3a6e7a", stripe: "#9ad0d6" },
              { cx: PLAZA_CX + 380, cy: PLAZA_CY + 1010, rx: 130, ry: 26, speed: 0.42, phase: 3.9, body: "#d68238", stripe: "#fff0c2" },
              { cx: PLAZA_CX - 320, cy: PLAZA_CY + 1090, rx: 120, ry: 24, speed: -0.39, phase: 1.6, body: "#3a6e7a", stripe: "#9ad0d6" },
            ]
          : [
              { cx: PLAZA_CX + 1230, cy: PLAZA_CY - 120, rx: 34, ry: 115, speed: 0.36, phase: 0.8, body: "#30968c", stripe: "#9ef7e0" },
              { cx: PLAZA_CX + 1130, cy: PLAZA_CY + 520, rx: 36, ry: 110, speed: -0.33, phase: 2.6, body: "#d9a23b", stripe: "#fff3b0" },
              { cx: PLAZA_CX + 380, cy: PLAZA_CY + 1020, rx: 135, ry: 28, speed: 0.4, phase: 4.1, body: "#30968c", stripe: "#9ef7e0" },
              { cx: PLAZA_CX - 420, cy: PLAZA_CY + 960, rx: 125, ry: 26, speed: -0.37, phase: 1.5, body: "#6d74c7", stripe: "#d4d8ff" },
            ];

      fishSchools.forEach((f, idx) => {
        const ang = t * f.speed + f.phase;
        const fx = f.cx + Math.cos(ang) * f.rx;
        const fy = f.cy + Math.sin(ang) * f.ry;
        if (!isWaterAt(fx, fy)) return;
        const dx = -Math.sin(ang) * f.rx * f.speed;
        const dy = Math.cos(ang) * f.ry * f.speed;
        const heading = Math.atan2(dy, dx);
        const wag = Math.sin(t * 9.5 + idx * 1.8) * 2.4;

        // Occasional brief silver jump out of water with expanding splash ring
        const jumpCycle = (t * 0.22 + idx * 0.37) % 1;
        const isJumping = jumpCycle > 0.88;
        const jumpProgress = isJumping ? (jumpCycle - 0.88) / 0.12 : 0;
        const jumpArc = isJumping ? Math.sin(jumpProgress * Math.PI) * 18 : 0;

        if (isJumping && jumpProgress > 0.65) {
          const sp = (jumpProgress - 0.65) / 0.35;
          drawPixelRipple(fx, fy, 5 + sp * 20, 3 + sp * 11, (1 - sp) * 0.7);
        }

        ctx.save();
        ctx.translate(Math.round(fx), Math.round(fy - jumpArc));
        ctx.rotate(heading);
        // Subtle underwater shadow
        ctx.fillStyle = "rgba(10, 36, 48, 0.32)";
        ctx.fillRect(-9, 3 + jumpArc * 0.6, 17, 5);
        // Translucent submerged look unless breaching the surface
        ctx.globalAlpha = isJumping ? 0.96 : 0.72;
        // Swishing pixel tail fin
        ctx.fillStyle = f.body;
        ctx.fillRect(-13, Math.round(-2 + wag), 5, 5);
        // Crisp pixel fish body
        ctx.fillRect(-8, -3, 14, 7);
        ctx.fillRect(6, -2, 3, 5);
        // Dorsal stripe / koi marking
        ctx.fillStyle = f.stripe;
        ctx.fillRect(-4, -2, 7, 3);
        // Tiny dark pixel eye
        ctx.fillStyle = "#162026";
        ctx.fillRect(5, -1, 2, 2);
        ctx.restore();
      });
      ctx.restore();

      // 2D. Swaying Tall Grass & Wildflower Meadow Pockets (animated by coherent wind gusts!)
      const tallGrassBase = biome.bladeColor;
      const tallGrassLit =
        biome.id === "winter"
          ? "#dcebf5"
          : biome.id === "autumn"
          ? "#d6a44b"
          : biome.id === "twilight"
          ? "#58b09c"
          : "#9ed162";
      const windMul = hudSettings.showWindAndWeather ? 1 : 0.2;
      for (const pk of tallGrassPockets) {
        if (isWaterAt(pk.x, pk.y)) continue;
        const gust = (Math.sin(t * 1.45 - pk.x * 0.0024) * 0.65 + Math.sin(t * 0.52) * 0.35) * windMul;
        for (const bl of pk.blades) {
          const bx = pk.x + bl.dx;
          const by = pk.y + bl.dy;
          if (isWaterAt(bx, by)) continue;
          const lean = Math.round(gust * 5.5);
          // Root tuft shadow
          ctx.fillStyle = "rgba(32, 48, 24, 0.25)";
          ctx.fillRect(bx - 3, by, 7, 3);
          // 3-segment curved swaying pixel grass blade
          ctx.fillStyle = tallGrassBase;
          ctx.fillRect(bx - 2, by - Math.round(bl.h * 0.45), 3, Math.round(bl.h * 0.48));
          ctx.fillRect(bx + 2, by - Math.round(bl.h * 0.55), 3, Math.round(bl.h * 0.58));
          ctx.fillStyle = tallGrassLit;
          ctx.fillRect(bx - 2 + Math.round(lean * 0.6), by - Math.round(bl.h * 0.85), 3, Math.round(bl.h * 0.45));
          ctx.fillRect(bx + 2 + lean, by - bl.h, 3, Math.round(bl.h * 0.5));
          if (bl.flowerColor) {
            ctx.fillStyle = bl.flowerColor;
            ctx.fillRect(bx + 1 + lean, by - bl.h - 4, 5, 5);
            ctx.fillStyle = "#fff8dc";
            ctx.fillRect(bx + 3 + lean, by - bl.h - 2, 2, 2);
          }
        }
      }

      for (const pl of plots) {
        const pos = pl.pos;
        const row = Math.floor(pos / 4);
        const col = pos % 4;
        const q = (row >> 1) * 2 + (col >> 1);
        const qStatus = quadStatus[q] ?? null;
        const inHoverQuad = hoverQuadrant !== null && sectorInQuadrant(pos, hoverQuadrant);
        const inHoverLn =
          hoverLine !== null &&
          (hoverLine.isRow ? row === hoverLine.index : col === hoverLine.index);
        const heat = Math.max(lineHeat.rowHeat[row] ?? 0, lineHeat.colHeat[col] ?? 0);

        let architectTag: "vault" | "decoy" | "laser" | null = null;
        if (mode === "architect") {
          if (architectDraft.vaultPos === pos) architectTag = "vault";
          else if (architectDraft.decoyPos === pos) architectTag = "decoy";
          else if (architectDraft.laser1Pos === pos || architectDraft.laser2Pos === pos)
            architectTag = "laser";
        }

        const isSel = mode === "crew" && selectedSector === pos;
        const isHov = hoveredSector === pos || nearbySectorRef.current === pos;
        const isBreaching = breachingSector === pos;

        let auraRgb: string | null = null;
        let ringColor: string | null = null;
        let innerDashColor: string | null = null;
        let moteColor: string | null = null;
        let pulseSpeed = 2.6;
        let isMuted = false;

        if (qStatus === "hit") {
          auraRgb = "58, 224, 162";
          ringColor = "#58e6ad";
          innerDashColor = "#d6ffec";
          moteColor = "#8ef7cc";
        } else if (qStatus === "miss") {
          isMuted = true;
        }
        if (heat > 0) {
          auraRgb = heat >= 2 ? "238, 86, 66" : "242, 152, 62";
          ringColor = heat >= 2 ? "#ff6b57" : "#f5aa4c";
          innerDashColor = heat >= 2 ? "#ffd5cc" : "#ffe6bf";
          moteColor = heat >= 2 ? "#ff8a75" : "#ffd080";
          pulseSpeed = heat >= 2 ? 4.4 : 3.2;
          isMuted = false;
        }
        if (architectTag === "vault") {
          auraRgb = "58, 224, 162";
          ringColor = "#4ce0a5";
          innerDashColor = "#d6ffec";
          isMuted = false;
        } else if (architectTag === "decoy") {
          auraRgb = "242, 193, 78";
          ringColor = "#f2c14e";
          innerDashColor = "#fff3c4";
          isMuted = false;
        } else if (architectTag === "laser") {
          auraRgb = "238, 86, 66";
          ringColor = "#ff6b57";
          innerDashColor = "#ffd5cc";
          isMuted = false;
        }
        if (inHoverQuad) {
          auraRgb = "72, 232, 178";
          ringColor = "#6ef0be";
          innerDashColor = "#e4fff4";
          pulseSpeed = 4.2;
          isMuted = false;
        }
        if (inHoverLn) {
          auraRgb = "245, 112, 82";
          ringColor = "#ff7d61";
          innerDashColor = "#ffe0d6";
          pulseSpeed = 4.2;
          isMuted = false;
        }
        if (isSel && !isBreaching) {
          if (!auraRgb) auraRgb = "255, 220, 112";
          ringColor = "#ffd866";
          innerDashColor = "#fff9e0";
          pulseSpeed = 3.8;
          isMuted = false;
        }

        const rx = pl.yardRx * 0.9;
        const ry = pl.yardRy * 0.72;
        const cyGround = pl.footY - 22;

        if (isMuted) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(pl.cx, cyGround, rx * 0.86, ry * 0.86, 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(35, 28, 23, 0.14)";
          ctx.fill();
          ctx.setLineDash([8, 8]);
          ctx.strokeStyle = "rgba(43, 35, 29, 0.32)";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        } else if (auraRgb && ringColor) {
          const pulse = 0.5 + 0.5 * Math.sin(t * pulseSpeed + pos * 0.9);
          const scalePulse = 1 + pulse * 0.035;

          ctx.save();
          ctx.translate(pl.cx, cyGround);
          ctx.scale(1, ry / rx);

          const grad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx * 1.12);
          grad.addColorStop(0, `rgba(${auraRgb}, ${(0.24 + pulse * 0.1).toFixed(2)})`);
          grad.addColorStop(0.72, `rgba(${auraRgb}, ${(0.12 + pulse * 0.06).toFixed(2)})`);
          grad.addColorStop(1, `rgba(${auraRgb}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, rx * 1.12, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.arc(0, 0, rx * scalePulse, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(43, 35, 29, 0.72)";
          ctx.lineWidth = isSel ? 7.5 : 6;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, rx * scalePulse, 0, Math.PI * 2);
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = isSel ? 4 : 3;
          ctx.stroke();

          if (innerDashColor) {
            ctx.save();
            ctx.rotate(t * (heat > 0 ? -0.65 : 0.45) + pos);
            ctx.setLineDash([12, 10]);
            ctx.beginPath();
            ctx.arc(0, 0, rx * 0.84, 0, Math.PI * 2);
            ctx.strokeStyle = innerDashColor;
            ctx.globalAlpha = 0.72;
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.restore();
          }

          if (isSel) {
            for (let k = 0; k < 4; k++) {
              const ang = (k * Math.PI) / 2 + Math.PI / 4;
              const d = rx * (1.07 - pulse * 0.05);
              ctx.save();
              ctx.rotate(ang);
              ctx.fillStyle = "#2b231d";
              ctx.fillRect(d - 5, -5, 10, 10);
              ctx.fillStyle = "#ffd866";
              ctx.fillRect(d - 3, -3, 6, 6);
              ctx.restore();
            }
          }

          ctx.restore();

          if (moteColor && !isBreaching) {
            for (let m = 0; m < 3; m++) {
              const prog = (t * 0.45 + m * 0.33 + pos * 0.17) % 1;
              const ang = pos * 1.7 + m * 2.1 + prog * 1.4;
              const mx = Math.round(pl.cx + Math.cos(ang) * rx * 0.78);
              const my = Math.round(cyGround + Math.sin(ang) * ry * 0.6 - prog * 54);
              ctx.fillStyle = "rgba(43, 35, 29, 0.6)";
              ctx.fillRect(mx - 1, my - 1, 6, 6);
              ctx.fillStyle = moteColor;
              ctx.fillRect(mx, my, 4, 4);
            }
          }
        } else if (isHov) {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(pl.cx, cyGround, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255, 248, 224, 0.14)";
          ctx.fill();
          ctx.strokeStyle = "rgba(255, 246, 214, 0.55)";
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
        }
      }

      // 3B. Pixel Footstep Dust Puffs
      dustRef.current = dustRef.current.filter((p) => now - p.born < 450);
      for (const p of dustRef.current) {
        const age = (now - p.born) / 450;
        const sz = Math.round(6 + age * 6);
        ctx.fillStyle = `rgba(245, 236, 214, ${(0.6 * (1 - age)).toFixed(2)})`;
        ctx.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - age * 8 - sz / 2), sz, sz);
      }

      // 4. True Y-Sorted Pixel Sprite Queue
      if (atlas) {
        const entities: YEntity[] = [];

        const drawSpriteGrounded = (
          sprite: HTMLCanvasElement,
          cx: number,
          footY: number,
          targetH: number,
          scaleX = 1,
          scaleY = 1,
          shakeX = 0,
          swayAngle = 0,
          flipX = false,
          drawShadow = true,
          isBuilding = false
        ) => {
          const aspect = sprite.width / sprite.height;
          const dh = Math.round(targetH * scaleY);
          const dw = Math.round(targetH * aspect * scaleX);

          if (drawShadow) {
            if (isBuilding) {
              // Broad, grounded two-layer foundation ambient occlusion shadow (eliminates floating look!)
              const syBase = Math.round(footY - dh * 0.06);
              ctx.fillStyle = "rgba(32, 28, 18, 0.24)";
              ctx.beginPath();
              ctx.ellipse(
                Math.round(cx + shakeX + 8),
                syBase,
                dw * 0.47,
                Math.min(54, dh * 0.16),
                0,
                0,
                Math.PI * 2
              );
              ctx.fill();
              ctx.fillStyle = "rgba(26, 22, 14, 0.22)";
              ctx.beginPath();
              ctx.ellipse(
                Math.round(cx + shakeX + 4),
                syBase + 2,
                dw * 0.36,
                Math.min(34, dh * 0.1),
                0,
                0,
                Math.PI * 2
              );
              ctx.fill();
            } else {
              ctx.fillStyle = "rgba(38, 32, 22, 0.25)";
              ctx.beginPath();
              ctx.ellipse(
                Math.round(cx + shakeX + Math.min(14, dw * 0.06)),
                Math.round(footY - 4),
                dw * 0.39,
                Math.min(28, dh * 0.11),
                0,
                0,
                Math.PI * 2
              );
              ctx.fill();
            }
          }

          ctx.save();
          ctx.translate(Math.round(cx + shakeX), Math.round(footY));
          if (swayAngle !== 0) ctx.rotate(swayAngle);
          if (flipX) ctx.scale(-1, 1);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(sprite, Math.round(-dw / 2), -dh, dw, dh);
          ctx.restore();

          // Delicate tapered pixel-art grass blades, foundation pebbles & blossom flecks around building corners
          if (isBuilding) {
            const leftX = Math.round(cx - dw * 0.37);
            const rightX = Math.round(cx + dw * 0.31);
            const by = Math.round(footY - 6);
            // Left corner mossy pebble + tapered grass blades
            ctx.fillStyle = "rgba(74, 68, 56, 0.55)";
            ctx.fillRect(leftX - 4, by - 2, 8, 4);
            ctx.fillStyle = biome.bladeColor;
            ctx.fillRect(leftX + 4, by - 6, 3, 6);
            ctx.fillRect(leftX + 8, by - 9, 3, 9);
            ctx.fillStyle = biome.grass[0];
            ctx.fillRect(leftX + 6, by - 5, 3, 5);
            // Right corner tapered grass blades + tiny blossom fleck
            ctx.fillStyle = biome.bladeColor;
            ctx.fillRect(rightX, by - 8, 3, 8);
            ctx.fillRect(rightX + 5, by - 5, 3, 5);
            ctx.fillStyle = biome.grass[0];
            ctx.fillRect(rightX + 2, by - 4, 3, 4);
            ctx.fillStyle = biome.id === "winter" ? "#ffffff" : "#ffe680";
            ctx.fillRect(rightX + 4, by - 7, 3, 3);
          }
        };

        const drawEmoteBubble = (ex: number, ey: number, text: string) => {
          ctx.save();
          ctx.font = "700 13px 'Fredoka', sans-serif";
          const bw = Math.max(30, ctx.measureText(text).width + 16);
          const bh = 23;
          const bx = Math.round(ex - bw / 2);
          const by = Math.round(ey - bh);
          ctx.fillStyle = "#fff9eb";
          ctx.strokeStyle = "#2b231d";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = text === "♡" ? "#d95b43" : "#2b231d";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(text, ex, by + bh / 2 + 1);
          ctx.restore();
        };

        // 4A. Iconic Village Plaza Centerpiece (Unique per Realm!)
        entities.push({
          footY: PLAZA_CY + 16,
          draw: () => {
            if (biome.id === "autumn") {
              const glowR = 92 + Math.sin(t * 8) * 8;
              const grad = ctx.createRadialGradient(PLAZA_CX, PLAZA_CY - 16, 10, PLAZA_CX, PLAZA_CY - 16, glowR);
              grad.addColorStop(0, "rgba(255, 182, 72, 0.52)");
              grad.addColorStop(1, "rgba(255, 178, 72, 0)");
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(PLAZA_CX, PLAZA_CY - 16, glowR, 0, Math.PI * 2);
              ctx.fill();
              drawSpriteGrounded(atlas.props.campfire, PLAZA_CX, PLAZA_CY + 18, 108);
            } else if (biome.id === "winter") {
              const auraR = 96 + Math.sin(t * 2.6) * 10;
              const grad = ctx.createRadialGradient(PLAZA_CX, PLAZA_CY - 28, 12, PLAZA_CX, PLAZA_CY - 28, auraR);
              grad.addColorStop(0, "rgba(118, 232, 255, 0.5)");
              grad.addColorStop(1, "rgba(118, 232, 255, 0)");
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(PLAZA_CX, PLAZA_CY - 28, auraR, 0, Math.PI * 2);
              ctx.fill();
              drawSpriteGrounded(
                getBiomeThemedSprite(atlas.props.waystone, "waystone", biome.id, "prop"),
                PLAZA_CX,
                PLAZA_CY + 18,
                128
              );
            } else if (biome.id === "twilight") {
              drawSpriteGrounded(
                getBiomeThemedSprite(atlas.buildings.shrine, "shrine", biome.id, "building"),
                PLAZA_CX,
                PLAZA_CY + 20,
                134
              );
            } else {
              drawSpriteGrounded(atlas.props.well, PLAZA_CX, PLAZA_CY + 16, 112);
            }
          },
        });

        // 4B. All 16 Organically Placed, GRAND RPG-Scale LIVING Buildings!
        const getGrandBuildingH = (slot: BuildingSpriteKey) =>
          slot === "bellTower" || slot === "windmill" || slot === "library"
            ? 420
            : slot === "inn" || slot === "tavern" || slot === "bakery" || slot === "conservatory"
            ? 370
            : slot === "campOutpost"
            ? 318
            : 345;

        for (const pl of plots) {
          const pos = pl.pos;
          const slot = buildingSlots[pos];
          const sprite = getBiomeThemedSprite(atlas.buildings[slot], slot, biome.id, "building");
          const isBreaching = breachingSector === pos;
          const baseH = getGrandBuildingH(slot);
          const shakeX = isBreaching ? Math.sin(t * 36) * 2.5 : 0;

          entities.push({
            footY: pl.footY,
            draw: () => {
              // Living ambient aura behind building (Campfire Outpost / Blacksmith Forge / Apothecary)
              if (slot === "campOutpost" || slot === "blacksmith") {
                const glowR = (slot === "campOutpost" ? 115 : 96) + Math.sin(t * 9 + pos) * 8;
                const gy = pl.footY - (slot === "campOutpost" ? 68 : 96);
                const grad = ctx.createRadialGradient(pl.cx, gy, 12, pl.cx, gy, glowR);
                grad.addColorStop(0, "rgba(255, 168, 58, 0.48)");
                grad.addColorStop(1, "rgba(255, 168, 58, 0)");
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(pl.cx, gy, glowR, 0, Math.PI * 2);
                ctx.fill();
              } else if (slot === "apothecary") {
                const auraR = 88 + Math.sin(t * 3 + pos) * 8;
                const grad = ctx.createRadialGradient(pl.cx - 32, pl.footY - 96, 8, pl.cx - 32, pl.footY - 96, auraR);
                grad.addColorStop(0, "rgba(72, 238, 174, 0.42)");
                grad.addColorStop(1, "rgba(72, 238, 174, 0)");
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(pl.cx - 32, pl.footY - 96, auraR, 0, Math.PI * 2);
                ctx.fill();
              }

              drawSpriteGrounded(sprite, pl.cx, pl.footY, baseH, 1, 1, shakeX, 0, false, true, true);

              // Living animated details ON TOP of each grand building!
              if (slot === "inn" || slot === "tavern" || slot === "bakery" || slot === "cottage" || slot === "library") {
                const flick = 0.22 + 0.14 * Math.sin(t * 6.5 + pos * 2.1);
                const grad = ctx.createRadialGradient(pl.cx - 24, pl.footY - 115, 6, pl.cx - 24, pl.footY - 115, 58);
                grad.addColorStop(0, `rgba(255, 214, 102, ${flick.toFixed(2)})`);
                grad.addColorStop(1, "rgba(255, 214, 102, 0)");
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(pl.cx - 24, pl.footY - 115, 58, 0, Math.PI * 2);
                ctx.fill();
              } else if (slot === "apiary") {
                for (let b = 0; b < 5; b++) {
                  const ang = t * (2.6 + b * 0.4) + b * 1.4;
                  const bx = Math.round(pl.cx - 48 + Math.cos(ang) * (72 + (b % 2) * 24));
                  const by = Math.round(pl.footY - 145 + Math.sin(ang * 1.7) * 42);
                  ctx.fillStyle = "#2b231d";
                  ctx.fillRect(bx - 1, by - 1, 7, 5);
                  ctx.fillStyle = "#ffd94a";
                  ctx.fillRect(bx, by, 5, 3);
                }
              } else if (slot === "blacksmith" || slot === "campOutpost") {
                for (let e = 0; e < 5; e++) {
                  const pEm = (t * 0.55 + e * 0.2 + pos * 0.1) % 1;
                  const ex = Math.round(pl.cx + (slot === "blacksmith" ? 58 : 10) + Math.sin(pEm * 8 + e) * 24);
                  const ey = Math.round(pl.footY - 82 - pEm * 125);
                  ctx.fillStyle = pEm < 0.5 ? "#ffe066" : "#ff7b38";
                  ctx.fillRect(ex, ey, 5, 5);
                }
              }

              if (mode === "architect" && architectDraft.vaultPos === pos) {
                const floatY = pl.footY - baseH - 8 + Math.sin(t * 4) * 6;
                drawSpriteGrounded(atlas.props.chest, pl.cx, floatY, 78);
              }
            },
          });
        }

        // 4C. Countryside Props, Towering Trees (with coherent rolling wind gusts!) & Mountains
        allDecor.forEach((d, idx) => {
          const isTree =
            d.key === "oakTree" ||
            d.key === "pineTree" ||
            d.key === "willowTree" ||
            d.key === "mapleTree" ||
            d.key === "cedarTree";
          const spriteKind = isTree
            ? "tree"
            : d.key === "mountain"
            ? "mountain"
            : d.key === "campfire" || d.key === "lantern"
            ? null
            : "prop";
          const sprite = spriteKind
            ? getBiomeThemedSprite(atlas.props[d.key], d.key, biome.id, spriteKind)
            : atlas.props[d.key];
          // Coherent spatial wind gust wave sweeping West -> East across the kingdom!
          const gust = Math.sin(t * 1.15 - d.x * 0.0022) * 0.6 + Math.sin(t * 0.42) * 0.4;
          const windScale = hudSettings.showWindAndWeather ? 1 : 0.2;
          const sway = isTree
            ? (0.012 + gust * 0.024) * windScale
            : d.key === "reeds"
            ? (0.02 + gust * 0.045) * windScale
            : 0;
          const isWaterFlat =
            d.key === "bridge" || d.key === "wideBridge" || d.key === "dock" || d.key === "lilyPads";
          entities.push({
            footY: isWaterFlat ? d.y - 80 : d.y,
            draw: () => {
              if (d.key === "lantern") {
                const haloR = 54 + Math.sin(t * 3.5 + idx) * 5;
                const grad = ctx.createRadialGradient(d.x + 8, d.y - d.h * 0.62, 4, d.x + 8, d.y - d.h * 0.62, haloR);
                grad.addColorStop(0, "rgba(255, 206, 102, 0.5)");
                grad.addColorStop(1, "rgba(255, 194, 84, 0)");
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(d.x + 8, d.y - d.h * 0.62, haloR, 0, Math.PI * 2);
                ctx.fill();
              } else if (d.key === "waystone") {
                const auraR = 92 + Math.sin(t * 2.4) * 10;
                const grad = ctx.createRadialGradient(d.x, d.y - d.h * 0.5, 10, d.x, d.y - d.h * 0.5, auraR);
                grad.addColorStop(0, "rgba(68, 224, 186, 0.44)");
                grad.addColorStop(1, "rgba(68, 224, 186, 0)");
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(d.x, d.y - d.h * 0.5, auraR, 0, Math.PI * 2);
                ctx.fill();
              } else if (d.key === "campfire") {
                const glowR = 80 + Math.sin(t * 8 + idx) * 7;
                const grad = ctx.createRadialGradient(d.x, d.y - 36, 8, d.x, d.y - 36, glowR);
                grad.addColorStop(0, "rgba(255, 176, 66, 0.46)");
                grad.addColorStop(1, "rgba(255, 176, 66, 0)");
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(d.x, d.y - 36, glowR, 0, Math.PI * 2);
                ctx.fill();
              }
              const waterBob = d.key === "lilyPads" ? Math.sin(t * 2.1 + idx * 1.4) * 2.5 : 0;
              drawSpriteGrounded(sprite, d.x, d.y + waterBob, d.h, 1, 1, 0, sway, false, !isWaterFlat);
            },
          });
        });

        // 4C-2. Swimming Mallard Duck with Expanding Water Wake Ripples!
        if (biome.id === "spring") {
          const duckAng = t * 0.45;
          const dxDuck = PLAZA_CX - 1465 + Math.cos(duckAng) * 52;
          const dyDuck = PLAZA_CY - 230 + Math.sin(duckAng * 1.3) * 28;
          const duckGoingLeft = Math.sin(duckAng) > 0;
          const duckBob = Math.sin(t * 4.5) * 2;
          entities.push({
            footY: dyDuck,
            draw: () => {
              // Expanding concentric pixel wake ripples radiating behind the paddling duck!
              for (let r = 0; r < 2; r++) {
                const wp = (t * 0.85 + r * 0.5) % 1;
                ctx.strokeStyle = `rgba(255, 255, 255, ${((1 - wp) * 0.58).toFixed(2)})`;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.ellipse(
                  Math.round(dxDuck + (duckGoingLeft ? 10 : -10)),
                  Math.round(dyDuck - 4),
                  12 + wp * 26,
                  6 + wp * 13,
                  0,
                  0,
                  Math.PI * 2
                );
                ctx.stroke();
              }
              drawSpriteGrounded(
                atlas.props.duck,
                dxDuck,
                dyDuck + duckBob,
                42,
                1,
                1,
                0,
                0,
                duckGoingLeft,
                false
              );
            },
          });
        }

        // 4D. Living Village NPCs (anchored dynamically to each Realm's buildings & solid ground!)
        const findSlotPlot = (key: BuildingSpriteKey) => {
          const idx = buildingSlots.indexOf(key);
          return plots[idx >= 0 ? idx : 0];
        };
        const bakeryPlot = findSlotPlot("bakery");
        const apothPlot = findSlotPlot("apothecary");
        const smithPlot = findSlotPlot("blacksmith");
        const innPlot = findSlotPlot("inn");

        const elderAnchor =
          biome.id === "winter"
            ? { x: PLAZA_CX + 76, y: PLAZA_CY - 1100 }
            : biome.id === "twilight"
            ? { x: PLAZA_CX - 1245, y: PLAZA_CY - 340 }
            : { x: PLAZA_CX + 82, y: PLAZA_CY - 1010 };
        const farmerAnchor =
          biome.id === "autumn"
            ? { x: PLAZA_CX - 1220, y: PLAZA_CY - 45 }
            : biome.id === "winter"
            ? { x: PLAZA_CX - 220, y: PLAZA_CY + 1090 }
            : { x: PLAZA_CX + 1480, y: PLAZA_CY - 40 };

        const npcSpecs: {
          key: PropSpriteKey;
          baseX: number;
          baseY: number;
          patrolX: number;
          speed: number;
          phase: number;
          h: number;
          whisper: string;
        }[] = [
          { key: "baker", baseX: bakeryPlot.cx + 76, baseY: bakeryPlot.footY + 22, patrolX: 48, speed: 0.45, phase: 0.2, h: 74, whisper: "Fresh sourdough!" },
          { key: "herbalist", baseX: apothPlot.cx - 78, baseY: apothPlot.footY + 20, patrolX: 38, speed: 0.38, phase: 1.5, h: 76, whisper: "Brewing FHE wards..." },
          { key: "blacksmithNpc", baseX: smithPlot.cx + 72, baseY: smithPlot.footY + 22, patrolX: 28, speed: 0.32, phase: 2.1, h: 76, whisper: "Fine lockpicks!" },
          { key: "bard", baseX: PLAZA_CX + 108, baseY: PLAZA_CY + 52, patrolX: 22, speed: 0.5, phase: 0.8, h: 76, whisper: "♪ A rogue's ballad" },
          { key: "elder", baseX: elderAnchor.x, baseY: elderAnchor.y, patrolX: 22, speed: 0.28, phase: 3.1, h: 80, whisper: "The cipher endures." },
          { key: "merchant", baseX: PLAZA_CX + 110, baseY: PLAZA_CY + 945, patrolX: 54, speed: 0.42, phase: 1.1, h: 78, whisper: "Supplies for raiders!" },
          { key: "farmer", baseX: farmerAnchor.x, baseY: farmerAnchor.y, patrolX: 55, speed: 0.46, phase: 2.6, h: 76, whisper: biome.id === "winter" ? "Choppin' firewood!" : "Bumper harvest!" },
          { key: "cat", baseX: innPlot.cx - 84, baseY: innPlot.footY + 14, patrolX: 0, speed: 0.8, phase: 0.4, h: 50, whisper: "purr~" },
          { key: "bunny", baseX: PLAZA_CX - 1180, baseY: PLAZA_CY + 420, patrolX: 70, speed: 0.72, phase: 0.9, h: 48, whisper: "hop!" },
        ];

        for (const npc of npcSpecs) {
          const offset = npc.patrolX > 0 ? Math.sin(t * npc.speed + npc.phase) * npc.patrolX : 0;
          const nx = npc.baseX + offset;
          const ny = npc.baseY;
          const movingRight = npc.patrolX > 0 ? Math.cos(t * npc.speed + npc.phase) > 0 : false;
          const bob =
            npc.key === "bunny"
              ? Math.abs(Math.sin(t * 7.5 + npc.phase)) * 10
              : npc.patrolX > 0
              ? Math.abs(Math.sin(t * 6 + npc.phase)) * 3.5
              : Math.sin(t * 2.5 + npc.phase) * 1.5;
          const isNear = Math.hypot(rogueRef.current.x - nx, rogueRef.current.y - ny) < 145;
          entities.push({
            footY: ny,
            draw: () => {
              drawSpriteGrounded(atlas.props[npc.key], nx, ny - bob, npc.h, 1, 1, 0, 0, movingRight);
              if (isNear) drawEmoteBubble(nx, ny - npc.h - 10, npc.whisper);
            },
          });
        }

        // 4E. Patrolling Mushroom Sentinel orbiting the Village Plaza!
        const mAng = t * 0.28;
        const mx = PLAZA_CX + Math.cos(mAng) * 215;
        const my = PLAZA_CY + Math.sin(mAng) * 185;
        const mFlip = Math.sin(mAng) > 0;
        const mHop = Math.abs(Math.sin(t * 6.5)) * 7;
        entities.push({
          footY: my + 8,
          draw: () => drawSpriteGrounded(atlas.props.mushroom, mx, my + 8 - mHop, 64, 1, 1, 0, 0, mFlip),
        });

        // 4F. Trotting Red Woodland Fox along the East/West Avenue
        const foxT = (t * 0.09) % 2;
        const foxGoingRight = foxT < 1;
        const foxP = foxGoingRight ? foxT : 2 - foxT;
        const foxX = PLAZA_CX + 260 + foxP * 480;
        const foxY = PLAZA_CY + 16 + Math.sin(foxP * Math.PI * 2) * 14;
        const foxBounce = Math.abs(Math.sin(t * 9.5)) * 5.5;
        const foxNear = Math.hypot(rogueRef.current.x - foxX, rogueRef.current.y - foxY) < 140;
        entities.push({
          footY: foxY,
          draw: () => {
            drawSpriteGrounded(atlas.props.fox, foxX, foxY - foxBounce, 60, 1, 1, 0, 0, foxGoingRight);
            if (foxNear) drawEmoteBubble(foxX, foxY - 68, "♡");
          },
        });

        // 4G. Grazing Fluffy White Sheep (strictly inside each Realm's actual fenced pasture!)
        if (biome.id === "spring" || biome.id === "autumn") {
          const penBaseX = biome.id === "autumn" ? PLAZA_CX + 1500 : PLAZA_CX + 1510;
          const penBaseY = biome.id === "autumn" ? PLAZA_CY - 360 : PLAZA_CY + 140;
          [
            { ox: 105, oy: 105, spd: 0.28, ph: 0.4, h: 64 },
            { ox: 235, oy: 175, spd: 0.22, ph: 2.6, h: 58 },
          ].forEach((sh, sIdx) => {
            const sx = penBaseX + sh.ox + Math.sin(t * sh.spd + sh.ph) * 44;
            const sy = penBaseY + sh.oy + Math.cos(t * sh.spd * 0.8 + sh.ph) * 20;
            const sDir = Math.cos(t * sh.spd + sh.ph) < 0;
            const sBob = Math.abs(Math.sin(t * 3.2 + sh.ph)) * 2.5;
            const sheepNear = Math.hypot(rogueRef.current.x - sx, rogueRef.current.y - sy) < 145;
            entities.push({
              footY: sy,
              draw: () => {
                drawSpriteGrounded(atlas.props.sheep, sx, sy - sBob, sh.h, 1, 1, 0, 0, sDir);
                if (sheepNear && sIdx === 0) drawEmoteBubble(sx, sy - 68, "baa~");
              },
            });
          });
        }

        // 4H. Player-Controlled 4-Direction Pixel Woodland Rogue (Front / Side / Back turnaround!)
        const rBob = rogueMoving ? Math.abs(Math.sin(t * 14)) * 7 : Math.sin(t * 3.2) * 1.5;
        const rTilt = rogueMoving ? Math.sin(t * 14) * 0.04 : 0;
        const rDir = rogueRef.current.dir;
        const rogueSprite =
          rDir === "up"
            ? atlas.props.rogueBack
            : rDir === "left" || rDir === "right"
            ? atlas.props.rogueSide
            : atlas.props.rogueFront;
        entities.push({
          footY: rogueRef.current.y,
          draw: () =>
            drawSpriteGrounded(
              rogueSprite,
              rogueRef.current.x,
              rogueRef.current.y - rBob,
              86,
              1,
              1,
              0,
              rTilt,
              rDir === "left"
            ),
        });

        entities.sort((a, b) => a.footY - b.footY);
        for (const e of entities) e.draw(ctx);

        // 5. Rising Pixel Chimney Smoke on Hearth Buildings
        for (const pl of plots) {
          const slot = buildingSlots[pl.pos];
          if (
            slot !== "inn" &&
            slot !== "blacksmith" &&
            slot !== "campOutpost" &&
            slot !== "bakery" &&
            slot !== "tavern"
          ) {
            continue;
          }
          const sx = pl.cx + (slot === "campOutpost" ? 12 : slot === "bakery" ? 56 : 52);
          const sy = pl.footY - (slot === "campOutpost" ? 140 : 345);
          for (let i = 0; i < 3; i++) {
            const pSm = (t * 0.25 + i * 0.33 + pl.pos * 0.13) % 1;
            const alpha = Math.sin(pSm * Math.PI) * 0.38;
            const sz = Math.round(12 + pSm * 22);
            ctx.fillStyle = `rgba(255, 250, 238, ${alpha.toFixed(3)})`;
            ctx.fillRect(
              Math.round(sx + Math.sin(pSm * 4 + pl.pos) * 12 + pSm * 24 - sz / 2),
              Math.round(sy - pSm * 68 - sz / 2),
              sz,
              sz
            );
          }
        }

        // 6. Butterflies, Rolling Wind Ribbons & Biome Weather Particles
        if (hudSettings.showWindAndWeather) {
          for (const b of butterflies) {
            const bx = b.cx + Math.cos(t * b.speed + b.phase) * b.r;
            const by = b.cy + Math.sin(t * b.speed * 1.3 + b.phase) * (b.r * 0.65);
            const wingW = Math.round(4 + Math.abs(Math.sin(t * 14 + b.phase)) * 4);
            ctx.fillStyle = b.color;
            ctx.fillRect(Math.round(bx - wingW), Math.round(by - 3), wingW, 6);
            ctx.fillRect(Math.round(bx + 1), Math.round(by - 3), wingW, 6);
          }

          // Wispy Translucent Rolling Wind Gust Ribbons sweeping across the glade!
          for (let w = 0; w < 6; w++) {
            const wp = (t * (0.14 + (w % 3) * 0.03) + w * 0.19) % 1;
            const wx = wp * (WORLD_W + 400) - 200;
            const wy = 380 + w * 460 + Math.sin(t * 1.6 + w * 2) * 38;
            const alpha = Math.sin(wp * Math.PI) * 0.28;
            if (alpha > 0.03) {
              ctx.strokeStyle = `rgba(255, 252, 240, ${alpha.toFixed(2)})`;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(wx - 70, wy);
              ctx.quadraticCurveTo(wx - 15, wy - 14, wx + 45, wy - 2);
              ctx.quadraticCurveTo(wx + 75, wy + 8, wx + 58, wy - 10);
              ctx.stroke();
            }
          }

          const windPush = 1 + Math.sin(t * 0.65) * 0.45;
          for (let i = 0; i < weatherMotes.length; i++) {
            const m = weatherMotes[i];
            if (biome.weather === "snow") {
              const sx = Math.round((m.x + Math.sin(t * 1.1 + m.phase) * 38 + t * 24 * windPush) % WORLD_W);
              const sy = Math.round((m.y + t * (28 + (i % 4) * 8)) % WORLD_H);
              ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
              ctx.fillRect(sx, sy, 5, 5);
            } else if (biome.weather === "leaves") {
              const lx = Math.round((m.x + t * (30 + (i % 4) * 8) * windPush) % WORLD_W);
              const ly = Math.round((m.y + t * 18 + Math.sin(t * 2.2 + m.phase) * 28) % WORLD_H);
              ctx.fillStyle = i % 3 === 0 ? "#d95b38" : i % 3 === 1 ? "#eb9b38" : "#f2c84b";
              ctx.fillRect(lx, ly, 7, 4);
              ctx.fillRect(lx + 2, ly + 2, 5, 4);
            } else if (biome.weather === "fireflies") {
              const fx = Math.round((m.x + Math.cos(t * 0.8 + m.phase) * 44) % WORLD_W);
              const fy = Math.round((m.y + Math.sin(t * 1.1 + m.phase) * 32) % WORLD_H);
              const glow = 0.3 + 0.7 * Math.sin(t * 3.5 + m.phase);
              ctx.fillStyle =
                i % 2 === 0
                  ? `rgba(98, 245, 208, ${glow.toFixed(2)})`
                  : `rgba(196, 168, 255, ${glow.toFixed(2)})`;
              ctx.fillRect(fx, fy, 6, 6);
            } else {
              const mxp = Math.round((m.x + t * m.speed * windPush) % WORLD_W);
              const myp = Math.round(m.y + Math.sin(t * 1.2 + m.phase) * 18);
              const alpha = 0.24 + 0.34 * Math.sin(t * 2.2 + m.phase);
              ctx.fillStyle = `rgba(255, 248, 206, ${Math.max(0.08, alpha).toFixed(2)})`;
              ctx.fillRect(mxp, myp, m.size, m.size);
            }
          }
        }

        // Soft Drifting Cloud Shadows
        for (let i = 0; i < 5; i++) {
          const cxCloud = ((t * (14 + i * 3) + i * 1020) % (WORLD_W + 760)) - 380;
          const cyCloud = 360 + i * 600 + Math.sin(t * 0.15 + i) * 45;
          ctx.fillStyle = "rgba(38, 66, 36, 0.05)";
          ctx.beginPath();
          ctx.ellipse(cxCloud, cyCloud, 280, 120, -0.1, 0, Math.PI * 2);
          ctx.ellipse(cxCloud + 160, cyCloud + 26, 190, 92, 0.05, 0, Math.PI * 2);
          ctx.fill();
        }

        // Biome Sunlight Wash & Ambient Atmosphere Tint
        const sunGrad = ctx.createRadialGradient(620, 360, 80, 620, 360, 2300);
        sunGrad.addColorStop(0, biome.sunColor);
        sunGrad.addColorStop(1, "rgba(255, 244, 196, 0)");
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, WORLD_W, WORLD_H);
        if (biome.ambientTint) {
          ctx.fillStyle = biome.ambientTint;
          ctx.fillRect(0, 0, WORLD_W, WORLD_H);
        }

        if (breachingSector !== null) {
          const br = plots[breachingSector];
          const brSlot = buildingSlots[breachingSector];
          const brTopY = br.footY - getGrandBuildingH(brSlot);
          const sealR = br.yardRx * 0.96;
          const sealY = br.footY - 22;
          const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);

          ctx.save();
          ctx.translate(br.cx, sealY);
          ctx.scale(1, 0.54);

          const glow = ctx.createRadialGradient(0, 0, 16, 0, 0, sealR * 1.25);
          glow.addColorStop(0, `rgba(255, 218, 102, ${(0.34 + pulse * 0.14).toFixed(2)})`);
          glow.addColorStop(0.65, `rgba(92, 232, 178, ${(0.18 + pulse * 0.08).toFixed(2)})`);
          glow.addColorStop(1, "rgba(92, 232, 178, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, sealR * 1.25, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.rotate(t * 1.1);
          ctx.strokeStyle = "rgba(43, 35, 29, 0.8)";
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.arc(0, 0, sealR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "#ffd866";
          ctx.lineWidth = 4;
          ctx.setLineDash([20, 12]);
          ctx.beginPath();
          ctx.arc(0, 0, sealR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.rotate(-t * 1.7);
          ctx.strokeStyle = "#72f2c2";
          ctx.lineWidth = 3;
          ctx.setLineDash([10, 10]);
          ctx.beginPath();
          ctx.arc(0, 0, sealR * 0.74, 0, Math.PI * 2);
          ctx.stroke();
          for (let g = 0; g < 4; g++) {
            const ang = (g * Math.PI) / 2;
            const gx = Math.cos(ang) * sealR;
            const gy = Math.sin(ang) * sealR;
            ctx.fillStyle = "#2b231d";
            ctx.fillRect(gx - 6, gy - 6, 12, 12);
            ctx.fillStyle = "#fff5cc";
            ctx.fillRect(gx - 4, gy - 4, 8, 8);
          }
          ctx.restore();

          ctx.restore();

          for (let m = 0; m < 8; m++) {
            const prog = (t * 0.75 + m * 0.125) % 1;
            const ang = t * 1.4 + m * ((Math.PI * 2) / 8);
            const mx = Math.round(br.cx + Math.cos(ang) * (sealR * 0.65 * (1 - prog * 0.35)));
            const my = Math.round(sealY - prog * (br.footY - brTopY + 24));
            ctx.save();
            ctx.globalAlpha = Math.sin(prog * Math.PI);
            ctx.fillStyle = "#2b231d";
            ctx.fillRect(mx - 1, my - 1, 7, 7);
            ctx.fillStyle = m % 2 === 0 ? "#ffd866" : "#72f2c2";
            ctx.fillRect(mx, my, 5, 5);
            ctx.restore();
          }

          const crestY = brTopY - 72 + Math.sin(t * 4.5) * 4;
          ctx.save();
          ctx.translate(br.cx, crestY);
          ctx.strokeStyle = "rgba(43, 35, 29, 0.85)";
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "#ffd866";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, 17, t * 3.2, t * 3.2 + Math.PI * 1.35);
          ctx.stroke();
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = "#2b231d";
          ctx.fillRect(-7, -7, 14, 14);
          ctx.fillStyle = "#72f2c2";
          ctx.fillRect(-5, -5, 10, 10);
          ctx.fillStyle = "#fff9e0";
          ctx.fillRect(-2, -2, 4, 4);
          ctx.restore();
        }

        if (breachBurstRef.current) {
          const elapsed = (now - breachBurstRef.current.start) / 1000;
          if (elapsed < 1.5) {
            const br = plots[breachBurstRef.current.sector];
            const alpha = Math.max(0, 1 - elapsed / 1.5);
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(br.cx, br.footY - 22);
            ctx.scale(1, 0.56);
            ctx.strokeStyle = "#2b231d";
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.arc(0, 0, 44 + elapsed * 220, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = breachBurstRef.current.color;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(0, 0, 44 + elapsed * 220, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
            for (let s = 0; s < 10; s++) {
              const ang = (s * Math.PI * 2) / 10 + 0.2;
              const dist = 36 + elapsed * 175;
              const sx = Math.round(br.cx + Math.cos(ang) * dist);
              const sy = Math.round(br.footY - 22 + Math.sin(ang) * dist * 0.56 - elapsed * 65);
              ctx.save();
              ctx.globalAlpha = alpha;
              ctx.fillStyle = "#2b231d";
              ctx.fillRect(sx - 1, sy - 1, 7, 7);
              ctx.fillStyle = breachBurstRef.current.color;
              ctx.fillRect(sx, sy, 5, 5);
              ctx.restore();
            }
            if (breachBurstRef.current.cracked) {
              ctx.save();
              ctx.globalAlpha = alpha;
              drawSpriteGrounded(atlas.props.chest, br.cx, br.cy - elapsed * 75, 96);
              ctx.restore();
            }
          } else {
            breachBurstRef.current = null;
          }
        }

        // 8. In-World Parchment Callout Labels (Buildings & Landmarks)
        for (const pl of plots) {
          const pos = pl.pos;
          const row = Math.floor(pos / 4);
          const col = pos % 4;
          const heat = Math.max(lineHeat.rowHeat[row] ?? 0, lineHeat.colHeat[col] ?? 0);
          let archTag = "";
          if (mode === "architect") {
            if (architectDraft.vaultPos === pos) archTag = "RELIC";
            else if (architectDraft.decoyPos === pos) archTag = "MIMIC";
            else if (architectDraft.laser1Pos === pos || architectDraft.laser2Pos === pos)
              archTag = "TRAP";
          }
          const isSel = mode === "crew" && selectedSector === pos;
          const isNear = nearbySectorRef.current === pos && !isSel;
          const isHov = hoveredSector === pos;
          if (!isSel && !isHov && !isNear && heat === 0 && !archTag) continue;

          const slotKey = buildingSlots[pos];
          const label = `${sectorLabel(pos)} · ${SLOT_DISPLAY_NAMES[slotKey]}${
            heat > 0 ? ` [${heat}!]` : ""
          }${archTag ? ` [${archTag}]` : ""}${isNear ? " · [SPACE]" : ""}`;
          ctx.font = "700 14.5px 'Fredoka', sans-serif";
          const tw = ctx.measureText(label).width + 24;
          const th = 28;
          const lx = pl.cx - tw / 2;
          const ly = pl.footY - getGrandBuildingH(slotKey) - 44;

          ctx.fillStyle = "#2b231d";
          ctx.beginPath();
          ctx.roundRect(lx + 2, ly + 3, tw, th, 7);
          ctx.fill();

          ctx.fillStyle = isSel ? "#fff9eb" : "#f5eedc";
          ctx.strokeStyle = "#2b231d";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(lx, ly, tw, th, 7);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#2b231d";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, pl.cx, ly + th / 2 + 1);

          // Subtle RPG golden pointer chevron underneath selected building's nameplate
          if (isSel) {
            const cyPtr = ly + th + 6 + Math.sin(t * 5) * 2.5;
            ctx.fillStyle = "#f2c14e";
            ctx.strokeStyle = "#2b231d";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(pl.cx - 7, cyPtr);
            ctx.lineTo(pl.cx + 7, cyPtr);
            ctx.lineTo(pl.cx, cyPtr + 8);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
        }

        for (const lm of landmarks) {
          const isNearLm = nearbyLandmarkRef.current === lm.id;
          const isHovLm = hoveredLandmark === lm.id;
          if (!isNearLm && !isHovLm) continue;
          const label = `${lm.label} · ${isNearLm ? "[SPACE]" : "Click"}`;
          ctx.font = "700 14px 'Fredoka', sans-serif";
          const tw = ctx.measureText(label).width + 24;
          const th = 28;
          const lx = lm.x - tw / 2;
          const ly = lm.y - 110;

          ctx.fillStyle = "#2b231d";
          ctx.beginPath();
          ctx.roundRect(lx + 2, ly + 3, tw, th, 7);
          ctx.fill();

          ctx.fillStyle = "#e3f5eb";
          ctx.strokeStyle = "#2b231d";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.roundRect(lx, ly, tw, th, 7);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#1b4d37";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, lm.x, ly + th / 2 + 1);
        }
      }

      ctx.restore();

      // Delicate warm storybook screen-space vignette for cozy diorama depth
      ctx.save();
      ctx.scale(dpr, dpr);
      const vig = ctx.createRadialGradient(
        cw / 2,
        ch / 2,
        Math.min(cw, ch) * 0.42,
        cw / 2,
        ch / 2,
        Math.max(cw, ch) * 0.78
      );
      vig.addColorStop(0, "rgba(38, 28, 18, 0)");
      vig.addColorStop(1, "rgba(32, 24, 16, 0.22)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, cw, ch);
      ctx.restore();

      // Live Interactive Parchment Minimap (zero React re-renders!)
      const mm = minimapRef.current;
      if (mm && entered) {
        const mctx = mm.getContext("2d");
        if (mctx) {
          const mw = mm.width;
          const mh = mm.height;
          mctx.imageSmoothingEnabled = false;
          mctx.drawImage(terrainCanvas, 0, 0, mw, mh);

          // 16 cottage dots (tinted teal/coral when FHEVM scouted!)
          for (const pl of plots) {
            const mx = (pl.cx / WORLD_W) * mw;
            const my = (pl.cy / WORLD_H) * mh;
            const row = Math.floor(pl.pos / 4);
            const col = pl.pos % 4;
            const q = (row >> 1) * 2 + (col >> 1);
            const qs = quadStatus[q];
            const isSel = mode === "crew" && selectedSector === pl.pos;
            mctx.fillStyle = isSel
              ? "#fff5c2"
              : qs === "hit"
              ? "#3cd6a8"
              : qs === "miss"
              ? "#4a433d"
              : "#d96b38";
            mctx.fillRect(Math.round(mx - 2), Math.round(my - 2), 4, 4);
          }

          // Waystone Cyan Diamonds on Minimap
          for (const lm of landmarks) {
            if (lm.id !== "waystone" && lm.id !== "travelWest" && lm.id !== "travelEast") continue;
            const lx = Math.round((lm.x / WORLD_W) * mw);
            const ly = Math.round((lm.y / WORLD_H) * mh);
            mctx.fillStyle = "#2b231d";
            mctx.fillRect(lx - 3, ly - 3, 6, 6);
            mctx.fillStyle = "#5ef2d6";
            mctx.fillRect(lx - 2, ly - 2, 4, 4);
          }

          // Rogue live blinking green/gold marker
          const rx = (rogueRef.current.x / WORLD_W) * mw;
          const ry = (rogueRef.current.y / WORLD_H) * mh;
          mctx.fillStyle = "#2b231d";
          mctx.fillRect(Math.round(rx - 3), Math.round(ry - 3), 7, 7);
          mctx.fillStyle = Math.sin(t * 6) > 0 ? "#8cff98" : "#ffe66d";
          mctx.fillRect(Math.round(rx - 2), Math.round(ry - 2), 5, 5);

          // Current Camera Viewport Box
          const viewW = (cw / scale / WORLD_W) * mw;
          const viewH = (ch / scale / WORLD_H) * mh;
          const viewCx = ((WORLD_W / 2 - finalPanX / scale) / WORLD_W) * mw;
          const viewCy = ((WORLD_H / 2 - finalPanY / scale) / WORLD_H) * mh;
          mctx.strokeStyle = "#fff9eb";
          mctx.lineWidth = 1.5;
          mctx.strokeRect(
            Math.round(viewCx - viewW / 2),
            Math.round(viewCy - viewH / 2),
            Math.round(viewW),
            Math.round(viewH)
          );
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    atlas,
    biome,
    landmarks,
    plots,
    terrainBundle,
    terrainCanvas,
    buildingSlots,
    allDecor,
    entered,
    mode,
    selectedSector,
    hoveredSector,
    hoveredLandmark,
    hoverQuadrant,
    hoverLine,
    quadStatus,
    lineHeat,
    architectDraft,
    breachingSector,
    hudSettings.showWindAndWeather,
  ]);

  const handleWheel = (e: React.WheelEvent) => {
    if (!entered) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { baseScale, minZoom } = getCameraMetrics(rect.width, rect.height);
    const oldZoom = camRef.current.targetZoom;
    const delta = e.deltaY > 0 ? -0.15 : 0.15;
    const nextZoom = Math.min(2.2, Math.max(minZoom, oldZoom + delta));
    if (nextZoom === oldZoom) return;

    // Cursor-anchored smooth zoom so mouse stays locked on what you're inspecting!
    const mx = e.clientX - rect.left - rect.width / 2;
    const my = e.clientY - rect.top - rect.height / 2;
    const ratio = nextZoom / oldZoom;
    const newScale = baseScale * nextZoom;
    const maxPanX = Math.max(0, (WORLD_W * newScale - rect.width) / 2);
    const maxPanY = Math.max(0, (WORLD_H * newScale - rect.height) / 2);

    camRef.current.targetZoom = nextZoom;
    camRef.current.targetPanX = Math.max(
      -maxPanX,
      Math.min(maxPanX, mx - (mx - camRef.current.targetPanX) * ratio)
    );
    camRef.current.targetPanY = Math.max(
      -maxPanY,
      Math.min(maxPanY, my - (my - camRef.current.targetPanY) * ratio)
    );
  };

  const handleMinimapClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const mm = minimapRef.current;
    const canvas = canvasRef.current;
    if (!mm || !canvas) return;
    const rect = mm.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / rect.width) * WORLD_W;
    const wy = ((e.clientY - rect.top) / rect.height) * WORLD_H;
    const { scale, maxPanX, maxPanY } = getCameraMetrics(canvas.clientWidth, canvas.clientHeight);
    camRef.current.targetPanX = Math.max(-maxPanX, Math.min(maxPanX, (WORLD_W / 2 - wx) * scale));
    camRef.current.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, (WORLD_H / 2 - wy) * scale));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!entered || e.button !== 0) return;
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: camRef.current.targetPanX,
      origY: camRef.current.targetPanY,
    };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (dragRef.current.active && canvas) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
      const { maxPanX, maxPanY } = getCameraMetrics(canvas.clientWidth, canvas.clientHeight);
      camRef.current.targetPanX = Math.max(-maxPanX, Math.min(maxPanX, dragRef.current.origX + dx));
      camRef.current.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, dragRef.current.origY + dy));
      return;
    }
    if (!entered) return;
    const [wx, wy] = screenToWorld(e.clientX, e.clientY);
    const lmHit = hitTestLandmark(wx, wy);
    setHoveredLandmark(lmHit);
    setHoveredSector(lmHit ? null : hitTestSector(wx, wy));
  };

  const handleMouseUp = (e: React.MouseEvent) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (!wasMoved && entered) {
      const [wx, wy] = screenToWorld(e.clientX, e.clientY);
      const lmHit = hitTestLandmark(wx, wy);
      if (lmHit === "travelWest" && onTravelRealm) {
        onTravelRealm("prev");
        return;
      }
      if (lmHit === "travelEast" && onTravelRealm) {
        onTravelRealm("next");
        return;
      }
      if (lmHit && onInteractLandmark) {
        onInteractLandmark(lmHit);
        return;
      }
      const hit = hitTestSector(wx, wy);
      if (hit !== null) {
        controlModeRef.current = "click";
        onSelectSector(hit);
      }
    }
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        onMouseLeave={() => {
          dragRef.current.active = false;
          setHoveredSector(null);
          setHoveredLandmark(null);
        }}
        style={{ imageRendering: "pixelated" }}
        className={`fixed inset-0 z-0 w-screen h-screen block ${
          hoveredSector !== null || hoveredLandmark !== null
            ? "cursor-pointer"
            : "cursor-grab active:cursor-grabbing"
        }`}
      />
      {loadingInfo && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#18130e]/65 backdrop-blur-[4px] pointer-events-auto animate-in fade-in duration-150">
          <div className="indie-card w-[364px] max-w-[92vw] p-3.5 space-y-3 shadow-[0_8px_0_#2b231d,0_20px_40px_rgba(0,0,0,0.45)]">
            {/* Live 16-Bit Pixel-Art Postcard Diorama */}
            <div className="relative h-[160px] rounded-[7px] border-2 border-[#2b231d] overflow-hidden shadow-[inset_0_0_0_2px_rgba(255,250,235,0.22)]">
              <RealmPreviewDiorama biome={loadingInfo.biome} atlas={atlas} />
              {/* Subtle atmospheric bottom vignette for crisp badge readability */}
              <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#1c1611]/55 to-transparent pointer-events-none" />
              <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                <span className="px-2 py-0.5 rounded bg-[#f5eedc]/95 border border-[#2b231d] font-body text-[10.5px] font-semibold text-[#2b231d] shadow-[1px_2px_0_#2b231d]">
                  {loadingInfo.biome.subtitle}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#2b231d]/85 text-[#f5eedc] font-mono text-[10px] font-semibold">
                  {loadingInfo.progress}%
                </span>
              </div>
            </div>

            {/* Spinner + Realm Title + Stage */}
            <div className="flex items-center gap-2.5 px-0.5">
              <div className="w-9 h-9 rounded-[7px] bg-[#efe4ca] border-2 border-[#2b231d]/50 flex items-center justify-center shrink-0 shadow-[inset_0_-2px_0_rgba(43,35,29,0.12)]">
                <Loader2 className="w-4 h-4 text-[#2b231d] animate-spin" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-pixel text-[16px] font-medium text-[#2b231d] leading-tight truncate">
                  {loadingInfo.biome.title}
                </div>
                <p className="font-body text-[12px] text-[#594b3e] truncate mt-0.5">{loadingInfo.stage}</p>
              </div>
            </div>

            {/* Crisp Tactile Pixel Progress Track */}
            <div className="h-3 w-full rounded-[6px] bg-[#e6d9bc] border-2 border-[#2b231d] overflow-hidden p-[1.5px] shadow-[inset_0_2px_0_rgba(43,35,29,0.12)]">
              <div
                className="h-full rounded-[3px] transition-all duration-150"
                style={{
                  width: `${Math.max(8, Math.min(100, loadingInfo.progress))}%`,
                  backgroundColor:
                    loadingInfo.biome.id === "winter"
                      ? "#5ca9c7"
                      : loadingInfo.biome.id === "autumn"
                      ? "#d98e32"
                      : loadingInfo.biome.id === "twilight"
                      ? "#469c8a"
                      : "#59b57d",
                }}
              />
            </div>
          </div>
        </div>
      )}
      {entered && realmBanner && !loadingInfo && (
        <div className="indie-card fixed top-[84px] left-1/2 -translate-x-1/2 z-30 pointer-events-none px-5 py-2 text-center animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="font-pixel text-[14px] font-medium text-[#2b231d] tracking-wide">
            {realmBanner.title}
          </div>
          <div className="font-body text-[11px] font-semibold text-[#3b7a5e]">{realmBanner.subtitle}</div>
        </div>
      )}
      {entered && hudSettings.showMinimap && !hudSettings.minimalMode && (
        <div className="fixed bottom-4 right-4 z-10 hidden md:flex flex-col items-end">
          <div className="indie-card p-1.5">
            <div className="flex items-center justify-between px-1 pb-1 text-[11px] font-pixel font-medium text-[#2b231d]">
              <span>{biome.title}</span>
              <span className="px-1 rounded bg-[#e8dcc0] border border-[#2b231d]/30 font-mono text-[9.5px] leading-tight">
                N
              </span>
            </div>
            <canvas
              ref={minimapRef}
              width={168}
              height={116}
              onClick={handleMinimapClick}
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              title="Click to pan camera"
              style={{ imageRendering: "pixelated" }}
              className="block rounded-[6px] border border-[#2b231d]/45 cursor-pointer"
            />
          </div>
        </div>
      )}
    </>
  );
};
