# SYPHON — Encrypted Onchain Heist Protocol

**Built for Zama Developer Program — Mainnet Season 5 (Confidential Gaming)**

SYPHON is a 3D isometric, async-PvP encrypted heist game powered by the **Zama Protocol (FHEVM)** and **ERC-7984** confidential tokens.

Architects design encrypted 4×4 vaults backed by confidential `cSYP` (ERC-7984) bounties. Crews stake `cSYP`, run private FHE recon scans decrypted exclusively for their wallet (`FHE.allow`), choose a Specialist Tool, and execute a single-transaction homomorphic breach to syphon **50%** of the vault's confidential stash — while failed robberies never leak the vault's blueprint.

---

## Why SYPHON Cannot Exist on a Transparent Blockchain

On a public chain, a vault's defenses, treasure coordinates, guard patrols, and bounty size are readable in storage — any attacker would rob the vault in one transaction.

In **SYPHON**, confidentiality is load-bearing across the entire game loop:

| Game Layer | Zama FHEVM Primitive | Confidentiality Guarantee |
| :--- | :--- | :--- |
| **Vault Blueprint** (`vaultPos`, `decoyPos`, `laser1Pos`, `laser2Pos`) | `FHE.fromExternal` / `euint8` | Encrypted client-side; never exposed even after failed heists. |
| **Trustless Syndicate Vaults** | `FHE.randEuint8(16)` | Entire defense layout rolled onchain — not even the deployer knows it. |
| **Dynamic Guard Patrols** | `FHE.randEuint8(16)` per heist | Fresh encrypted guard sector rolled on every `startHeist()`. |
| **Private Recon Scans** (Signal Ping & Thermal Scan) | Homomorphic bit/eq ops + `FHE.allow(clue, crew)` | Only the crew that paid for the scan can decrypt the result via `@zama-fhe/relayer-sdk`. |
| **Breach Resolution** (Target Sector + Specialist Tool) | `FHE.eq`, `FHE.and`, `FHE.or`, `FHE.select` | Target & tool stay encrypted; only the Outcome Code is revealed. |
| **Stakes, Bounties & Payouts (`cSYP`)** | **ERC-7984** (`SyphonCredit`) + `FHE.shr` | Confidential token transfers; 50% syphon payout settles homomorphically without leaking balances. |

---

## Repository Structure

```text
syphon/
├── contracts/                  # Hardhat + @fhevm/solidity + OpenZeppelin ERC-7984
│   ├── contracts/
│   │   ├── SyphonCredit.sol    # ERC-7984 confidential token (cSYP) with testnet faucet
│   │   └── SyphonVault.sol     # Core FHEVM heist engine (Architect + Crew + Syndicate)
│   ├── scripts/deploy.ts       # Deploys contracts, seeds 3 Syndicate Vaults, exports addresses
│   └── test/SyphonVault.test.ts# End-to-end FHEVM mock test suite
└── web/                        # React + TypeScript + Three.js (R3F) + Bloom + Relayer SDK
    └── src/
        ├── components/         # 3D Isometric Vault Scene, HUD panels, FHE Ciphertext Stream
        ├── contracts/          # ABIs & deployed addresses
        └── lib/                # Zama Relayer SDK wrapper & local Simulation engine
```

---

## Quick Start

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Compile & Test FHEVM Smart Contracts
```bash
pnpm test
```

### 3. Run the 3D Frontend Locally
```bash
pnpm dev
```
Open `http://localhost:5173`. You can play immediately in **Simulation Mode** or switch to **Sepolia Live** after deploying.

### 4. Deploy to Sepolia Testnet
Copy `contracts/.env.example` to `contracts/.env`, set your `SEPOLIA_RPC_URL` and `PRIVATE_KEY`, then run:
```bash
pnpm deploy:sepolia
```
This deploys `SyphonCredit` and `SyphonVault`, seeds 3 trustless Syndicate Vaults (`OBSIDIAN-01`, `NEON-CITADEL`, `BLACK-SPIRE`), and automatically writes the deployed addresses to `web/src/contracts/deployments.json`.
