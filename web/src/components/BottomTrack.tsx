import React from "react";
import { Map, Radar, Users, Hammer, ScrollText, Play, Zap, Compass, Loader2 } from "lucide-react";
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
    { id: "vaults", keyHint: "1", label: "Shrines", icon: <Map className="w-4 h-4" /> },
    {
      id: "ops",
      keyHint: "2",
      label: "Scout",
      icon: session && !session.resolved ? <Radar className="w-4 h-4" /> : <Users className="w-4 h-4" />,
      badge: session && !session.resolved ? `${session.intelRemaining}` : undefined,
    },
    { id: "architect", keyHint: "3", label: "Build", icon: <Hammer className="w-4 h-4" /> },
    {
      id: "ledger",
      keyHint: "4",
      label: "Scroll",
      icon: <ScrollText className="w-4 h-4" />,
      badge: logCount > 0 ? `${logCount}` : undefined,
    },
  ];

  return (
    <footer className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 max-w-[96vw]">
      {/* Unified Cozy Action Dock */}
      <div className="indie-card p-1.5 flex items-center gap-1.5">
        {buttons.map((btn) => {
          const isOpen = activeTab === btn.id;
          return (
            <button
              key={btn.id}
              onClick={() => {
                sfx.playClick();
                onSelectTab(isOpen ? null : btn.id);
              }}
              className={`relative h-9 px-3 rounded-[7px] border-2 flex items-center gap-1.5 transition cursor-pointer ${
                isOpen
                  ? "bg-[#2b231d] text-[#f5eedc] border-[#2b231d]"
                  : "bg-[#fbf7eb] text-[#2b231d] border-[#2b231d]/30 hover:border-[#2b231d] hover:bg-white"
              }`}
            >
              {btn.icon}
              <span className="font-pixel text-[12px] font-medium">{btn.label}</span>
              <span className="hidden sm:inline font-mono text-[9.5px] opacity-60">[{btn.keyHint}]</span>
              {btn.badge && (
                <span className="px-1.5 py-0.5 rounded bg-[#5c9e6c] text-[#fffdf5] font-mono text-[9px] leading-none">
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
          className="h-9 w-9 rounded-[7px] border-2 border-[#2b231d]/30 bg-[#fbf7eb] hover:border-[#2b231d] text-[#2b231d] flex items-center justify-center transition cursor-pointer"
        >
          <Compass className="w-4 h-4" />
        </button>
      </div>

      {mode === "crew" && (!session || session.resolved) && vault && (
        <button
          onClick={onStartHeist}
          disabled={busy}
          className={`h-[52px] px-5 rounded-[10px] font-pixel text-[13px] font-medium flex items-center gap-2 whitespace-nowrap ${
            busy
              ? "bg-[#2b231d] text-[#f5eedc] border-[2.5px] border-[#2b231d] shadow-[0_4px_0_#1a1410] cursor-wait"
              : "indie-btn-amber cursor-pointer"
          }`}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin text-[#ffd866]" /> : <Play className="w-4 h-4 fill-current" />}
          {busy ? "Starting Raid..." : `Raid · ${vault.entryFee} cSYP`}
        </button>
      )}

      {mode === "crew" && session && !session.resolved && (
        <button
          onClick={onExecuteBreach}
          disabled={selectedSector === null || busy}
          className={`h-[52px] px-5 rounded-[10px] font-pixel text-[13px] font-medium flex items-center gap-2 whitespace-nowrap ${
            busy
              ? "bg-[#2b231d] text-[#f5eedc] border-[2.5px] border-[#2b231d] shadow-[0_4px_0_#1a1410] cursor-wait"
              : selectedSector !== null
              ? "indie-btn-primary cursor-pointer"
              : "indie-btn opacity-65 cursor-not-allowed"
          }`}
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin text-[#72f2c2]" /> : <Zap className="w-4 h-4" />}
          {busy
            ? "Resolving FHE..."
            : selectedSector !== null
            ? `Open ${BUILDING_NAMES[selectedSector]} (${sectorLabel(selectedSector)}) · ${TOOL_META[selectedTool].short}`
            : "Pick a Glade Tile"}
        </button>
      )}
    </footer>
  );
};
