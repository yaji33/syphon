import React, { useState } from "react";
import { Monitor, Check, Copy } from "lucide-react";

export const MobileGate: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable on insecure contexts
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-[#2e4527] select-none">
      <div
        className="absolute inset-0 pointer-events-none opacity-35"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 35%, #6da352 0%, #2e4527 65%, #1d2b18 100%)",
        }}
      />

      <div className="relative indie-card w-full max-w-[360px] p-6 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-[10px] bg-[#efe4ca] border-2 border-[#2b231d] shadow-[2px_3px_0_#2b231d] flex items-center justify-center">
          <Monitor className="w-6 h-6 text-[#2b231d]" />
        </div>

        <div className="space-y-1">
          <h1 className="font-pixel text-[24px] font-medium text-[#2b231d] leading-tight">
            Syphon
          </h1>
          <p className="font-pixel text-[13.5px] font-medium text-[#2b7a57]">
            Best Played on Desktop
          </p>
        </div>

        <p className="font-body text-[13px] text-[#594b3e] leading-relaxed">
          Syphon is designed for keyboard movement, scroll zoom, and wide woodland maps. Open this
          link on a desktop or laptop browser for the full experience.
        </p>

        <button
          onClick={handleCopy}
          className="indie-btn-primary w-full h-10 rounded-[10px] font-pixel text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4" />
              Link Copied
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              Copy Link for Desktop
            </>
          )}
        </button>

        <p className="text-[11px] font-body font-semibold text-[#7a3a2a] leading-snug">
          This project is not audited, endorsed or operated by Zama. Use at your own risk.
        </p>
      </div>
    </div>
  );
};
