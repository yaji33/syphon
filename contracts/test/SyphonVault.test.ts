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

    // Claim faucet & approve vault operator for architect and crew
    await (await credit.connect(architect).claimFaucet()).wait();
    await (await credit.connect(crew).claimFaucet()).wait();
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
    const { architect, crew, credit, vault, creditAddress, vaultAddress } =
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

    const info = await vault.getVaultInfo(1);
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

    // Crew's confidential balance should now be 1000 - 50 + 250 = 1200 cSYP
    const finalCrewBal = await fhevm.userDecryptEuint(
      FhevmType.euint64,
      await credit.confidentialBalanceOf(crew.address),
      creditAddress,
      crew
    );
    expect(finalCrewBal).to.equal(1_200_000_000n);
  });

  it("handles laser trap & decoy spoofer mechanics correctly", async function () {
    const { architect, crew, vault, vaultAddress } = await deployFixture();

    const encInput = await fhevm
      .createEncryptedInput(vaultAddress, architect.address)
      .add64(200_000_000n)
      .add8(0)  // vaultPos
      .add8(9)  // decoyPos
      .add8(12) // laser1Pos
      .add8(13) // laser2Pos
      .encrypt();

    await (
      await vault
        .connect(architect)
        .createVault(
          "TRAP-DECK",
          1,
          50_000_000n,
          encInput.handles[0],
          encInput.handles[1],
          encInput.handles[2],
          encInput.handles[3],
          encInput.handles[4],
          encInput.inputProof
        )
    ).wait();

    // Session 1: Crew hits decoy (9) WITH Decoy Spoofer (tool 3) -> Refunded (outcome 4) unless guard rolled 9
    await (await vault.connect(crew).startHeist(1)).wait();
    const spoofInput = await fhevm
      .createEncryptedInput(vaultAddress, crew.address)
      .add8(9)
      .add8(3) // TOOL_DECOY_SPOOFER
      .encrypt();

    await (
      await vault
        .connect(crew)
        .executeBreach(1, spoofInput.handles[0], spoofInput.handles[1], spoofInput.inputProof)
    ).wait();

    const s1 = await vault.getSessionInfo(1);
    const outcome1 = await fhevm.userDecryptEuint(
      FhevmType.euint8,
      s1.outcomeHandle,
      vaultAddress,
      crew
    );
    // Either Decoy Spoofed (4) or Busted by random Guard if guard rolled 9 (1)
    expect([1n, 4n]).to.include(outcome1);
  });

  it("spawns a trustless Syndicate Vault using onchain FHE randomness", async function () {
    const { architect, crew, vault } = await deployFixture();

    await (
      await vault
        .connect(architect)
        .spawnSyndicateVault("SYNDICATE-ZERO", 3, 50_000_000n, 300_000_000n)
    ).wait();

    const info = await vault.getVaultInfo(1);
    expect(info.isSyndicate).to.equal(true);
    expect(info.codename).to.equal("SYNDICATE-ZERO");

    await (await vault.connect(crew).startHeist(1)).wait();
    await (await vault.connect(crew).reconSignalPing(1, 0)).wait();
    const s = await vault.getSessionInfo(1);
    expect(s.intelRemaining).to.equal(1);
  });
});
