# Syphon — Encrypted Woodland Heist RPG

**Built for the Zama Developer Program — Mainnet Season 5**

Syphon is a 16-bit pixel-art, async-PvP encrypted woodland heist RPG powered by **Zama FHEVM** (`@fhevm/solidity@0.11.1`) and **OpenZeppelin ERC-7984** (`cSYP` confidential token). Players explore four distinct woodland realms, run private homomorphic reconnaissance scans against hidden shrine layouts, choose a specialist tool, execute oblivious branchless breaches, and cryptographically verify round fairness onchain.

- **Live Demo:** https://syphon.jaybombales85.workers.dev *(Desktop browser recommended)*
- **3-Minute Pitch Video:** *(link to be added before final submission)*
- **X Launch Thread:** *(link to be added before final submission)*

---

## Live Ethereum Sepolia Deployment

| Contract | Address | Explorer |
| --- | --- | --- |
| **SyphonCredit (`cSYP`, ERC-7984)** | `0xE863Bc6aec5b05eB10550cd913a0Ed9828900417` | [View on Sepolia Etherscan](https://sepolia.etherscan.io/address/0xE863Bc6aec5b05eB10550cd913a0Ed9828900417) |
| **SyphonVault** | `0x7f50Ad216733596a5B77221Ea9406D2A2a6d4773` | [View on Sepolia Etherscan](https://sepolia.etherscan.io/address/0x7f50Ad216733596a5B77221Ea9406D2A2a6d4773) |

**Seeded Onchain Syndicate Realms (4 total):** `OAKHAVEN` (Tier 1, 25 cSYP), `BELLTOWER` (Tier 2, 50 cSYP), `ELDERMILL` (Tier 3, 100 cSYP), and `MOSSGLOW` (Tier 2, 40 cSYP).

### Verified End-to-End Onchain Heist Round (Sepolia)

The full FHEVM heist loop (onchain randomness, private recon, encrypted breach, ERC-7984 settlement, and post-round fairness reveal) has been executed and verified live on Sepolia:

| Step | Action | Sepolia Transaction | Gas Used |
| --- | --- | --- | ---: |
| 1 | `startHeist(1)` — ERC-7984 stake + 5x `FHE.randEuint8(16)` rolls | [`0xd9a3b92a...200602`](https://sepolia.etherscan.io/tx/0xd9a3b92a34f06cf84df46f87de04efe6132d69caadc2ad56b7fbda1066200602) | 3,107,136 |
| 2 | `reconSignalPing(1, 0)` — Private homomorphic quadrant ping | [`0xa5a85cb6...83604e`](https://sepolia.etherscan.io/tx/0xa5a85cb6cdf6e5928230e51c4b4563712e561a05c369238fce00c5709883604e) | 567,083 |
| 3 | `reconThermalScan(1, true, 1)` — Private homomorphic row hazard count | [`0x3ae20d7d...9b1ce2`](https://sepolia.etherscan.io/tx/0x3ae20d7de3e7e6a7a50701d7f5346e348051d9484a6f4248acaa103ad49b1ce2) | 659,617 |
| 4 | `executeBreach(1)` — Branchless `FHE.select` combat + ERC-7984 payout + fairness reveal | [`0xc0d3c111...2b5f69`](https://sepolia.etherscan.io/tx/0xc0d3c111f61214ed4820bbbf0f64e9f094b048803aabb0f7949786ea382b5f69) | 4,724,952 |

---

## Why This Game Could Not Exist on a Transparent Chain

On a standard transparent blockchain, every storage slot and transaction input is public:
- A player's hidden shrine coordinates (`vaultPos`, `decoyPos`, `laser1Pos`, `laser2Pos`) would be readable from storage immediately.
- A raider's reconnaissance clues would leak to every observer in the mempool and event logs.
- A naive commit-reveal scheme breaks down for persistent multi-player vaults and cannot evaluate private partial queries (like "is the relic in Quadrant NW?" or "how many hazards lie along Row 1?") without revealing the underlying board.

With **Zama FHEVM** and **ERC-7984**, Syphon keeps the board, recon clues, breach inputs, outcomes, and token balances encrypted end-to-end while still settling everything atomically in Solidity.

---

## Confidentiality Design & Threat Model

| State / Value | Solidity Type | Visibility & ACL Rules |
| --- | --- | --- |
| **Syndicate Session Blueprint** (`vaultPos`, `decoyPos`, `laser1Pos`, `laser2Pos`) | `euint8` | Rolled fresh via `FHE.randEuint8(16)` on **every** `startHeist` (anti-brute-force). Contract-only during the heist; made publicly decryptable **only after** `executeBreach` resolves so anyone can verify fairness. |
| **Player-Built Vault Blueprint** | `euint8` | Encrypted client-side via `FHE.fromExternal`. Allowed only to the contract and the Architect during active play; revealed publicly only when the Architect closes the vault (`deactivateVault`). |
| **Patrolling Guard (`guardPos`)** | `euint8` | Rolled fresh via `FHE.randEuint8(16)` on every `startHeist`. Contract-only during play; revealed via `FHE.makePubliclyDecryptable` after `executeBreach` for round fairness verification. |
| **Recon Clues** (`lastPingResult`, `lastThermalResult`) | `ebool` / `euint8` | Granted strictly to `msg.sender` via `FHE.allow`. Rival accounts cannot decrypt another raider's clues. Gated by encrypted `s.funded` so unfunded sessions cannot probe layouts. |
| **Breach Target & Tool** | `externalEuint8` | Encrypted client-side with zero-knowledge input proof; evaluated branchlessly via `FHE.select`. |
| **Heist Outcome & Payout** | `euint8` / `euint64` | Outcome allowed only to `crew` and `architect` (never broadcast publicly). Payout allowed only to `crew`. Both crew and architect transfers always execute (transferring encrypted `0` on the non-winning branch) to prevent transfer-log side channels. |
| **Bounty Stash & Player Balances** | `euint64` (ERC-7984) | Player-built vault bounties are encrypted (`externalEuint64`). Seeded house Syndicate initial bounties are passed on deploy (`plainBounty`), while all subsequent syphons and player balances remain confidential ERC-7984 handles. |

### Onchain Randomness & Verifiable Fairness

1. **Trustless Onchain Rolls:** Every `startHeist` rolls a fresh `guardPos` via `FHE.randEuint8(16)` (and Syndicate vaults roll all 4 blueprint coordinates fresh per session with homomorphic anti-collision ensuring `decoyPos != vaultPos`).
2. **Post-Round Public Reveal:** Once `executeBreach` settles, the contract calls `FHE.makePubliclyDecryptable` on `s.guardPos` (and on all 4 ephemeral Syndicate coordinates).
3. **In-Game Verification:** Clicking **Verify Round Fairness** on the outcome card calls `getSessionFairnessHandles(sessionId)` + Zama KMS `publicDecrypt`, displaying the exact rolled Guard, Relic, Mimic, and Ward coordinates alongside a direct Sepolia Etherscan link.

---

## How to Play on Sepolia

1. **Get Sepolia ETH** for gas from any Ethereum Sepolia faucet.
2. Open https://syphon.jaybombales85.workers.dev and click **Play on Sepolia** *(or **Practice Offline** for instant local simulation)*.
3. Connect MetaMask on **Ethereum Sepolia** and click **`+1K`** in the top-left pouch to claim **1,000 confidential `cSYP`** (24-hour per-address cooldown).
4. **Start a Raid:** Click **Raid · 25 cSYP** (approves `SyphonVault` as your ERC-7984 operator on first play, stakes your entry fee, and rolls fresh encrypted randomness).
5. **Scout (`[2]`):** Spend your 2 private Intel scans:
   - **Signal Ping (`Dowse`):** Checks if the hidden Relic is in a 2x2 quadrant (`NW`, `NE`, `SW`, `SE`).
   - **Thermal Scan (`Danger`):** Counts how many hazards (2 Wards + 1 Patrol Guard) lie along a Row or Column.
   - Sign **once** (EIP-712 re-encryption session cached for 24h across both `SyphonCredit` and `SyphonVault`).
6. **Pick & Open:** Choose a specialist tool (`Ward Disarmer` / EMP Jammer, `Shadow Cloak` / Optical Cloak, or `Trickster Charm` / Decoy Spoofer), pick a village building, and execute the encrypted breach.
7. **Verify Fairness:** Click **Verify Round Fairness** on the outcome card to decrypt the onchain rolled coordinates via Zama KMS.
8. **Build (`[3]`):** Hide your own encrypted 4x4 Shrine with a confidential `cSYP` stash and collect entry fees from failed raiders.

---

## Architecture & Repository Structure

```text
syphon/
├── contracts/
│   ├── contracts/
│   │   ├── SyphonCredit.sol       # ERC-7984 confidential cSYP token (owner-only seed mint + 24h faucet)
│   │   └── SyphonVault.sol        # FHEVM heist engine (per-session Syndicate rolls, branchless settlement, fairness reveal)
│   ├── scripts/
│   │   ├── deploy.ts              # Deploys contracts, seeds 4 Syndicate vaults, writes web/src/contracts/deployments.json
│   │   └── play-sepolia.ts        # Live Sepolia end-to-end verification script
│   └── test/
│       └── SyphonVault.test.ts    # 11 Hardhat FHEVM unit tests (all outcomes, ACL isolation, fairness, cooldowns)
└── web/
    ├── src/
    │   ├── lib/fhe.ts             # @zama-fhe/relayer-sdk/web (single 24h EIP-712 auth, retry/backoff, publicDecrypt)
    │   ├── lib/chain.ts           # ethers v6 Sepolia signer, ERC-7984 operator approval, error decoder
    │   ├── lib/sprites.ts         # 16-bit pixel-art atlas, GPU caching, async biome snow/foliage theming
    │   └── components/            # 2D Tilemap RPG engine (4 biomes), HUD, Quest/Lore modal, MobileGate
    ├── worker/index.ts            # Cloudflare Worker private R2 /media/* proxy (403 direct-download protection)
    ├── public/_headers            # Production COOP/COEP headers for FHEVM WASM threads
    └── wrangler.jsonc             # Cloudflare Workers Static Assets + private R2 binding
```

### Local Development & Testing

```bash
pnpm install
pnpm test                          # Run 11 Hardhat FHEVM contract tests
pnpm dev                           # Launch Vite frontend on http://localhost:5173
pnpm --filter @syphon/web build    # Type-check & build production bundle
pnpm deploy:sepolia                # Deploy contracts to Ethereum Sepolia (requires contracts/.env)
```

### Known Limitations & Mechanics Notes
- **Player-Built Vault Persistence:** Syndicate vaults roll a fresh encrypted 4x4 layout on every `startHeist`, preventing cross-session brute-forcing. Player-built vaults retain their Architect's layout until closed (`deactivateVault`), meaning an Architect who notices a breach can close the vault to reclaim the remaining encrypted bounty and deploy a fresh layout.
- **Laser-on-Vault Synergy:** On Syndicate rolls, a Ward/Laser can occasionally land on the same sector as the Relic (~12% of rolls), making that sector crackable specifically with the `Ward Disarmer` (EMP Jammer) tool.
- **Desktop Viewport:** Syphon is designed for keyboard (`WASD` + `Shift`), scroll zoom, and wide woodland maps; mobile viewports (`< 900px`) display a desktop notice screen.
- **Asset Hosting:** Sprite sheets are hosted privately on Cloudflare R2 and served through `/media/*` with same-origin & navigation checks (never committed to Git).
