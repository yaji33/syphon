// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";

/// @title SyphonCredit (cSYP)
/// @notice Confidential ERC-7984 token powering SYPHON heist stakes, vault bounties, and payouts.
contract SyphonCredit is ERC7984, ZamaEthereumConfig {
    /// @notice 1,000 cSYP (6 decimals) minted per testnet faucet claim.
    uint64 public constant FAUCET_AMOUNT = 1_000_000_000;

    event FaucetClaimed(address indexed player);

    constructor() ERC7984("Syphon Credit", "cSYP", "") {}

    /// @notice Mints confidential cSYP tokens to the caller for testnet play and judging.
    function claimFaucet() external {
        euint64 amount = FHE.asEuint64(FAUCET_AMOUNT);
        _mint(msg.sender, amount);
        emit FaucetClaimed(msg.sender);
    }

    /// @notice Mints an arbitrary amount to an address (used for seeding Syndicate Vaults on deployment).
    function mintPlain(address to, uint64 amount) external {
        _mint(to, FHE.asEuint64(amount));
    }
}
