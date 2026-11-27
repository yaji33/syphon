import React, { useCallback, useMemo, useState } from "react";
import { BrowserProvider, Contract } from "ethers";
import { ShieldCheck, AlertTriangle, RotateCcw } from "lucide-react";
import { VaultScene3D } from "./components/VaultScene3D";
import { TopRibbon } from "./components/TopRibbon";
import { BottomTrack, DossierTab } from "./components/BottomTrack";
import { DossierPanel } from "./components/DossierPanel";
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
} from "./types/game";
import {
  createInitialSimVaults,
  fakeHandle,
  simExecuteBreach,
  simRunSignalPing,
  simRunThermalScan,
} from "./lib/simulator";
import { SYPHON_CREDIT_ABI, SYPHON_VAULT_ABI } from "./contracts/abi";
import deployments from "./contracts/deployments.json";
import { encryptBreachInputs, encryptVaultInputs, userDecryptHandle } from "./lib/fhe";
import { sfx } from "./lib/sfx";

const MAX_UINT48 = (1n << 48n) - 1n;
const DECIMALS = 1_000_000n;

export default function App() {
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

  const selectedVault = useMemo(
    () => vaults.find((v) => v.id === selectedVaultId) ?? vaults[0] ?? null,
    [vaults, selectedVaultId]
  );

  const pushToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 4200);
  }, []);

  const pushCipherLog = useCallback(
    (label: string, handle: string, acl: CipherLogEntry["acl"]) => {
      setCipherLogs((prev) => [
        {
          id: crypto.randomUUID(),
          label,
          handle,
          acl,
          timestamp: new Date().toLocaleTimeString(),
        },
        ...prev.slice(0, 19),
      ]);
    },
    []
  );

  const getSepoliaContracts = useCallback(async () => {
    if (!(window as any).ethereum) {
      throw new Error("No Web3 wallet detected. Install MetaMask or use Simulation Mode.");
    }
    if (!deployments.vaultAddress || !deployments.creditAddress) {
      throw new Error(
        "Sepolia contracts not deployed yet. Run `pnpm deploy:sepolia` first, or play in Simulation Mode."
      );
    }
    const provider = new BrowserProvider((window as any).ethereum);
    const signer = await provider.getSigner();
    const credit = new Contract(deployments.creditAddress, SYPHON_CREDIT_ABI, signer);
    const vault = new Contract(deployments.vaultAddress, SYPHON_VAULT_ABI, signer);
    return { provider, signer, credit, vault };
  }, []);

  const handleConnectWallet = useCallback(async () => {
    if (!(window as any).ethereum) {
      pushToast("MetaMask not found — staying in Simulation Mode.");
      return;
    }
    try {
      const provider = new BrowserProvider((window as any).ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      if (accounts[0]) {
        setWalletAddress(accounts[0]);
        pushToast(`Connected ${accounts[0].slice(0, 6)}…${accounts[0].slice(-4)}`);
      }
    } catch (err: any) {
      pushToast(err?.message || "Wallet connection cancelled.");
    }
  }, [pushToast]);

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
      const { credit, signer } = await getSepoliaContracts();
      await (await credit.claimFaucet()).wait();
      const addr = await signer.getAddress();
      const isOp = await credit.isOperator(addr, deployments.vaultAddress);
      if (!isOp) {
        await (await credit.setOperator(deployments.vaultAddress, MAX_UINT48)).wait();
      }
      const handle = await credit.confidentialBalanceOf(addr);
      pushCipherLog("cSYP Faucet Mint", handle, "PRIVATE (FHE.allow)");
      const clear = await userDecryptHandle(handle, deployments.creditAddress, signer);
      setBalance(Number(BigInt(clear) / DECIMALS));
      pushToast("+1,000 confidential cSYP minted on Sepolia!");
    } catch (err: any) {
      pushToast(err?.shortMessage || err?.message || "Faucet failed.");
    } finally {
      setBusy(false);
    }
  }, [networkMode, getSepoliaContracts, pushCipherLog, pushToast]);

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
    if (!selectedVault) return;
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

    setBusy(true);
    try {
      const { vault } = await getSepoliaContracts();
      const tx = await vault.startHeist(selectedVault.id);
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
      const sessionId = startedLog ? Number(startedLog.args.sessionId) : 1;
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
      pushToast(`Sepolia Heist #${sessionId} active.`);
    } catch (err: any) {
      pushToast(err?.shortMessage || err?.message || "Failed to start heist.");
    } finally {
      setBusy(false);
    }
  }, [selectedVault, networkMode, balance, getSepoliaContracts, pushCipherLog, pushToast]);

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
        const { vault, signer } = await getSepoliaContracts();
        await (await vault.reconSignalPing(session.id, quadrant)).wait();
        const sInfo = await vault.getSessionInfo(session.id);
        const handle: string = sInfo.lastPingHandle;
        const detected = Boolean(await userDecryptHandle(handle, deployments.vaultAddress, signer));
        setSession((prev) =>
          prev
            ? {
                ...prev,
                intelRemaining: Number(sInfo.intelRemaining),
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
        pushCipherLog(`Signal Ping Q${quadrant}`, handle, "PRIVATE (FHE.allow)");
      } catch (err: any) {
        pushToast(err?.shortMessage || err?.message || "Signal Ping failed.");
      } finally {
        setBusy(false);
      }
    },
    [session, selectedVault, networkMode, getSepoliaContracts, pushCipherLog, pushToast]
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
        const { vault, signer } = await getSepoliaContracts();
        await (await vault.reconThermalScan(session.id, isRow, lineIndex)).wait();
        const sInfo = await vault.getSessionInfo(session.id);
        const handle: string = sInfo.lastThermalHandle;
        const count = Number(await userDecryptHandle(handle, deployments.vaultAddress, signer));
        setSession((prev) =>
          prev
            ? {
                ...prev,
                intelRemaining: Number(sInfo.intelRemaining),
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
          "PRIVATE (FHE.allow)"
        );
      } catch (err: any) {
        pushToast(err?.shortMessage || err?.message || "Thermal Scan failed.");
      } finally {
        setBusy(false);
      }
    },
    [session, selectedVault, networkMode, getSepoliaContracts, pushCipherLog, pushToast]
  );

  const handleExecuteBreach = useCallback(async () => {
    if (!session || !selectedVault || selectedSector === null) return;

    if (networkMode === "simulation") {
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
      setActiveTab(null);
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
    try {
      const { vault, signer } = await getSepoliaContracts();
      const addr = await signer.getAddress();
      const enc = await encryptBreachInputs(
        deployments.vaultAddress,
        addr,
        selectedSector,
        selectedTool
      );
      await (
        await vault.executeBreach(session.id, enc.handles[0], enc.handles[1], enc.inputProof)
      ).wait();
      const sInfo = await vault.getSessionInfo(session.id);
      const outcome = Number(
        await userDecryptHandle(sInfo.outcomeHandle, deployments.vaultAddress, signer)
      ) as OutcomeCode;
      const payout = Number(
        BigInt(await userDecryptHandle(sInfo.payoutHandle, deployments.vaultAddress, signer)) /
          DECIMALS
      );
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
            }
          : null
      );
      setActiveTab(null);
      setBreachFlash({
        sector: selectedSector,
        color: outcome === 6 ? "#59b57d" : outcome === 4 ? "#d98e32" : "#c74646",
        id: Date.now(),
      });
      pushCipherLog("Breach Outcome (euint8)", sInfo.outcomeHandle, "PUBLIC DECRYPT");
      pushCipherLog("ERC-7984 Payout (euint64)", sInfo.payoutHandle, "PRIVATE (FHE.allow)");
    } catch (err: any) {
      pushToast(err?.shortMessage || err?.message || "Breach failed.");
    } finally {
      setBusy(false);
    }
  }, [
    session,
    selectedVault,
    selectedSector,
    selectedTool,
    networkMode,
    getSepoliaContracts,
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
      const newId = vaults.length + 1;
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
      const { vault, signer } = await getSepoliaContracts();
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
      pushToast(`Encrypted vault ${codename} deployed to Sepolia.`);
      setActiveTab("vaults");
    } catch (err: any) {
      pushToast(err?.shortMessage || err?.message || "Deployment failed.");
    } finally {
      setBusy(false);
    }
  }, [
    architectDraft,
    networkMode,
    balance,
    vaults.length,
    walletAddress,
    getSepoliaContracts,
    pushCipherLog,
    pushToast,
  ]);

  const outcomeInfo =
    session?.resolved && session.outcomeCode !== undefined
      ? OUTCOME_META[session.outcomeCode]
      : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#141210] select-none">
      {/* Full-Viewport 3D Isometric Night Reserve Compound */}
      <VaultScene3D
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
      />

      {/* Top Art-Deco Ribbon & Frameless Objective */}
      <TopRibbon
        networkMode={networkMode}
        onToggleNetworkMode={(m) => {
          setNetworkMode(m);
          setSession(null);
          pushToast(m === "sepolia" ? "Sepolia Live FHEVM active." : "Simulation mode active.");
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

      {/* Collapsible Contextual Dossier (Right) */}
      <DossierPanel
        activeTab={activeTab}
        onClose={() => setActiveTab(null)}
        vaults={vaults}
        selectedVaultId={selectedVaultId}
        onSelectVault={(id) => {
          setSelectedVaultId(id);
          setSession(null);
          setSelectedSector(null);
        }}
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

      {/* Bottom Art-Deco Medallion Bar & Primary Action */}
      <BottomTrack
        activeTab={activeTab}
        onSelectTab={setActiveTab}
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

      {/* Mission Outcome Banner */}
      {session?.resolved && outcomeInfo && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-30 deco-panel w-[420px] max-w-[92vw]">
          <div
            className={`px-4 py-2 flex items-center justify-between font-display text-xs font-extrabold tracking-[0.18em] ${
              outcomeInfo.tone === "emerald"
                ? "bg-[#59b57d] text-[#0c1610]"
                : outcomeInfo.tone === "amber"
                ? "bg-[#d98e32] text-[#171108]"
                : "bg-[#c74646] text-[#1c0a0a]"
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
            <span className="font-mono">+{session.payoutAmount?.toLocaleString() ?? 0} cSYP</span>
          </div>
          <div className="p-4 flex items-center justify-between gap-4">
            <p className="text-xs text-[#d6c8ae] leading-relaxed">{outcomeInfo.subtitle}</p>
            <button
              onClick={handleStartHeist}
              className="shrink-0 deco-header px-3.5 py-2 font-display text-[11px] font-bold tracking-wider flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              RETRY
            </button>
          </div>
        </div>
      )}

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 deco-ribbon px-4 py-1.5 font-mono text-xs text-[#f2e2be]">
          {toast}
        </div>
      )}
    </div>
  );
}
