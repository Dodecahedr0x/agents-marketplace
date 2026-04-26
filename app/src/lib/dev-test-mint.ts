import { Keypair } from "@solana/web3.js";

/**
 * Devnet-only helper: fixed mint keypair (mint account address) and
 * separate mint authority used to create/mint a test token. The user wallet
 * always pays rent and fees.
 */
const MINT_SECRET = Uint8Array.from([
  178, 242, 39, 136, 106, 121, 239, 254, 195, 159, 135, 236, 186, 240, 79, 114,
  193, 153, 211, 210, 233, 106, 198, 132, 208, 133, 190, 70, 240, 92, 105, 85,
  76, 70, 57, 33, 7, 163, 193, 183, 208, 125, 102, 43, 91, 150, 74, 213, 4, 100,
  216, 161, 33, 204, 195, 103, 244, 219, 202, 240, 131, 142, 176, 20,
]);

const MINT_AUTHORITY_SECRET = Uint8Array.from([
  127, 75, 248, 191, 236, 123, 38, 12, 122, 5, 71, 209, 254, 255, 211, 169, 83,
  7, 235, 72, 10, 51, 21, 190, 53, 141, 117, 159, 150, 27, 153, 203, 32, 93,
  248, 105, 40, 119, 100, 36, 223, 90, 228, 80, 103, 162, 252, 231, 61, 64, 244,
  153, 142, 100, 198, 149, 97, 19, 45, 159, 186, 48, 239, 247,
]);

export const DEV_TEST_MINT_KEYPAIR = Keypair.fromSecretKey(MINT_SECRET);
export const DEV_TEST_MINT = DEV_TEST_MINT_KEYPAIR.publicKey;
export const DEV_TEST_MINT_AUTHORITY_KEYPAIR = Keypair.fromSecretKey(
  MINT_AUTHORITY_SECRET,
);

/** USDC-style decimals (matches app bid copy). */
export const DEV_TEST_MINT_DECIMALS = 6;

/** Raw amount minted per click (1,000,000 * 10^6 = 1M whole tokens with 6 decimals). */
export const DEV_TEST_MINT_PER_CLICK_RAW =
  BigInt(1_000_000) * BigInt(1_000_000);

/**
 * Fixed shuttle id for `delegateSpl` idempotent (shuttle) delegation of dev test
 * tokens so repeat mints stack on the same rollup path.
 */
export const DEV_TEST_MINT_SHUTTLE_ID = 7;
