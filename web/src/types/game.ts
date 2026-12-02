export type AppMode = "crew" | "architect";
export type NetworkMode = "simulation" | "sepolia";

export type BreachTool = 0 | 1 | 2 | 3;

export const TOOL_META: Record<
  BreachTool,
  { name: string; short: string; desc: string; color: string }
> = {
  0: {
    name: "No Gear",
    short: "Bare",
    desc: "Unassisted entry with no ward or sentinel protection.",
    color: "#94a3b8",
  },
  1: {
    name: "Ward Disarmer",
    short: "Disarm",
    desc: "Neutralizes encrypted Runic Ward traps on the chosen building.",
    color: "#00f0ff",
  },
  2: {
    name: "Shadow Cloak",
    short: "Cloak",
    desc: "Slips past the onchain-random patrolling Sentinel.",
    color: "#a855f7",
  },
  3: {
    name: "Trickster Charm",
    short: "Charm",
    desc: "Recovers your cSYP stake if you open a Mimic shrine.",
    color: "#ffb020",
  },
};

export type OutcomeCode = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const OUTCOME_META: Record<
  OutcomeCode,
  { title: string; subtitle: string; tone: "emerald" | "amber" | "crimson" | "slate" }
> = {
  0: { title: "Void Raid", subtitle: "Shrine closed before settlement. Entry stake refunded.", tone: "slate" },
  1: {
    title: "Caught by Sentinel",
    subtitle: "Intercepted by the onchain random Sentinel. Stake forfeited to the Architect.",
    tone: "crimson",
  },
  2: {
    title: "Tripped Runic Ward",
    subtitle: "Triggered an encrypted Runic Ward trap. Stake forfeited to the Architect.",
    tone: "crimson",
  },
  3: {
    title: "Mimic Trap Triggered",
    subtitle: "Opened a Mimic shrine without a Trickster Charm. Stake forfeited.",
    tone: "crimson",
  },
  4: {
    title: "Mimic Charmed",
    subtitle: "Your Trickster Charm fooled the Mimic. Entry stake refunded.",
    tone: "amber",
  },
  5: {
    title: "Empty Building",
    subtitle: "No relic hidden at this building. Your entry stake went to the Architect.",
    tone: "crimson",
  },
  6: {
    title: "Relic Syphoned!",
    subtitle: "Encrypted shrine cracked. 50% of the confidential cSYP stash was transferred to you.",
    tone: "emerald",
  },
};

export interface VaultItem {
  id: number;
  architect: string;
  codename: string;
  tier: number;
  entryFee: number; // human cSYP (e.g. 50)
  isSyndicate: boolean;
  active: boolean;
  totalAttempts: number;
  totalBreaches: number;
  bountyHandle: string;
  /** Only populated locally in Simulation Mode */
  _simSecret?: {
    bounty: number;
    vaultPos: number;
    decoyPos: number;
    laser1Pos: number;
    laser2Pos: number;
  };
}

export interface ReconClue {
  id: string;
  type: "ping" | "thermal-row" | "thermal-col";
  index: number; // quadrant 0..3 or row/col 0..3
  handle: string;
  decryptedValue: boolean | number;
  timestamp: number;
}

export interface ActiveSession {
  id: number;
  vaultId: number;
  intelRemaining: number;
  resolved: boolean;
  clues: ReconClue[];
  outcomeCode?: OutcomeCode;
  payoutAmount?: number; // human cSYP
  outcomeHandle?: string;
  payoutHandle?: string;
  breachedSector?: number;
  breachedTool?: BreachTool;
  /** Simulation-only encrypted guard pos */
  _simGuardPos?: number;
}

export interface CipherLogEntry {
  id: string;
  label: string;
  handle: string;
  acl: "PRIVATE (FHE.allow)" | "PUBLIC DECRYPT" | "ONCHAIN CIPHERTEXT";
  timestamp: string;
  txHash?: string;
}

export type ArchitectBrush = "vault" | "decoy" | "laser1" | "laser2";

export interface ArchitectDraft {
  codename: string;
  tier: 1 | 2 | 3;
  entryFee: number;
  bounty: number;
  vaultPos: number | null;
  decoyPos: number | null;
  laser1Pos: number | null;
  laser2Pos: number | null;
}

export const BUILDING_NAMES: string[] = [
  "Bell Tower",
  "Old Windmill",
  "Stone Bakery",
  "Sage Library",
  "Herb Apothecary",
  "Golden Stag Inn",
  "Glass Conservatory",
  "Blacksmith Forge",
  "Market Stalls",
  "Vine Gazebo",
  "Cider Tavern",
  "Campfire Camp",
  "Mossy Shrine",
  "Timber Stable",
  "Honey Apiary",
  "East Cottage",
];

export function sectorLabel(pos: number): string {
  const row = Math.floor(pos / 4);
  const col = pos % 4;
  return `${String.fromCharCode(65 + row)}${col + 1}`;
}

export function quadrantLabel(q: number): string {
  return ["Q0 · NW", "Q1 · NE", "Q2 · SW", "Q3 · SE"][q] ?? `Q${q}`;
}

export function sectorInQuadrant(pos: number, q: number): boolean {
  const row = Math.floor(pos / 4);
  const col = pos % 4;
  const qRow = q >> 1;
  const qCol = q & 1;
  return Math.floor(row / 2) === qRow && Math.floor(col / 2) === qCol;
}
