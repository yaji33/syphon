import React from "react";
import { Building2, Radar, Users, Shield, Terminal, Play, Zap, Compass } from "lucide-react";
import {
  ActiveSession,
  AppMode,
  BUILDING_NAMES,
  BreachTool,
  TOOL_META,
  VaultItem,
  sectorLabel,
} from "../types/game";
import { sfx } from "../lib/sfx";

export type DossierTab = "vaults" | "ops" | "architect" | "ledger" | null;

interface BottomTrackProps {
  activeTab: DossierTab;
  onSelectTab: (tab: DossierTab) => void;
  onResetCamera: () => void;
  mode: AppMode;
  vault: VaultItem | null;
  session: ActiveSession | null;
  selectedSector: number | null;
  selectedTool: BreachTool;
  onStartHeist: () => void;
  onExecuteBreach: () => void;
  busy: boolean;
  logCount: number;
}

export const BottomTrack: React.FC<BottomTrackProps> = ({
  activeTab,
  onSelectTab,
  onResetCamera,
  mode,
  vault,
  session,
  selectedSector,
  selectedTool,
  onStartHeist,
  onExecuteBreach,
  busy,
  logCount,
}) => {
  const buttons: {
    id: Exclude<DossierTab, null>;
    keyHint: string;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }[] = [
    { id: "vaults", keyHint: "1", label: "VAULTS", icon: <Building2 className="w-4 h-4" /> },
    {
      id: "ops",
      keyHint: "2",
      label: "RECON & CREW",
      icon: session && !session.resolved ? <Radar className="w-4 h-4" /> : <Users className="w-4 h-4" />,
      badge: session && !session.resolved ? `${session.intelRemaining}` : undefined,
    },
    { id: "architect", keyHint: "3", label: "ARCHITECT", icon: <Shield className="w-4 h-4" /> },
    {
      id: "ledger",
      keyHint: "4",
      label: "FHE LEDGER",
      icon: <Terminal className="w-4 h-4" />,
      badge: logCount > 0 ? `${logCount}` : undefined,
    },
  ];

  return (
    <footer className="fixed bottom-4 left-5 right-5 z-20 flex items-center justify-between gap-4 pointer-events-none">
      {/* Left Medallion Dock + Camera Reset */}
      <div className="pointer-events-auto flex items-center gap-2">
        {buttons.map((btn) => {
          const isOpen = activeTab === btn.id;
          return (
            <button
              key={btn.id}
              onClick={() => {
                sfx.playClick();
                onSelectTab(isOpen ? null : btn.id);
              }}
              className={`relative group flex items-center gap-2 px-3 py-2.5 border transition cursor-pointer ${
                isOpen
                  ? "bg-[#d6b672] text-[#17130e] border-[#f4dfb0] font-bold shadow-[0_0_24px_rgba(214,182,114,0.35)]"
                  : "bg-[#1b1713]/92 text-[#dfd1b6] border-[#d6b672]/40 hover:border-[#ebd299] hover:bg-[#251f19]"
              }`}
            >
              <span
                className={`font-mono text-[9px] px-1 py-0.2 border leading-tight ${
                  isOpen
                    ? "border-[#17130e]/35 text-[#17130e]"
                    : "border-[#d6b672]/25 text-[#8f8066]"
                }`}
              >
                {btn.keyHint}
              </span>
              {btn.icon}
              <span className="font-display text-[11px] tracking-[0.14em] font-bold">
                {btn.label}
              </span>
              {btn.badge && (
                <span
                  className={`ml-0.5 px-1.5 py-0.5 text-[10px] font-mono leading-none ${
                    isOpen
                      ? "bg-[#17130e] text-[#ebd299]"
                      : "bg-[#59b57d]/25 text-[#85e0a8] border border-[#59b57d]/45"
                  }`}
                >
                  {btn.badge}
                </span>
              )}
            </button>
          );
        })}

        <button
          onClick={() => {
            sfx.playClick();
            onResetCamera();
          }}
          title="Reset Camera [R]"
          className="px-2.5 py-2.5 border bg-[#1b1713]/92 text-[#b8a98e] border-[#d6b672]/35 hover:border-[#ebd299] hover:text-[#f3e4c6] transition flex items-center gap-1.5 cursor-pointer"
        >
          <Compass className="w-4 h-4" />
          <span className="font-mono text-[10px] hidden sm:inline">R</span>
        </button>
      </div>

      {/* Decorative Brass Horizontal Rule connecting dock to primary CTA */}
      <div className="hidden lg:block flex-1 h-[1px] bg-gradient-to-r from-[#d6b672]/40 via-[#d6b672]/15 to-[#d6b672]/40" />

      {/* Right Primary Mission Action Trigger */}
      <div className="pointer-events-auto flex items-center gap-3">
        {mode === "crew" && (!session || session.resolved) && vault && (
          <button
            onClick={onStartHeist}
            disabled={busy}
            className="deco-header px-6 py-2.5 font-display text-xs font-bold tracking-[0.18em] flex items-center gap-2 shadow-[0_8px_28px_rgba(0,0,0,0.65)] hover:brightness-110 transition disabled:opacity-45 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            {busy ? "INITIALIZING..." : `START HEIST · ${vault.entryFee} cSYP`}
          </button>
        )}

        {mode === "crew" && session && !session.resolved && (
          <button
            onClick={onExecuteBreach}
            disabled={selectedSector === null || busy}
            className={`px-6 py-2.5 font-display text-xs font-bold tracking-[0.16em] flex items-center gap-2 border transition cursor-pointer disabled:opacity-40 ${
              selectedSector !== null
                ? "bg-[#59b57d] text-[#0c1610] border-[#96e3b3] shadow-[0_8px_28px_rgba(89,181,125,0.35)] hover:brightness-110"
                : "bg-[#1b1713]/92 text-[#a8987b] border-[#d6b672]/35"
            }`}
          >
            <Zap className="w-4 h-4" />
            {busy
              ? "RESOLVING IN FHE..."
              : selectedSector !== null
              ? `BREACH ${BUILDING_NAMES[selectedSector].toUpperCase()} (${sectorLabel(selectedSector)}) · ${TOOL_META[selectedTool].short}`
              : "CLICK ANY BUILDING TO BREACH"}
          </button>
        )}
      </div>
    </footer>
  );
};
