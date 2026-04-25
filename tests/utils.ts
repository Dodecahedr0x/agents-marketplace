import { PublicKey } from "@solana/web3.js";

export const DEVNET_RPC =
  process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
export const EPHEM_RPC =
  process.env.EPHEM_RPC_URL ?? "https://devnet.magicblock.app";

export async function getValidatorIdentity(): Promise<PublicKey> {
  const response = await fetch(`${EPHEM_RPC}`, {
    method: "POST",
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getIdentity" }),
  });
  const data = await response.json();
  return new PublicKey(data.result.identity);
}

export async function getDelegationStatus(pk: PublicKey): Promise<boolean> {
  const response = await fetch(`${EPHEM_RPC}`, {
    method: "POST",
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getDelegationStatus",
      params: [pk.toString()],
    }),
  });
  const data = await response.json();
  return data.result.isDelegated as boolean;
}

export function randomString(n: number): string {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < n; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}
