export type AppMode = "crew" | "architect";
export type NetworkMode = "simulation" | "sepolia";

export type BreachTool = 0 | 1 | 2 | 3;

export const TOOL_META: Record<
  BreachTool,
  { name: string; short: string; desc: string; color: string }
> = {
  0: {
    name: "No Tool",
    short: "BARE",
    desc: "Raw breach. Zero countermeasure protection.",
    color: "#94a3b8",
  },
  1: {
    name: "EMP Jammer",
    short: "EMP",
    desc: "Neutralizes encrypted Laser tripwires on target sector.",
    color: "#00f0ff",
  },
  2: {
    name: "Optical Cloak",
    short: "CLOAK",
    desc: "Slips past the onchain-random Guard Patrol.",
    color: "#a855f7",
  },
  3: {
    name: "Decoy Spoofer",
    short: "SPOOF",
    desc: "Recovers your cSYP stake if you hit a Decoy Safe.",
    color: "#ffb020",
  },
};

export type OutcomeCode = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const OUTCOME_META: Record<
  OutcomeCode,
  { title: string; subtitle: string; tone: "emerald" | "amber" | "crimson" | "slate" }
> = {
  0: { title: "PENDING", subtitle: "Awaiting breach execution.", tone: "slate" },
  1: {
    title: "BUSTED — GUARD PATROL",
    subtitle: "Intercepted by the encrypted onchain Guard. Stake forfeited to Architect.",
    tone: "crimson",
  },
  2: {
    title: "TRIPPED LASER GRID",
    subtitle: "Triggered an encrypted laser sensor. Stake forfeited to Architect.",
    tone: "crimson",
  },
  3: {
    title: "DECOY SAFE — LOCKDOWN",
    subtitle: "Cracked a decoy safe and tripped silent alarm. Stake forfeited.",
    tone: "crimson",
  },
  4: {
    title: "DECOY SPOOFED — EXTRACTED",
    subtitle: "Hit a decoy, but your Decoy Spoofer masked the alarm. Entry fee refunded.",
    tone: "amber",
  },
  5: {
    title: "EMPTY SECTOR — BUSTED",
    subtitle: "No vault at target coordinates. Security swept the floor.",
    tone: "crimson",
  },
  6: {
    title: "VAULT SYPHONED!",
    subtitle: "Encrypted vault cracked. 50% of confidential cSYP stash transferred to you.",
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
  "North Gatehouse",
  "Assay Office",
  "Telegraph Relay",
  "East Watchtower",
  "Bullion Annex",
  "Grand Rotunda",
  "Ledger Archive",
  "Armored Depot",
  "Mint Foundry",
  "Director's Wing",
  "Vault Conservatory",
  "Guard Barracks",
  "West Courtyard",
  "Clocktower Hall",
  "Loading Dock",
  "South Checkpost",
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
