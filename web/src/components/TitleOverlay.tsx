import React from "react";
import { Play, Radio, Sparkles } from "lucide-react";
import { NetworkMode } from "../types/game";

interface TitleOverlayProps {
  onEnter: (networkMode: NetworkMode) => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ onEnter }) => {
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-between py-10 px-6 bg-gradient-to-b from-[#17241c]/55 via-transparent to-[#17241c]/75">
      {/* Top Badge */}
      <div className="indie-card px-4 py-1.5 font-mono text-[11px] font-bold tracking-wider text-[#4a6b52] flex items-center gap-2">
        <Sparkles className="w-3.5 h-3.5 text-[#5c9e6c]" />
        ZAMA FHEVM · ERC-7984 CONFIDENTIAL TACTICS
      </div>

      {/* Center Storybook Parchment Title Card */}
      <div className="indie-card p-8 max-w-md w-full text-center space-y-5">
        <div className="space-y-2">
          <h1 className="font-pixel text-4xl sm:text-5xl font-bold tracking-wider text-[#2b231d]">
            SYPHON
          </h1>
          <div className="h-[2px] w-28 mx-auto bg-[#2b231d]/25" />
          <p className="text-sm text-[#57493d] leading-relaxed">
            Scout hidden woodland shrines, decrypt private FHE clues, and syphon encrypted cSYP
            relics without waking the sentinel.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          <button
            onClick={() => onEnter("simulation")}
            className="indie-btn-primary w-full sm:w-auto px-6 py-3 font-pixel text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            PLAY GLADE
          </button>

          <button
            onClick={() => onEnter("sepolia")}
            className="indie-btn w-full sm:w-auto px-5 py-3 font-pixel text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Radio className="w-4 h-4 text-[#4a9c6d]" />
            SEPOLIA LIVE
          </button>
        </div>
      </div>

      {/* Bottom Keybind Strip */}
      <div className="indie-card-dark px-4 py-1.5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 font-mono text-[10px] text-[#e5d9be]">
        <span>[DRAG] ORBIT</span>
        <span>[1–4] MENUS</span>
        <span>[SPACE] ACTION</span>
        <span>[R] RESET CAM</span>
        <span>[M] SOUND</span>
      </div>
    </div>
  );
};
