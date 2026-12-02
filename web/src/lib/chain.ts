import { BrowserProvider, Contract, Interface, ZeroAddress, ZeroHash, isAddress, isError } from "ethers";
import type { Eip1193Provider, Signer } from "ethers";
import { SYPHON_CREDIT_ABI, SYPHON_VAULT_ABI } from "../contracts/abi";
import deployments from "../contracts/deployments.json";
import { injectedWallet, userDecryptHandle } from "./fhe";

export async function switchToSepolia(wallet: Eip1193Provider = injectedWallet()) {
  if (BigInt(await wallet.request({ method: "eth_chainId" })) !== 11155111n) {
    await wallet.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0xaa36a7" }] });
  }
  const provider = new BrowserProvider(wallet);
  if ((await provider.getNetwork()).chainId !== 11155111n) throw new Error("Select Sepolia in your wallet.");
  return provider;
}

export async function connectSepolia() {
  const { vaultAddress, creditAddress } = deployments;
  if (![vaultAddress, creditAddress].every(address => isAddress(address) && address !== ZeroAddress))
    throw new Error("Sepolia contract addresses have not been configured.");
  const signer = await (await switchToSepolia()).getSigner();
  return {
    signer,
    vault: new Contract(vaultAddress, SYPHON_VAULT_ABI, signer),
    credit: new Contract(creditAddress, SYPHON_CREDIT_ABI, signer),
  };
}

export interface LiveVault {
  id: bigint;
  architect: string;
  codename: string;
  tier: number;
  entryFee: bigint; // cSYP base units
  active: boolean;
  isSyndicate: boolean;
  totalAttempts: number;
  breachesHandle: string;
  bountyHandle: string;
}

export async function loadLiveVaults(vault: Contract): Promise<LiveVault[]> {
  const provider = vault.runner?.provider;
  if (!provider) throw new Error("Connect a Sepolia provider to load vaults.");
  const blockTag = await provider.getBlockNumber();
  const count: bigint = await vault.getVaultCount({ blockTag });
  const active: LiveVault[] = [];
  for (let first = 1n; first <= count; first += 64n) {
    const page = await vault.getVaultBatch(first, 64, { blockTag });
    for (const row of page) {
      if (row.active) active.push({
        id: row.id, architect: row.architect, codename: row.codename,
        tier: Number(row.tier), entryFee: row.entryFee, active: true,
        isSyndicate: row.isSyndicate, totalAttempts: Number(row.totalAttempts),
        breachesHandle: row.breachesHandle, bountyHandle: row.bountyHandle,
      });
    }
  }
  return active;
}

export async function decryptCreditBalance(credit: Contract, signer: Signer): Promise<bigint> {
  const handle = await credit.confidentialBalanceOf(await signer.getAddress());
  if (handle === ZeroHash) return 0n;
  const amount = await userDecryptHandle(handle, await credit.getAddress(), signer);
  if (typeof amount !== "bigint") throw new Error("Unexpected encrypted balance type.");
  return amount;
}

export async function ensureVaultOperator(credit: Contract, vaultAddress: string, signer: Signer) {
  if (await credit.isOperator(await signer.getAddress(), vaultAddress)) return;
  const block = await signer.provider?.getBlock("latest");
  if (!block) throw new Error("Unable to read the Sepolia block time.");
  const token = new Contract(await credit.getAddress(), SYPHON_CREDIT_ABI, signer);
  await (await token.setOperator(vaultAddress, block.timestamp + 86400)).wait();
}

const errors = new Interface([...SYPHON_VAULT_ABI, ...SYPHON_CREDIT_ABI]);
const messages: Record<string, string> = {
  Unauthorized: "Only the contract owner can perform this action.",
  FaucetCooldownActive: "Faucet cooldown active. You can claim +1,000 cSYP once every 24 hours.",
  InvalidCodename: "Shrine codename must be 1 to 32 characters.",
  InvalidVault: "This vault is unavailable. Refresh the vault list.",
  NotArchitect: "Only the vault Architect can change its bounty or close it.",
  InvalidSession: "This heist session does not exist.",
  NotSessionCrew: "Use the wallet that started this heist.",
  SessionAlreadyResolved: "This heist has already settled.",
  NoIntelRemaining: "Both recon scans have been used.",
  InvalidCoordinate: "Select a quadrant or line from 0 through 3.",
  InvalidEntryFee: "Choose a positive entry fee.",
  ERC7984UnauthorizedSpender: "Approve the vault as a cSYP operator and try again.",
};

export function chainErrorMessage(error: unknown): string {
  const code = typeof error === "object" && error && "code" in error ? error.code : undefined;
  if (code === 4001 || code === "ACTION_REJECTED") return "Wallet request declined.";
  if (code === 4902) return "Enable the Sepolia test network in your wallet.";
  if (code === "INSUFFICIENT_FUNDS") return "Your wallet needs Sepolia ETH for gas.";
  if (isError(error, "CALL_EXCEPTION")) {
    const name = error.data && errors.parseError(error.data)?.name;
    return (name && messages[name]) || "The contract rejected this transaction.";
  }
  if (code === "NETWORK_ERROR" || code === "TIMEOUT") return "Sepolia is unreachable. Reconnect and try again.";
  return error instanceof Error ? error.message : "The Sepolia request failed.";
}
