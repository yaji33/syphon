import { ethers, fhevm } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const deploymentsPath = path.resolve(__dirname, "../../web/src/contracts/deployments.json");
  const { creditAddress, vaultAddress } = JSON.parse(fs.readFileSync(deploymentsPath, "utf-8"));
  const [player] = await ethers.getSigners();
  console.log("Running live Sepolia FHEVM heist round with:", player.address);
  console.log("SyphonCredit:", creditAddress);
  console.log("SyphonVault:", vaultAddress);

  await fhevm.initializeCLIApi();

  const credit = await ethers.getContractAt("SyphonCredit", creditAddress, player);
  const vault = await ethers.getContractAt("SyphonVault", vaultAddress, player);

  // Ensure operator approval
  const isOp = await credit.isOperator(player.address, vaultAddress);
  if (!isOp) {
    const maxExpiry = (1n << 48n) - 1n;
    const opTx = await credit.setOperator(vaultAddress, maxExpiry);
    await opTx.wait();
    console.log("setOperator tx:", opTx.hash);
  }

  // 1. Start Heist on Vault #1 (OAKHAVEN)
  const startTx = await vault.startHeist(1n);
  const startReceipt = await startTx.wait();
  const startedLog = startReceipt!.logs
    .map((l) => {
      try {
        return vault.interface.parseLog(l);
      } catch {
        return null;
      }
    })
    .find((p) => p && p.name === "HeistStarted");
  const sessionId = Number(startedLog!.args.sessionId);
  console.log(`1) startHeist(1) -> Session #${sessionId} | tx: ${startTx.hash} | gas: ${startReceipt!.gasUsed}`);

  // 2. Recon #1: Signal Ping Quadrant 0 (NW)
  const pingTx = await vault.reconSignalPing(BigInt(sessionId), 0);
  const pingReceipt = await pingTx.wait();
  console.log(`2) reconSignalPing(${sessionId}, 0) | tx: ${pingTx.hash} | gas: ${pingReceipt!.gasUsed}`);

  // 3. Recon #2: Thermal Scan Row 1
  const thermalTx = await vault.reconThermalScan(BigInt(sessionId), true, 1);
  const thermalReceipt = await thermalTx.wait();
  console.log(`3) reconThermalScan(${sessionId}, true, 1) | tx: ${thermalTx.hash} | gas: ${thermalReceipt!.gasUsed}`);

  // 4. Execute Breach with encrypted target=5 & tool=2 (Optical Cloak)
  const enc = await fhevm
    .createEncryptedInput(vaultAddress, player.address)
    .add8(5)
    .add8(2)
    .encrypt();
  const breachTx = await vault.executeBreach(
    BigInt(sessionId),
    enc.handles[0],
    enc.handles[1],
    enc.inputProof
  );
  const breachReceipt = await breachTx.wait();
  console.log(`4) executeBreach(${sessionId}) | tx: ${breachTx.hash} | gas: ${breachReceipt!.gasUsed}`);

  // 5. Inspect on-chain session & fairness handles
  const sInfo = await vault.getSessionInfo(BigInt(sessionId));
  const fairness = await vault.getSessionFairnessHandles(BigInt(sessionId));
  console.log("Session resolved:", sInfo.resolved, "| intelRemaining:", Number(sInfo.intelRemaining));
  console.log("Fairness handles (publicly decryptable):", {
    guardHandle: fairness.guardHandle,
    vaultHandle: fairness.vaultHandle,
    decoyHandle: fairness.decoyHandle,
    laser1Handle: fairness.laser1Handle,
    laser2Handle: fairness.laser2Handle,
  });
  console.log("nextSessionId onchain:", (await vault.nextSessionId()).toString());
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
