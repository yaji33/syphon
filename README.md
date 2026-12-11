# Syphon

A 16-bit pixel-art, async-PvP encrypted woodland heist RPG powered by **Zama FHEVM** (`@fhevm/solidity@0.11.1`) and **OpenZeppelin ERC-7984** (`cSYP`).

Players explore four woodland realms, run private homomorphic reconnaissance scans against hidden 4x4 shrine layouts, equip specialist gear, execute branchless encrypted breaches, and cryptographically verify round fairness onchain.

- **Play Live:** https://syphon.jaybombales85.workers.dev *(desktop browser)*
- **Network:** Ethereum Sepolia (`chainId: 11155111`)

> **Disclaimer:** This project is not audited, endorsed or operated by Zama. Use at your own risk.

---

## How to Play on Sepolia

### Prerequisites
- A desktop browser with MetaMask (or any EIP-1193 wallet) switched to **Ethereum Sepolia**.
- A small amount of Sepolia ETH for gas ([Google Cloud Sepolia Faucet](https://cloud.google.com/application/web3/faucet/ethereum/sepolia)).

### Step-by-Step Gameplay
1. **Enter the Realm:** Open https://syphon.jaybombales85.workers.dev and click **Play on Sepolia** *(or **Practice Offline** to try the client-side simulation without a wallet)*.
2. **Mint Confidential `cSYP`:** Click **`+1K`** in the top-left character card to claim **1,000 confidential `cSYP`** (once every 24 hours per address). Your balance stays encrypted onchain and can be masked or revealed anytime using the eye toggle.
3. **Start a Raid:** Pick a realm (`Oakhaven Glade`, `Belltower Highlands`, `Eldermill Frostvale`, or `Mossglow Sanctuary`) and click **Raid**.
   - On your first raid, MetaMask prompts once to approve `SyphonVault` as your ERC-7984 operator.
   - Starting a raid stakes the realm's entry fee and rolls fresh encrypted randomness onchain via `FHE.randEuint8(16)`.
4. **Scout (`[2]`):** You receive **2 Intel** per raid. Sign **once** (EIP-712 re-encryption session cached for 24 hours across both contracts) to privately decrypt your clues:
   - **Dowse (`Signal Ping`):** Checks whether the hidden Relic is inside a 2x2 quadrant (`NW`, `NE`, `SW`, `SE`).
   - **Danger (`Thermal Scan`):** Counts how many hazards (2 Runic Wards + 1 patrolling Sentinel) sit along a chosen Row or Column.
5. **Equip Gear & Open a Building:** Choose one specialist tool, click a village building (or walk to it with `WASD` + `Shift`), and click **Open**:

| Gear | Contract Tool | Countermeasure |
| --- | --- | --- |
| **Ward Disarmer** | `TOOL_EMP_JAMMER` (`1`) | Neutralizes encrypted Runic Ward traps on your target building |
| **Shadow Cloak** | `TOOL_OPTICAL_CLOAK` (`2`) | Slips past the onchain-random patrolling Sentinel |
| **Trickster Charm** | `TOOL_DECOY_SPOOFER` (`3`) | Refunds your `cSYP` entry stake if you open a Mimic shrine |
| **No Gear** | `TOOL_NONE` (`0`) | Unassisted entry with no trap or sentinel protection |

6. **Verify Fairness:** After settlement, click **Verify Round Fairness** on the outcome card to decrypt the onchain rolled coordinates via Zama KMS and confirm the result matches the contract rules.
7. **Build Your Own Shrine (`[3]`):** Hide a Relic, Mimic, and 2 Runic Wards on a 4x4 grid, fund an encrypted `cSYP` stash, and collect entry fees from failed raiders.

### Controls
- `WASD` / Arrow keys: Walk (`Shift` to run)
- Scroll wheel: Zoom (`1x` to `2.2x`) | Click-drag or click minimap: Pan camera
- `[1]` Shrines | `[2]` Scout | `[3]` Build | `[4]` Cipher Scroll | `[R]` Reset Camera | `[M]` Mute | `[Esc]` Close modals

---

## Architecture

```mermaid
flowchart LR
    A["Browser Client (Vite + React + 2D Canvas)"] -->|1. Encrypt target & tool + EIP-712 auth| B["@zama-fhe/relayer-sdk/web"]
    B -->|2. Encrypted inputs & proofs| C["SyphonVault.sol (Sepolia FHEVM)"]
    C -->|3. Confidential stake / payout| D["SyphonCredit.sol (ERC-7984 cSYP)"]
    C -->|4. FHE.randEuint8 & FHE.select| E["Zama FHEVM Coprocessor"]
    E -->|5. Private FHE.allow clues & post-round publicDecrypt| B
    A -->|Sprite sheets /media/*| F["Cloudflare Worker Proxy -> Private R2"]
```

### Repository Layout
```text
syphon/
├── contracts/
│   ├── contracts/
│   │   ├── SyphonCredit.sol       # ERC-7984 cSYP token (owner-only seed mint + 24h faucet)
│   │   └── SyphonVault.sol        # Encrypted heist engine, per-session rolls, fairness reveal
│   ├── scripts/
│   │   ├── deploy.ts              # Deploys contracts, seeds 4 Syndicate realms, writes deployments.json
│   │   └── play-sepolia.ts        # Live Sepolia end-to-end heist verification script
│   └── test/
│       └── SyphonVault.test.ts    # 11 Hardhat FHEVM unit tests
└── web/
    ├── src/
    │   ├── lib/fhe.ts             # Relayer SDK instance, 24h cached EIP-712 auth, retry/backoff, publicDecrypt
    │   ├── lib/chain.ts           # Ethers v6 Sepolia signer, ERC-7984 operator approval, error mapping
    │   ├── lib/sprites.ts         # 16-bit sprite atlas, GPU caching, async biome snow/foliage theming
    │   └── components/            # 2D Tilemap RPG engine, HUD, Quests/Lore, MobileGate
    ├── worker/index.ts            # Cloudflare Worker private R2 /media/* proxy (403 hotlink/direct protection)
    ├── public/_headers            # Production COOP/COEP headers for FHEVM WASM threads
    └── wrangler.jsonc             # Cloudflare Workers Static Assets + R2 binding
```

---

## Confidentiality & Fairness Design

| Onchain State | Type | Access Control & Lifecycle |
| --- | --- | --- |
| **Syndicate Session Layout** (`vaultPos`, `decoyPos`, `laser1Pos`, `laser2Pos`) | `euint8` | Rolled fresh via `FHE.randEuint8(16)` on every `startHeist` with homomorphic anti-collision (`decoyPos != vaultPos`). Contract-only during play; revealed via `FHE.makePubliclyDecryptable` after `executeBreach` for fairness checks. |
| **Player-Built Vault Layout** | `euint8` | Encrypted client-side via `FHE.fromExternal`. Visible only to the contract and the Architect while active; revealed publicly when closed (`deactivateVault`). Player shrines keep a fixed layout until closed, so architects should close and redeploy after a crack; Syndicate shrines re-roll every session. |
| **Patrolling Sentinel (`guardPos`)** | `euint8` | Rolled fresh via `FHE.randEuint8(16)` on every `startHeist`. Contract-only during play; revealed publicly after `executeBreach`. |
| **Recon Clues** (`lastPingResult`, `lastThermalResult`) | `ebool` / `euint8` | Granted strictly to `msg.sender` via `FHE.allow` and gated on encrypted `s.funded` so unfunded sessions cannot probe layouts. |
| **Breach Inputs** (`target`, `tool`) | `externalEuint8` | Encrypted client-side with ZK input proofs; resolved branchlessly via `FHE.select`. |
| **Outcome & Payout** | `euint8` / `euint64` | Outcome allowed only to `crew` and `architect`. Payout allowed only to `crew`. Both crew and architect ERC-7984 transfers always execute (transferring encrypted `0` on the non-winning branch). |
| **Stashes & Balances** | `euint64` (ERC-7984) | Player-built vault stashes are encrypted (`externalEuint64`). Seeded house Syndicate initial stashes use `plainBounty` on deploy; all subsequent syphons and player balances stay confidential. |

---

## Verified Sepolia Contracts & Live Round

Both contracts are deployed and source-verified on Sepolia Etherscan:

| Contract | Address | Status |
| --- | --- | --- |
| **SyphonCredit (`cSYP`)** | `0xE863Bc6aec5b05eB10550cd913a0Ed9828900417` | [Verified Source](https://sepolia.etherscan.io/address/0xE863Bc6aec5b05eB10550cd913a0Ed9828900417#code) |
| **SyphonVault** | `0x7f50Ad216733596a5B77221Ea9406D2A2a6d4773` | [Verified Source](https://sepolia.etherscan.io/address/0x7f50Ad216733596a5B77221Ea9406D2A2a6d4773#code) |

### Verified End-to-End Round on Sepolia (`Session #1`)
| Step | Function | Transaction | Gas |
| --- | --- | --- | ---: |
| 1 | `startHeist(1)` | [`0xd9a3b92a...200602`](https://sepolia.etherscan.io/tx/0xd9a3b92a34f06cf84df46f87de04efe6132d69caadc2ad56b7fbda1066200602) | 3,107,136 |
| 2 | `reconSignalPing(1, 0)` | [`0xa5a85cb6...83604e`](https://sepolia.etherscan.io/tx/0xa5a85cb6cdf6e5928230e51c4b4563712e561a05c369238fce00c5709883604e) | 567,083 |
| 3 | `reconThermalScan(1, true, 1)` | [`0x3ae20d7d...9b1ce2`](https://sepolia.etherscan.io/tx/0x3ae20d7de3e7e6a7a50701d7f5346e348051d9484a6f4248acaa103ad49b1ce2) | 659,617 |
| 4 | `executeBreach(1)` | [`0xc0d3c111...2b5f69`](https://sepolia.etherscan.io/tx/0xc0d3c111f61214ed4820bbbf0f64e9f094b048803aabb0f7949786ea382b5f69) | 4,724,952 |

---

## Tests & Local Development

### Run Locally
```bash
pnpm install
pnpm test                          # Run all 11 Hardhat FHEVM contract tests
pnpm dev                           # Start Vite frontend at http://localhost:5173
pnpm --filter @syphon/web build    # Type-check and build production bundle
pnpm deploy:sepolia                # Deploy contracts to Sepolia (requires contracts/.env)
```

### Passing Contract Test Suite (`11/11`)
Run `pnpm test` to execute `contracts/test/SyphonVault.test.ts` against the FHEVM Hardhat plugin:
1. Mints confidential `cSYP` via faucet and decrypts balance for owner only.
2. Creates an encrypted custom vault, runs private recon scans, cracks the vault, transfers 50% stash + fee, and verifies rival accounts cannot decrypt clues or payouts.
3. Settles the Guard outcome and Architect reward (plus HCU & gas bounds check).
4. Settles the Laser/Ward outcome and Architect reward.
5. Settles the Decoy/Mimic outcome and Architect reward.
6. Settles the Spoofed Decoy outcome and refunds the entry stake.
7. Settles the Empty Sector outcome and Architect reward.
8. Credits actual ERC-7984 deposits, restricts vault closure to Architect, and refunds bounty + pending stake once.
9. Gates recon and settlement on actual stake received (`s.funded`) and exposes `fundedHandle` to crew.
10. Spawns a Syndicate Vault (owner-only), verifies distinct per-session encrypted layout handles, blocks non-crew from decrypting `guardPos` pre-breach, and verifies post-breach `publicDecrypt` fairness handles.
11. Enforces owner-only `mintPlain` and the 24-hour `claimFaucet()` cooldown.
