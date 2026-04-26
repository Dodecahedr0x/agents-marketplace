import { DELEGATION_PROGRAM_ID } from "~/lib/ephemeralRollupSdk";
import {
  type AccountInfo,
  type Commitment,
  type Connection,
  PublicKey,
  type Transaction,
} from "@solana/web3.js";

export const DEVNET_RPC =
  process.env.NEXT_PUBLIC_DEVNET_RPC ?? "https://api.devnet.solana.com";
export const EPHEMERAL_RPC =
  process.env.NEXT_PUBLIC_EPHEMERAL_RPC ?? "https://devnet.magicblock.app";

/** Validator the rollup uses — required for delegate instructions. */
export async function getEphemeralValidator(): Promise<PublicKey> {
  const response = await fetch(EPHEMERAL_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getIdentity",
    }),
  });
  const data = (await response.json()) as {
    result: { identity: string };
  };
  return new PublicKey(data.result.identity);
}

/** True when the account exists and `owner` is the MagicBlock delegation program. */
export function accountOwnedByDelegationProgram(
  account: AccountInfo<Buffer> | null,
): boolean {
  return account != null && account.owner.equals(DELEGATION_PROGRAM_ID);
}

export async function isDelegatedAccount(
  connection: Connection,
  address: PublicKey,
  commitment: Commitment = "confirmed",
): Promise<boolean> {
  const acc = await connection.getAccountInfo(address, commitment);
  return accountOwnedByDelegationProgram(acc);
}

export async function getDelegatedOnEphemeral(
  account: PublicKey,
): Promise<boolean> {
  const response = await fetch(EPHEMERAL_RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getDelegationStatus",
      params: [account.toString()],
    }),
  });
  const data = (await response.json()) as { result: { isDelegated: boolean } };
  return data.result.isDelegated;
}

export type SignTransactionFromWallet = (
  transaction: Transaction,
) => Promise<Transaction>;

export async function signAndSendAndConfirm(
  signTransaction: SignTransactionFromWallet,
  feePayer: PublicKey,
  connection: Pick<
    Connection,
    "getLatestBlockhash" | "sendRawTransaction" | "confirmTransaction"
  >,
  transaction: Transaction,
): Promise<string> {
  const latest = await connection.getLatestBlockhash("confirmed");
  transaction.feePayer = feePayer;
  transaction.recentBlockhash = latest.blockhash;

  const signed = await signTransaction(transaction);
  const signature = await connection.sendRawTransaction(signed.serialize(), {
    skipPreflight: false,
    maxRetries: 3,
  });
  await connection.confirmTransaction(
    {
      signature,
      blockhash: latest.blockhash,
      lastValidBlockHeight: latest.lastValidBlockHeight,
    },
    "confirmed",
  );
  return signature;
}
