import React from "react";
import { Play } from "lucide-react";
import { NetworkMode } from "../types/game";

interface TitleOverlayProps {
  onEnter: (networkMode: NetworkMode) => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ onEnter }) => {
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center px-6 bg-gradient-to-b from-[#17241c]/45 via-transparent to-[#17241c]/65">
      <div className="indie-card p-8 max-w-sm w-full text-center space-y-5">
        <div className="space-y-2.5">
          <h1 className="font-pixel text-5xl font-medium tracking-wide text-[#2b231d]">
            Syphon
          </h1>
          <div className="h-[2px] w-20 mx-auto bg-[#2b231d]/20" />
          <p className="text-sm text-[#57493d] leading-relaxed">
            Scout hidden woodland shrines, decrypt private clues, and claim sealed cSYP relics
            without waking the sentinel.
          </p>
        </div>

        <div className="pt-1 flex flex-col items-center gap-2.5">
          <button
            onClick={() => onEnter("sepolia")}
            className="indie-btn-primary w-full py-2.5 font-pixel text-base font-medium tracking-wide flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Play on Sepolia
          </button>
          <button
            onClick={() => onEnter("simulation")}
            className="text-xs font-body font-semibold text-[#6b5a47] hover:text-[#2b231d] underline underline-offset-4 cursor-pointer"
          >
            Practice Offline (Simulated)
          </button>
        </div>

        <p className="pt-3 border-t border-[#2b231d]/15 text-[11px] font-body font-semibold text-[#7a3a2a] leading-snug">
          This project is not audited, endorsed or operated by Zama. Use at your own risk.
        </p>
      </div>
    </div>
  );
};
