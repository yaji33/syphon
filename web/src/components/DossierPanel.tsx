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

const SPECIALISTS: {
  tool: BreachTool;
  codename: string;
  counter: string;
  perk: string;
  badgeColor: string;
}[] = [
  {
    tool: 1,
    codename: "Ward Disarmer",
    counter: "TRAPS",
    perk: "Disables encrypted Runic Ward traps on entry.",
    badgeColor: "#4cc2a3",
  },
  {
    tool: 2,
    codename: "Shadow Cloak",
    counter: "SENTINEL",
    perk: "Slips past the onchain-random Mushroom Sentinel.",
    badgeColor: "#7c6bc4",
  },
  {
    tool: 3,
    codename: "Trickster Charm",
    counter: "MIMIC",
    perk: "Recovers your full cSYP stake if you open a Mimic.",
    badgeColor: "#e2a43b",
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
    vaults: "HIDDEN SHRINES",
    ops: "SCOUT & GEAR",
    architect: "HIDE A SHRINE",
    ledger: "FHE CIPHER SCROLL",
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
    <aside className="fixed right-4 top-28 z-20 w-[395px] max-w-[calc(100vw-32px)] max-h-[calc(100vh-200px)] indie-card flex flex-col overflow-hidden">
      {/* Header Strip */}
      <div className="px-4 py-2.5 bg-[#e6d9bc] border-b-2 border-[#2b231d] flex items-center justify-between shrink-0">
        <span className="font-pixel text-xs font-bold text-[#2b231d]">{titles[activeTab]}</span>
        <button
          onClick={() => {
            sfx.playClick();
            onClose();
          }}
          className="p-0.5 rounded hover:bg-[#2b231d]/10 cursor-pointer"
          aria-label="Close panel"
        >
          <X className="w-4 h-4 text-[#2b231d]" />
        </button>
      </div>

      {/* Body */}
      <div className="overflow-y-auto p-3.5 space-y-3.5">
        {/* TAB 1: SHRINES / VAULTS */}
        {activeTab === "vaults" && selectedVault && (
          <>
            <div className="p-3 rounded-lg bg-[#fbf7eb] border-2 border-[#2b231d] space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-pixel text-sm font-bold text-[#2b231d]">
                    {selectedVault.codename}
                  </h3>
                  <p className="font-mono text-[10px] text-[#665646]">
                    {selectedVault.isSyndicate ? "FHE.rand Woodland Shrine" : "Player-Built Shrine"} · 50% Syphon
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded border-2 border-[#2b231d] bg-[#ebb44c] font-mono text-[10px] font-bold">
                  TIER {selectedVault.tier}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 font-mono text-center">
                <div className="p-1.5 rounded bg-[#f1e7cf] border border-[#2b231d]/30">
                  <div className="text-[9px] text-[#6e5e4d]">BUY-IN</div>
                  <div className="text-xs font-bold">{selectedVault.entryFee} cSYP</div>
                </div>
                <div className="p-1.5 rounded bg-[#f1e7cf] border border-[#2b231d]/30">
                  <div className="text-[9px] text-[#6e5e4d]">STASH</div>
                  <div className="text-xs font-bold text-[#4a7a56] flex items-center justify-center gap-0.5">
                    <Lock className="w-3 h-3" /> SEALED
                  </div>
                </div>
                <div className="p-1.5 rounded bg-[#f1e7cf] border border-[#2b231d]/30">
                  <div className="text-[9px] text-[#6e5e4d]">RAIDS</div>
                  <div className="text-xs font-bold">
                    {selectedVault.totalBreaches < 0
                      ? `SEALED / ${selectedVault.totalAttempts}`
                      : `${selectedVault.totalBreaches}/${selectedVault.totalAttempts}`}
                  </div>
                </div>
              </div>

              {isOwnerOfSelected && (
                <div className="pt-2 border-t border-[#2b231d]/15 flex items-center gap-1.5">
                  <input
                    type="number"
                    min={10}
                    step={50}
                    value={topUpAmount}
                    onChange={(e) => setTopUpAmount(Math.max(10, Number(e.target.value)))}
                    className="w-18 px-2 py-1 rounded border-2 border-[#2b231d] bg-white font-mono text-xs font-bold"
                  />
                  <button
                    disabled={busy}
                    onClick={() => onTopUpVault(selectedVault.id, topUpAmount)}
                    className="indie-btn-primary flex-1 py-1 px-2 font-mono text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <PlusCircle className="w-3 h-3" /> TOP UP
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => onDeactivateVault(selectedVault.id)}
                    className="indie-btn py-1 px-2 bg-[#f5d5ce] text-[#8f2d1e] font-mono text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <PowerOff className="w-3 h-3" /> CLOSE
                  </button>
                </div>
              )}
            </div>

            {networkMode === "sepolia" && (
              <button
                disabled={busy}
                onClick={onRefreshVaults}
                className="indie-btn w-full py-1.5 font-mono text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${busy ? "animate-spin" : ""}`} />
                SYNC LIVE SEPOLIA SHRINES
              </button>
            )}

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
                    className={`p-2 rounded-lg border-2 text-left transition cursor-pointer ${
                      isSel
                        ? "bg-[#d9ecd8] border-[#2b231d] shadow-[2px_2px_0_#2b231d]"
                        : "bg-[#fbf7eb] border-[#2b231d]/35 hover:border-[#2b231d]"
                    }`}
                  >
                    <div className="font-pixel text-[10px] font-bold truncate">{v.codename}</div>
                    <div className="font-mono text-[10px] text-[#5c4e3f] mt-1">{v.entryFee} cSYP</div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* TAB 2: SCOUT & GEAR */}
        {activeTab === "ops" && (
          <>
            <div className="p-3 rounded-lg bg-[#fbf7eb] border-2 border-[#2b231d] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-pixel text-[11px] font-bold">
                  FHE SCOUT ({session && !session.resolved ? session.intelRemaining : 0}/2)
                </span>
                <div className="flex rounded-md overflow-hidden border-2 border-[#2b231d]">
                  <button
                    onClick={() => {
                      sfx.playClick();
                      setReconMode("ping");
                    }}
                    className={`px-2 py-0.5 font-mono text-[10px] font-bold cursor-pointer ${
                      reconMode === "ping" ? "bg-[#4cc2a3] text-[#14241e]" : "bg-[#f4ecd8] text-[#5c4e3f]"
                    }`}
                  >
                    DOWSE
                  </button>
                  <button
                    onClick={() => {
                      sfx.playClick();
                      setReconMode("thermal");
                    }}
                    className={`px-2 py-0.5 font-mono text-[10px] font-bold cursor-pointer ${
                      reconMode === "thermal" ? "bg-[#d96b52] text-[#fff8f0]" : "bg-[#f4ecd8] text-[#5c4e3f]"
                    }`}
                  >
                    DANGER
                  </button>
                </div>
              </div>

              {!session || session.resolved ? (
                <p className="text-xs text-[#635445]">
                  Click <strong>RAID</strong> on the bottom bar to roll a fresh Sentinel patrol and
                  unlock 2 private FHE scout scans.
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
                        className={`py-1.5 px-2.5 rounded-lg border-2 font-mono text-xs font-bold flex items-center justify-between transition cursor-pointer disabled:opacity-45 ${
                          past
                            ? past.decryptedValue
                              ? "bg-[#c8f0e2] border-[#2b231d] text-[#174a39]"
                              : "bg-[#e5dcc8] border-[#2b231d]/40 text-[#7d6f5d]"
                            : "bg-white border-[#2b231d] hover:bg-[#e6f7f1]"
                        }`}
                      >
                        <span className="flex items-center gap-1">
                          <Radar className="w-3.5 h-3.5 text-[#3b9c80]" />
                          {quadrantLabel(q)}
                        </span>
                        {past && (
                          <span className="text-[9px]">{past.decryptedValue ? "HERE!" : "NO"}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid grid-cols-2 gap-1">
                    {[0, 1, 2, 3].map((r) => (
                      <button
                        key={r}
                        disabled={session.intelRemaining === 0 || busy}
                        onMouseEnter={() => onHoverLine({ isRow: true, index: r })}
                        onMouseLeave={() => onHoverLine(null)}
                        onClick={() => onRunThermalScan(true, r)}
                        className="py-1.5 rounded border-2 border-[#2b231d] bg-white hover:bg-[#fce5de] font-mono text-[10px] font-bold cursor-pointer disabled:opacity-45"
                      >
                        ROW {String.fromCharCode(65 + r)}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {[0, 1, 2, 3].map((c) => (
                      <button
                        key={c}
                        disabled={session.intelRemaining === 0 || busy}
                        onMouseEnter={() => onHoverLine({ isRow: false, index: c })}
                        onMouseLeave={() => onHoverLine(null)}
                        onClick={() => onRunThermalScan(false, c)}
                        className="py-1.5 rounded border-2 border-[#2b231d] bg-white hover:bg-[#fce5de] font-mono text-[10px] font-bold cursor-pointer disabled:opacity-45"
                      >
                        COL {c + 1}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {session && session.clues.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-[#2b231d]/15">
                  {session.clues.map((clue) => (
                    <span
                      key={clue.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#2b231d] bg-[#f4ecd8] font-mono text-[10px] font-bold"
                    >
                      {clue.type === "ping" ? (
                        <Radar className="w-3 h-3 text-[#3b9c80]" />
                      ) : (
                        <Flame className="w-3 h-3 text-[#d96b52]" />
                      )}
                      {clue.type === "ping"
                        ? `${quadrantLabel(clue.index)}: ${clue.decryptedValue ? "RELIC!" : "CLEAR"}`
                        : `${clue.type === "thermal-row" ? "R" : "C"}${clue.index + 1}: ${clue.decryptedValue}!`}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Cozy Gear / Specialist Picker */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-pixel text-[11px] font-bold">EQUIP GEAR</span>
                {selectedSector !== null && (
                  <span className="font-mono text-[10px] font-bold text-[#3b7d52]">
                    {sectorLabel(selectedSector)} · {BUILDING_NAMES[selectedSector]}
                  </span>
                )}
              </div>

              {SPECIALISTS.map((s) => {
                const equipped = selectedTool === s.tool;
                return (
                  <button
                    key={s.tool}
                    onClick={() => {
                      sfx.playClick();
                      onSelectTool(s.tool);
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border-2 transition cursor-pointer ${
                      equipped
                        ? "bg-[#d9ecd8] border-[#2b231d] shadow-[2px_2px_0_#2b231d]"
                        : "bg-[#fbf7eb] border-[#2b231d]/35 hover:border-[#2b231d]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-pixel text-xs font-bold">{s.codename}</span>
                      <span
                        className="px-1.5 py-0.5 rounded font-mono text-[9px] font-bold text-white border border-[#2b231d]"
                        style={{ backgroundColor: s.badgeColor }}
                      >
                        BEATS {s.counter}
                      </span>
                    </div>
                    <p className="text-xs text-[#594b3e] mt-0.5">{s.perk}</p>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* TAB 3: HIDE A SHRINE (ARCHITECT) */}
        {activeTab === "architect" && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-3">
                <label className="block font-mono text-[10px] font-bold text-[#5c4e3f] mb-1">
                  SHRINE NAME
                </label>
                <input
                  type="text"
                  value={architectDraft.codename}
                  onChange={(e) => onChangeDraft({ codename: e.target.value.toUpperCase() })}
                  maxLength={18}
                  className="w-full px-2.5 py-1.5 rounded-lg border-2 border-[#2b231d] bg-white font-mono text-xs font-bold"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-mono text-[10px] font-bold text-[#5c4e3f] mb-1">
                  STASH (cSYP)
                </label>
                <input
                  type="number"
                  min={50}
                  step={50}
                  value={architectDraft.bounty}
                  onChange={(e) =>
                    onChangeDraft({ bounty: Math.max(50, Number(e.target.value)) })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border-2 border-[#2b231d] bg-white font-mono text-xs font-bold"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] font-bold text-[#5c4e3f] mb-1">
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
                  className="w-full px-2.5 py-1.5 rounded-lg border-2 border-[#2b231d] bg-white font-mono text-xs font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-[1fr_144px] gap-2.5 items-start">
              <div className="space-y-1.5">
                {(
                  [
                    { id: "vault", label: "RELIC", pos: architectDraft.vaultPos },
                    { id: "decoy", label: "MIMIC", pos: architectDraft.decoyPos },
                    { id: "laser1", label: "TRAP 1", pos: architectDraft.laser1Pos },
                    { id: "laser2", label: "TRAP 2", pos: architectDraft.laser2Pos },
                  ] as { id: ArchitectBrush; label: string; pos: number | null }[]
                ).map((b) => (
                  <button
                    key={b.id}
                    onClick={() => {
                      sfx.playClick();
                      onChangeBrush(b.id);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg border-2 font-mono text-[11px] font-bold flex items-center justify-between cursor-pointer ${
                      architectBrush === b.id
                        ? "bg-[#2b231d] text-[#f5eedc] border-[#2b231d]"
                        : "bg-white text-[#2b231d] border-[#2b231d]/40"
                    }`}
                  >
                    <span>{b.label}</span>
                    <span>{b.pos !== null ? sectorLabel(b.pos) : "—"}</span>
                  </button>
                ))}
              </div>

              <div className="p-1.5 rounded-lg bg-[#e6d9bc] border-2 border-[#2b231d] grid grid-cols-4 gap-1">
                {Array.from({ length: 16 }, (_, pos) => {
                  let mark = sectorLabel(pos);
                  let cls = "bg-[#fbf7eb] text-[#6b5c4d]";
                  if (architectDraft.vaultPos === pos) {
                    mark = "R";
                    cls = "bg-[#4cc2a3] text-white font-bold";
                  } else if (architectDraft.decoyPos === pos) {
                    mark = "M";
                    cls = "bg-[#ebb44c] text-[#2b231d] font-bold";
                  } else if (architectDraft.laser1Pos === pos || architectDraft.laser2Pos === pos) {
                    mark = "T";
                    cls = "bg-[#d96b52] text-white font-bold";
                  }
                  return (
                    <button
                      key={pos}
                      onClick={() => onSelectSector(pos)}
                      className={`h-7 rounded border border-[#2b231d] font-mono text-[10px] cursor-pointer ${cls}`}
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
              className="indie-btn-primary w-full py-2.5 font-pixel text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {busy ? "ENCRYPTING..." : "SEAL & DEPLOY SHRINE"}
            </button>
          </div>
        )}

        {/* TAB 4: FHE CIPHER SCROLL */}
        {activeTab === "ledger" && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex rounded-md overflow-hidden border-2 border-[#2b231d]">
                {(["ALL", "PRIVATE", "ONCHAIN"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => {
                      sfx.playClick();
                      setLedgerFilter(f);
                    }}
                    className={`px-2 py-0.5 font-mono text-[10px] font-bold cursor-pointer ${
                      ledgerFilter === f ? "bg-[#2b231d] text-[#f5eedc]" : "bg-[#fbf7eb] text-[#5c4e3f]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[10px] font-bold text-[#4a7a56]">
                {cipherLogs.length} SEALED
              </span>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="p-3 rounded-lg bg-[#fbf7eb] border-2 border-[#2b231d]/30 font-mono text-xs text-[#635445]">
                No encrypted handles yet. Mint cSYP or raid a shrine!
              </div>
            ) : (
              <div className="rounded-lg border-2 border-[#2b231d] divide-y divide-[#2b231d]/20 bg-[#fbf7eb]">
                {filteredLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-2.5 py-2 flex items-center justify-between gap-2 font-mono text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[#2b231d] truncate">{entry.label}</span>
                        <span className="text-[9px] px-1 py-0.5 rounded bg-[#e6d9bc] text-[#4a3e31] shrink-0">
                          {entry.acl.startsWith("PRIVATE") ? "FHE.allow" : "ONCHAIN"}
                        </span>
                        {entry.txHash && (
                          <a
                            href={`https://sepolia.etherscan.io/tx/${entry.txHash}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[9px] px-1 py-0.5 rounded bg-[#d8eedf] text-[#1b573d] hover:underline shrink-0"
                          >
                            Tx ↗
                          </a>
                        )}
                      </div>
                      <div className="text-[10px] text-[#7a6b58] truncate">
                        {entry.handle.slice(0, 16)}…{entry.handle.slice(-8)}
                      </div>
                    </div>
                    <button
                      onClick={() => handleCopy(entry.id, entry.handle)}
                      aria-label="Copy handle"
                      className="p-1 text-[#5c4e3f] hover:text-[#2b231d] cursor-pointer shrink-0"
                    >
                      {copiedId === entry.id ? (
                        <Check className="w-3.5 h-3.5 text-[#4a9c6d]" />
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
