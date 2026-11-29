import React from "react";
import { ScrollText, Sparkles, CheckCircle2, Circle, X, Compass } from "lucide-react";

export interface GuildQuest {
  id: string;
  title: string;
  subtitle: string;
  loreHint: string;
  completed: boolean;
}

export interface WorldLoreEntry {
  id: string;
  title: string;
  badge: string;
  body: string;
  footer: string;
}

export const WORLD_LORE_ENTRIES: Record<string, WorldLoreEntry> = {
  waystone: {
    id: "waystone",
    title: "The Cipher of Oakhaven",
    badge: "ANCIENT WAYSTONE · FHEVM LORE",
    body: "Long ago, the Architects of Oakhaven wove a homomorphic ward over these sixteen cottages. Neither the buried relic, the false mimic, nor the hidden ward traps are ever revealed in plaintext — every coordinate and cSYP bounty rests sealed inside encrypted euint8 and euint64 ciphertexts onchain.",
    footer: "Only a Rogue's private FHE.allow dowsing spell or a final homomorphic breach can pierce the veil.",
  },
  noticeBoard: {
    id: "noticeBoard",
    title: "Oakhaven Guild Board",
    badge: "ROGUE'S GUILD · BOUNTY NOTICES",
    body: "Every season, Syndicate Vaults manifest across the glade with randomized FHE.randEuint8(16) layouts and patrolling Mushroom Sentinels. Crack a vault to syphon 50% of its confidential cSYP stash, or fortify your own cottage as an Architect to claim the stakes of careless raiders.",
    footer: "Complete all 4 Guild Quests below to earn the rank of Grand Woodland Syphon.",
  },
  well: {
    id: "well",
    title: "The Wishing Well Plaza",
    badge: "VILLAGE CROSSROADS",
    body: "The cobbled plaza marks the heart of the four quadrants — Q0 Northwest, Q1 Northeast, Q2 Southwest, and Q3 Southeast. Experienced scouts cast a Signal Ping from here first to narrow the encrypted relic down to four cottages.",
    footer: "Tip: Use [2] SCOUT to cast Signal Ping (quadrant) or Thermal Scan (row/col traps).",
  },
  scarecrow: {
    id: "scarecrow",
    title: "Old Strawhat's Whisper",
    badge: "EAST HARVEST FIELDS",
    body: "\"I've watched many cloaked rogues sneak past my pumpkins at dusk. Bring a Ward Disarmer if a Thermal Scan glows crimson, or a Shadow Cloak if the Mushroom Sentinel is sniffing around your target cottage!\"",
    footer: "Choose your Breach Gear in the Scout panel before opening a building.",
  },
};

interface QuestLoreModalProps {
  openLoreId: string | null;
  quests: GuildQuest[];
  onClose: () => void;
  onFocusLandmark?: (landmarkId: string) => void;
}

export const QuestLoreModal: React.FC<QuestLoreModalProps> = ({
  openLoreId,
  quests,
  onClose,
  onFocusLandmark,
}) => {
  if (!openLoreId) return null;

  const entry = WORLD_LORE_ENTRIES[openLoreId] ?? WORLD_LORE_ENTRIES.noticeBoard;
  const completedCount = quests.filter((q) => q.completed).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#1c1612]/45 backdrop-blur-[2px]">
      <div className="relative w-full max-w-lg rounded-2xl bg-[#f6efe0] border-[3px] border-[#2b231d] shadow-[0_10px_0_#2b231d] p-5 text-[#2b231d] animate-in fade-in zoom-in-95 duration-150">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-lg bg-[#e9dec6] hover:bg-[#dfcfb0] border-2 border-[#2b231d] flex items-center justify-center transition-transform active:translate-y-0.5 cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider uppercase text-[#3b7a5e] mb-1">
          {openLoreId === "noticeBoard" ? (
            <ScrollText className="w-3.5 h-3.5" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>{entry.badge}</span>
        </div>
        <h2 className="font-display text-xl font-bold tracking-tight mb-2.5">{entry.title}</h2>

        {/* Storybook Lore Box */}
        <div className="rounded-xl bg-[#efe5ce] border-2 border-[#2b231d]/25 p-3.5 mb-4">
          <p className="text-[13.5px] leading-relaxed text-[#3a3028]">{entry.body}</p>
          <p className="mt-2.5 text-[11.5px] font-semibold text-[#5e5144] italic">{entry.footer}</p>
        </div>

        {/* Guild Quests Tracker */}
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#2b231d]">
            Guild Quests
          </span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#d8eedf] border border-[#2b231d] text-[#1f5e43]">
            {completedCount} / {quests.length} Completed
          </span>
        </div>

        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {quests.map((q) => (
            <div
              key={q.id}
              className={`flex items-start gap-2.5 p-2.5 rounded-xl border-2 transition-colors ${
                q.completed
                  ? "bg-[#e3f2e8] border-[#2b7a57]/50"
                  : "bg-[#faf5e9] border-[#2b231d]/20"
              }`}
            >
              {q.completed ? (
                <CheckCircle2 className="w-4 h-4 text-[#2b7a57] shrink-0 mt-0.5" />
              ) : (
                <Circle className="w-4 h-4 text-[#9a8b78] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <div
                  className={`text-[13px] font-bold ${
                    q.completed ? "line-through text-[#2b6b4e]" : "text-[#2b231d]"
                  }`}
                >
                  {q.title}
                </div>
                <div className="text-[11.5px] text-[#5c4f42] leading-snug">{q.subtitle}</div>
              </div>
              {q.id === "visit-waystone" && !q.completed && onFocusLandmark && (
                <button
                  onClick={() => {
                    onFocusLandmark("waystone");
                    onClose();
                  }}
                  className="shrink-0 px-2 py-1 rounded-lg bg-[#e8dcc0] hover:bg-[#dfd0ae] border border-[#2b231d] text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Compass className="w-3 h-3" />
                  Find
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
