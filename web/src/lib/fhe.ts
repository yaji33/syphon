import type { Signer } from "ethers";

// Lazy-loaded Zama Relayer SDK instance so Simulation Mode works instantaneously without blocking WASM boot
let cachedInstance: any = null;

export async function getFheInstance(): Promise<any> {
  if (cachedInstance) return cachedInstance;
  const sdk: any = await import("@zama-fhe/relayer-sdk/web");
  if (typeof sdk.initSDK === "function") {
    await sdk.initSDK();
  }
  const config = {
    ...sdk.SepoliaConfig,
    network: (window as any).ethereum,
  };
  cachedInstance = await sdk.createInstance(config);
  return cachedInstance;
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
  const startTimestamp = Math.floor(Date.now() / 1000).toString();
  const durationDays = "1";
  const contractAddresses = [contractAddress];

  const eip712 = instance.createEIP712(
    keypair.publicKey,
    contractAddresses,
    startTimestamp,
    durationDays
  );

  const signature = await signer.signTypedData(
    eip712.domain,
    { UserDecryptRequestVerification: eip712.types.UserDecryptRequestVerification },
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

  return results[handle];
}
