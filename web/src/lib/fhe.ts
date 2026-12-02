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

interface CachedDecryptAuth {
  keypair: { publicKey: string; privateKey: string };
  signature: string;
  startTimestamp: number;
  durationDays: number;
  contractAddresses: string[];
}

const decryptAuthCache = new Map<string, CachedDecryptAuth>();

export async function userDecryptHandles(
  requests: { handle: string; contractAddress: string }[],
  signer: Signer
): Promise<Record<string, bigint | boolean>> {
  const instance = await getFheInstance();
  const userAddress = await signer.getAddress();
  const contractAddresses = Array.from(new Set(requests.map((r) => r.contractAddress))).sort((a, b) =>
    a.toLowerCase().localeCompare(b.toLowerCase())
  );
  const cacheKey = `${userAddress.toLowerCase()}:${contractAddresses.map((a) => a.toLowerCase()).join(",")}`;
  const nowSec = Math.floor(Date.now() / 1000);

  let auth = decryptAuthCache.get(cacheKey);
  if (!auth || nowSec - auth.startTimestamp > 23 * 3600) {
    const keypair = instance.generateKeypair();
    const startTimestamp = nowSec;
    const durationDays = 1;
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
    auth = {
      keypair,
      signature: signature.replace("0x", ""),
      startTimestamp,
      durationDays,
      contractAddresses,
    };
    decryptAuthCache.set(cacheKey, auth);
  }

  let results: Record<string, unknown>;
  try {
    results = await instance.userDecrypt(
      requests,
      auth.keypair.privateKey,
      auth.keypair.publicKey,
      auth.signature,
      auth.contractAddresses,
      userAddress,
      auth.startTimestamp,
      auth.durationDays
    );
  } catch (err) {
    // Clear cached signature on relayer rejection so next attempt re-signs cleanly
    decryptAuthCache.delete(cacheKey);
    throw err;
  }

  const out: Record<string, bigint | boolean> = {};
  for (const req of requests) {
    const val = Object.entries(results).find(([key]) => key.toLowerCase() === req.handle.toLowerCase())?.[1];
    if (typeof val !== "bigint" && typeof val !== "boolean") {
      throw new Error("The relayer returned no numeric or boolean value for this handle.");
    }
    out[req.handle] = val;
  }
  return out;
}

export async function userDecryptHandle(
  handle: string,
  contractAddress: string,
  signer: Signer
): Promise<bigint | boolean> {
  const results = await userDecryptHandles([{ handle, contractAddress }], signer);
  return results[handle];
}
