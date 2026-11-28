import React, { useState } from "react";
import { X, Radar, Flame, Lock, Copy, Check, RefreshCw, PlusCircle, PowerOff } from "lucide-react";
import {
  ActiveSession,
  ArchitectBrush,
  ArchitectDraft,
  BUILDING_NAMES,
  BreachTool,
  CipherLogEntry,
  NetworkMode,
  VaultItem,
  quadrantLabel,
  sectorLabel,
} from "../types/game";
import { DossierTab } from "./BottomTrack";
import { sfx } from "../lib/sfx";

interface DossierPanelProps {
  activeTab: DossierTab;
  onClose: () => void;
  networkMode: NetworkMode;
  walletAddress: string | null;
  vaults: VaultItem[];
  selectedVaultId: number;
  onSelectVault: (id: number) => void;
  onRefreshVaults: () => void;
  onTopUpVault: (vaultId: number, amount: number) => void;
  onDeactivateVault: (vaultId: number) => void;
  session: ActiveSession | null;
  selectedSector: number | null;
  onSelectSector: (sector: number) => void;
  selectedTool: BreachTool;
  onSelectTool: (t: BreachTool) => void;
  onRunSignalPing: (q: number) => void;
  onRunThermalScan: (isRow: boolean, idx: number) => void;
  onHoverQuadrant: (q: number | null) => void;
  onHoverLine: (line: { isRow: boolean; index: number } | null) => void;
  architectBrush: ArchitectBrush;
  onChangeBrush: (b: ArchitectBrush) => void;
  architectDraft: ArchitectDraft;
  onChangeDraft: (patch: Partial<ArchitectDraft>) => void;
  onDeployVault: () => void;
  cipherLogs: CipherLogEntry[];
  busy: boolean;
}

/** Crisp Art-Deco geometric seal emblems (pure vector geometry) */
function VaultCrest({ tier }: { tier: number }) {
  const accent = tier === 3 ? "#c74646" : tier === 2 ? "#e39a3b" : "#d6b672";
  return (
    <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" fill="none">
      <polygon points="24,3 43,14 43,34 24,45 5,34 5,14" stroke={accent} strokeWidth="1.5" fill="#17130f" />
      <polygon points="24,9 38,17 38,31 24,39 10,31 10,17" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
      <circle cx="24" cy="24" r="7" stroke={accent} strokeWidth="1.5" />
      <line x1="24" y1="13" x2="24" y2="35" stroke={accent} strokeWidth="1.2" />
      <line x1="13" y1="24" x2="35" y2="24" stroke={accent} strokeWidth="1.2" />
      <circle cx="24" cy="24" r="2.2" fill={accent} />
    </svg>
  );
}

function SpecialistCrest({ tool, active }: { tool: BreachTool; active: boolean }) {
  const stroke = active ? "#6ee09c" : "#d6b672";
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9 shrink-0" fill="none">
      <rect x="3" y="3" width="34" height="34" stroke={stroke} strokeOpacity="0.55" strokeWidth="1.2" fill="#14110e" />
      {tool === 1 && (
        <>
          <polygon points="22,8 12,22 20,22 18,32 28,18 20,18" stroke={stroke} strokeWidth="1.5" />
        </>
      )}
      {tool === 2 && (
        <>
          <circle cx="20" cy="20" r="9" stroke={stroke} strokeWidth="1.4" strokeDasharray="3 2" />
          <circle cx="20" cy="20" r="3.5" fill={stroke} />
        </>
      )}
      {tool === 3 && (
        <>
          <polygon points="20,9 31,20 20,31 9,20" stroke={stroke} strokeWidth="1.4" />
          <polygon points="20,14 26,20 20,26 14,20" stroke={stroke} strokeOpacity="0.55" strokeWidth="1" />
        </>
      )}
    </svg>
  );
}

const SPECIALISTS: {
  tool: BreachTool;
  codename: string;
  role: string;
  counter: string;
  perk: string;
}[] = [
  {
    tool: 1,
    codename: "THE WIREMAN",
    role: "EMP Jammer",
    counter: "LASER GRID",
    perk: "Disables encrypted Laser tripwires on breach.",
  },
  {
    tool: 2,
    codename: "THE GHOST",
    role: "Optical Cloak",
    counter: "GUARD PATROL",
    perk: "Slips past the onchain-random Guard Patrol.",
  },
  {
    tool: 3,
    codename: "THE FORGER",
    role: "Decoy Spoofer",
    counter: "DECOY SAFE",
    perk: "Recovers full cSYP stake if you hit a Decoy.",
  },
];

export const DossierPanel: React.FC<DossierPanelProps> = ({
  activeTab,
  onClose,
  networkMode,
  walletAddress,
  vaults,
  selectedVaultId,
  onSelectVault,
  onRefreshVaults,
  onTopUpVault,
  onDeactivateVault,
  session,
  selectedSector,
  onSelectSector,
  selectedTool,
  onSelectTool,
  onRunSignalPing,
  onRunThermalScan,
  onHoverQuadrant,
  onHoverLine,
  architectBrush,
  onChangeBrush,
  architectDraft,
  onChangeDraft,
  onDeployVault,
  cipherLogs,
  busy,
}) => {
  const [reconMode, setReconMode] = useState<"ping" | "thermal">("ping");
  const [ledgerFilter, setLedgerFilter] = useState<"ALL" | "PRIVATE" | "ONCHAIN">("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [topUpAmount, setTopUpAmount] = useState<number>(100);

  if (!activeTab) return null;

  const titles: Record<Exclude<DossierTab, null>, string> = {
    vaults: "RESERVE VAULT DOSSIER",
    ops: "OPERATIONS & CREW ROSTER",
    architect: "ARCHITECT FORTIFICATION DESK",
    ledger: "CRYPTOGRAPHIC FHE REGISTER",
  };

  const selectedVault = vaults.find((v) => v.id === selectedVaultId) ?? vaults[0];
  const actorAddr = (walletAddress ?? "0xYOU...ARCHITECT").toLowerCase();
  const isOwnerOfSelected =
    !!selectedVault &&
    !selectedVault.isSyndicate &&
    selectedVault.architect.toLowerCase() === actorAddr;

  const filteredLogs = cipherLogs.filter((l) => {
    if (ledgerFilter === "ALL") return true;
    if (ledgerFilter === "PRIVATE") return l.acl.startsWith("PRIVATE");
    return !l.acl.startsWith("PRIVATE");
  });

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    sfx.playClick();
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1400);
  };

  return (
    <aside className="fixed right-5 top-20 z-20 w-[448px] max-w-[calc(100vw-40px)] max-h-[calc(100vh-148px)] deco-panel flex flex-col overflow-hidden">
      {/* Brushed Art-Deco Brass Header Bar */}
      <div className="deco-header px-4 py-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rotate-45 bg-[#17130e] inline-block" />
          <span className="font-display text-xs font-extrabold tracking-[0.18em]">
            {titles[activeTab]}
          </span>
        </div>
        <button
          onClick={() => {
            sfx.playClick();
            onClose();
          }}
          className="p-0.5 hover:bg-black/15 transition cursor-pointer"
          aria-label="Close dossier"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body (auto-fits content — zero empty black void!) */}
      <div className="overflow-y-auto p-4 space-y-4">
        {/* ================================================================= */}
        {/* TAB 1: VAULT DOSSIER + 3-COLUMN RESERVE STRIP                      */}
        {/* ================================================================= */}
        {activeTab === "vaults" && selectedVault && (
          <>
            {/* Featured Selected Target Briefing Plate */}
            <div className="p-3.5 bg-[#15120f] border border-[#d6b672]/40 space-y-3">
              <div className="flex items-center gap-3.5">
                <VaultCrest tier={selectedVault.tier} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold tracking-wider text-[#f5e7ca] truncate">
                      {selectedVault.codename}
                    </h3>
                    <span className="font-mono text-[10px] px-2 py-0.5 bg-[#272017] border border-[#d6b672]/45 text-[#ebd299]">
                      TIER {selectedVault.tier}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 mt-1 font-mono text-[11px] text-[#a99878]">
                    <span>{selectedVault.isSyndicate ? "SYNDICATE FHE.RAND" : "CUSTOM ARCHITECT"}</span>
                    <span>·</span>
                    <span className="text-[#59b57d]">50% SYPHON</span>
                  </div>
                </div>
              </div>

              {/* Telemetry Stats Band */}
              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#d6b672]/20 font-mono">
                <div className="bg-[#1b1713] px-2.5 py-1.5 border border-[#d6b672]/15">
                  <div className="text-[9px] text-[#8f8168]">BUY-IN</div>
                  <div className="text-xs font-bold text-[#f3e3c2]">{selectedVault.entryFee} cSYP</div>
                </div>
                <div className="bg-[#1b1713] px-2.5 py-1.5 border border-[#d6b672]/15">
                  <div className="text-[9px] text-[#8f8168]">STASH</div>
                  <div className="text-xs font-bold text-[#d6b672] flex items-center gap-1">
                    <Lock className="w-3 h-3" /> SEALED
                  </div>
                </div>
                <div className="bg-[#1b1713] px-2.5 py-1.5 border border-[#d6b672]/15">
                  <div className="text-[9px] text-[#8f8168]">BREACHED</div>
                  <div className="text-xs font-bold text-[#59b57d]">
                    {selectedVault.totalBreaches < 0
                      ? `SEALED / ${selectedVault.totalAttempts}`
                      : `${selectedVault.totalBreaches}/${selectedVault.totalAttempts}`}
                  </div>
                </div>
              </div>

              {/* Architect Vault Controls (Top-Up & Deactivate with encrypted ERC-7984 refund) */}
              {isOwnerOfSelected && (
                <div className="pt-2.5 border-t border-[#d6b672]/20 flex items-center gap-2">
                  <input
                    type="number"
                    min={10}
                    step={50}
                    value={topUpAmount}
                    onChange={(e) => setTopUpAmount(Math.max(10, Number(e.target.value)))}
                    className="w-20 px-2 py-1 bg-[#12100d] border border-[#d6b672]/35 font-mono text-xs text-[#ebd299] focus:outline-none focus:border-[#ebd299]"
                  />
                  <button
                    disabled={busy}
                    onClick={() => onTopUpVault(selectedVault.id, topUpAmount)}
                    className="flex-1 py-1.5 px-2.5 bg-[#262018] hover:bg-[#32291e] border border-[#d6b672]/50 font-mono text-[10px] font-bold text-[#ebd299] flex items-center justify-center gap-1 transition disabled:opacity-40 cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    TOP UP cSYP
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => onDeactivateVault(selectedVault.id)}
                    title="Close vault and refund remaining encrypted bounty"
                    className="py-1.5 px-2.5 bg-[#291515] hover:bg-[#381b1b] border border-[#c74646]/55 font-mono text-[10px] font-bold text-[#f08080] flex items-center gap-1 transition disabled:opacity-40 cursor-pointer"
                  >
                    <PowerOff className="w-3.5 h-3.5" />
                    CLOSE
                  </button>
                </div>
              )}
            </div>

            {networkMode === "sepolia" && (
              <button
                disabled={busy}
                onClick={onRefreshVaults}
                className="w-full py-1.5 bg-[#161310] hover:bg-[#231d16] border border-[#d6b672]/30 font-mono text-[10px] text-[#d6b672] flex items-center justify-center gap-1.5 transition disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${busy ? "animate-spin" : ""}`} />
                SYNC LIVE SEPOLIA VAULTS
              </button>
            )}

            {/* 3-Column Reserve Selector Grid (Hollywood Animal department cards) */}
            <div className="grid grid-cols-3 gap-2">
              {vaults.map((v) => {
                const isSel = v.id === selectedVaultId;
                return (
                  <button
                    key={v.id}
                    onClick={() => {
                      sfx.playClick();
                      onSelectVault(v.id);
                    }}
                    className={`p-2.5 border text-left transition cursor-pointer flex flex-col justify-between gap-2 ${
                      isSel
                        ? "bg-[#2a2319] border-[#ebd299]"
                        : "bg-[#161310] border-[#d6b672]/25 hover:border-[#d6b672]/60"
                    }`}
                  >
                    <div>
                      <div className="font-display text-[11px] font-bold tracking-wide text-[#f3e4c6] truncate">
                        {v.codename}
                      </div>
                      <div className="mt-1 flex gap-1">
                        {[1, 2, 3].map((pip) => (
                          <span
                            key={pip}
                            className={`h-1 flex-1 ${
                              pip <= v.tier ? "bg-[#d6b672]" : "bg-[#2e271f]"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="font-mono text-[10px] text-[#b3a488] flex items-center justify-between pt-1.5 border-t border-[#d6b672]/15">
                      <span>{v.entryFee} cSYP</span>
                      <span className="text-[#59b57d]">
                        {v.totalBreaches < 0 ? `${v.totalAttempts} RUNS` : `${v.totalBreaches}/${v.totalAttempts}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* ================================================================= */}
        {/* TAB 2: INTERACTIVE RECON BLUEPRINT + CREW SPECIALISTS              */}
        {/* ================================================================= */}
        {activeTab === "ops" && (
          <>
            {/* Recon Controls + Mini Tactical Grid */}
            <div className="p-3 bg-[#15120f] border border-[#d6b672]/30 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-display text-xs font-bold tracking-[0.14em] text-[#ebd299]">
                    RECON INTEL
                  </span>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 bg-[#232c24] border border-[#59b57d]/45 text-[#7be8a6]">
                    {session && !session.resolved ? `${session.intelRemaining} / 2 LEFT` : "INACTIVE"}
                  </span>
                </div>
                <div className="flex border border-[#d6b672]/40">
                  <button
                    onClick={() => {
                      sfx.playClick();
                      setReconMode("ping");
                    }}
                    className={`px-2.5 py-1 text-[10px] font-mono cursor-pointer ${
                      reconMode === "ping"
                        ? "bg-[#d6b672] text-[#17130e] font-bold"
                        : "text-[#a99878]"
                    }`}
                  >
                    SIGNAL PING
                  </button>
                  <button
                    onClick={() => {
                      sfx.playClick();
                      setReconMode("thermal");
                    }}
                    className={`px-2.5 py-1 text-[10px] font-mono cursor-pointer ${
                      reconMode === "thermal"
                        ? "bg-[#d6b672] text-[#17130e] font-bold"
                        : "text-[#a99878]"
                    }`}
                  >
                    THERMAL
                  </button>
                </div>
              </div>

              {!session || session.resolved ? (
                <p className="text-xs text-[#9e8f75]">
                  Press <strong className="text-[#ebd299]">START HEIST</strong> at bottom-right to
                  deploy encrypted Guard Patrol and unlock private FHE recon scans.
                </p>
              ) : reconMode === "ping" ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {[0, 1, 2, 3].map((q) => {
                    const past = session.clues.find((c) => c.type === "ping" && c.index === q);
                    return (
                      <button
                        key={q}
                        disabled={session.intelRemaining === 0 || busy}
                        onMouseEnter={() => onHoverQuadrant(q)}
                        onMouseLeave={() => onHoverQuadrant(null)}
                        onClick={() => onRunSignalPing(q)}
                        className={`py-2 px-3 border font-mono text-xs flex items-center justify-between transition cursor-pointer disabled:opacity-40 ${
                          past
                            ? past.decryptedValue
                              ? "bg-[#192c20] border-[#59b57d] text-[#85e8aa]"
                              : "bg-[#1a1714] border-[#4f463a] text-[#7d705c]"
                            : "bg-[#1b1713] hover:bg-[#232c24] border-[#d6b672]/30 hover:border-[#59b57d] text-[#efe4cf]"
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <Radar className="w-3.5 h-3.5 text-[#59b57d]" />
                          {quadrantLabel(q)}
                        </span>
                        {past && (
                          <span className="text-[10px] font-bold">
                            {past.decryptedValue ? "SIGNAL" : "CLEAR"}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <div className="font-mono text-[9px] text-[#8f8168]">SCAN ROWS</div>
                    <div className="grid grid-cols-2 gap-1">
                      {[0, 1, 2, 3].map((r) => {
                        const past = session.clues.find(
                          (c) => c.type === "thermal-row" && c.index === r
                        );
                        return (
                          <button
                            key={r}
                            disabled={session.intelRemaining === 0 || busy}
                            onMouseEnter={() => onHoverLine({ isRow: true, index: r })}
                            onMouseLeave={() => onHoverLine(null)}
                            onClick={() => onRunThermalScan(true, r)}
                            className="py-1.5 px-2 bg-[#1b1713] hover:bg-[#2d2215] border border-[#d6b672]/30 hover:border-[#d98e32] font-mono text-[11px] text-[#f0c784] flex items-center justify-between transition disabled:opacity-40 cursor-pointer"
                          >
                            <span>R-{String.fromCharCode(65 + r)}</span>
                            {past && (
                              <span className="font-bold text-[#ffbe5c]">
                                {String(past.decryptedValue)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="font-mono text-[9px] text-[#8f8168]">SCAN COLUMNS</div>
                    <div className="grid grid-cols-2 gap-1">
                      {[0, 1, 2, 3].map((c) => {
                        const past = session.clues.find(
                          (cl) => cl.type === "thermal-col" && cl.index === c
                        );
                        return (
                          <button
                            key={c}
                            disabled={session.intelRemaining === 0 || busy}
                            onMouseEnter={() => onHoverLine({ isRow: false, index: c })}
                            onMouseLeave={() => onHoverLine(null)}
                            onClick={() => onRunThermalScan(false, c)}
                            className="py-1.5 px-2 bg-[#1b1713] hover:bg-[#2d2215] border border-[#d6b672]/30 hover:border-[#d98e32] font-mono text-[11px] text-[#f0c784] flex items-center justify-between transition disabled:opacity-40 cursor-pointer"
                          >
                            <span>C-{c + 1}</span>
                            {past && (
                              <span className="font-bold text-[#ffbe5c]">
                                {String(past.decryptedValue)}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Compact Decrypted Clues Strip */}
              {session && session.clues.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-[#d6b672]/15">
                  {session.clues.map((clue) => (
                    <span
                      key={clue.id}
                      className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#1b1713] border border-[#d6b672]/25 font-mono text-[10px]"
                    >
                      {clue.type === "ping" ? (
                        <Radar className="w-3 h-3 text-[#59b57d]" />
                      ) : (
                        <Flame className="w-3 h-3 text-[#d98e32]" />
                      )}
                      <span className="text-[#c9b99c]">
                        {clue.type === "ping"
                          ? quadrantLabel(clue.index)
                          : clue.type === "thermal-row"
                          ? `Row ${String.fromCharCode(65 + clue.index)}`
                          : `Col ${clue.index + 1}`}
                      </span>
                      <strong
                        className={
                          clue.type === "ping"
                            ? clue.decryptedValue
                              ? "text-[#6ee09c]"
                              : "text-[#7d705c]"
                            : "text-[#f0b454]"
                        }
                      >
                        {clue.type === "ping"
                          ? clue.decryptedValue
                            ? "HIT"
                            : "CLEAR"
                          : `${clue.decryptedValue}⚠`}
                      </strong>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Crew Specialist Roster (Hollywood Animal Character Card Style) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-bold tracking-[0.14em] text-[#ebd299]">
                  CREW SPECIALIST
                </span>
                {selectedSector !== null && (
                  <span className="font-mono text-[10px] text-[#6ee09c]">
                    LOCKED: {sectorLabel(selectedSector)} · {BUILDING_NAMES[selectedSector]}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                {SPECIALISTS.map((s) => {
                  const equipped = selectedTool === s.tool;
                  return (
                    <button
                      key={s.tool}
                      onClick={() => {
                        sfx.playClick();
                        onSelectTool(s.tool);
                      }}
                      className={`w-full text-left p-2.5 border transition cursor-pointer flex items-center gap-3 ${
                        equipped
                          ? "bg-[#1b2920] border-[#59b57d]"
                          : "bg-[#161310] border-[#d6b672]/25 hover:border-[#d6b672]/60"
                      }`}
                    >
                      <SpecialistCrest tool={s.tool} active={equipped} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-bold tracking-wider text-[#f3e5c8]">
                            {s.codename}
                          </span>
                          <span
                            className={`font-mono text-[9px] px-1.5 py-0.5 ${
                              equipped
                                ? "bg-[#59b57d] text-[#0c1610] font-bold"
                                : "bg-[#262019] text-[#d6b672]"
                            }`}
                          >
                            COUNTERS {s.counter}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#a99878] mt-0.5 leading-snug">{s.perk}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* ================================================================= */}
        {/* TAB 3: ARCHITECT FORTIFICATION DESK WITH 4x4 INTERACTIVE BLUEPRINT */}
        {/* ================================================================= */}
        {activeTab === "architect" && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-3">
                <label className="block font-mono text-[10px] text-[#9e8f75] mb-1">
                  RESERVE CODENAME
                </label>
                <input
                  type="text"
                  value={architectDraft.codename}
                  onChange={(e) => onChangeDraft({ codename: e.target.value.toUpperCase() })}
                  maxLength={18}
                  className="w-full px-3 py-1.5 bg-[#12100d] border border-[#d6b672]/35 font-mono text-xs text-[#f5e9d0] focus:outline-none focus:border-[#ebd299]"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-mono text-[10px] text-[#9e8f75] mb-1">
                  ENCRYPTED BOUNTY (cSYP)
                </label>
                <input
                  type="number"
                  min={50}
                  step={50}
                  value={architectDraft.bounty}
                  onChange={(e) =>
                    onChangeDraft({ bounty: Math.max(50, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-1.5 bg-[#12100d] border border-[#d6b672]/35 font-mono text-xs text-[#ebd299] focus:outline-none focus:border-[#ebd299]"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#9e8f75] mb-1">
                  BUY-IN
                </label>
                <input
                  type="number"
                  min={10}
                  step={10}
                  value={architectDraft.entryFee}
                  onChange={(e) =>
                    onChangeDraft({ entryFee: Math.max(10, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-1.5 bg-[#12100d] border border-[#d6b672]/35 font-mono text-xs text-[#59b57d] focus:outline-none focus:border-[#ebd299]"
                />
              </div>
            </div>

            {/* Side-by-side Asset Stamps + Interactive 4x4 Blueprint */}
            <div className="grid grid-cols-[1fr_148px] gap-3 items-start">
              <div className="space-y-1.5">
                {(
                  [
                    { id: "vault", label: "VAULT CORE", tag: "V", pos: architectDraft.vaultPos, cls: "text-[#6ee09c] border-[#59b57d]" },
                    { id: "decoy", label: "DECOY SAFE", tag: "D", pos: architectDraft.decoyPos, cls: "text-[#f0b454] border-[#d98e32]" },
                    { id: "laser1", label: "LASER ALPHA", tag: "L1", pos: architectDraft.laser1Pos, cls: "text-[#f07171] border-[#c74646]" },
                    { id: "laser2", label: "LASER BETA", tag: "L2", pos: architectDraft.laser2Pos, cls: "text-[#f07171] border-[#c74646]" },
                  ] as { id: ArchitectBrush; label: string; tag: string; pos: number | null; cls: string }[]
                ).map((b) => {
                  const isAct = architectBrush === b.id;
                  return (
                    <button
                      key={b.id}
                      onClick={() => {
                        sfx.playClick();
                        onChangeBrush(b.id);
                      }}
                      className={`w-full px-2.5 py-2 border text-left transition cursor-pointer flex items-center justify-between ${
                        isAct
                          ? `bg-[#262018] ${b.cls}`
                          : "bg-[#15120f] border-[#d6b672]/25 text-[#b8a98e] hover:border-[#d6b672]/55"
                      }`}
                    >
                      <span className="font-mono text-[10px] font-bold">{b.label}</span>
                      <span className="font-mono text-[11px] text-[#f3e5c8]">
                        {b.pos !== null ? sectorLabel(b.pos) : "—"}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 4x4 Interactive Mini-Blueprint synced 1:1 with the 3D Compound */}
              <div className="p-1.5 bg-[#12100d] border border-[#d6b672]/35 grid grid-cols-4 gap-1">
                {Array.from({ length: 16 }, (_, pos) => {
                  let mark = sectorLabel(pos);
                  let cellCls = "bg-[#1b1713] text-[#7a6e5a] border-[#d6b672]/15 hover:border-[#d6b672]/60";
                  if (architectDraft.vaultPos === pos) {
                    mark = "V";
                    cellCls = "bg-[#1a3324] text-[#6ee09c] border-[#59b57d] font-bold";
                  } else if (architectDraft.decoyPos === pos) {
                    mark = "D";
                    cellCls = "bg-[#332412] text-[#f0b454] border-[#d98e32] font-bold";
                  } else if (architectDraft.laser1Pos === pos || architectDraft.laser2Pos === pos) {
                    mark = "L";
                    cellCls = "bg-[#331616] text-[#f07171] border-[#c74646] font-bold";
                  }
                  return (
                    <button
                      key={pos}
                      title={`${sectorLabel(pos)} · ${BUILDING_NAMES[pos]}`}
                      onClick={() => onSelectSector(pos)}
                      className={`h-7 border font-mono text-[10px] transition cursor-pointer ${cellCls}`}
                    >
                      {mark}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              onClick={onDeployVault}
              disabled={
                busy ||
                architectDraft.vaultPos === null ||
                architectDraft.decoyPos === null ||
                architectDraft.laser1Pos === null ||
                architectDraft.laser2Pos === null
              }
              className="w-full deco-header py-2.5 font-display text-xs font-extrabold tracking-[0.18em] flex items-center justify-center gap-2 hover:brightness-110 transition disabled:opacity-35 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {busy ? "ENCRYPTING ONCHAIN..." : "ENCRYPT & DEPLOY VAULT"}
            </button>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 4: CLASSIFIED CRYPTOGRAPHIC FHE REGISTER                       */}
        {/* ================================================================= */}
        {activeTab === "ledger" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex border border-[#d6b672]/35">
                {(["ALL", "PRIVATE", "ONCHAIN"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => {
                      sfx.playClick();
                      setLedgerFilter(f);
                    }}
                    className={`px-2.5 py-1 font-mono text-[10px] cursor-pointer ${
                      ledgerFilter === f
                        ? "bg-[#d6b672] text-[#17130e] font-bold"
                        : "text-[#a59474]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[10px] text-[#59b57d]">
                {cipherLogs.length} HANDLES
              </span>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="p-4 bg-[#14110e] border border-[#d6b672]/20 font-mono text-xs text-[#9e8f75]">
                No ciphertext handles recorded yet. Mint cSYP, start a heist, or run a Recon Scan.
              </div>
            ) : (
              <div className="border border-[#d6b672]/25 divide-y divide-[#d6b672]/15 bg-[#14110e]">
                {filteredLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 font-mono text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[#f2e4c7] font-semibold truncate">{entry.label}</span>
                        <span className="text-[9px] px-1.5 py-0.5 bg-[#262018] text-[#d6b672] shrink-0">
                          {entry.acl.startsWith("PRIVATE") ? "FHE.allow" : "CIPHERTEXT"}
                        </span>
                      </div>
                      <div className="text-[10px] text-[#857862] truncate mt-0.5">
                        {entry.handle.slice(0, 18)}…{entry.handle.slice(-10)}
                      </div>
                    </div>
                    <button
                      onClick={() => handleCopy(entry.id, entry.handle)}
                      title="Copy full ciphertext handle"
                      className="p-1.5 text-[#a59474] hover:text-[#ebd299] transition cursor-pointer shrink-0"
                    >
                      {copiedId === entry.id ? (
                        <Check className="w-3.5 h-3.5 text-[#59b57d]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
