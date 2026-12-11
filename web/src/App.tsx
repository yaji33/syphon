import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
  ScrollText,
  ChevronLeft,
  ChevronRight,
  Map as MapIcon,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  VillageTilemapEngine,
  WorldHudSettings,
  getBiomeForVault,
} from "./components/VillageTilemapEngine";
import { TopRibbon } from "./components/TopRibbon";
import { BottomTrack, DossierTab } from "./components/BottomTrack";
import { DossierPanel } from "./components/DossierPanel";
import { TitleOverlay } from "./components/TitleOverlay";
import { GuildQuest, QuestLoreModal } from "./components/QuestLoreModal";
import { MobileGate } from "./components/MobileGate";
import {
  ActiveSession,
  AppMode,
  ArchitectBrush,
  ArchitectDraft,
  BreachTool,
  CipherLogEntry,
  NetworkMode,
  OUTCOME_META,
  OutcomeCode,
  VaultItem,
  sectorLabel,
} from "./types/game";
import {
  createInitialSimVaults,
  fakeHandle,
  simDeactivateVault,
  simExecuteBreach,
  simRunSignalPing,
  simRunThermalScan,
  simTopUpVault,
} from "./lib/simulator";
import deployments from "./contracts/deployments.json";
import {
  encryptBreachInputs,
  encryptTopUp,
  encryptVaultInputs,
  publicDecryptHandles,
  userDecryptHandle,
  userDecryptHandles,
} from "./lib/fhe";
import {
  chainErrorMessage,
  connectSepolia,
  decryptCreditBalance,
  ensureVaultOperator,
  loadLiveVaults,
} from "./lib/chain";
import { sfx } from "./lib/sfx";

const DECIMALS = 1_000_000n;
const SIM_ARCHITECT_ADDR = "0xYOU...ARCHITECT";

export default function App() {
  const [entered, setEntered] = useState(false);
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const [breachingSector, setBreachingSector] = useState<number | null>(null);
  const [networkMode, setNetworkMode] = useState<NetworkMode>("simulation");
  const [activeTab, setActiveTab] = useState<DossierTab>(null);

  // Derived mode: opening Architect dossier puts the 3D compound into Architect placement mode
  const mode: AppMode = activeTab === "architect" ? "architect" : "crew";

  // Wallet & Confidential Balance
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [balance, setBalance] = useState<number | null>(1000);
  const [balanceHidden, setBalanceHidden] = useState(false);

  // Vaults & Sessions
  const [vaults, setVaults] = useState<VaultItem[]>(() => createInitialSimVaults());
  const [selectedVaultId, setSelectedVaultId] = useState<number>(1);
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [selectedSector, setSelectedSector] = useState<number | null>(null);
  const [selectedTool, setSelectedTool] = useState<BreachTool>(1);

  // 3D Interactive Hover & Effects
  const [hoverQuadrant, setHoverQuadrant] = useState<number | null>(null);
  const [hoverLine, setHoverLine] = useState<{ isRow: boolean; index: number } | null>(null);
  const [scanPulse, setScanPulse] = useState<{ id: number; color: string } | null>(null);
  const [breachFlash, setBreachFlash] = useState<{
    sector: number;
    color: string;
    id: number;
  } | null>(null);

  // Architect State
  const [architectBrush, setArchitectBrush] = useState<ArchitectBrush>("vault");
  const [architectDraft, setArchitectDraft] = useState<ArchitectDraft>({
    codename: "SPECTRE-04",
    tier: 2,
    entryFee: 50,
    bounty: 400,
    vaultPos: null,
    decoyPos: null,
    laser1Pos: null,
    laser2Pos: null,
  });

  const [cipherLogs, setCipherLogs] = useState<CipherLogEntry[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [busy, setBusy] = useState(false);

  // Interactive Woodland Lore & Guild Quests State
  const [openLoreId, setOpenLoreId] = useState<string | null>(null);
  const [scoutedAnyClue, setScoutedAnyClue] = useState(false);
  const [hideSepoliaGuide, setHideSepoliaGuide] = useState(false);
  const [verifyingFairness, setVerifyingFairness] = useState(false);
  const [fairnessReveal, setFairnessReveal] = useState<{
    guard: number;
    vault?: number;
    decoy?: number;
    laser1?: number;
    laser2?: number;
    matches: boolean | null;
    note?: string;
    simulated: boolean;
  } | null>(null);
  const requestEpochRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);
  const simSnapshotRef = useRef<{
    vaults: VaultItem[];
    balance: number;
    selectedVaultId: number;
  } | null>(null);
  const [focusLandmarkRequest, setFocusLandmarkRequest] = useState<{ id: string; nonce: number } | null>(null);
  const [visitedWaystone, setVisitedWaystone] = useState(false);
  const [crackedAnyVault, setCrackedAnyVault] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hudSettings, setHudSettings] = useState<WorldHudSettings>({
    showMinimap: true,
    showControlsHint: true,
    showQuestsBar: true,
    showWindAndWeather: true,
    minimalMode: false,
  });

  useEffect(() => {
    if (session?.outcomeCode === 6) setCrackedAnyVault(true);
  }, [session?.outcomeCode]);

  // Prevent right-click "Save image as...", drag-exporting, and Ctrl+S page/canvas saves
  useEffect(() => {
    const isEditable = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
    };
    const onContextMenu = (e: MouseEvent) => {
      if (!isEditable(e.target)) e.preventDefault();
    };
    const onDragStart = (e: DragEvent) => {
      if (!isEditable(e.target)) e.preventDefault();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
      }
    };
    window.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("dragstart", onDragStart);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("dragstart", onDragStart);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const guildQuests: GuildQuest[] = useMemo(
    () => [
      {
        id: "visit-waystone",
        title: "Read the Ancient Waystone",
        subtitle: "Walk north of the village (WASD) or click the glowing emerald Waystone to uncover Oakhaven's FHEVM lore.",
        loreHint: "North Sanctuary",
        completed: visitedWaystone,
      },
      {
        id: "dowsing-scout",
        title: "Dowse the Encrypted Glade",
        subtitle: "Start a raid and cast a Signal Ping or Thermal Scan (private FHE.allow decryption).",
        loreHint: "Scout [2]",
        completed: scoutedAnyClue || Boolean(session && session.clues.length > 0),
      },
      {
        id: "crack-vault",
        title: "Shadow Syphon",
        subtitle: "Open the right cottage and syphon 50% of an encrypted cSYP relic stash.",
        loreHint: "Pick & Open",
        completed: crackedAnyVault,
      },
      {
        id: "build-shrine",
        title: "Master Architect",
        subtitle: "Hide your own encrypted Shrine in Build [3] with a Relic, Mimic, and 2 Ward Traps.",
        loreHint: "Build [3]",
        completed: vaults.some((v) => !v.isSyndicate),
      },
    ],
    [visitedWaystone, scoutedAnyClue, session, crackedAnyVault, vaults]
  );

  const handleInteractLandmark = useCallback((landmarkId: string) => {
    sfx.playClick();
    if (landmarkId === "waystone") setVisitedWaystone(true);
    setOpenLoreId(landmarkId);
  }, []);

  const handleTravelRealm = useCallback(
    (direction: "prev" | "next") => {
      const activeVaults = vaults.filter((v) => v.active);
      if (activeVaults.length <= 1) return;
      if (session && !session.resolved) {
        if (!window.confirm("Abandon your active raid and switch shrines?")) return;
      }
      const curIdx = Math.max(0, activeVaults.findIndex((v) => v.id === selectedVaultId));
      const nextIdx =
        direction === "next"
          ? (curIdx + 1) % activeVaults.length
          : (curIdx - 1 + activeVaults.length) % activeVaults.length;
      const target = activeVaults[nextIdx];
      sfx.playClick();
      setSelectedVaultId(target.id);
      setSession(null);
      setFairnessReveal(null);
      setSelectedSector(null);
      setCameraResetNonce((n) => n + 1);
    },
    [vaults, selectedVaultId, session]
  );

  const selectedVault = useMemo(
    () => vaults.find((v) => v.id === selectedVaultId) ?? vaults[0] ?? null,
    [vaults, selectedVaultId]
  );

  useEffect(() => {
    if (session && session.clues.length > 0) {
      setScoutedAnyClue(true);
    }
  }, [session]);

  const pushToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4200);
  }, []);

  useEffect(
    () => () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    },
    []
  );

  const pushCipherLog = useCallback(
    (label: string, handle: string, acl: CipherLogEntry["acl"], txHash?: string) => {
      setCipherLogs((prev) => [
        {
          id: crypto.randomUUID(),
          label,
          handle,
          acl,
          timestamp: new Date().toLocaleTimeString(),
          txHash,
        },
        ...prev.slice(0, 19),
      ]);
    },
    []
  );

  const refreshSepoliaState = useCallback(async () => {
    const epoch = ++requestEpochRef.current;
    setBusy(true);
    try {
      const { signer, vault, credit } = await connectSepolia();
      const addr = await signer.getAddress();
      if (requestEpochRef.current !== epoch) return;
      setWalletAddress(addr);
      const live = await loadLiveVaults(vault);
      if (requestEpochRef.current !== epoch) return;
      const mapped: VaultItem[] = live.map((v) => ({
        id: Number(v.id),
        architect: v.architect,
        codename: v.codename,
        tier: v.tier,
        entryFee: Number(v.entryFee / DECIMALS),
        isSyndicate: v.isSyndicate,
        active: v.active,
        totalAttempts: v.totalAttempts,
        totalBreaches: -1, // Confidential onchain (decryptable by Architect via breachesHandle)
        bountyHandle: v.bountyHandle,
      }));
      setVaults(mapped);
      if (mapped.length > 0) setSelectedVaultId(mapped[0].id);
      const bal = await decryptCreditBalance(credit, signer);
      if (requestEpochRef.current !== epoch) return;
      setBalance(Number(bal / DECIMALS));

      try {
        const nextId = Number(await vault.nextSessionId());
        const floor = Math.max(1, nextId - 64);
        for (let sid = nextId - 1; sid >= floor; sid--) {
          if (requestEpochRef.current !== epoch) return;
          const sInfo = await vault.getSessionInfo(BigInt(sid));
          if (
            !sInfo.resolved &&
            Number(sInfo.vaultId) > 0 &&
            String(sInfo.crew).toLowerCase() === addr.toLowerCase()
          ) {
            setSelectedVaultId(Number(sInfo.vaultId));
            setSession({
              id: sid,
              vaultId: Number(sInfo.vaultId),
              intelRemaining: Number(sInfo.intelRemaining),
              resolved: false,
              clues: [],
            });
            pushToast(`Resumed active Sepolia Heist #${sid}.`);
            return;
          }
        }
      } catch {
      }

      pushToast(`Synced ${mapped.length} live Sepolia vault(s).`);
    } catch (err) {
      if (requestEpochRef.current === epoch) {
        pushToast(chainErrorMessage(err));
      }
    } finally {
      if (requestEpochRef.current === epoch) {
        setBusy(false);
      }
    }
  }, [pushToast]);

  const handleConnectWallet = useCallback(async () => {
    if (networkMode === "simulation") {
      try {
        const { signer } = await connectSepolia();
        const addr = await signer.getAddress();
        setWalletAddress(addr);
        pushToast(`Wallet linked: ${addr.slice(0, 6)}…${addr.slice(-4)}`);
      } catch (err) {
        pushToast(chainErrorMessage(err));
      }
      return;
    }
    await refreshSepoliaState();
  }, [networkMode, refreshSepoliaState, pushToast]);

  const handleClaimFaucet = useCallback(async () => {
    if (networkMode === "simulation") {
      setBalance((b) => (b ?? 0) + 1000);
      sfx.playMint();
      pushCipherLog("cSYP Faucet Mint", fakeHandle(), "PRIVATE (FHE.allow)");
      pushToast("+1,000 confidential cSYP minted.");
      return;
    }
    setBusy(true);
    try {
      const { credit, signer } = await connectSepolia();
      const addr = await signer.getAddress();
      setWalletAddress(addr);
      const lastClaim = Number(await credit.lastFaucetClaim(addr));
      const nowSec = Math.floor(Date.now() / 1000);
      if (lastClaim > 0 && nowSec < lastClaim + 86400) {
        pushToast("Already claimed today. Syncing your cSYP balance...");
      } else {
        const mintTx = await credit.claimFaucet();
        await mintTx.wait();
        pushToast("Minted +1,000 cSYP! Syncing encrypted balance...");
        await ensureVaultOperator(credit, deployments.vaultAddress, signer);
        const handle = await credit.confidentialBalanceOf(addr);
        pushCipherLog("cSYP Faucet Mint", handle, "PRIVATE (FHE.allow)", mintTx.hash);
      }
      const clear = await decryptCreditBalance(credit, signer);
      setBalance(Number(clear / DECIMALS));
      sfx.playMint();
      pushToast(`Balance synced: ${Number(clear / DECIMALS).toLocaleString()} confidential cSYP.`);
    } catch (err) {
      pushToast(chainErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [networkMode, pushCipherLog, pushToast]);

  const handleSelectSector = useCallback(
    (sector: number) => {
      sfx.playSelectSector();
      if (mode === "crew") {
        setSelectedSector(sector);
        return;
      }
      setArchitectDraft((prev) => {
        const keyMap: Record<ArchitectBrush, keyof ArchitectDraft> = {
          vault: "vaultPos",
          decoy: "decoyPos",
          laser1: "laser1Pos",
          laser2: "laser2Pos",
        };
        const next = { ...prev, [keyMap[architectBrush]]: sector };
        const order: ArchitectBrush[] = ["vault", "decoy", "laser1", "laser2"];
        const idx = order.indexOf(architectBrush);
        if (idx < order.length - 1) setArchitectBrush(order[idx + 1]);
        return next;
      });
    },
    [mode, architectBrush]
  );

  const handleStartHeist = useCallback(async () => {
    if (!selectedVault || busy) return;
    setFairnessReveal(null);
    if (networkMode === "simulation") {
      if ((balance ?? 0) < selectedVault.entryFee) {
        pushToast("Insufficient cSYP — click +1K to mint from faucet.");
        return;
      }
      setBalance((b) => (b ?? 0) - selectedVault.entryFee);
      setSession({
        id: Date.now(),
        vaultId: selectedVault.id,
        intelRemaining: 2,
        resolved: false,
        clues: [],
        _simGuardPos: Math.floor(Math.random() * 16),
      });
      setSelectedSector(null);
      setActiveTab("ops");
      setScanPulse({ id: Date.now(), color: "#59b57d" });
      sfx.playHeistStart();
      pushCipherLog("Guard Patrol FHE.rand", fakeHandle(), "ONCHAIN CIPHERTEXT");
      pushToast(`Heist live on ${selectedVault.codename}. 2 Recon Intel available.`);
      return;
    }

    if (balance === null) {
      pushToast("Syncing encrypted Sepolia balance. Connect wallet first.");
      return;
    }
    if (balance < selectedVault.entryFee) {
      pushToast(`Need ${selectedVault.entryFee} cSYP to start. Click +1K faucet first.`);
      return;
    }

    setBusy(true);
    try {
      const { vault, credit, signer } = await connectSepolia();
      await ensureVaultOperator(credit, deployments.vaultAddress, signer);
      const tx = await vault.startHeist(BigInt(selectedVault.id));
      const receipt = await tx.wait();
      const startedLog = receipt.logs
        .map((l: any) => {
          try {
            return vault.interface.parseLog(l);
          } catch {
            return null;
          }
        })
        .find((p: any) => p && p.name === "HeistStarted");
      if (!startedLog) {
        throw new Error("HeistStarted event missing from Sepolia transaction receipt.");
      }
      const sessionId = Number(startedLog.args.sessionId);
      setSession({
        id: sessionId,
        vaultId: selectedVault.id,
        intelRemaining: 2,
        resolved: false,
        clues: [],
      });
      setSelectedSector(null);
      setActiveTab("ops");
      setScanPulse({ id: Date.now(), color: "#59b57d" });
      sfx.playHeistStart();
      pushCipherLog(`Heist #${sessionId} Started`, tx.hash, "ONCHAIN CIPHERTEXT", tx.hash);
      pushToast(`Sepolia Heist #${sessionId} active.`);
    } catch (err) {
      pushToast(chainErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [selectedVault, networkMode, balance, busy, pushCipherLog, pushToast]);

  const handleRunSignalPing = useCallback(
    async (quadrant: number) => {
      if (!session || !selectedVault || session.intelRemaining <= 0) return;

      if (networkMode === "simulation") {
        const clue = simRunSignalPing(selectedVault, quadrant);
        setSession((prev) =>
          prev
            ? { ...prev, intelRemaining: prev.intelRemaining - 1, clues: [...prev.clues, clue] }
            : null
        );
        setScanPulse({ id: Date.now(), color: clue.decryptedValue ? "#59b57d" : "#d6b672" });
        sfx.playReconPing(Boolean(clue.decryptedValue));
        pushCipherLog(`Signal Ping Q${quadrant}`, clue.handle, "PRIVATE (FHE.allow)");
        return;
      }

      setBusy(true);
      try {
        const { vault, signer } = await connectSepolia();
        const pingTx = await vault.reconSignalPing(BigInt(session.id), quadrant);
        await pingTx.wait();
        const sInfo = await vault.getSessionInfo(BigInt(session.id));
        const nextIntel = Number(sInfo.intelRemaining);
        setSession((prev) => (prev ? { ...prev, intelRemaining: nextIntel } : null));
        const handle: string = sInfo.lastPingHandle;
        const detected = Boolean(await userDecryptHandle(handle, deployments.vaultAddress, signer));
        setSession((prev) =>
          prev
            ? {
                ...prev,
                intelRemaining: nextIntel,
                clues: [
                  ...prev.clues,
                  {
                    id: crypto.randomUUID(),
                    type: "ping",
                    index: quadrant,
                    handle,
                    decryptedValue: detected,
                    timestamp: Date.now(),
                  },
                ],
              }
            : null
        );
        setScanPulse({ id: Date.now(), color: detected ? "#59b57d" : "#d6b672" });
        sfx.playReconPing(detected);
        pushCipherLog(`Signal Ping Q${quadrant}`, handle, "PRIVATE (FHE.allow)", pingTx.hash);
      } catch (err) {
        pushToast(chainErrorMessage(err));
      } finally {
        setBusy(false);
      }
    },
    [session, selectedVault, networkMode, pushCipherLog, pushToast]
  );

  const handleRunThermalScan = useCallback(
    async (isRow: boolean, lineIndex: number) => {
      if (!session || !selectedVault || session.intelRemaining <= 0) return;

      if (networkMode === "simulation") {
        const clue = simRunThermalScan(selectedVault, session, isRow, lineIndex);
        setSession((prev) =>
          prev
            ? { ...prev, intelRemaining: prev.intelRemaining - 1, clues: [...prev.clues, clue] }
            : null
        );
        setScanPulse({ id: Date.now(), color: "#d98e32" });
        sfx.playThermalScan(Number(clue.decryptedValue));
        pushCipherLog(
          `Thermal ${isRow ? "Row" : "Col"} ${lineIndex}`,
          clue.handle,
          "PRIVATE (FHE.allow)"
        );
        return;
      }

      setBusy(true);
      try {
        const { vault, signer } = await connectSepolia();
        const thermalTx = await vault.reconThermalScan(BigInt(session.id), isRow, lineIndex);
        await thermalTx.wait();
        const sInfo = await vault.getSessionInfo(BigInt(session.id));
        const nextIntel = Number(sInfo.intelRemaining);
        setSession((prev) => (prev ? { ...prev, intelRemaining: nextIntel } : null));
        const handle: string = sInfo.lastThermalHandle;
        const count = Number(await userDecryptHandle(handle, deployments.vaultAddress, signer));
        setSession((prev) =>
          prev
            ? {
                ...prev,
                intelRemaining: nextIntel,
                clues: [
                  ...prev.clues,
                  {
                    id: crypto.randomUUID(),
                    type: isRow ? "thermal-row" : "thermal-col",
                    index: lineIndex,
                    handle,
                    decryptedValue: count,
                    timestamp: Date.now(),
                  },
                ],
              }
            : null
        );
        setScanPulse({ id: Date.now(), color: "#d98e32" });
        sfx.playThermalScan(count);
        pushCipherLog(
          `Thermal ${isRow ? "Row" : "Col"} ${lineIndex}`,
          handle,
          "PRIVATE (FHE.allow)",
          thermalTx.hash
        );
      } catch (err) {
        pushToast(chainErrorMessage(err));
      } finally {
        setBusy(false);
      }
    },
    [session, selectedVault, networkMode, pushCipherLog, pushToast]
  );

  const handleExecuteBreach = useCallback(async () => {
    if (!session || !selectedVault || selectedSector === null || busy) return;

    if (networkMode === "simulation") {
      setBusy(true);
      setActiveTab(null);
      setBreachingSector(selectedSector);
      sfx.playBreachTension();

      // Dramatic 650ms infiltration lock-on beat before revealing the homomorphic outcome
      await new Promise((r) => setTimeout(r, 650));

      const { outcome, payout, syphoned } = simExecuteBreach(
        selectedVault,
        session,
        selectedSector,
        selectedTool
      );
      const outcomeHandle = fakeHandle();
      const payoutHandle = fakeHandle();

      setBalance((b) => (b ?? 0) + payout);
      setVaults((prev) =>
        prev.map((v) =>
          v.id === selectedVault.id
            ? {
                ...v,
                totalAttempts: v.totalAttempts + 1,
                totalBreaches: v.totalBreaches + (outcome === 6 ? 1 : 0),
                _simSecret: v._simSecret
                  ? { ...v._simSecret, bounty: Math.max(0, v._simSecret.bounty - syphoned) }
                  : undefined,
              }
            : v
        )
      );
      setSession((prev) =>
        prev
          ? {
              ...prev,
              resolved: true,
              outcomeCode: outcome,
              payoutAmount: payout,
              outcomeHandle,
              payoutHandle,
              breachedSector: selectedSector,
              breachedTool: selectedTool,
            }
          : null
      );
      setBreachingSector(null);
      setBusy(false);
      setBreachFlash({
        sector: selectedSector,
        color: outcome === 6 ? "#59b57d" : outcome === 4 ? "#d98e32" : "#c74646",
        id: Date.now(),
      });
      sfx.playBreachOutcome(outcome);
      pushCipherLog("Breach Outcome (euint8)", outcomeHandle, "PUBLIC DECRYPT");
      pushCipherLog("ERC-7984 Payout (euint64)", payoutHandle, "PRIVATE (FHE.allow)");
      return;
    }

    setBusy(true);
    setActiveTab(null);
    setBreachingSector(selectedSector);
    sfx.playBreachTension();
    try {
      const { vault, credit, signer } = await connectSepolia();
      const addr = await signer.getAddress();
      const enc = await encryptBreachInputs(
        deployments.vaultAddress,
        addr,
        selectedSector,
        selectedTool
      );
      const breachTx = await vault.executeBreach(
        BigInt(session.id),
        enc.handles[0],
        enc.handles[1],
        enc.inputProof
      );
      await breachTx.wait();
      const sInfo = await vault.getSessionInfo(BigInt(session.id));
      const decrypted = await userDecryptHandles(
        [
          { handle: sInfo.outcomeHandle, contractAddress: deployments.vaultAddress },
          { handle: sInfo.payoutHandle, contractAddress: deployments.vaultAddress },
        ],
        signer
      );
      const outcome = Number(decrypted[sInfo.outcomeHandle]) as OutcomeCode;
      const payout = Number(BigInt(decrypted[sInfo.payoutHandle]) / DECIMALS);
      const bal = await decryptCreditBalance(credit, signer);
      setBalance(Number(bal / DECIMALS));

      setSession((prev) =>
        prev
          ? {
              ...prev,
              resolved: true,
              outcomeCode: outcome,
              payoutAmount: payout,
              outcomeHandle: sInfo.outcomeHandle,
              payoutHandle: sInfo.payoutHandle,
              breachedSector: selectedSector,
              breachedTool: selectedTool,
              breachTxHash: breachTx.hash,
            }
          : null
      );
      setBreachFlash({
        sector: selectedSector,
        color: outcome === 6 ? "#59b57d" : outcome === 4 || outcome === 0 ? "#d98e32" : "#c74646",
        id: Date.now(),
      });
      sfx.playBreachOutcome(outcome);
      pushCipherLog("Breach Outcome (euint8)", sInfo.outcomeHandle, "PRIVATE (FHE.allow)", breachTx.hash);
      pushCipherLog("ERC-7984 Payout (euint64)", sInfo.payoutHandle, "PRIVATE (FHE.allow)", breachTx.hash);
    } catch (err) {
      pushToast(chainErrorMessage(err));
    } finally {
      setBreachingSector(null);
      setBusy(false);
    }
  }, [
    session,
    selectedVault,
    selectedSector,
    selectedTool,
    networkMode,
    busy,
    pushCipherLog,
    pushToast,
  ]);

  const handleDeployVault = useCallback(async () => {
    const { codename, tier, entryFee, bounty, vaultPos, decoyPos, laser1Pos, laser2Pos } =
      architectDraft;
    if (vaultPos === null || decoyPos === null || laser1Pos === null || laser2Pos === null) return;

    if (networkMode === "simulation") {
      if ((balance ?? 0) < bounty) {
        pushToast("Insufficient cSYP — click +1K faucet.");
        return;
      }
      setBalance((b) => (b ?? 0) - bounty);
      const newId = vaults.reduce((max, v) => Math.max(max, v.id), 0) + 1;
      const bountyHandle = fakeHandle();
      const newVault: VaultItem = {
        id: newId,
        architect: walletAddress ?? "0xYOU...ARCHITECT",
        codename: codename.trim(),
        tier,
        entryFee,
        isSyndicate: false,
        active: true,
        totalAttempts: 0,
        totalBreaches: 0,
        bountyHandle,
        _simSecret: { bounty, vaultPos, decoyPos, laser1Pos, laser2Pos },
      };
      setVaults((prev) => [newVault, ...prev]);
      setSelectedVaultId(newId);
      setSession(null);
      setActiveTab("vaults");
      setScanPulse({ id: Date.now(), color: "#d6b672" });
      sfx.playVaultDeploy();
      pushCipherLog(`Vault ${codename} Blueprint`, bountyHandle, "ONCHAIN CIPHERTEXT");
      pushToast(`Vault ${codename} encrypted & fortified.`);
      return;
    }

    setBusy(true);
    try {
      const { vault, credit, signer } = await connectSepolia();
      await ensureVaultOperator(credit, deployments.vaultAddress, signer);
      const addr = await signer.getAddress();
      const enc = await encryptVaultInputs(
        deployments.vaultAddress,
        addr,
        BigInt(bounty) * DECIMALS,
        vaultPos,
        decoyPos,
        laser1Pos,
        laser2Pos
      );
      await (
        await vault.createVault(
          codename.trim(),
          tier,
          BigInt(entryFee) * DECIMALS,
          enc.handles[0],
          enc.handles[1],
          enc.handles[2],
          enc.handles[3],
          enc.handles[4],
          enc.inputProof
        )
      ).wait();
      sfx.playVaultDeploy();
      pushToast(`Encrypted vault ${codename} deployed to Sepolia.`);
      await refreshSepoliaState();
      setActiveTab("vaults");
    } catch (err) {
      pushToast(chainErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [
    architectDraft,
    networkMode,
    balance,
    vaults.length,
    walletAddress,
    refreshSepoliaState,
    pushCipherLog,
    pushToast,
  ]);

  const handleTopUpVault = useCallback(
    async (vaultId: number, amount: number) => {
      const target = vaults.find((v) => v.id === vaultId);
      if (!target || amount <= 0) return;

      if (networkMode === "simulation") {
        try {
          const actor = walletAddress ?? SIM_ARCHITECT_ADDR;
          const res = simTopUpVault(target, actor, amount, balance ?? 0);
          setVaults((prev) => prev.map((v) => (v.id === vaultId ? res.vault : v)));
          setBalance((b) => Math.max(0, (b ?? 0) - res.debited));
          sfx.playMint();
          pushCipherLog(`Top-Up ${target.codename}`, res.vault.bountyHandle, "ONCHAIN CIPHERTEXT");
          pushToast(`Added +${res.debited} encrypted cSYP to ${target.codename}.`);
        } catch (err) {
          pushToast(chainErrorMessage(err));
        }
        return;
      }

      setBusy(true);
      try {
        const { vault, credit, signer } = await connectSepolia();
        await ensureVaultOperator(credit, deployments.vaultAddress, signer);
        const addr = await signer.getAddress();
        const enc = await encryptTopUp(deployments.vaultAddress, addr, BigInt(amount) * DECIMALS);
        await (await vault.topUpVault(BigInt(vaultId), enc.handles[0], enc.inputProof)).wait();
        sfx.playMint();
        pushToast(`Topped up ${target.codename} with +${amount} encrypted cSYP.`);
        await refreshSepoliaState();
      } catch (err) {
        pushToast(chainErrorMessage(err));
      } finally {
        setBusy(false);
      }
    },
    [vaults, networkMode, walletAddress, balance, refreshSepoliaState, pushCipherLog, pushToast]
  );

  const handleDeactivateVault = useCallback(
    async (vaultId: number) => {
      const target = vaults.find((v) => v.id === vaultId);
      if (!target) return;

      if (networkMode === "simulation") {
        try {
          const actor = walletAddress ?? SIM_ARCHITECT_ADDR;
          const res = simDeactivateVault(target, actor);
          const remaining = vaults.filter((v) => v.id !== vaultId);
          setVaults(remaining);
          if (selectedVaultId === vaultId && remaining.length > 0) {
            setSelectedVaultId(remaining[0].id);
          }
          setBalance((b) => (b ?? 0) + res.refund);
          setSession((s) => (s?.vaultId === vaultId ? null : s));
          sfx.playVaultDeploy();
          pushCipherLog(`Closed ${target.codename}`, res.vault.bountyHandle, "PRIVATE (FHE.allow)");
          pushToast(`Closed ${target.codename}. Refunded ${res.refund} confidential cSYP.`);
        } catch (err) {
          pushToast(chainErrorMessage(err));
        }
        return;
      }

      setBusy(true);
      try {
        const { vault } = await connectSepolia();
        await (await vault.deactivateVault(BigInt(vaultId))).wait();
        sfx.playVaultDeploy();
        pushToast(`Closed ${target.codename}. Remaining encrypted bounty refunded.`);
        await refreshSepoliaState();
      } catch (err) {
        pushToast(chainErrorMessage(err));
      } finally {
        setBusy(false);
      }
    },
    [vaults, networkMode, walletAddress, refreshSepoliaState, pushCipherLog, pushToast]
  );

  const computeExpectedOutcome = (
    target: number,
    tool: BreachTool,
    guard: number,
    vaultPos: number,
    decoyPos: number,
    laser1Pos: number,
    laser2Pos: number
  ): OutcomeCode => {
    let expected: OutcomeCode = 5;
    if (target === decoyPos) expected = tool === 3 ? 4 : 3;
    if (target === vaultPos) expected = 6;
    if ((target === laser1Pos || target === laser2Pos) && tool !== 1) expected = 2;
    if (target === guard && tool !== 2) expected = 1;
    return expected;
  };

  const handleVerifyFairness = useCallback(async () => {
    if (!session || !session.resolved || !selectedVault || verifyingFairness) return;
    const target = session.breachedSector;
    const tool = session.breachedTool;

    if (networkMode === "simulation") {
      const guard = session._simGuardPos ?? 0;
      const sec = selectedVault._simSecret;
      const matches =
        sec && target !== undefined && tool !== undefined && session.outcomeCode !== undefined
          ? computeExpectedOutcome(target, tool, guard, sec.vaultPos, sec.decoyPos, sec.laser1Pos, sec.laser2Pos) ===
            session.outcomeCode
          : null;
      setFairnessReveal({
        guard,
        vault: sec?.vaultPos,
        decoy: sec?.decoyPos,
        laser1: sec?.laser1Pos,
        laser2: sec?.laser2Pos,
        matches,
        simulated: true,
      });
      return;
    }

    setVerifyingFairness(true);
    try {
      const { vault, signer } = await connectSepolia();
      const f = await vault.getSessionFairnessHandles(BigInt(session.id));
      const handles: string[] = f.isSyndicate
        ? [f.guardHandle, f.vaultHandle, f.decoyHandle, f.laser1Handle, f.laser2Handle]
        : [f.guardHandle];
      const clear = await publicDecryptHandles(handles);
      const guard = Number(clear[f.guardHandle]);
      const vPos = f.isSyndicate ? Number(clear[f.vaultHandle]) : undefined;
      const dPos = f.isSyndicate ? Number(clear[f.decoyHandle]) : undefined;
      const l1Pos = f.isSyndicate ? Number(clear[f.laser1Handle]) : undefined;
      const l2Pos = f.isSyndicate ? Number(clear[f.laser2Handle]) : undefined;

      let matches: boolean | null = null;
      let note: string | undefined;
      if (session.outcomeCode === 0) {
        matches = true;
        note = "✓ Shrine closed before breach (stake refunded)";
      } else if (
        f.isSyndicate &&
        vPos !== undefined &&
        dPos !== undefined &&
        l1Pos !== undefined &&
        l2Pos !== undefined &&
        target !== undefined &&
        tool !== undefined &&
        session.outcomeCode !== undefined
      ) {
        const expected = computeExpectedOutcome(target, tool, guard, vPos, dPos, l1Pos, l2Pos);
        matches = expected === session.outcomeCode;
        if (!matches && session.outcomeCode === 5) {
          const funded = Boolean(await userDecryptHandle(f.fundedHandle, deployments.vaultAddress, signer));
          if (!funded) {
            matches = true;
            note = "✓ Unfunded session settled as Empty";
          }
        }
      }

      setFairnessReveal({
        guard,
        vault: vPos,
        decoy: dPos,
        laser1: l1Pos,
        laser2: l2Pos,
        matches,
        note,
        simulated: false,
      });
      pushCipherLog("Fairness Reveal (guardPos)", f.guardHandle, "PUBLIC DECRYPT", session.breachTxHash);
    } catch (err) {
      pushToast(chainErrorMessage(err));
    } finally {
      setVerifyingFairness(false);
    }
  }, [session, selectedVault, networkMode, verifyingFairness, pushCipherLog, pushToast]);

  const handleEnterReserve = useCallback(
    (chosenMode: NetworkMode) => {
      setNetworkMode(chosenMode);
      setEntered(true);
      sfx.playHeistStart();
      if (chosenMode === "sepolia") {
        simSnapshotRef.current = {
          vaults,
          balance: balance ?? 1000,
          selectedVaultId,
        };
        setBalance(null);
        setVaults([]);
        refreshSepoliaState();
      }
    },
    [refreshSepoliaState, vaults, balance, selectedVaultId]
  );

  // PC Strategy Game Keyboard Shortcuts (Enter, 1-4, Esc, R, M, Space)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (!entered) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleEnterReserve("simulation");
        }
        return;
      }

      if (e.key === "1") {
        sfx.playClick();
        setActiveTab((t) => (t === "vaults" ? null : "vaults"));
      } else if (e.key === "2") {
        sfx.playClick();
        setActiveTab((t) => (t === "ops" ? null : "ops"));
      } else if (e.key === "3") {
        sfx.playClick();
        setActiveTab((t) => (t === "architect" ? null : "architect"));
      } else if (e.key === "4") {
        sfx.playClick();
        setActiveTab((t) => (t === "ledger" ? null : "ledger"));
      } else if (e.key === "Escape") {
        setOpenLoreId(null);
        setSettingsOpen(false);
        setActiveTab(null);
      } else if (e.key.toLowerCase() === "r") {
        sfx.playClick();
        setCameraResetNonce((n) => n + 1);
      } else if (e.key.toLowerCase() === "m") {
        setMuted((prev) => {
          const next = !prev;
          sfx.muted = next;
          if (!next) sfx.playClick();
          return next;
        });
      } else if (e.key === " " && !busy && !e.defaultPrevented && !openLoreId) {
        e.preventDefault();
        if (mode === "crew" && (!session || session.resolved)) {
          handleStartHeist();
        } else if (mode === "crew" && session && !session.resolved && selectedSector !== null) {
          handleExecuteBreach();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [entered, mode, session, selectedSector, busy, openLoreId, handleEnterReserve, handleStartHeist, handleExecuteBreach]);

  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    return window.innerWidth < 900 || (coarse && window.innerWidth < 1024);
  });

  useEffect(() => {
    const checkViewport = () => {
      const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
      setIsMobileViewport(window.innerWidth < 900 || (coarse && window.innerWidth < 1024));
    };
    window.addEventListener("resize", checkViewport);
    return () => window.removeEventListener("resize", checkViewport);
  }, []);

  const outcomeInfo =
    session?.resolved && session.outcomeCode !== undefined
      ? OUTCOME_META[session.outcomeCode]
      : null;

  if (isMobileViewport) {
    return <MobileGate />;
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#5d8746] select-none">
      {/* Full-Viewport Modular 2D Tilemap & Y-Sorted Sprite Engine */}
      <VillageTilemapEngine
        entered={entered}
        vaultId={selectedVault?.id ?? 1}
        vaultName={selectedVault?.codename}
        cameraResetNonce={cameraResetNonce}
        breachingSector={breachingSector}
        mode={mode}
        session={session}
        selectedSector={selectedSector}
        onSelectSector={handleSelectSector}
        selectedTool={selectedTool}
        hoverQuadrant={hoverQuadrant}
        hoverLine={hoverLine}
        architectDraft={architectDraft}
        scanPulse={scanPulse}
        breachFlash={breachFlash}
        onInteractLandmark={handleInteractLandmark}
        focusLandmarkRequest={focusLandmarkRequest}
        onTravelRealm={handleTravelRealm}
        hudSettings={hudSettings}
        modalOpen={Boolean(openLoreId)}
      />

      {/* Compact Guild Quests & Multi-Land Realm Switcher (Top-Left, flush 328px with Syphon card above) */}
      {entered && hudSettings.showQuestsBar && !hudSettings.minimalMode && (
        <div className="fixed top-[134px] left-4 z-20 w-[328px] flex items-center gap-2">
          <button
            onClick={() => {
              sfx.playClick();
              setOpenLoreId("noticeBoard");
            }}
            className="indie-card h-9 px-2.5 shrink-0 flex items-center gap-1.5 hover:bg-[#efe4ca] text-[#2b231d] transition-transform active:translate-y-0.5 cursor-pointer"
          >
            <ScrollText className="w-3.5 h-3.5 text-[#2b7a57] shrink-0" />
            <span className="font-pixel text-[12px] font-medium">Quests</span>
            <span className="px-1.5 py-0.5 rounded bg-[#d8eedf] border border-[#2b231d]/40 text-[10px] font-mono font-semibold text-[#1b573d] leading-none">
              {guildQuests.filter((q) => q.completed).length}/{guildQuests.length}
            </span>
          </button>

          {vaults.filter((v) => v.active).length > 1 && (
            <div className="indie-card flex-1 min-w-0 h-9 flex items-center overflow-hidden text-[#2b231d]">
              <button
                onClick={() => handleTravelRealm("prev")}
                className="h-full px-2 hover:bg-[#e8dcc0] border-r border-[#2b231d]/20 flex items-center justify-center shrink-0 cursor-pointer"
                title="Travel to previous land"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 px-2">
                <MapIcon className="w-3.5 h-3.5 text-[#b56a28] shrink-0" />
                <span className="font-pixel text-[12px] font-medium truncate">
                  {getBiomeForVault(selectedVault?.id ?? 1).title}
                </span>
              </div>
              <button
                onClick={() => handleTravelRealm("next")}
                className="h-full px-2 hover:bg-[#e8dcc0] border-l border-[#2b231d]/20 flex items-center justify-center shrink-0 cursor-pointer"
                title="Travel to next land"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Declutter / View Settings Toggle (Top-Right, flush 36x36 below Mute button) */}
      {entered && (
        <div className="fixed top-[60px] right-4 z-30 flex flex-col items-end gap-2">
          <button
            onClick={() => {
              sfx.playClick();
              setSettingsOpen((o) => !o);
            }}
            title="HUD & World Settings"
            className={`indie-card w-9 h-9 flex items-center justify-center transition-transform active:translate-y-0.5 cursor-pointer ${
              settingsOpen || hudSettings.minimalMode
                ? "!bg-[#d8eedf] text-[#1b573d]"
                : "hover:bg-[#efe4ca] text-[#2b231d]"
            }`}
          >
            {settingsOpen ? <X className="w-4 h-4" /> : <SlidersHorizontal className="w-4 h-4" />}
          </button>

          {settingsOpen && (
            <div className="indie-card w-56 p-3 text-[#2b231d] space-y-2 animate-in fade-in zoom-in-95 duration-100">
              <div className="font-pixel text-[13px] font-medium text-[#2b231d] px-1">
                Display & Declutter
              </div>
              {(
                [
                  ["minimalMode", "Minimal HUD Mode"],
                  ["showMinimap", "Show Minimap"],
                  ["showQuestsBar", "Quests & Lands Bar"],
                  ["showWindAndWeather", "Wind & Weather"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-[#ebe0c8] cursor-pointer text-[12px] font-semibold"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={hudSettings[key]}
                    onChange={(e) =>
                      setHudSettings((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="accent-[#2b7a57] w-4 h-4 cursor-pointer"
                  />
                </label>
              ))}
              <div className="pt-2 border-t border-[#2b231d]/15 space-y-1.5 px-1">
                <div className="font-pixel text-[12px] font-medium text-[#2b231d]">Controls</div>
                <div className="space-y-1 text-[11px] font-body text-[#4a3e31]">
                  <div className="flex items-center justify-between">
                    <span>Walk / Run</span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#e8dcc0] border border-[#2b231d]/30">
                      WASD + Shift
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Zoom / Pan</span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#e8dcc0] border border-[#2b231d]/30">
                      Scroll / Drag
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Interact / Raid</span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#e8dcc0] border border-[#2b231d]/30">
                      Space / Click
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Panels / Reset</span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#e8dcc0] border border-[#2b231d]/30">
                      1-4 / R / M
                    </span>
                  </div>
                </div>
              </div>
              <p className="pt-2 border-t border-[#2b231d]/15 px-1 text-[10.5px] font-body font-semibold text-[#7a3a2a] leading-snug">
                This project is not audited, endorsed or operated by Zama. Use at your own risk.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Interactive Woodland Lore & Guild Quests Storybook Modal */}
      <QuestLoreModal
        openLoreId={openLoreId}
        quests={guildQuests}
        onClose={() => setOpenLoreId(null)}
        onFocusLandmark={(id) => setFocusLandmarkRequest({ id, nonce: Date.now() })}
      />

      {/* Atmospheric Title Screen over Live Orbiting 3D Compound */}
      {!entered && <TitleOverlay onEnter={handleEnterReserve} />}

      {/* Top Art-Deco Ribbon & Frameless Objective */}
      {entered && !hudSettings.minimalMode && (
        <TopRibbon
          networkMode={networkMode}
          onToggleNetworkMode={(m) => {
            if (m === networkMode) return;
            requestEpochRef.current += 1;
            setBusy(false);
            setSession(null);
            setSelectedSector(null);
            if (m === "sepolia") {
              simSnapshotRef.current = {
                vaults,
                balance: balance ?? 1000,
                selectedVaultId,
              };
              setNetworkMode("sepolia");
              setBalance(null);
              setVaults([]);
              refreshSepoliaState();
            } else {
              setNetworkMode("simulation");
              const snap = simSnapshotRef.current;
              if (snap) {
                setVaults(snap.vaults);
                setSelectedVaultId(snap.selectedVaultId);
                setBalance(snap.balance);
              } else {
                setVaults(createInitialSimVaults());
                setSelectedVaultId(1);
                setBalance(1000);
              }
              pushToast("Simulation mode active.");
            }
          }}
          walletAddress={walletAddress}
          onConnectWallet={handleConnectWallet}
          balance={balance}
          balanceHidden={balanceHidden}
          onToggleBalance={() => setBalanceHidden((h) => !h)}
          onClaimFaucet={handleClaimFaucet}
          vault={selectedVault}
          session={session}
          mode={mode}
          selectedSector={selectedSector}
          muted={muted}
          onToggleMute={() => {
            const next = !muted;
            setMuted(next);
            sfx.muted = next;
            if (!next) sfx.playClick();
          }}
          busy={busy}
        />
      )}

      {/* Collapsible Contextual Dossier (Right) */}
      {entered && (
        <DossierPanel
          activeTab={activeTab}
          onClose={() => setActiveTab(null)}
          networkMode={networkMode}
          walletAddress={walletAddress}
          vaults={vaults}
          selectedVaultId={selectedVaultId}
          onSelectVault={(id) => {
            if (id === selectedVaultId) return;
            if (session && !session.resolved) {
              if (!window.confirm("Abandon your active raid and switch shrines?")) return;
            }
            setSelectedVaultId(id);
            setSession(null);
            setFairnessReveal(null);
            setSelectedSector(null);
          }}
          onRefreshVaults={refreshSepoliaState}
          onTopUpVault={handleTopUpVault}
          onDeactivateVault={handleDeactivateVault}
          session={session}
          selectedSector={selectedSector}
          onSelectSector={handleSelectSector}
          selectedTool={selectedTool}
          onSelectTool={setSelectedTool}
          onRunSignalPing={handleRunSignalPing}
          onRunThermalScan={handleRunThermalScan}
          onHoverQuadrant={setHoverQuadrant}
          onHoverLine={setHoverLine}
          architectBrush={architectBrush}
          onChangeBrush={setArchitectBrush}
          architectDraft={architectDraft}
          onChangeDraft={(patch) => setArchitectDraft((d) => ({ ...d, ...patch }))}
          onDeployVault={handleDeployVault}
          cipherLogs={cipherLogs}
          busy={busy}
        />
      )}

      {/* Bottom Art-Deco Medallion Bar & Primary Action */}
      {entered && (
        <BottomTrack
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onResetCamera={() => setCameraResetNonce((n) => n + 1)}
          mode={mode}
          vault={selectedVault}
          session={session}
          selectedSector={selectedSector}
          selectedTool={selectedTool}
          onStartHeist={handleStartHeist}
          onExecuteBreach={handleExecuteBreach}
          busy={busy}
          logCount={cipherLogs.length}
        />
      )}

      {/* Cozy Indie Outcome Card */}
      {entered && mode === "crew" && session?.resolved && outcomeInfo && (
        <div className="fixed top-[88px] left-1/2 -translate-x-1/2 z-30 indie-card w-[410px] max-w-[92vw] overflow-hidden">
          <div
            className={`px-4 py-2 border-b-2 border-[#2b231d] flex items-center justify-between font-pixel text-xs font-medium ${
              outcomeInfo.tone === "emerald"
                ? "bg-[#67b87e] text-[#142419]"
                : outcomeInfo.tone === "amber"
                ? "bg-[#ebb44c] text-[#2b2012]"
                : "bg-[#d96b52] text-[#fff8f0]"
            }`}
          >
            <span className="flex items-center gap-2">
              {outcomeInfo.tone === "emerald" ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
              {outcomeInfo.title}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono">+{session.payoutAmount?.toLocaleString() ?? 0} cSYP</span>
              <button
                onClick={() => setSession(null)}
                aria-label="Dismiss outcome"
                className="p-0.5 rounded hover:bg-black/15 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-[#4a3e31] leading-relaxed">{outcomeInfo.subtitle}</p>
              <button
                onClick={handleStartHeist}
                className="shrink-0 indie-btn-amber px-3 py-1.5 font-pixel text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Again
              </button>
            </div>

            {/* H2: Post-Round Verifiable Fairness Reveal */}
            {!fairnessReveal ? (
              <button
                onClick={handleVerifyFairness}
                disabled={verifyingFairness}
                className="w-full py-1.5 px-2.5 rounded-md border border-[#2b231d]/40 bg-[#efe4ca] hover:bg-[#e6d7b5] font-mono text-[10.5px] font-semibold text-[#2b231d] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#2b7a57]" />
                {verifyingFairness ? "Decrypting Onchain Randomness..." : "Verify Round Fairness"}
              </button>
            ) : (
              <div className="p-2.5 rounded-md border border-[#2b231d]/35 bg-[#efe4ca]/85 space-y-1.5 text-[11px] font-mono text-[#2b231d]">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-semibold ${
                      fairnessReveal.matches === false ? "text-[#b5382c]" : "text-[#1b573d]"
                    }`}
                  >
                    {fairnessReveal.note
                      ? fairnessReveal.note
                      : fairnessReveal.matches === true
                      ? `✓ Outcome matches${fairnessReveal.simulated ? " (Simulated)" : ""}`
                      : fairnessReveal.matches === false
                      ? "✗ Outcome mismatch"
                      : "✓ Guard verified (layout reveals on close)"}
                  </span>
                  {!fairnessReveal.simulated && (session.breachTxHash || deployments.vaultAddress) && (
                    <a
                      href={
                        session.breachTxHash
                          ? `https://sepolia.etherscan.io/tx/${session.breachTxHash}`
                          : `https://sepolia.etherscan.io/address/${deployments.vaultAddress}`
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="underline text-[#2b7a57] hover:text-[#1b573d] shrink-0"
                    >
                      {session.breachTxHash ? "Breach Tx ↗" : "Etherscan ↗"}
                    </a>
                  )}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-[#4a3e31]">
                  <span>Guard: {sectorLabel(fairnessReveal.guard)}</span>
                  {fairnessReveal.vault !== undefined && (
                    <span>Relic: {sectorLabel(fairnessReveal.vault)}</span>
                  )}
                  {fairnessReveal.decoy !== undefined && (
                    <span>Mimic: {sectorLabel(fairnessReveal.decoy)}</span>
                  )}
                  {fairnessReveal.laser1 !== undefined && fairnessReveal.laser2 !== undefined && (
                    <span>
                      Wards: {sectorLabel(fairnessReveal.laser1)}, {sectorLabel(fairnessReveal.laser2)}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {entered &&
        networkMode === "sepolia" &&
        !hideSepoliaGuide &&
        !hudSettings.minimalMode &&
        (!walletAddress || (balance ?? 0) === 0 || !session) && (
          <div className="fixed top-[110px] right-4 z-20 indie-card w-[248px] p-3 space-y-2 text-[#2b231d]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-[12px] font-medium">Sepolia Quickstart</span>
              <button
                onClick={() => setHideSepoliaGuide(true)}
                aria-label="Hide Sepolia quickstart"
                className="p-0.5 rounded hover:bg-[#e8dcc0] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="space-y-1.5 text-[11px] font-body">
              <button
                onClick={handleConnectWallet}
                className="w-full flex items-center justify-between px-2 py-1 rounded bg-[#fbf7eb] border border-[#2b231d]/25 hover:border-[#2b231d] cursor-pointer text-left"
              >
                <span>1. Connect Sepolia Wallet</span>
                <span className="font-mono text-[10px] font-semibold text-[#1b573d]">
                  {walletAddress ? "✓" : "Go"}
                </span>
              </button>
              <button
                onClick={handleClaimFaucet}
                disabled={busy || !walletAddress}
                className="w-full flex items-center justify-between px-2 py-1 rounded bg-[#fbf7eb] border border-[#2b231d]/25 hover:border-[#2b231d] disabled:opacity-50 cursor-pointer text-left"
              >
                <span>2. Claim +1K cSYP</span>
                <span className="font-mono text-[10px] font-semibold text-[#1b573d]">
                  {(balance ?? 0) > 0 ? "✓" : "Mint"}
                </span>
              </button>
              <button
                onClick={handleStartHeist}
                disabled={busy || !walletAddress || (balance ?? 0) === 0}
                className="w-full flex items-center justify-between px-2 py-1 rounded bg-[#fbf7eb] border border-[#2b231d]/25 hover:border-[#2b231d] disabled:opacity-50 cursor-pointer text-left"
              >
                <span>3. Start Encrypted Raid</span>
                <span className="font-mono text-[10px] font-semibold text-[#1b573d]">
                  {session ? "✓" : "Raid"}
                </span>
              </button>
            </div>
            <div className="pt-1 border-t border-[#2b231d]/15 flex items-center justify-between text-[10px] font-mono text-[#6b5a47]">
              <span>Need gas?</span>
              <a
                href="https://cloud.google.com/application/web3/faucet/ethereum/sepolia"
                target="_blank"
                rel="noreferrer"
                className="underline text-[#2b7a57] hover:text-[#1b573d]"
              >
                Sepolia ETH ↗
              </a>
            </div>
          </div>
        )}

      {toast && (
        <div className="fixed top-[62px] left-1/2 -translate-x-1/2 z-30 indie-card-dark px-4 py-1.5 font-mono text-xs text-[#f5eedc]">
          {toast}
        </div>
      )}
    </div>
  );
}
