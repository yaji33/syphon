export const SYPHON_CREDIT_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function FAUCET_AMOUNT() view returns (uint64)",
  "function claimFaucet() external",
  "function setOperator(address operator, uint48 until) external",
  "function isOperator(address holder, address spender) view returns (bool)",
  "function confidentialBalanceOf(address account) view returns (bytes32)",
  "event FaucetClaimed(address indexed player)",
] as const;

export const SYPHON_VAULT_ABI = [
  "function nextVaultId() view returns (uint256)",
  "function nextSessionId() view returns (uint256)",
  "function createVault(string codename, uint8 tier, uint64 entryFee, bytes32 encBounty, bytes32 encVaultPos, bytes32 encDecoyPos, bytes32 encLaser1Pos, bytes32 encLaser2Pos, bytes inputProof) external returns (uint256)",
  "function spawnSyndicateVault(string codename, uint8 tier, uint64 entryFee, uint64 plainBounty) external returns (uint256)",
  "function startHeist(uint256 vaultId) external returns (uint256)",
  "function reconSignalPing(uint256 sessionId, uint8 quadrant) external",
  "function reconThermalScan(uint256 sessionId, bool isRow, uint8 lineIndex) external",
  "function executeBreach(uint256 sessionId, bytes32 encTargetPos, bytes32 encTool, bytes inputProof) external",
  "function getVaultInfo(uint256 vaultId) view returns (address architect, string codename, uint8 tier, uint64 entryFee, bool isSyndicate, bool active, uint32 totalAttempts, uint32 totalBreaches, bytes32 bountyHandle)",
  "function getSessionInfo(uint256 sessionId) view returns (uint256 vaultId, address crew, uint8 intelRemaining, bool resolved, bytes32 lastPingHandle, bytes32 lastThermalHandle, bytes32 outcomeHandle, bytes32 payoutHandle)",
  "event VaultCreated(uint256 indexed vaultId, address indexed architect, string codename, uint8 tier, uint64 entryFee, bool isSyndicate)",
  "event HeistStarted(uint256 indexed sessionId, uint256 indexed vaultId, address indexed crew)",
  "event ReconSignalPing(uint256 indexed sessionId, address indexed crew, uint8 quadrant, bytes32 encryptedClueHandle)",
  "event ReconThermalScan(uint256 indexed sessionId, address indexed crew, bool isRow, uint8 lineIndex, bytes32 encryptedCountHandle)",
  "event BreachResolved(uint256 indexed sessionId, uint256 indexed vaultId, address indexed crew, bytes32 encryptedOutcomeHandle, bytes32 encryptedPayoutHandle)",
] as const;
