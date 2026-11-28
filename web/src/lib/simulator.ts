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
    const laser2Pos = randSector();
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

function architectStash(vault: VaultItem, architect: string) {
  if (!vault.active || !vault._simSecret) throw new Error("This simulated vault is unavailable.");
  if (vault.architect.toLowerCase() !== architect.toLowerCase())
    throw new Error("Only the vault Architect can change its bounty.");
  return vault._simSecret;
}

/** Amount and balance use human cSYP, like the rest of the simulator. */
export function simTopUpVault(vault: VaultItem, architect: string, amount: number, balance: number) {
  const stash = architectStash(vault, architect);
  const units = Math.round(amount * 1_000_000);
  if (!Number.isSafeInteger(units) || units < 0) throw new Error("Invalid top-up amount.");
  const received = units <= Math.round(balance * 1_000_000) ? units : 0;
  const bounty = (Math.round(stash.bounty * 1_000_000) + received) / 1_000_000;
  return {
    vault: { ...vault, bountyHandle: fakeHandle(), _simSecret: { ...stash, bounty } },
    debited: received / 1_000_000,
  };
}

export function simDeactivateVault(vault: VaultItem, architect: string) {
  const stash = architectStash(vault, architect);
  return {
    vault: { ...vault, active: false, bountyHandle: fakeHandle(), _simSecret: { ...stash, bounty: 0 } },
    refund: stash.bounty,
  };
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

  if (!vault.active) return { outcome: 0, payout: vault.entryFee, syphoned: 0 };
  targetPos &= 15;
  const vaultPos = secret.vaultPos & 15;
  const rawDecoy = secret.decoyPos & 15;
  const decoy = rawDecoy === vaultPos ? (rawDecoy + 1) & 15 : rawDecoy;

  const hitGuard = targetPos === guardPos;
  const guardBlocked = hitGuard && tool !== 2;

  const hitLaser = targetPos === secret.laser1Pos || targetPos === secret.laser2Pos;
  const laserBlocked = hitLaser && tool !== 1;

  const hitVault = targetPos === vaultPos;
  const hitDecoy = targetPos === decoy;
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
    syphoned = Math.floor(Math.round(secret.bounty * 1_000_000) / 2) / 1_000_000;
    payout = syphoned + vault.entryFee;
  } else if (outcome === 4) {
    payout = vault.entryFee;
  }

  return { outcome, payout, syphoned };
}
