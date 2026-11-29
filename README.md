# SYPHON — Encrypted Woodland Heist RPG

**Built for Zama Developer Program — Mainnet Season 5 (Confidential Gaming)**

SYPHON is a 16-bit pixel-art, async-PvP encrypted heist RPG powered by the **Zama Protocol (FHEVM)** and **ERC-7984** confidential tokens.

Explore four distinct handcrafted woodland realms as a cloaked Rogue, scout 16 unique organically placed cottages using private FHE dowsing spells (`FHE.allow`), choose your Specialist Gear, and execute a single-transaction homomorphic breach to syphon **50%** of a hidden shrine's confidential `cSYP` stash — or become an Architect and fortify your own encrypted realm.

---

## World & Gameplay Highlights

- **4 Distinct Explorable Realms (Multi-Biome Overworlds):** Every encrypted Shrine is its own handcrafted `4600×3200` pixel-art Land with unique geography, water features, village centerpieces, and weather:
  - **Oakhaven Glade** (*Sunlit Spring Woodland*) — Crystal pond with swimming duck & wooden fishing pier, winding creek bridge, multi-crop gardens, golden wheat field, and Wishing Well plaza.
  - **Belltower Highlands** (*Amber Autumn Ridge*) — Broad NE-to-SW mountain river crossed by two wooden bridges, sprawling western wheat terraces, highland campfire outpost, and drifting autumn leaves.
  - **Eldermill Frostvale** (*Moonlit Winter Snows*) — Vast northern frozen glacial lake with a central Waystone snow island, southern timber lumber camp, frost runestone plaza, and falling pixel snow.
  - **Mossglow Sanctuary** (*Enchanted Twilight Grove*) — South-east crescent lagoon moat, ancient rune grove, mossy shrine centerpiece, and glowing fireflies.
- **2D Game Physics & Living Details:**
  - **4-Direction Pixel Rogue** (`WASD` / Arrow keys to walk, `Shift` to sprint, `Space` / `E` to interact, click-to-move) with smooth velocity inertia, turn-rate hysteresis, and sliding collision physics (solid water, bridge railings, building foundations, trees, and mountain bases).
  - **3D Recessed Water & Rolling Wind:** Layered sunken embankments with cast shadows, strictly in-water downstream currents, bridge foam eddies, leaping fish splashes, and coherent rolling wind gusts across weeping willows, autumn maples, giant cedars, and northern mountain ridges.
  - **Interactive Quests, Lore & NPCs:** Auto-tracked Guild Quests, readable world landmarks (Ancient Waystone, Guild Quest Board, Wishing Well, Old Strawhat), living village NPCs & critters with proximity whispers, interactive parchment Minimap, and a **Display & Declutter** settings menu (including Minimal HUD Mode).

---

## Why SYPHON Cannot Exist on a Transparent Blockchain

On a public chain, a shrine's defenses, relic coordinates, guard patrols, and bounty size are readable in storage — any attacker would rob it in one transaction.

In **SYPHON**, confidentiality is load-bearing across the entire game loop:

| Game Layer | Zama FHEVM Primitive | Confidentiality Guarantee |
| :--- | :--- | :--- |
| **Shrine Blueprint** (`vaultPos`, `decoyPos`, `laser1Pos`, `laser2Pos`) | `FHE.fromExternal` / `euint8` | Encrypted client-side; never exposed even after failed raids. |
| **Trustless Syndicate Realms** | `FHE.randEuint8(16)` | Entire defense layout rolled onchain — not even the deployer knows it. |
| **Dynamic Sentinel Patrols** | `FHE.randEuint8(16)` per raid | Fresh encrypted patrol sector rolled on every `startHeist()`. |
| **Private Recon Spells** (Signal Ping & Thermal Scan) | Homomorphic bit/eq ops + `FHE.allow(clue, crew)` | Only the raider who paid for the scan can decrypt the result via `@zama-fhe/relayer-sdk`. |
| **Breach Resolution** (Target Cottage + Specialist Gear) | `FHE.eq`, `FHE.and`, `FHE.or`, `FHE.select` | Target & gear stay encrypted; only the Outcome Code is revealed. |
| **Stakes, Top-Ups, Refunds & Payouts (`cSYP`)** | **ERC-7984** (`SyphonCredit`) + `FHE.shr` | Confidential token transfers; 50% syphon payout, `topUpVault`, and `deactivateVault` settle homomorphically without leaking balances. |

---

## Repository Structure

```text
syphon/
├── contracts/                     # Hardhat + @fhevm/solidity (0.11.1) + OpenZeppelin ERC-7984
│   ├── contracts/
│   │   ├── SyphonCredit.sol       # ERC-7984 confidential token (cSYP, 6 decimals) with faucet
│   │   └── SyphonVault.sol        # Core FHEVM heist engine (Architect + Crew + Syndicate)
│   ├── scripts/deploy.ts          # Deploys contracts, seeds 3 Syndicate Realms, writes deployments.json
│   └── test/SyphonVault.test.ts   # End-to-end FHEVM mock test suite (10 passing tests)
└── web/                           # React + TypeScript + HTML5 2D Pixel-Art Engine + Relayer SDK
    └── src/
        ├── components/
        │   ├── VillageTilemapEngine.tsx  # 60fps Y-sorted pixel-art overworld, physics, water, wind & minimap
        │   ├── QuestLoreModal.tsx        # Interactive Guild Quests & FHEVM Storybook Lore
        │   ├── TopRibbon.tsx             # Rogue card, cSYP balance, 3-step guided raid bar
        │   ├── BottomTrack.tsx           # Action dock & primary raid CTA
        │   ├── DossierPanel.tsx          # Shrines, Scout & Gear, Build Shrine, Cipher Scroll
        │   └── TitleOverlay.tsx          # Atmospheric title screen
        ├── contracts/                    # ABIs & deployed addresses
        └── lib/
            ├── assets.ts                 # Cloudflare R2 asset URL resolver (VITE_ASSETS_BASE_URL)
            ├── sprites.ts                # Magenta chroma-key & pixel-art sprite atlas slicer
            ├── fhe.ts                    # Zama Relayer SDK encryption & user decryption wrapper
            ├── chain.ts                  # Sepolia wallet, operator approval & live vault loader
            ├── simulator.ts              # Local instant-play FHE simulation engine
            └── sfx.ts                    # Web Audio synthesized SFX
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

### 3. Run the Frontend Locally
```bash
pnpm dev
```
Open `http://localhost:5173`. Play immediately in **Simulation Mode**, or switch to **Sepolia Live** once contracts are deployed.

> **Asset Hosting (Cloudflare R2):** Sprite sheets are hosted on Cloudflare R2 rather than committed to Git to keep the repository lightweight. You can override the asset CDN URL via `VITE_ASSETS_BASE_URL` in `web/.env`.

### 4. Build for Production
```bash
pnpm --filter @syphon/web build
```

### 5. Deploy to Sepolia Testnet
Copy `contracts/.env.example` to `contracts/.env`, set your `SEPOLIA_RPC_URL` and `PRIVATE_KEY`, then run:
```bash
pnpm deploy:sepolia
```
This deploys `SyphonCredit` and `SyphonVault`, seeds 3 trustless Syndicate Realms, and writes the deployed addresses to `web/src/contracts/deployments.json`.
