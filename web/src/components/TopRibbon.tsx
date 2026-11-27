import React from "react";
import { Eye, EyeOff, Coins, Wallet, Droplets, Radio, Volume2, VolumeX } from "lucide-react";
import { ActiveSession, AppMode, NetworkMode, VaultItem, BUILDING_NAMES, sectorLabel } from "../types/game";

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
    ? `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}`
    : null;

  // Concise diegetic objective text (top-left, frameless like Hollywood Animal)
  let objectiveTitle = vault ? `Target: ${vault.codename}` : "Select a Reserve Vault";
  let objectiveSub = "Stake cSYP to roll an encrypted Guard Patrol and begin infiltration.";

  if (mode === "architect") {
    objectiveTitle = "Architect Blueprint Mode";
    objectiveSub = "Click buildings across the compound to place encrypted Vault, Decoy & Lasers.";
  } else if (session && !session.resolved) {
    objectiveTitle = `${vault?.codename ?? "Vault"} · ${session.intelRemaining} Intel Remaining`;
    objectiveSub =
      selectedSector !== null
        ? `Locked onto ${BUILDING_NAMES[selectedSector]} (${sectorLabel(selectedSector)}). Ready to breach.`
        : "Run private Recon Scans or click any building on the map to target.";
  } else if (session?.resolved) {
    objectiveTitle =
      session.outcomeCode === 6 ? "Operation Complete — Vault Syphoned" : "Operation Concluded";
    objectiveSub = "Encrypted vault blueprint remains concealed onchain.";
  }

  return (
    <>
      {/* Top-Left Frameless Objective Tracker */}
      <div className="fixed top-5 left-6 z-20 pointer-events-none max-w-xs">
        <div className="flex items-center gap-2 text-[#e5c98a] font-display text-xs tracking-[0.22em] font-bold">
          <span className="w-2 h-2 rotate-45 bg-[#d6b672] inline-block" />
          SYPHON
        </div>
        <div className="mt-2.5 flex items-start gap-2">
          <span className="mt-1.5 w-2 h-2 rounded-full border border-[#d6b672] shrink-0" />
          <div>
            <p className="text-[13px] font-medium text-[#f2e6cf] leading-snug drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              {objectiveTitle}
            </p>
            <p className="text-[11px] text-[#b8a98e] leading-snug mt-0.5 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              {objectiveSub}
            </p>
          </div>
        </div>
      </div>

      {/* Top-Center Art-Deco Chamfered Ribbon */}
      <header className="fixed top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
        <div className="deco-ribbon pointer-events-auto flex items-center px-3 py-1.5 gap-3">
          {/* Vault / Mode Plate */}
          <div className="flex items-center gap-1.5 pr-3 border-r border-[#d6b672]/25">
            <button
              onClick={() => onToggleNetworkMode("simulation")}
              className={`px-2.5 py-1 text-[11px] font-mono tracking-wider transition cursor-pointer ${
                networkMode === "simulation"
                  ? "bg-[#d6b672] text-[#17130e] font-bold"
                  : "text-[#a99878] hover:text-[#efe4cf]"
              }`}
            >
              SIM
            </button>
            <button
              onClick={() => onToggleNetworkMode("sepolia")}
              className={`px-2.5 py-1 text-[11px] font-mono tracking-wider transition flex items-center gap-1.5 cursor-pointer ${
                networkMode === "sepolia"
                  ? "bg-[#59b57d] text-[#0e1711] font-bold"
                  : "text-[#a99878] hover:text-[#efe4cf]"
              }`}
            >
              <Radio className="w-3 h-3" />
              SEPOLIA
            </button>
          </div>

          {/* Center Engraved Codename */}
          <div className="px-2 text-center min-w-[140px]">
            <div className="font-display text-xs font-bold tracking-[0.18em] text-[#f3dfae]">
              {vault?.codename ?? "NO TARGET"}
            </div>
            <div className="font-mono text-[10px] text-[#a59474]">
              BUY-IN {vault?.entryFee ?? 0} cSYP · FHEVM
            </div>
          </div>

          {/* Confidential Treasury Counter */}
          <div className="flex items-center gap-2 pl-3 border-l border-[#d6b672]/25">
            <Coins className="w-3.5 h-3.5 text-[#d6b672]" />
            <span className="font-mono text-xs font-semibold text-[#f5e9d0]">
              {balanceHidden ? "••••••" : `${(balance ?? 0).toLocaleString()} cSYP`}
            </span>
            <button
              onClick={onToggleBalance}
              title={balanceHidden ? "Decrypt balance" : "Conceal balance"}
              className="text-[#a59474] hover:text-[#ebd299] transition cursor-pointer"
            >
              {balanceHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={onClaimFaucet}
              disabled={busy}
              title="Mint 1,000 testnet cSYP"
              className="ml-1 px-2 py-0.5 text-[10px] font-mono border border-[#d6b672]/45 text-[#ebd299] hover:bg-[#d6b672]/20 transition flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <Droplets className="w-3 h-3" />
              +1K
            </button>
          </div>
        </div>
      </header>

      {/* Top-Right Compact Audio + Wallet Plate */}
      <div className="fixed top-4 right-5 z-20 flex items-center gap-2">
        <button
          onClick={onToggleMute}
          title={muted ? "Unmute Heist SFX" : "Mute Heist SFX"}
          className="deco-ribbon p-2 text-[#d6b672] hover:bg-[#2a231b] transition cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#8c7d65]" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <button
          onClick={onConnectWallet}
          className="deco-ribbon px-3.5 py-2 flex items-center gap-2 text-xs font-mono text-[#ebd299] hover:bg-[#2a231b] transition cursor-pointer"
        >
          <Wallet className="w-3.5 h-3.5 text-[#d6b672]" />
          {shortAddr ?? (networkMode === "simulation" ? "OPERATIVE" : "CONNECT WALLET")}
        </button>
      </div>
    </>
  );
};
