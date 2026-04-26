import {
  AccountLayout,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import type { Connection, PublicKey } from "@solana/web3.js";
import { decodeEphemeralAta, deriveEphemeralAta } from "./ephemeralRollupSdk";
import { DEV_TEST_MINT_DECIMALS, DEV_TEST_MINT_KEYPAIR } from "./dev-test-mint";

export const DEV_TEST_TOKEN_MINT = DEV_TEST_MINT_KEYPAIR.publicKey;
export const DEV_TEST_TOKEN_DECIMALS = DEV_TEST_MINT_DECIMALS;

type BalanceConnection = Pick<Connection, "getAccountInfo">;

export function formatTokenAmount(raw: bigint, decimals: number): string {
  const n = Number(raw) / 10 ** decimals;
  if (!Number.isFinite(n)) {
    return "-";
  }
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function getSplTokenBalanceAddress(
  owner: PublicKey,
  mint: PublicKey,
): PublicKey {
  return getAssociatedTokenAddressSync(
    mint,
    owner,
    false,
    TOKEN_PROGRAM_ID,
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );
}

export function getEphemeralTokenBalanceAddress(
  owner: PublicKey,
  mint: PublicKey,
): PublicKey {
  return deriveEphemeralAta(owner, mint)[0];
}

export async function readSplTokenBalance(
  connection: BalanceConnection,
  owner: PublicKey,
  mint: PublicKey,
): Promise<bigint> {
  const ata = getSplTokenBalanceAddress(owner, mint);
  try {
    const acc = await connection.getAccountInfo(ata);
    if (acc == null) {
      return BigInt(0);
    }
    return AccountLayout.decode(acc.data).amount;
  } catch {
    return BigInt(0);
  }
}
