import React, { useState } from "react";
import { X, Radar, Flame, Lock, Shield, Cpu, Crosshair, Eye } from "lucide-react";
import {
  ActiveSession,
  ArchitectBrush,
  ArchitectDraft,
  BUILDING_NAMES,
  BreachTool,
  CipherLogEntry,
  TOOL_META,
  VaultItem,
  quadrantLabel,
  sectorLabel,
} from "../types/game";
import { DossierTab } from "./BottomTrack";

interface DossierPanelProps {
  activeTab: DossierTab;
  onClose: () => void;
  vaults: VaultItem[];
  selectedVaultId: number;
  onSelectVault: (id: number) => void;
  session: ActiveSession | null;
  selectedSector: number | null;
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

const SPECIALISTS: {
  tool: BreachTool;
  codename: string;
  role: string;
  perk: string;
}[] = [
  {
    tool: 1,
    codename: "THE WIREMAN",
    role: "EMP Jammer",
    perk: "Neutralizes encrypted Laser tripwires on entry.",
  },
  {
    tool: 2,
    codename: "THE GHOST",
    role: "Optical Cloak",
    perk: "Slips past the onchain-random Guard Patrol.",
  },
  {
    tool: 3,
    codename: "THE FORGER",
    role: "Decoy Spoofer",
    perk: "Recovers your full cSYP buy-in if you crack a Decoy.",
  },
];

export const DossierPanel: React.FC<DossierPanelProps> = ({
  activeTab,
  onClose,
  vaults,
  selectedVaultId,
  onSelectVault,
  session,
  selectedSector,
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

  if (!activeTab) return null;

  const titles: Record<Exclude<DossierTab, null>, string> = {
    vaults: "RESERVE VAULT DIRECTORY",
    ops: "HEIST OPERATIONS & CREW",
    architect: "ARCHITECT FORTIFICATION",
    ledger: "FHE CIPHERTEXT LEDGER",
  };

  return (
    <aside className="fixed right-5 top-20 bottom-20 z-20 w-[370px] deco-panel flex flex-col overflow-hidden">
      {/* Brushed Brass Header Bar (matches SCRIPT DEPARTMENT in reference) */}
      <div className="deco-header px-4 py-2.5 flex items-center justify-between shrink-0">
        <span className="font-display text-xs font-extrabold tracking-[0.18em]">
          {titles[activeTab]}
        </span>
        <button
          onClick={onClose}
          className="p-0.5 hover:bg-black/15 transition cursor-pointer"
          aria-label="Close dossier"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* TAB 1: VAULT DIRECTORY */}
        {activeTab === "vaults" && (
          <div className="space-y-2.5">
            {vaults.map((v) => {
              const selected = v.id === selectedVaultId;
              return (
                <button
                  key={v.id}
                  onClick={() => onSelectVault(v.id)}
                  className={`w-full text-left p-3.5 border transition cursor-pointer ${
                    selected
                      ? "bg-[#2a2319] border-[#e5c98a]"
                      : "bg-[#171411] border-[#d6b672]/25 hover:border-[#d6b672]/60"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold tracking-wider text-[#f3e4c6]">
                      {v.codename}
                    </span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 border border-[#d6b672]/40 text-[#d6b672]">
                      TIER {v.tier}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs font-mono text-[#b3a488]">
                    <span>BUY-IN: {v.entryFee} cSYP</span>
                    <span className="text-[#59b57d]">
                      {v.isSyndicate ? "ONCHAIN FHE.RAND" : "PLAYER BUILT"}
                    </span>
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#d6b672]/15 flex items-center justify-between text-[11px] font-mono text-[#8e8068]">
                    <span className="flex items-center gap-1">
                      <Lock className="w-3 h-3 text-[#d6b672]" />
                      STASH: ENCRYPTED (50% SYPHON)
                    </span>
                    <span>
                      {v.totalBreaches}/{v.totalAttempts}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 2: RECON & CREW SPECIALISTS */}
        {activeTab === "ops" && (
          <>
            {/* Private Recon Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs tracking-[0.14em] text-[#e5c98a] font-bold">
                  PRIVATE RECON ({session && !session.resolved ? session.intelRemaining : 0}/2)
                </span>
                <div className="flex border border-[#d6b672]/35">
                  <button
                    onClick={() => setReconMode("ping")}
                    className={`px-2.5 py-1 text-[10px] font-mono cursor-pointer ${
                      reconMode === "ping"
                        ? "bg-[#d6b672] text-[#17130e] font-bold"
                        : "text-[#b3a488]"
                    }`}
                  >
                    SIGNAL PING
                  </button>
                  <button
                    onClick={() => setReconMode("thermal")}
                    className={`px-2.5 py-1 text-[10px] font-mono cursor-pointer ${
                      reconMode === "thermal"
                        ? "bg-[#d6b672] text-[#17130e] font-bold"
                        : "text-[#b3a488]"
                    }`}
                  >
                    THERMAL
                  </button>
                </div>
              </div>

              {!session || session.resolved ? (
                <div className="p-3 bg-[#15120f] border border-[#d6b672]/20 text-xs text-[#a5967b]">
                  Start a heist from the bottom bar to unlock 2 private FHE recon scans.
                </div>
              ) : reconMode === "ping" ? (
                <div className="grid grid-cols-2 gap-2">
                  {[0, 1, 2, 3].map((q) => (
                    <button
                      key={q}
                      disabled={session.intelRemaining === 0 || busy}
                      onMouseEnter={() => onHoverQuadrant(q)}
                      onMouseLeave={() => onHoverQuadrant(null)}
                      onClick={() => onRunSignalPing(q)}
                      className="py-2 px-3 bg-[#171411] hover:bg-[#242c24] border border-[#d6b672]/30 hover:border-[#59b57d] font-mono text-xs text-[#efe4cf] flex items-center justify-center gap-1.5 transition disabled:opacity-35 cursor-pointer"
                    >
                      <Radar className="w-3.5 h-3.5 text-[#59b57d]" />
                      {quadrantLabel(q)}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[0, 1, 2, 3].map((r) => (
                      <button
                        key={`r-${r}`}
                        disabled={session.intelRemaining === 0 || busy}
                        onMouseEnter={() => onHoverLine({ isRow: true, index: r })}
                        onMouseLeave={() => onHoverLine(null)}
                        onClick={() => onRunThermalScan(true, r)}
                        className="py-1.5 bg-[#171411] hover:bg-[#2c2116] border border-[#d6b672]/30 hover:border-[#d98e32] font-mono text-[11px] text-[#f0c784] transition disabled:opacity-35 cursor-pointer"
                      >
                        ROW {String.fromCharCode(65 + r)}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[0, 1, 2, 3].map((c) => (
                      <button
                        key={`c-${c}`}
                        disabled={session.intelRemaining === 0 || busy}
                        onMouseEnter={() => onHoverLine({ isRow: false, index: c })}
                        onMouseLeave={() => onHoverLine(null)}
                        onClick={() => onRunThermalScan(false, c)}
                        className="py-1.5 bg-[#171411] hover:bg-[#2c2116] border border-[#d6b672]/30 hover:border-[#d98e32] font-mono text-[11px] text-[#f0c784] transition disabled:opacity-35 cursor-pointer"
                      >
                        COL {c + 1}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Decrypted Clue Log */}
              {session && session.clues.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {session.clues.map((clue) => (
                    <div
                      key={clue.id}
                      className="px-3 py-2 bg-[#14110e] border border-[#d6b672]/25 flex items-center justify-between text-xs font-mono"
                    >
                      <span className="text-[#b3a488] flex items-center gap-1.5">
                        {clue.type === "ping" ? (
                          <Radar className="w-3.5 h-3.5 text-[#59b57d]" />
                        ) : (
                          <Flame className="w-3.5 h-3.5 text-[#d98e32]" />
                        )}
                        {clue.type === "ping"
                          ? quadrantLabel(clue.index)
                          : clue.type === "thermal-row"
                          ? `ROW ${String.fromCharCode(65 + clue.index)}`
                          : `COL ${clue.index + 1}`}
                      </span>
                      {clue.type === "ping" ? (
                        <span
                          className={
                            clue.decryptedValue
                              ? "text-[#6ee09c] font-bold"
                              : "text-[#7d715e]"
                          }
                        >
                          {clue.decryptedValue ? "VAULT SIGNAL" : "CLEAR"}
                        </span>
                      ) : (
                        <span className="text-[#f0b454] font-bold">
                          {String(clue.decryptedValue)} HAZARD(S)
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Crew Specialists (Hollywood Animal roster style) */}
            <div className="pt-3 border-t border-[#d6b672]/25 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs tracking-[0.14em] text-[#e5c98a] font-bold">
                  ASSIGN CREW SPECIALIST
                </span>
                {selectedSector !== null && (
                  <span className="font-mono text-[10px] text-[#59b57d]">
                    {sectorLabel(selectedSector)} · {BUILDING_NAMES[selectedSector]}
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {SPECIALISTS.map((s) => {
                  const equipped = selectedTool === s.tool;
                  return (
                    <button
                      key={s.tool}
                      onClick={() => onSelectTool(s.tool)}
                      className={`w-full text-left p-3 border transition cursor-pointer ${
                        equipped
                          ? "bg-[#222b23] border-[#59b57d]"
                          : "bg-[#171411] border-[#d6b672]/25 hover:border-[#d6b672]/60"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-xs font-bold tracking-wider text-[#f3e5c8]">
                          {s.codename}
                        </span>
                        <span
                          className={`font-mono text-[10px] px-1.5 py-0.5 ${
                            equipped
                              ? "bg-[#59b57d] text-[#0c1610] font-bold"
                              : "bg-[#27211a] text-[#d6b672]"
                          }`}
                        >
                          {s.role.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#b3a488] mt-1 leading-snug">{s.perk}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* TAB 3: ARCHITECT BLUEPRINT */}
        {activeTab === "architect" && (
          <div className="space-y-3.5">
            <p className="text-xs text-[#b8a98e] leading-relaxed">
              Select a security asset below, then click any building on the 3D compound to fortify
              it. Coordinates and bounty encrypt client-side before hitting Sepolia.
            </p>

            <div>
              <label className="block font-mono text-[10px] text-[#a59474] mb-1">
                VAULT CODENAME
              </label>
              <input
                type="text"
                value={architectDraft.codename}
                onChange={(e) => onChangeDraft({ codename: e.target.value.toUpperCase() })}
                maxLength={18}
                className="w-full px-3 py-2 bg-[#12100d] border border-[#d6b672]/35 font-mono text-xs text-[#f5e9d0] focus:outline-none focus:border-[#ebd299]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-mono text-[10px] text-[#a59474] mb-1">
                  BOUNTY (cSYP)
                </label>
                <input
                  type="number"
                  min={50}
                  step={50}
                  value={architectDraft.bounty}
                  onChange={(e) =>
                    onChangeDraft({ bounty: Math.max(50, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-2 bg-[#12100d] border border-[#d6b672]/35 font-mono text-xs text-[#ebd299] focus:outline-none focus:border-[#ebd299]"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-[#a59474] mb-1">
                  BUY-IN (cSYP)
                </label>
                <input
                  type="number"
                  min={10}
                  step={10}
                  value={architectDraft.entryFee}
                  onChange={(e) =>
                    onChangeDraft({ entryFee: Math.max(10, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-2 bg-[#12100d] border border-[#d6b672]/35 font-mono text-xs text-[#59b57d] focus:outline-none focus:border-[#ebd299]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "vault", label: "VAULT CORE", pos: architectDraft.vaultPos, icon: <Shield className="w-3.5 h-3.5 text-[#59b57d]" /> },
                  { id: "decoy", label: "DECOY SAFE", pos: architectDraft.decoyPos, icon: <Eye className="w-3.5 h-3.5 text-[#d98e32]" /> },
                  { id: "laser1", label: "LASER ALPHA", pos: architectDraft.laser1Pos, icon: <Crosshair className="w-3.5 h-3.5 text-[#c74646]" /> },
                  { id: "laser2", label: "LASER BETA", pos: architectDraft.laser2Pos, icon: <Cpu className="w-3.5 h-3.5 text-[#c74646]" /> },
                ] as { id: ArchitectBrush; label: string; pos: number | null; icon: React.ReactNode }[]
              ).map((b) => (
                <button
                  key={b.id}
                  onClick={() => onChangeBrush(b.id)}
                  className={`p-2.5 border text-left transition cursor-pointer ${
                    architectBrush === b.id
                      ? "bg-[#2a2319] border-[#e5c98a]"
                      : "bg-[#161310] border-[#d6b672]/25 hover:border-[#d6b672]/55"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#b8a98e]">
                    {b.icon}
                    {b.label}
                  </div>
                  <div className="font-mono text-xs font-bold text-[#f3e5c8] mt-1">
                    {b.pos !== null ? `${sectorLabel(b.pos)} · ${BUILDING_NAMES[b.pos]}` : "Click map…"}
                  </div>
                </button>
              ))}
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
              className="w-full deco-header py-3 font-display text-xs font-extrabold tracking-[0.18em] flex items-center justify-center gap-2 hover:brightness-110 transition disabled:opacity-35 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {busy ? "ENCRYPTING ONCHAIN..." : "ENCRYPT & DEPLOY VAULT"}
            </button>
          </div>
        )}

        {/* TAB 4: FHE CIPHERTEXT LEDGER */}
        {activeTab === "ledger" && (
          <div className="space-y-2">
            {cipherLogs.length === 0 ? (
              <div className="p-4 bg-[#15120f] border border-[#d6b672]/20 text-xs text-[#a59474]">
                No encrypted handles recorded yet. Mint cSYP, start a heist, or run a Recon Scan to
                inspect live FHEVM ciphertext handles.
              </div>
            ) : (
              cipherLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="p-2.5 bg-[#14110e] border border-[#d6b672]/25 font-mono text-[11px] space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[#f0e3c7] font-semibold">{entry.label}</span>
                    <span className="text-[9px] px-1.5 py-0.5 bg-[#d6b672]/15 text-[#ebd299]">
                      {entry.acl}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#8e8068] break-all">{entry.handle}</div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
