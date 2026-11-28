import React from "react";
import { Play, Radio, Shield } from "lucide-react";
import { NetworkMode } from "../types/game";

interface TitleOverlayProps {
  onEnter: (networkMode: NetworkMode) => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ onEnter }) => {
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-between py-12 px-6 bg-gradient-to-b from-[#110f0d]/70 via-[#110f0d]/35 to-[#110f0d]/85 backdrop-blur-[2px]">
      {/* Top Protocol Seal */}
      <div className="flex items-center gap-3 font-mono text-[11px] tracking-[0.26em] text-[#d6b672]/85">
        <span className="h-[1px] w-10 bg-[#d6b672]/45" />
        <span>ZAMA FHEVM · ERC-7984 CONFIDENTIAL GAMING</span>
        <span className="h-[1px] w-10 bg-[#d6b672]/45" />
      </div>

      {/* Center Art-Deco Title Medallion */}
      <div className="text-center max-w-xl space-y-6">
        <div className="inline-flex items-center justify-center w-14 h-14 border border-[#d6b672]/60 bg-[#17130f]/90 rotate-45 shadow-[0_12px_36px_rgba(0,0,0,0.75)]">
          <Shield className="w-6 h-6 text-[#ebd299] -rotate-45" />
        </div>

        <div className="space-y-2.5">
          <h1 className="font-display text-6xl sm:text-7xl font-extrabold tracking-[0.26em] text-[#f5e7ca] drop-shadow-[0_6px_28px_rgba(0,0,0,0.9)] pl-[0.26em]">
            SYPHON
          </h1>
          <div className="flex items-center justify-center gap-3">
            <span className="h-[1px] w-16 bg-gradient-to-r from-transparent to-[#d6b672]" />
            <span className="w-2 h-2 rotate-45 bg-[#d6b672]" />
            <span className="h-[1px] w-16 bg-gradient-to-l from-transparent to-[#d6b672]" />
          </div>
          <p className="text-sm sm:text-base text-[#d9ccb3] leading-relaxed max-w-md mx-auto pt-1 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
            Infiltrate encrypted reserve vaults. Decrypt private recon intel. Syphon confidential
            stakes without ever exposing the blueprint.
          </p>
        </div>

        {/* Entry Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            onClick={() => onEnter("simulation")}
            className="deco-header px-8 py-3.5 font-display text-xs font-extrabold tracking-[0.22em] flex items-center gap-2.5 shadow-[0_14px_40px_rgba(0,0,0,0.75)] hover:brightness-110 transition cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            ENTER RESERVE
          </button>

          <button
            onClick={() => onEnter("sepolia")}
            className="deco-ribbon px-6 py-3.5 font-display text-xs font-bold tracking-[0.18em] text-[#ebd299] hover:bg-[#272018] transition flex items-center gap-2 cursor-pointer"
          >
            <Radio className="w-4 h-4 text-[#59b57d]" />
            SEPOLIA LIVE
          </button>
        </div>
      </div>

      {/* Bottom Controls Legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-mono text-[10px] tracking-[0.16em] text-[#a99878]">
        <span>[DRAG] ORBIT</span>
        <span>[SCROLL] ZOOM</span>
        <span>[1–4] DOSSIERS</span>
        <span>[SPACE] ACTION</span>
        <span>[R] RESET CAMERA</span>
        <span>[M] AUDIO</span>
      </div>
    </div>
  );
};
