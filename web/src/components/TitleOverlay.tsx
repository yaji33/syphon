import React from "react";
import { Play } from "lucide-react";
import { NetworkMode } from "../types/game";

interface TitleOverlayProps {
  onEnter: (networkMode: NetworkMode) => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ onEnter }) => {
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center px-6 bg-[radial-gradient(ellipse_at_center,rgba(15,24,18,0.22)_0%,rgba(15,24,18,0.78)_100%)] backdrop-blur-[1.5px]">
      <div className="w-full max-w-sm drop-shadow-[0_8px_0_rgba(15,24,18,0.75)] transition-[opacity,translate] duration-420 ease-[steps(6,end)] starting:opacity-0 starting:-translate-y-5 motion-reduce:transition-none">
        <div className="pixel-frame bg-(--ink) p-0.75">
          <div className="pixel-frame relative bg-(--parchment)">

            <span aria-hidden="true" className="pointer-events-none absolute top-2 left-2 z-10 h-1.5 w-1.5 bg-(--amber) shadow-[1px_1px_0_rgba(15,24,18,0.6)]" />
            <span aria-hidden="true" className="pointer-events-none absolute top-2 right-2 z-10 h-1.5 w-1.5 bg-(--amber) shadow-[1px_1px_0_rgba(15,24,18,0.6)]" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-2 left-2 z-10 h-1.5 w-1.5 bg-(--ink)/35" />
            <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-2 z-10 h-1.5 w-1.5 bg-(--ink)/35" />

            <div className="pixel-crest-bg relative px-6 pt-6 pb-5 text-center border-b-[3px] border-(--ink)shadow-[inset_0_0_0_2px_#2b4032]">

              <span aria-hidden="true" className="pointer-events-none absolute top-7 left-14 h-0.75 w-0.75 bg-(--amber)/65" />
              <span aria-hidden="true" className="pointer-events-none absolute top-14 left-10 h-0.75 w-0.75 bg-[#8fcf9f]/45" />
              <span aria-hidden="true" className="pointer-events-none absolute top-8 right-12 h-0.75 w-0.75 bg-(--amber)/55" />
              <span aria-hidden="true" className="pointer-events-none absolute top-16 right-16 h-0.75 w-0.75 bg-[#8fcf9f]/40" />

              <img
                src="/syphon-fox.png"
                alt="Syphon logo"
                width={112}
                height={112}
                draggable={false}
                className="relative mx-auto -mt-1 [image-rendering:pixelated] drop-shadow-[0_4px_0_rgba(10,16,12,0.75)]"
              />

              <h1 className="mt-1 font-pixel text-5xl font-medium tracking-wide text-(--parchment) [text-shadow:0_3px_0_#0f1812,3px_3px_0_var(--amber)]">
                Syphon
              </h1>

              <div
                aria-hidden="true"
                className="absolute -bottom-1.75 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-(--ink) px-2 py-0.5"
              >
                <span className="h-1.5 w-1.5 bg-(--moss)" />
                <span className="h-1.5 w-1.5 bg-(--amber)" />
                <span className="h-1.5 w-1.5 bg-(--moss)" />
              </div>
            </div>

            <div className="px-7 pt-6 pb-6 text-center space-y-5 bg-[radial-gradient(rgba(43,35,29,0.06)_1px,transparent_1.2px)] bg-size-[6px_6px]">
              <p className="text-sm text-[#57493d] leading-relaxed">
                Scout hidden woodland shrines, decrypt private clues, and claim sealed cSYP
                relics without waking the sentinel.
              </p>

              <div className="flex flex-col items-center gap-3">
                <button
                  onClick={() => onEnter("sepolia")}
                  className="indie-btn-primary w-full py-2.5 font-pixel text-base font-medium tracking-wide flex items-center justify-center gap-2 cursor-pointer active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ink)"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play on Sepolia
                </button>
                <button
                  onClick={() => onEnter("simulation")}
                  className="text-xs font-body font-semibold text-[#6b5a47] hover:text-(--ink) underline underline-offset-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ink)"
                >
                  Practice offline (simulated)
                </button>
              </div>

              <p className="pt-3 border-t-2 border-dotted border-(--ink)/20 text-[11px] font-body font-semibold text-[#7a3a2a] leading-snug">
                This project is not audited, endorsed or operated by Zama. Use at your own risk.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};