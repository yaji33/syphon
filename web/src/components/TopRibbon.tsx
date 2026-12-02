import React from "react";
import { Eye, EyeOff, Coins, Wallet, Droplets, Radio, Volume2, VolumeX } from "lucide-react";
import {
  ActiveSession,
  AppMode,
  BUILDING_NAMES,
  NetworkMode,
  VaultItem,
  sectorLabel,
} from "../types/game";
import { assetUrl } from "../lib/assets";

interface TopRibbonProps {
  networkMode: NetworkMode;
  onToggleNetworkMode: (mode: NetworkMode) => void;
  walletAddress: string | null;
  onConnectWallet: () => void;
  balance: number | null;
  balanceHidden: boolean;
  onToggleBalance: () => void;
  onClaimFaucet: () => void;
  vault: VaultItem | null;
  session: ActiveSession | null;
  mode: AppMode;
  selectedSector: number | null;
  muted: boolean;
  onToggleMute: () => void;
  busy: boolean;
}

/** Hand-illustrated cozy indie rogue portrait */
function RoguePortrait() {
  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="w-12 h-12 shrink-0 rounded-lg border-2 border-[#2b231d] overflow-hidden bg-[#efe7d2] select-none"
    >
      <img
        src={assetUrl("rogue-portrait.jpg")}
        alt="Woodland Rogue"
        crossOrigin="anonymous"
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        className="w-full h-full object-cover pointer-events-none select-none"
      />
    </div>
  );
}

export const TopRibbon: React.FC<TopRibbonProps> = ({
  networkMode,
  onToggleNetworkMode,
  walletAddress,
  onConnectWallet,
  balance,
  balanceHidden,
  onToggleBalance,
  onClaimFaucet,
  vault,
  session,
  mode,
  selectedSector,
  muted,
  onToggleMute,
  busy,
}) => {
  const shortAddr = walletAddress
    ? `${walletAddress.slice(0, 5)}…${walletAddress.slice(-4)}`
    : null;

  const formatTitle = (s: string) =>
    s
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const vaultLabel = vault ? formatTitle(vault.codename) : "Woodland Glade";

  let objectiveText = vault
    ? `Stake ${vault.entryFee} cSYP to scout ${vaultLabel}.`
    : "Pick a hidden shrine to raid.";
  if (mode === "architect") {
    objectiveText = "Click glade tiles to hide Shrine, Mimic & Traps.";
  } else if (session && !session.resolved) {
    objectiveText =
      selectedSector !== null
        ? `Ready at ${BUILDING_NAMES[selectedSector]} (${sectorLabel(selectedSector)}).`
        : `Scout with ${session.intelRemaining} Intel or pick a tile.`;
  } else if (session?.resolved) {
    objectiveText =
      session.outcomeCode === 6 ? "Relic syphoned! Safe stays hidden." : "Raid ended. Blueprint sealed.";
  }

  const intelLeft = session && !session.resolved ? session.intelRemaining : 0;

  // Crystal-clear 3-step guided mission phase (eliminates UX confusion!)
  const activeStep =
    mode === "architect"
      ? 0
      : !session || session.resolved
      ? 1
      : selectedSector === null
      ? 2
      : 3;

  return (
    <>
      {/* TOP-CENTER: Guided 3-Step Raid Flow Bar */}
      {mode === "crew" && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-20 hidden lg:flex items-center gap-1.5 indie-card px-2.5 py-1.5">
          {[
            { num: 1, label: "Start Raid" },
            { num: 2, label: `Scout (${intelLeft}/2)` },
            { num: 3, label: "Pick & Open" },
          ].map((s, idx) => {
            const isCurrent = activeStep === s.num;
            const isDone = activeStep > s.num;
            return (
              <React.Fragment key={s.num}>
                <div
                  className={`px-2.5 py-1 rounded-md font-mono text-[10px] font-bold flex items-center gap-1.5 transition ${
                    isCurrent
                      ? "bg-[#67b87e] text-[#142419] border border-[#2b231d]"
                      : isDone
                      ? "bg-[#e6d9bc] text-[#4a7a56]"
                      : "text-[#8c7b66]"
                  }`}
                >
                  <span>{s.num}.</span>
                  <span>{s.label}</span>
                </div>
                {idx < 2 && <span className="text-[#8c7b66] font-mono text-xs">→</span>}
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* TOP-LEFT: Cozy Character / Pouch Card (width-matched to Quests + Realm bar below) */}
      <div className="fixed top-4 left-4 z-20 indie-card p-2.5 w-[328px] space-y-2">
        <div className="flex items-center gap-2.5">
          <RoguePortrait />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-1">
              <span className="font-pixel text-[15px] font-medium text-[#2b231d] truncate">Syphon</span>
              <button
                onClick={onConnectWallet}
                className="px-2 py-0.5 rounded-md border border-[#2b231d]/40 bg-[#e8dcc0] hover:bg-[#fffaf0] font-mono text-[10px] font-medium text-[#3d3126] flex items-center gap-1 cursor-pointer"
              >
                <Wallet className="w-2.5 h-2.5" />
                {shortAddr ?? (networkMode === "simulation" ? "Rogue" : "Connect")}
              </button>
            </div>

            {/* Confidential cSYP Pouch Bar */}
            <div className="mt-1 flex items-center justify-between text-[11px] font-mono font-semibold text-[#3d3126]">
              <span className="flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-[#c78a22]" />
                {balanceHidden
                  ? "••••"
                  : balance === null
                  ? "Syncing..."
                  : `${balance.toLocaleString()} cSYP`}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={onToggleBalance}
                  title={balanceHidden ? "Reveal balance" : "Hide balance"}
                  className="p-0.5 text-[#6b5a47] hover:text-[#2b231d] cursor-pointer"
                >
                  {balanceHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={onClaimFaucet}
                  disabled={busy}
                  title="Mint +1,000 testnet cSYP"
                  className="px-1.5 py-0.5 rounded-md border border-[#2b231d] bg-[#ebb44c] hover:brightness-105 text-[9.5px] font-mono font-bold text-[#2b2012] flex items-center gap-0.5 disabled:opacity-45 cursor-pointer"
                >
                  <Droplets className="w-2.5 h-2.5" />
                  +1K
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Intel Diamonds + Network Switch Row */}
        <div className="pt-1.5 border-t border-[#2b231d]/15 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10.5px] font-mono font-medium text-[#4a6b52]">
            <span>Intel</span>
            {[0, 1].map((i) => (
              <span
                key={i}
                className={`w-2.5 h-2.5 rotate-45 border border-[#2b231d] inline-block ${
                  i < intelLeft ? "bg-[#58d4b4]" : "bg-[#dcd0b6]"
                }`}
              />
            ))}
          </div>

          <div className="flex rounded-md overflow-hidden border border-[#2b231d]">
            <button
              onClick={() => onToggleNetworkMode("simulation")}
              disabled={busy}
              className={`px-2 py-0.5 font-mono text-[9.5px] font-medium cursor-pointer disabled:opacity-50 ${
                networkMode === "simulation" ? "bg-[#2b231d] text-[#f5eedc]" : "bg-[#f5eedc] text-[#5c4e40]"
              }`}
            >
              Sim
            </button>
            <button
              onClick={() => onToggleNetworkMode("sepolia")}
              disabled={busy}
              className={`px-2 py-0.5 font-mono text-[9.5px] font-medium flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                networkMode === "sepolia" ? "bg-[#4a9c6d] text-[#fffdf5]" : "bg-[#f5eedc] text-[#5c4e40]"
              }`}
            >
              <Radio className="w-2.5 h-2.5" />
              Sepolia
            </button>
          </div>
        </div>
      </div>

      {/* TOP-RIGHT: Unified Objective Card + 36x36 Mute Button */}
      <div className="fixed top-4 right-4 z-20 flex items-start gap-2">
        <div className="indie-card px-3.5 py-2.5 w-[248px] min-h-[80px] flex flex-col justify-center">
          <div className="flex items-center justify-between gap-2">
            <span className="font-pixel text-[14px] font-medium text-[#2b231d] truncate">
              {vaultLabel}
            </span>
            <span
              className={`font-mono text-[9.5px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                networkMode === "sepolia"
                  ? "bg-[#d8eedf] text-[#1b573d]"
                  : "bg-[#f2dfb0] text-[#6b4d12]"
              }`}
            >
              {networkMode === "sepolia" ? "Sepolia FHEVM" : "Simulated"}
            </span>
          </div>
          <p className="font-body text-[12px] text-[#594b3e] mt-1 leading-snug">{objectiveText}</p>
        </div>

        <button
          onClick={onToggleMute}
          title={muted ? "Unmute Sound [M]" : "Mute Sound [M]"}
          className="indie-card w-9 h-9 flex items-center justify-center hover:bg-[#efe4ca] transition-transform active:translate-y-0.5 cursor-pointer shrink-0"
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#8c7a66]" /> : <Volume2 className="w-4 h-4 text-[#2b231d]" />}
        </button>
      </div>
    </>
  );
};
