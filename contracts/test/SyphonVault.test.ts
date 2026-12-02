import { rejects } from "node:assert/strict";
import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";

describe("SYPHON — SyphonCredit & SyphonVault (FHEVM)", function () {
  const MAX_UINT48 = (1n << 48n) - 1n;

  async function deployFixture() {
    const [deployer, architect, crew] = await ethers.getSigners();

    const CreditFactory = await ethers.getContractFactory("SyphonCredit");
    const credit = await CreditFactory.deploy();
    await credit.waitForDeployment();
    const creditAddress = await credit.getAddress();

    const VaultFactory = await ethers.getContractFactory("SyphonVault");
    const vault = await VaultFactory.deploy(creditAddress);
    await vault.waitForDeployment();
    const vaultAddress = await vault.getAddress();

    // Claim faucet & approve vault operator for deployer, architect, and crew
    await (await credit.connect(deployer).claimFaucet()).wait();
    await (await credit.connect(architect).claimFaucet()).wait();
    await (await credit.connect(crew).claimFaucet()).wait();
    await (await credit.connect(deployer).setOperator(vaultAddress, MAX_UINT48)).wait();
    await (await credit.connect(architect).setOperator(vaultAddress, MAX_UINT48)).wait();
    await (await credit.connect(crew).setOperator(vaultAddress, MAX_UINT48)).wait();

    return { deployer, architect, crew, credit, vault, creditAddress, vaultAddress };
  }

  it("mints confidential cSYP via faucet and decrypts balance for owner only", async function () {
    const { crew, credit, creditAddress } = await deployFixture();

    const encBalance = await credit.confidentialBalanceOf(crew.address);
    const clearBalance = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      encBalance,
      creditAddress,
      crew
    );
    expect(clearBalance).to.equal(1_000_000_000n);
  });

  it("creates an encrypted custom vault, runs private recon scans, and cracks the vault", async function () {
    const { deployer: rival, architect, crew, credit, vault, creditAddress, vaultAddress } =
      await deployFixture();

    // Architect places: Vault at sector 5 (row 1, col 1 -> Q0 NW), Decoy at 10, Lasers at 3 and 7
    const encInput = await fhevm
      .createEncryptedInput(vaultAddress, architect.address)
      .add64(400_000_000n) // 400 cSYP bounty
      .add8(5) // vaultPos (Q0, row 1, col 1)
      .add8(10) // decoyPos
      .add8(3) // laser1Pos (row 0, col 3)
      .add8(7) // laser2Pos (row 1, col 3)
      .encrypt();

    await (
      await vault
        .connect(architect)
        .createVault(
          "PHANTOM-CORE",
          2,
          50_000_000n, // 50 cSYP entry fee
          encInput.handles[0],
          encInput.handles[1],
          encInput.handles[2],
          encInput.handles[3],
          encInput.handles[4],
          encInput.inputProof
        )
    ).wait();

    const [info] = await vault.getVaultBatch(1, 1);
    expect(info.codename).to.equal("PHANTOM-CORE");
    expect(info.active).to.equal(true);

    // Crew starts heist (session 1)
    await (await vault.connect(crew).startHeist(1)).wait();

    // Recon #1: Signal Ping Quadrant 0 (NW: rows 0-1, cols 0-1) -> should be TRUE (sector 5 is in Q0)
    await (await vault.connect(crew).reconSignalPing(1, 0)).wait();
    let session = await vault.getSessionInfo(1);
    expect(session.intelRemaining).to.equal(1);

    const pingResult = await fhevm.userDecryptEbool(
      session.lastPingHandle,
      vaultAddress,
      crew
    );
    expect(pingResult).to.equal(true);

    // Recon #2: Thermal Scan Column 3 -> Laser1 (sector 3) and Laser2 (sector 7) are both on col 3 -> count >= 2
    await (await vault.connect(crew).reconThermalScan(1, false, 3)).wait();
    session = await vault.getSessionInfo(1);
    expect(session.intelRemaining).to.equal(0);

    const thermalCount = await fhevm.userDecryptEuint(
      FhevmType.euint8,
      session.lastThermalHandle,
      vaultAddress,
      crew
    );
    expect(Number(thermalCount)).to.be.greaterThanOrEqual(2);

    // Breach sector 5 with Optical Cloak (tool 2) so even if random guard rolled 5, crew slips past!
    const breachInput = await fhevm
      .createEncryptedInput(vaultAddress, crew.address)
      .add8(5) // target = vaultPos
      .add8(2) // TOOL_OPTICAL_CLOAK
      .encrypt();

    await (
      await vault
        .connect(crew)
        .executeBreach(1, breachInput.handles[0], breachInput.handles[1], breachInput.inputProof)
    ).wait();

    session = await vault.getSessionInfo(1);
    expect(session.resolved).to.equal(true);

    const outcome = await fhevm.userDecryptEuint(
      FhevmType.euint8,
      session.outcomeHandle,
      vaultAddress,
      crew
    );
    expect(outcome).to.equal(6n); // OUTCOME_CRACKED

    const payout = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      session.payoutHandle,
      vaultAddress,
      crew
    );
    // 50% of 400 cSYP bounty (200 cSYP) + 50 cSYP entry fee = 250 cSYP
    expect(payout).to.equal(250_000_000n);

    for (const decrypt of [
      () => fhevm.userDecryptEbool(session.lastPingHandle, vaultAddress, rival),
      () => fhevm.userDecryptEuint(FhevmType.euint8, session.lastThermalHandle, vaultAddress, rival),
      () => fhevm.userDecryptEuint(FhevmType.euint64, session.payoutHandle, vaultAddress, rival),
    ]) {
      await rejects(async () => await decrypt(), /not authorized|not allowed|permission/i);
    }
    const [metadata] = await vault.getVaultBatch(1, 50);
    expect(await fhevm.userDecryptEuint(FhevmType.euint32, metadata.breachesHandle, vaultAddress, architect)).to.equal(1n);

    // Crew's confidential balance should now be 1000 - 50 + 250 = 1200 cSYP
    const finalCrewBal = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      await credit.confidentialBalanceOf(crew.address),
      creditAddress,
      crew
    );
    expect(finalCrewBal).to.equal(1_200_000_000n);
  });

  const guardEvents = new ethers.Interface([
    "event FheRandBounded(address indexed caller,uint256 upperBound,uint8 randType,bytes16 seed,bytes32 result)",
  ]);

  for (const [name, code, sector, tool] of [
    ["guard", 1, 0, 0], ["laser", 2, 12, 2], ["decoy", 3, 0, 2],
    ["spoofed decoy", 4, 0, 3], ["empty sector", 5, 6, 2],
  ] as const) {
    it(`settles the ${name} outcome and the Architect reward`, async function () {
      const { architect, crew, credit, creditAddress, vault, vaultAddress } = await deployFixture();
      // Both inputs mask to 15. The decoy must wrap to 0.
      const layout = await fhevm.createEncryptedInput(vaultAddress, architect.address)
        .add64(201).add8(31).add8(15).add8(12).add8(13).encrypt();
      const [bounty, safe, decoy, laser1, laser2] = layout.handles;
      await vault.connect(architect).createVault("TRAP", 1, 50, bounty, safe, decoy, laser1, laser2, layout.inputProof);

      let guard: number;
      let sessionId = 0;
      do {
        ++sessionId;
        const start = await (await vault.connect(crew).startHeist(1)).wait();
        const roll = start!.logs.map(log => guardEvents.parseLog(log)).find(Boolean)!;
        guard = Number(await fhevm.debugger.decryptEuint(FhevmType.euint8, roll.args.result));
        // Only the mock debugger can inspect the guard. A guard on the decoy takes priority.
      } while (code === 4 && guard === sector);
      const input = await fhevm.createEncryptedInput(vaultAddress, crew.address)
        .add8(code === 1 ? guard : sector).add8(tool).encrypt();
      const receipt = await (await vault.connect(crew).executeBreach(sessionId, input.handles[0], input.handles[1], input.inputProof)).wait();
      const session = await vault.getSessionInfo(sessionId);
      expect(await fhevm.userDecryptEuint(FhevmType.euint8, session.outcomeHandle, vaultAddress, crew)).to.equal(BigInt(code));
      expect(await fhevm.userDecryptEuint(FhevmType.euint64, session.payoutHandle, vaultAddress, crew)).to.equal(code === 4 ? 50n : 0n);
      const balance = await credit.confidentialBalanceOf(architect.address);
      expect(await fhevm.userDecryptEuint(FhevmType.euint64, balance, creditAddress, architect))
        .to.equal(1_000_000_000n - 201n + (code === 4 ? 0n : 50n));
      const hcu = fhevm.computeTransactionHCU(receipt!);
      expect(hcu.globalHCU).to.be.within(1, 20_000_000);
      expect(receipt!.gasUsed).to.be.lessThan(10_000_000n);
    });
  }

  it("credits actual deposits, restricts closure, and refunds the bounty and pending stake once", async function () {
    const { deployer, crew, credit, creditAddress, vault, vaultAddress } = await deployFixture();
    await vault.connect(deployer).spawnSyndicateVault("CLOSING", 2, 50, 201);
    for (const amount of [99, 1_000_000_001]) {
      const topUp = await fhevm.createEncryptedInput(vaultAddress, deployer.address).add64(amount).encrypt();
      await expect(vault.connect(crew).topUpVault(1, topUp.handles[0], topUp.inputProof))
        .to.be.revertedWithCustomError(vault, "NotArchitect");
      await vault.connect(deployer).topUpVault(1, topUp.handles[0], topUp.inputProof);
    }
    const decryptBounty = async () => fhevm.userDecryptEuint(FhevmType.euint64,
      (await vault.getVaultBatch(1, 1))[0].bountyHandle, vaultAddress, deployer);
    expect(await decryptBounty()).to.equal(300n);
    await vault.connect(crew).startHeist(1);
    await expect(vault.connect(crew).deactivateVault(1)).to.be.revertedWithCustomError(vault, "NotArchitect");
    await vault.connect(deployer).deactivateVault(1);
    expect(await decryptBounty()).to.equal(0n);
    expect(await vault.getVaultCount()).to.equal(1n);
    expect((await vault.getVaultBatch(1, 50))[0].active).to.equal(false);
    expect(await vault.getVaultBatch(2, 50)).to.have.length(0);
    await expect(vault.connect(deployer).deactivateVault(1)).to.be.revertedWithCustomError(vault, "InvalidVault");
    await expect(vault.connect(crew).startHeist(1)).to.be.revertedWithCustomError(vault, "InvalidVault");
    const input = await fhevm.createEncryptedInput(vaultAddress, crew.address).add8(0).add8(0).encrypt();
    const resolve = () => vault.connect(crew).executeBreach(1, input.handles[0], input.handles[1], input.inputProof);
    await resolve();
    await expect(resolve()).to.be.revertedWithCustomError(vault, "SessionAlreadyResolved");
    for (const acct of [deployer, crew]) {
      expect(await fhevm.userDecryptEuint(FhevmType.euint64, await credit.confidentialBalanceOf(acct.address),
        creditAddress, acct)).to.equal(1_000_000_000n);
    }
  });

  it("keeps recon and settlement gated on the actual stake received and exposes funded to crew", async function () {
    const { architect, crew, vault, vaultAddress } = await deployFixture();
    const layout = await fhevm.createEncryptedInput(vaultAddress, architect.address)
      .add64(201).add8(5).add8(6).add8(12).add8(13).encrypt();
    const [bounty, safe, decoy, laser1, laser2] = layout.handles;
    await vault.connect(architect).createVault("STAKE", 1, 1_000_000_001n, bounty, safe,
      decoy, laser1, laser2, layout.inputProof);
    await vault.connect(crew).startHeist(1);
    const fairness = await vault.getSessionFairnessHandles(1);
    expect(await fhevm.userDecryptEbool(fairness.fundedHandle, vaultAddress, crew)).to.equal(false);

    await vault.connect(crew).reconSignalPing(1, 0);
    await vault.connect(crew).reconThermalScan(1, true, 3);
    const input = await fhevm.createEncryptedInput(vaultAddress, crew.address).add8(5).add8(2).encrypt();
    await vault.connect(crew).executeBreach(1, input.handles[0], input.handles[1], input.inputProof);
    const session = await vault.getSessionInfo(1);
    expect(await fhevm.userDecryptEbool(session.lastPingHandle, vaultAddress, crew)).to.equal(false);
    expect(await fhevm.userDecryptEuint(FhevmType.euint8, session.lastThermalHandle, vaultAddress, crew)).to.equal(0n);
    expect(await fhevm.userDecryptEuint(FhevmType.euint64, session.payoutHandle, vaultAddress, crew)).to.equal(0n);
    expect(await fhevm.userDecryptEuint(FhevmType.euint64, (await vault.getVaultBatch(1, 1))[0].bountyHandle,
      vaultAddress, architect)).to.equal(201n);
  });

  it("spawns a trustless Syndicate Vault, re-rolls layout per session, and reveals fairness handles after breach", async function () {
    const { deployer, architect, crew, vault, vaultAddress } = await deployFixture();

    await expect(
      vault.connect(architect).spawnSyndicateVault("SPAM", 1, 50_000_000n, 100_000_000n)
    ).to.be.revertedWithCustomError(vault, "Unauthorized");

    await (
      await vault
        .connect(deployer)
        .spawnSyndicateVault("SYNDICATE-ZERO", 3, 50_000_000n, 300_000_000n)
    ).wait();

    const [info] = await vault.getVaultBatch(1, 1);
    expect(info.isSyndicate).to.equal(true);
    expect(info.codename).to.equal("SYNDICATE-ZERO");

    // Two independent sessions on the same Syndicate vault must roll distinct encrypted vault handles (C1)
    await (await vault.connect(crew).startHeist(1)).wait();
    await (await vault.connect(crew).startHeist(1)).wait();
    const f1 = await vault.getSessionFairnessHandles(1);
    const f2 = await vault.getSessionFairnessHandles(2);
    expect(f1.vaultHandle).to.not.equal(f2.vaultHandle);
    expect(await fhevm.userDecryptEbool(f1.fundedHandle, vaultAddress, crew)).to.equal(true);

    // Non-crew cannot decrypt guardPos before resolution
    await rejects(
      async () => await fhevm.userDecryptEuint(FhevmType.euint8, f1.guardHandle, vaultAddress, architect),
      /not authorized|not allowed|permission/i
    );

    // Breach session 1 -> fairness handles become publicly decryptable while outcome stays private to crew+architect
    const breachInput = await fhevm.createEncryptedInput(vaultAddress, crew.address).add8(0).add8(1).encrypt();
    await (
      await vault.connect(crew).executeBreach(1, breachInput.handles[0], breachInput.handles[1], breachInput.inputProof)
    ).wait();

    const post = await vault.getSessionFairnessHandles(1);
    expect(post.resolved).to.equal(true);
    const clearGuard = await fhevm.publicDecryptEuint(FhevmType.euint8, post.guardHandle);
    const clearVault = await fhevm.publicDecryptEuint(FhevmType.euint8, post.vaultHandle);
    const clearDecoy = await fhevm.publicDecryptEuint(FhevmType.euint8, post.decoyHandle);
    expect(Number(clearGuard)).to.be.within(0, 15);
    expect(Number(clearVault)).to.be.within(0, 15);
    expect(clearDecoy).to.not.equal(clearVault);
  });

  it("enforces owner-only mintPlain and 24-hour faucet cooldown (C4)", async function () {
    const { architect, crew, credit } = await deployFixture();
    await expect(credit.connect(crew).mintPlain(crew.address, 500_000_000n)).to.be.revertedWithCustomError(
      credit,
      "Unauthorized"
    );
    await expect(credit.connect(architect).claimFaucet()).to.be.revertedWithCustomError(
      credit,
      "FaucetCooldownActive"
    );
  });
});
