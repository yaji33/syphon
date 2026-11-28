import type { Eip1193Provider, Signer } from "ethers";
import type { FhevmInstance } from "@zama-fhe/relayer-sdk/web";

let cachedInstance: Promise<FhevmInstance> | undefined;
let cachedWallet: Eip1193Provider | undefined;

export function injectedWallet(): Eip1193Provider {
  const wallet = (window as Window & { ethereum?: Eip1193Provider }).ethereum;
  if (!wallet) throw new Error("Connect an Ethereum wallet to play on Sepolia.");
  return wallet;
}

export async function getFheInstance(): Promise<FhevmInstance> {
  const network = injectedWallet();
  if (BigInt(await network.request({ method: "eth_chainId" })) !== 11155111n)
    throw new Error("Switch your wallet to Sepolia to use encrypted game data.");
  if (!cachedInstance || cachedWallet !== network) {
    cachedWallet = network;
    cachedInstance = import("@zama-fhe/relayer-sdk/web").then(async sdk => {
      await sdk.initSDK();
      return sdk.createInstance({ ...sdk.SepoliaConfig, network });
    }).catch(error => {
      if (cachedWallet === network) cachedInstance = undefined;
      throw error;
    });
  }
  return cachedInstance;
}

export async function encryptTopUp(vaultAddress: string, architect: string, amount: bigint) {
  const instance = await getFheInstance();
  return instance.createEncryptedInput(vaultAddress, architect).add64(amount).encrypt();
}

export async function encryptVaultInputs(
  vaultContractAddress: string,
  userAddress: string,
  bountyBaseUnits: bigint,
  vaultPos: number,
  decoyPos: number,
  laser1Pos: number,
  laser2Pos: number
): Promise<{ handles: Uint8Array[]; inputProof: Uint8Array }> {
  const instance = await getFheInstance();
  const input = instance.createEncryptedInput(vaultContractAddress, userAddress);
  input.add64(bountyBaseUnits);
  input.add8(vaultPos);
  input.add8(decoyPos);
  input.add8(laser1Pos);
  input.add8(laser2Pos);
  return input.encrypt();
}

export async function encryptBreachInputs(
  vaultContractAddress: string,
  userAddress: string,
  targetPos: number,
  tool: number
): Promise<{ handles: Uint8Array[]; inputProof: Uint8Array }> {
  const instance = await getFheInstance();
  const input = instance.createEncryptedInput(vaultContractAddress, userAddress);
  input.add8(targetPos);
  input.add8(tool);
  return input.encrypt();
}

export async function userDecryptHandle(
  handle: string,
  contractAddress: string,
  signer: Signer
): Promise<bigint | boolean> {
  const instance = await getFheInstance();
  const userAddress = await signer.getAddress();
  const keypair = instance.generateKeypair();
  const startTimestamp = Math.floor(Date.now() / 1000);
  const durationDays = 1;
  const contractAddresses = [contractAddress];

  const eip712 = instance.createEIP712(
    keypair.publicKey,
    contractAddresses,
    startTimestamp,
    durationDays
  );

  const signature = await signer.signTypedData(
    eip712.domain,
    { UserDecryptRequestVerification: [...eip712.types.UserDecryptRequestVerification] },
    eip712.message
  );

  const results = await instance.userDecrypt(
    [{ handle, contractAddress }],
    keypair.privateKey,
    keypair.publicKey,
    signature.replace("0x", ""),
    contractAddresses,
    userAddress,
    startTimestamp,
    durationDays
  );

  const value = Object.entries(results).find(([key]) => key.toLowerCase() === handle.toLowerCase())?.[1];
  if (typeof value !== "bigint" && typeof value !== "boolean")
    throw new Error("The relayer returned no numeric or boolean value for this handle.");
  return value;
}
