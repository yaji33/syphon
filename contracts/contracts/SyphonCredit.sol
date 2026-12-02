// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

/// @title SyphonCredit (cSYP)
/// @notice Confidential ERC-7984 token powering Syphon heist stakes, vault bounties, and payouts.
contract SyphonCredit is ERC7984, ZamaEthereumConfig {
    /// @notice 1,000 cSYP (6 decimals) minted per testnet faucet claim.
    uint64 public constant FAUCET_AMOUNT = 1_000_000_000;

    /// @notice Cooldown between faucet claims per address.
    uint256 public constant FAUCET_COOLDOWN = 24 hours;

    address public immutable owner;
    mapping(address => uint256) public lastFaucetClaim;

    event FaucetClaimed(address indexed player);

    error Unauthorized();
    error FaucetCooldownActive(uint256 nextClaimAt);

    constructor() ERC7984("Syphon Credit", "cSYP", "") {
        owner = msg.sender;
    }

    /// @notice Mints confidential cSYP tokens to the caller (once per 24 hours) for testnet play and judging.
    function claimFaucet() external {
        uint256 last = lastFaucetClaim[msg.sender];
        if (last != 0 && block.timestamp < last + FAUCET_COOLDOWN) {
            revert FaucetCooldownActive(last + FAUCET_COOLDOWN);
        }
        lastFaucetClaim[msg.sender] = block.timestamp;
        euint64 amount = FHE.asEuint64(FAUCET_AMOUNT);
        _mint(msg.sender, amount);
        emit FaucetClaimed(msg.sender);
    }

    /// @notice Owner-only mint used strictly for seeding initial Syndicate Vaults on deployment.
    function mintPlain(address to, uint64 amount) external {
        if (msg.sender != owner) revert Unauthorized();
        _mint(to, FHE.asEuint64(amount));
    }
}
