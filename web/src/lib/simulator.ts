import {
  ActiveSession,
  BreachTool,
  OutcomeCode,
  ReconClue,
  VaultItem,
  sectorInQuadrant,
} from "../types/game";

export function fakeHandle(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return (
    "0x" +
    Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}

function randSector(exclude?: number): number {
  let s = Math.floor(Math.random() * 16);
  if (exclude !== undefined && s === exclude) {
    s = (s + 1) % 16;
  }
  return s;
}

export function createInitialSimVaults(): VaultItem[] {
  const specs = [
    { id: 1, codename: "OBSIDIAN-01", tier: 1, entryFee: 25, bounty: 500, attempts: 14, breaches: 3 },
    { id: 2, codename: "NEON-CITADEL", tier: 2, entryFee: 50, bounty: 1200, attempts: 29, breaches: 4 },
    { id: 3, codename: "BLACK-SPIRE", tier: 3, entryFee: 100, bounty: 2500, attempts: 41, breaches: 2 },
  ];

  return specs.map((s) => {
    const vaultPos = randSector();
    const decoyPos = randSector(vaultPos);
    const laser1Pos = randSector();
    const laser2Pos = randSector(laser1Pos);
    return {
      id: s.id,
      architect: "0xSYNDICATE...FHE",
      codename: s.codename,
      tier: s.tier,
      entryFee: s.entryFee,
      isSyndicate: true,
      active: true,
      totalAttempts: s.attempts,
      totalBreaches: s.breaches,
      bountyHandle: fakeHandle(),
      _simSecret: {
        bounty: s.bounty,
        vaultPos,
        decoyPos,
        laser1Pos,
        laser2Pos,
      },
    };
  });
}

export function simRunSignalPing(vault: VaultItem, quadrant: number): ReconClue {
  const secret = vault._simSecret!;
  const inQuad = sectorInQuadrant(secret.vaultPos, quadrant);
  return {
    id: crypto.randomUUID(),
    type: "ping",
    index: quadrant,
    handle: fakeHandle(),
    decryptedValue: inQuad,
    timestamp: Date.now(),
  };
}

export function simRunThermalScan(
  vault: VaultItem,
  session: ActiveSession,
  isRow: boolean,
  lineIndex: number
): ReconClue {
  const secret = vault._simSecret!;
  const guardPos = session._simGuardPos ?? 0;
  const hazards = [secret.laser1Pos, secret.laser2Pos, guardPos];
  const count = hazards.filter((pos) =>
    isRow ? Math.floor(pos / 4) === lineIndex : pos % 4 === lineIndex
  ).length;

  return {
    id: crypto.randomUUID(),
    type: isRow ? "thermal-row" : "thermal-col",
    index: lineIndex,
    handle: fakeHandle(),
    decryptedValue: count,
    timestamp: Date.now(),
  };
}

export function simExecuteBreach(
  vault: VaultItem,
  session: ActiveSession,
  targetPos: number,
  tool: BreachTool
): { outcome: OutcomeCode; payout: number; syphoned: number } {
  const secret = vault._simSecret!;
  const guardPos = session._simGuardPos ?? 0;

  const hitGuard = targetPos === guardPos;
  const guardBlocked = hitGuard && tool !== 2;

  const hitLaser = targetPos === secret.laser1Pos || targetPos === secret.laser2Pos;
  const laserBlocked = hitLaser && tool !== 1;

  const hitVault = targetPos === secret.vaultPos;
  const hitDecoy = targetPos === secret.decoyPos;
  const decoySpoofed = hitDecoy && tool === 3;

  let outcome: OutcomeCode = 5;
  if (hitDecoy) outcome = 3;
  if (decoySpoofed) outcome = 4;
  if (hitVault) outcome = 6;
  if (laserBlocked) outcome = 2;
  if (guardBlocked) outcome = 1;

  let syphoned = 0;
  let payout = 0;
  if (outcome === 6) {
    syphoned = Math.floor(secret.bounty / 2);
    payout = syphoned + vault.entryFee;
  } else if (outcome === 4) {
    payout = vault.entryFee;
  }

  return { outcome, payout, syphoned };
}
