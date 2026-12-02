// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {
    FHE,
    ebool,
    euint8,
    euint64,
    euint32,
    externalEuint8,
    externalEuint64
} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {SyphonCredit} from "./SyphonCredit.sol";

/// @title SyphonVault
/// @notice Encrypted onchain heist game on Zama FHEVM + ERC-7984.
///         - Syndicate Vaults roll a fresh encrypted 4x4 layout onchain via FHE.randEuint8(16)
///           on EVERY heist session (preventing cross-session brute-forcing) and publicly reveal
///           their ephemeral layout + guard position after resolution for verifiable fairness.
///         - Player-built Vaults hold Architect-encrypted layouts & confidential ERC-7984 bounties,
///           reveal per-session guard positions after breach, and reveal their full layout on close.
contract SyphonVault is ZamaEthereumConfig {
    // -------------------------------------------------------------------------
    // Constants
    // -------------------------------------------------------------------------
    uint8 public constant GRID_SIZE = 16; // 4x4 blueprint (sectors 0..15)
    uint8 public constant MAX_INTEL = 2;  // 2 private recon scans per heist
    uint256 public constant MAX_CODENAME_LEN = 32;

    // Specialist Tools (encrypted on breach)
    uint8 public constant TOOL_NONE = 0;
    uint8 public constant TOOL_EMP_JAMMER = 1;    // Neutralizes Laser/Ward tripwires
    uint8 public constant TOOL_OPTICAL_CLOAK = 2; // Slips past Guard/Sentinel patrol
    uint8 public constant TOOL_DECOY_SPOOFER = 3; // Refunds entry fee if hitting Decoy/Mimic

    // Outcome Codes (encrypted; private to crew + architect)
    uint8 public constant OUTCOME_NONE = 0;
    uint8 public constant OUTCOME_BUSTED_GUARD = 1;
    uint8 public constant OUTCOME_TRIPPED_LASER = 2;
    uint8 public constant OUTCOME_HIT_DECOY = 3;
    uint8 public constant OUTCOME_DECOY_SPOOFED = 4;
    uint8 public constant OUTCOME_EMPTY_SECTOR = 5;
    uint8 public constant OUTCOME_CRACKED = 6;

    // -------------------------------------------------------------------------
    // Storage
    // -------------------------------------------------------------------------
    SyphonCredit public immutable credit;
    address public immutable owner;

    struct Vault {
        uint256 id;
        address architect;
        string codename;
        uint8 tier; // 1 = Standard, 2 = High-Sec, 3 = Black-Ops
        uint64 entryFee;
        bool isSyndicate;
        bool active;
        uint32 totalAttempts;
        euint32 breaches;
        // Confidential State
        euint64 bounty;
        euint8 vaultPos;
        euint8 decoyPos;
        euint8 laser1Pos;
        euint8 laser2Pos;
    }

    struct HeistSession {
        uint256 id;
        uint256 vaultId;
        address crew;
        uint8 intelRemaining;
        bool resolved;
        bool isSyndicate;
        // Confidential State (Syndicate rolls fresh per session; Player vaults reference vault layout)
        euint64 paidStake;
        ebool funded;
        euint8 vaultPos;
        euint8 decoyPos;
        euint8 laser1Pos;
        euint8 laser2Pos;
        euint8 guardPos;
        ebool lastPingResult;
        euint8 lastThermalResult;
        euint8 outcomeCode;
        euint64 payoutAmount;
    }

    uint256 public nextVaultId = 1;
    uint256 public nextSessionId = 1;

    mapping(uint256 => Vault) private _vaults;
    mapping(uint256 => HeistSession) private _sessions;

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------
    event VaultCreated(
        uint256 indexed vaultId,
        address indexed architect,
        string codename,
        uint8 tier,
        uint64 entryFee,
        bool isSyndicate
    );

    event VaultDeactivated(uint256 indexed vaultId, address indexed architect);

    event HeistStarted(
        uint256 indexed sessionId,
        uint256 indexed vaultId,
        address indexed crew
    );

    event ReconSignalPing(
        uint256 indexed sessionId,
        address indexed crew,
        uint8 quadrant,
        bytes32 encryptedClueHandle
    );

    event ReconThermalScan(
        uint256 indexed sessionId,
        address indexed crew,
        bool isRow,
        uint8 lineIndex,
        bytes32 encryptedCountHandle
    );

    event BreachResolved(
        uint256 indexed sessionId,
        uint256 indexed vaultId,
        address indexed crew,
        bytes32 encryptedOutcomeHandle,
        bytes32 encryptedPayoutHandle
    );

    // -------------------------------------------------------------------------
    // Errors
    // -------------------------------------------------------------------------
    error Unauthorized();
    error InvalidVault();
    error NotArchitect();
    error InvalidSession();
    error NotSessionCrew();
    error SessionAlreadyResolved();
    error NoIntelRemaining();
    error InvalidCoordinate();
    error InvalidEntryFee();
    error InvalidCodename();

    constructor(address creditAddress) {
        credit = SyphonCredit(creditAddress);
        owner = msg.sender;
    }

    // -------------------------------------------------------------------------
    // Architect Actions
    // -------------------------------------------------------------------------

    /// @notice Deploy a player-designed encrypted vault funded with confidential ERC-7984 cSYP.
    function createVault(
        string calldata codename,
        uint8 tier,
        uint64 entryFee,
        externalEuint64 encBounty,
        externalEuint8 encVaultPos,
        externalEuint8 encDecoyPos,
        externalEuint8 encLaser1Pos,
        externalEuint8 encLaser2Pos,
        bytes calldata inputProof
    ) external returns (uint256 vaultId) {
        if (entryFee == 0) revert InvalidEntryFee();
        if (bytes(codename).length == 0 || bytes(codename).length > MAX_CODENAME_LEN) {
            revert InvalidCodename();
        }

        euint64 bounty = FHE.fromExternal(encBounty, inputProof);
        euint8 mask = FHE.asEuint8(15);

        euint8 vaultPos = FHE.and(FHE.fromExternal(encVaultPos, inputProof), mask);
        euint8 decoyPos = FHE.and(FHE.fromExternal(encDecoyPos, inputProof), mask);
        euint8 laser1Pos = FHE.and(FHE.fromExternal(encLaser1Pos, inputProof), mask);
        euint8 laser2Pos = FHE.and(FHE.fromExternal(encLaser2Pos, inputProof), mask);

        // Pull confidential ERC-7984 bounty from Architect
        FHE.allowTransient(bounty, address(credit));
        euint64 received = credit.confidentialTransferFrom(msg.sender, address(this), bounty);

        vaultId = _storeVault(
            msg.sender,
            codename,
            tier,
            entryFee,
            false,
            received,
            vaultPos,
            decoyPos,
            laser1Pos,
            laser2Pos
        );
    }

    /// @notice Owner-only: spawn a trustless Syndicate Vault whose layout is rolled fresh via
    ///         onchain FHE.randEuint8(16) on every heist session.
    function spawnSyndicateVault(
        string calldata codename,
        uint8 tier,
        uint64 entryFee,
        uint64 plainBounty
    ) external returns (uint256 vaultId) {
        if (msg.sender != owner) revert Unauthorized();
        if (entryFee == 0) revert InvalidEntryFee();
        if (bytes(codename).length == 0 || bytes(codename).length > MAX_CODENAME_LEN) {
            revert InvalidCodename();
        }

        euint64 bounty = FHE.asEuint64(plainBounty);
        FHE.allowTransient(bounty, address(credit));
        euint64 received = credit.confidentialTransferFrom(msg.sender, address(this), bounty);

        // Initial placeholder handles (each Syndicate session rolls its own fresh FHE.randEuint8 layout)
        euint8 zeroPos = FHE.asEuint8(0);
        vaultId = _storeVault(
            msg.sender,
            codename,
            tier,
            entryFee,
            true,
            received,
            zeroPos,
            FHE.asEuint8(1),
            zeroPos,
            zeroPos
        );
    }

    function topUpVault(uint256 vaultId, externalEuint64 encAmount, bytes calldata proof) external {
        Vault storage v = _architectVault(vaultId);
        euint64 amount = FHE.fromExternal(encAmount, proof);
        FHE.allowTransient(amount, address(credit));
        euint64 received = credit.confidentialTransferFrom(msg.sender, address(this), amount);
        _setBounty(v, FHE.add(v.bounty, received));
    }

    /// @notice Close a vault, refund its remaining encrypted bounty, and publicly reveal a player
    ///         vault's layout so past raiders can verify historical fairness.
    function deactivateVault(uint256 vaultId) external {
        Vault storage v = _architectVault(vaultId);
        v.active = false;
        euint64 refund = v.bounty;
        _setBounty(v, FHE.asEuint64(0));

        if (!v.isSyndicate) {
            FHE.makePubliclyDecryptable(v.vaultPos);
            FHE.makePubliclyDecryptable(v.decoyPos);
            FHE.makePubliclyDecryptable(v.laser1Pos);
            FHE.makePubliclyDecryptable(v.laser2Pos);
        }

        FHE.allowTransient(refund, address(credit));
        credit.confidentialTransfer(msg.sender, refund);
        emit VaultDeactivated(vaultId, msg.sender);
    }

    function _architectVault(uint256 id) private view returns (Vault storage v) {
        v = _vaults[id];
        if (!v.active) revert InvalidVault();
        if (msg.sender != v.architect) revert NotArchitect();
    }

    function _setBounty(Vault storage v, euint64 bounty) private {
        v.bounty = bounty;
        FHE.allowThis(bounty);
        FHE.allow(bounty, v.architect);
    }

    function _storeVault(
        address architect,
        string calldata codename,
        uint8 tier,
        uint64 entryFee,
        bool isSyndicate,
        euint64 bounty,
        euint8 vaultPos,
        euint8 decoyPos,
        euint8 laser1Pos,
        euint8 laser2Pos
    ) internal returns (uint256 vaultId) {
        vaultId = nextVaultId++;

        Vault storage v = _vaults[vaultId];
        v.id = vaultId;
        v.architect = architect;
        v.codename = codename;
        v.tier = tier;
        v.entryFee = entryFee;
        v.isSyndicate = isSyndicate;
        v.active = true;
        _setBounty(v, bounty);

        // Homomorphically prevent decoy from colliding with vaultPos
        decoyPos = FHE.select(FHE.eq(decoyPos, vaultPos), FHE.and(FHE.add(decoyPos, 1), 15), decoyPos);
        v.vaultPos = vaultPos;
        v.decoyPos = decoyPos;
        v.laser1Pos = laser1Pos;
        v.laser2Pos = laser2Pos;

        FHE.allowThis(vaultPos);
        FHE.allowThis(decoyPos);
        FHE.allowThis(laser1Pos);
        FHE.allowThis(laser2Pos);

        if (!isSyndicate) {
            // Architect can inspect their own custom vault blueprint
            FHE.allow(vaultPos, architect);
            FHE.allow(decoyPos, architect);
            FHE.allow(laser1Pos, architect);
            FHE.allow(laser2Pos, architect);
        }

        emit VaultCreated(vaultId, architect, codename, tier, entryFee, isSyndicate);
    }

    // -------------------------------------------------------------------------
    // Crew Actions (Heist Loop)
    // -------------------------------------------------------------------------

    /// @notice Stake the vault's ERC-7984 entry fee and roll fresh onchain encrypted randomness.
    ///         Syndicate vaults roll a brand-new encrypted 4x4 layout per session (anti-brute-force).
    function startHeist(uint256 vaultId) external returns (uint256 sessionId) {
        Vault storage v = _vaults[vaultId];
        if (!v.active) revert InvalidVault();

        euint64 stake = FHE.asEuint64(v.entryFee);
        FHE.allowTransient(stake, address(credit));
        euint64 paid = credit.confidentialTransferFrom(msg.sender, address(this), stake);

        v.totalAttempts += 1;

        euint8 guardPos = FHE.randEuint8(GRID_SIZE);
        euint8 sVaultPos;
        euint8 sDecoyPos;
        euint8 sLaser1Pos;
        euint8 sLaser2Pos;

        if (v.isSyndicate) {
            sVaultPos = FHE.randEuint8(GRID_SIZE);
            euint8 rawDecoy = FHE.randEuint8(GRID_SIZE);
            sDecoyPos = FHE.select(
                FHE.eq(rawDecoy, sVaultPos),
                FHE.and(FHE.add(rawDecoy, 1), 15),
                rawDecoy
            );
            sLaser1Pos = FHE.randEuint8(GRID_SIZE);
            sLaser2Pos = FHE.randEuint8(GRID_SIZE);
            FHE.allowThis(sVaultPos);
            FHE.allowThis(sDecoyPos);
            FHE.allowThis(sLaser1Pos);
            FHE.allowThis(sLaser2Pos);
        } else {
            sVaultPos = v.vaultPos;
            sDecoyPos = v.decoyPos;
            sLaser1Pos = v.laser1Pos;
            sLaser2Pos = v.laser2Pos;
        }
        FHE.allowThis(guardPos);

        sessionId = nextSessionId++;
        HeistSession storage s = _sessions[sessionId];
        s.id = sessionId;
        s.vaultId = vaultId;
        s.crew = msg.sender;
        s.intelRemaining = MAX_INTEL;
        s.isSyndicate = v.isSyndicate;
        s.vaultPos = sVaultPos;
        s.decoyPos = sDecoyPos;
        s.laser1Pos = sLaser1Pos;
        s.laser2Pos = sLaser2Pos;
        s.guardPos = guardPos;
        s.paidStake = paid;
        s.funded = FHE.eq(paid, stake);

        FHE.allowThis(paid);
        FHE.allowThis(s.funded);
        // Allow crew to verify their confidential stake was received
        FHE.allow(s.funded, msg.sender);

        emit HeistStarted(sessionId, vaultId, msg.sender);
    }

    /// @notice Recon #1: Signal Ping — checks homomorphically if the real Vault is in a 2x2 quadrant (0=NW, 1=NE, 2=SW, 3=SE).
    ///         Only the calling crew member receives FHE.allow permission to decrypt the clue.
    function reconSignalPing(uint256 sessionId, uint8 quadrant) external {
        if (quadrant > 3) revert InvalidCoordinate();
        HeistSession storage s = _requireActiveSession(sessionId);

        s.intelRemaining -= 1;

        uint8 qRow = quadrant >> 1; // 0 for North (rows 0-1), 1 for South (rows 2-3)
        uint8 qCol = quadrant & 1;  // 0 for West  (cols 0-1), 1 for East  (cols 2-3)

        ebool rowMatch = FHE.eq(FHE.shr(s.vaultPos, uint8(3)), FHE.asEuint8(qRow));
        ebool colMatch = FHE.eq(FHE.and(FHE.shr(s.vaultPos, uint8(1)), FHE.asEuint8(1)), FHE.asEuint8(qCol));
        ebool inQuadrant = FHE.and(FHE.and(rowMatch, colMatch), s.funded);

        s.lastPingResult = inQuadrant;
        FHE.allowThis(inQuadrant);
        FHE.allow(inQuadrant, msg.sender);

        emit ReconSignalPing(sessionId, msg.sender, quadrant, ebool.unwrap(inQuadrant));
    }

    /// @notice Recon #2: Thermal Scan — counts homomorphically how many hazards (Laser1, Laser2, Guard)
    ///         lie along a chosen row (isRow=true) or column (isRow=false), indexed 0..3.
    function reconThermalScan(uint256 sessionId, bool isRow, uint8 lineIndex) external {
        if (lineIndex > 3) revert InvalidCoordinate();
        HeistSession storage s = _requireActiveSession(sessionId);

        s.intelRemaining -= 1;

        euint8 targetLine = FHE.asEuint8(lineIndex);
        euint8 one = FHE.asEuint8(1);
        euint8 zero = FHE.asEuint8(0);

        ebool l1Match = _isOnLine(s.laser1Pos, isRow, targetLine);
        ebool l2Match = _isOnLine(s.laser2Pos, isRow, targetLine);
        ebool gMatch = _isOnLine(s.guardPos, isRow, targetLine);

        euint8 count = FHE.add(
            FHE.add(FHE.select(l1Match, one, zero), FHE.select(l2Match, one, zero)),
            FHE.select(gMatch, one, zero)
        );

        count = FHE.select(s.funded, count, zero);
        s.lastThermalResult = count;
        FHE.allowThis(count);
        FHE.allow(count, msg.sender);

        emit ReconThermalScan(sessionId, msg.sender, isRow, lineIndex, euint8.unwrap(count));
    }

    /// @notice Commit your encrypted target sector (0..15) and specialist tool (0..3) to execute the breach.
    ///         Resolves combat/traps homomorphically, settles confidential ERC-7984 payouts in one TX,
    ///         and reveals per-session randomness (guardPos, plus full ephemeral layout on Syndicate runs)
    ///         for post-round verifiable fairness.
    function executeBreach(
        uint256 sessionId,
        externalEuint8 encTargetPos,
        externalEuint8 encTool,
        bytes calldata inputProof
    ) external {
        HeistSession storage s = _sessions[sessionId];
        if (s.id == 0) revert InvalidSession();
        if (s.crew != msg.sender) revert NotSessionCrew();
        if (s.resolved) revert SessionAlreadyResolved();

        Vault storage v = _vaults[s.vaultId];
        s.resolved = true;

        euint8 target = FHE.and(FHE.fromExternal(encTargetPos, inputProof), FHE.asEuint8(15));
        euint8 tool = FHE.fromExternal(encTool, inputProof);

        // Homomorphic defense checks
        ebool hitGuard = FHE.eq(target, s.guardPos);
        ebool guardBlocked = FHE.and(hitGuard, FHE.ne(tool, FHE.asEuint8(TOOL_OPTICAL_CLOAK)));

        ebool hitLaser = FHE.or(FHE.eq(target, s.laser1Pos), FHE.eq(target, s.laser2Pos));
        ebool laserBlocked = FHE.and(hitLaser, FHE.ne(tool, FHE.asEuint8(TOOL_EMP_JAMMER)));

        ebool hitVault = FHE.eq(target, s.vaultPos);
        ebool hitDecoy = FHE.eq(target, s.decoyPos);
        ebool decoySpoofed = FHE.and(hitDecoy, FHE.eq(tool, FHE.asEuint8(TOOL_DECOY_SPOOFER)));

        // Outcome priority: Guard -> Laser -> Vault Cracked -> Decoy Spoofed -> Decoy Busted -> Empty
        euint8 outcome = FHE.asEuint8(OUTCOME_EMPTY_SECTOR);
        outcome = FHE.select(hitDecoy, FHE.asEuint8(OUTCOME_HIT_DECOY), outcome);
        outcome = FHE.select(decoySpoofed, FHE.asEuint8(OUTCOME_DECOY_SPOOFED), outcome);
        outcome = FHE.select(hitVault, FHE.asEuint8(OUTCOME_CRACKED), outcome);
        outcome = FHE.select(laserBlocked, FHE.asEuint8(OUTCOME_TRIPPED_LASER), outcome);
        outcome = FHE.select(guardBlocked, FHE.asEuint8(OUTCOME_BUSTED_GUARD), outcome);

        outcome = FHE.select(s.funded, outcome, FHE.asEuint8(OUTCOME_EMPTY_SECTOR));
        // Closed vaults return pending stakes on resolution. NONE denotes a void heist.
        if (!v.active) outcome = FHE.asEuint8(OUTCOME_NONE);
        ebool isCracked = FHE.eq(outcome, FHE.asEuint8(OUTCOME_CRACKED));
        ebool isRefunded = FHE.eq(outcome, FHE.asEuint8(OUTCOME_DECOY_SPOOFED));
        ebool isBusted = FHE.and(FHE.not(isCracked), FHE.not(isRefunded));

        // Confidential ERC-7984 settlement:
        // Cracked => crew syphons 50% of vault bounty + recovers their entry fee
        // Decoy Spoofed => crew recovers their entry fee
        // Busted => architect collects the crew's entry fee
        euint64 zero64 = FHE.asEuint64(0);
        euint64 fee64 = s.paidStake;
        euint64 halfBounty = FHE.shr(v.bounty, uint8(1));
        euint64 syphoned = FHE.select(isCracked, halfBounty, zero64);

        _setBounty(v, FHE.sub(v.bounty, syphoned));
        v.breaches = FHE.add(v.breaches, FHE.asEuint32(isCracked));
        FHE.allowThis(v.breaches);
        FHE.allow(v.breaches, v.architect);

        euint64 crewPayout = FHE.select(
            isCracked,
            FHE.add(syphoned, fee64),
            FHE.select(isRefunded, fee64, zero64)
        );

        euint64 architectReward = FHE.select(isBusted, fee64, zero64);

        if (!v.active) {
            crewPayout = fee64;
            architectReward = zero64;
        }

        FHE.allowTransient(crewPayout, address(credit));
        credit.confidentialTransfer(msg.sender, crewPayout);

        FHE.allowTransient(architectReward, address(credit));
        credit.confidentialTransfer(v.architect, architectReward);

        // Save encrypted outcome & payout (private to crew + architect; never broadcast publicly)
        s.outcomeCode = outcome;
        s.payoutAmount = crewPayout;

        FHE.allowThis(outcome);
        FHE.allow(outcome, msg.sender);
        FHE.allow(outcome, v.architect);

        FHE.allowThis(crewPayout);
        FHE.allow(crewPayout, msg.sender);

        // Post-round verifiable fairness: reveal ephemeral per-session randomness
        FHE.makePubliclyDecryptable(s.guardPos);
        if (s.isSyndicate) {
            FHE.makePubliclyDecryptable(s.vaultPos);
            FHE.makePubliclyDecryptable(s.decoyPos);
            FHE.makePubliclyDecryptable(s.laser1Pos);
            FHE.makePubliclyDecryptable(s.laser2Pos);
        }

        emit BreachResolved(
            sessionId,
            s.vaultId,
            msg.sender,
            euint8.unwrap(outcome),
            euint64.unwrap(crewPayout)
        );
    }

    // -------------------------------------------------------------------------
    // View Helpers
    // -------------------------------------------------------------------------

    struct VaultMetadata {
        uint256 id;
        address architect;
        string codename;
        uint8 tier;
        uint64 entryFee;
        bool isSyndicate;
        bool active;
        uint32 totalAttempts;
        euint32 breachesHandle;
        euint64 bountyHandle;
    }

    function getVaultCount() external view returns (uint256) {
        return nextVaultId - 1;
    }

    /// @notice Pages use one-based vault ids. An uninitialized breaches handle represents zero.
    function getVaultBatch(uint256 firstId, uint256 limit) external view returns (VaultMetadata[] memory page) {
        if (firstId == 0) revert InvalidVault();
        uint256 remaining = firstId < nextVaultId ? nextVaultId - firstId : 0;
        page = new VaultMetadata[](limit < remaining ? limit : remaining);
        for (uint256 i; i < page.length; ++i) {
            Vault storage v = _vaults[firstId + i];
            page[i] = VaultMetadata(v.id, v.architect, v.codename, v.tier, v.entryFee,
                v.isSyndicate, v.active, v.totalAttempts, v.breaches, v.bounty);
        }
    }

    function getSessionInfo(
        uint256 sessionId
    )
        external
        view
        returns (
            uint256 vaultId,
            address crew,
            uint8 intelRemaining,
            bool resolved,
            ebool lastPingHandle,
            euint8 lastThermalHandle,
            euint8 outcomeHandle,
            euint64 payoutHandle
        )
    {
        HeistSession storage s = _sessions[sessionId];
        return (
            s.vaultId,
            s.crew,
            s.intelRemaining,
            s.resolved,
            s.lastPingResult,
            s.lastThermalResult,
            s.outcomeCode,
            s.payoutAmount
        );
    }

    /// @notice Returns handles for post-round verifiable fairness (guardPos + ephemeral Syndicate layout).
    function getSessionFairnessHandles(
        uint256 sessionId
    )
        external
        view
        returns (
            bool isSyndicate,
            bool resolved,
            ebool fundedHandle,
            euint8 guardHandle,
            euint8 vaultHandle,
            euint8 decoyHandle,
            euint8 laser1Handle,
            euint8 laser2Handle
        )
    {
        HeistSession storage s = _sessions[sessionId];
        return (
            s.isSyndicate,
            s.resolved,
            s.funded,
            s.guardPos,
            s.vaultPos,
            s.decoyPos,
            s.laser1Pos,
            s.laser2Pos
        );
    }

    function _requireActiveSession(uint256 sessionId) internal view returns (HeistSession storage s) {
        s = _sessions[sessionId];
        if (s.id == 0) revert InvalidSession();
        if (s.crew != msg.sender) revert NotSessionCrew();
        if (s.resolved) revert SessionAlreadyResolved();
        if (s.intelRemaining == 0) revert NoIntelRemaining();
    }

    function _isOnLine(euint8 pos, bool isRow, euint8 targetLine) internal returns (ebool) {
        euint8 coord = isRow ? FHE.shr(pos, uint8(2)) : FHE.and(pos, FHE.asEuint8(3));
        return FHE.eq(coord, targetLine);
    }
}
