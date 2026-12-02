import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  if (!deployer) {
    throw new Error("No deployer signer found. Set PRIVATE_KEY and SEPOLIA_RPC_URL in contracts/.env");
  }
  console.log("Deploying Syphon with account:", deployer.address);

  const CreditFactory = await ethers.getContractFactory("SyphonCredit");
  const credit = await CreditFactory.deploy();
  await credit.waitForDeployment();
  const creditAddress = await credit.getAddress();
  console.log("SyphonCredit (cSYP) deployed to:", creditAddress);

  const VaultFactory = await ethers.getContractFactory("SyphonVault");
  const vault = await VaultFactory.deploy(creditAddress);
  await vault.waitForDeployment();
  const vaultAddress = await vault.getAddress();
  console.log("SyphonVault deployed to:", vaultAddress);

  // Mint initial cSYP to deployer and approve SyphonVault as ERC-7984 operator
  const seedTotal = 7_500_000_000n; // 7,500 cSYP (6 decimals)
  await (await credit.mintPlain(deployer.address, seedTotal)).wait();
  const maxExpiry = (1n << 48n) - 1n;
  await (await credit.setOperator(vaultAddress, maxExpiry)).wait();

  // Seed 4 trustless Woodland Syndicate Vaults with onchain FHE.rand blueprints
  const syndicateVaults = [
    { codename: "OAKHAVEN", tier: 1, entryFee: 25_000_000n, bounty: 500_000_000n },
    { codename: "BELLTOWER", tier: 2, entryFee: 50_000_000n, bounty: 1_200_000_000n },
    { codename: "ELDERMILL", tier: 3, entryFee: 100_000_000n, bounty: 2_500_000_000n },
    { codename: "MOSSGLOW", tier: 2, entryFee: 40_000_000n, bounty: 900_000_000n },
  ];

  for (const v of syndicateVaults) {
    const tx = await vault.spawnSyndicateVault(v.codename, v.tier, v.entryFee, v.bounty);
    await tx.wait();
    console.log(`Spawned Syndicate Vault: ${v.codename} (Tier ${v.tier})`);
  }

  // Export deployment addresses to web/src/contracts/deployments.json
  const network = await ethers.provider.getNetwork();
  const outDir = path.resolve(__dirname, "../../web/src/contracts");
  fs.mkdirSync(outDir, { recursive: true });
  const deploymentData = {
    chainId: Number(network.chainId),
    creditAddress,
    vaultAddress,
    deployedAt: new Date().toISOString(),
  };
  fs.writeFileSync(
    path.join(outDir, "deployments.json"),
    JSON.stringify(deploymentData, null, 2)
  );
  console.log("Saved deployment config to web/src/contracts/deployments.json");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
