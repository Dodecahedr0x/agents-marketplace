import { PublicKey } from "@solana/web3.js";

export const PROGRAM_ID = new PublicKey(
  "59t7J7LuWxUd1unwkFvGZ7A13bxeFoGKLdpZJujXJARK"
);

const MARKETPLACE_SEED = Buffer.from("marketplace");
const LISTING_SEED = Buffer.from("listing");
const BID_SEED = Buffer.from("bid");
const ESCROW_SEED = Buffer.from("escrow");
const PROVIDER_SEED = Buffer.from("provider");

export function getMarketplacePda(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([MARKETPLACE_SEED], PROGRAM_ID);
}

export function getListingPda(id: number): [PublicKey, number] {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(BigInt(id));
  return PublicKey.findProgramAddressSync(
    [LISTING_SEED, buf],
    PROGRAM_ID
  );
}

export const PERMISSION_PROGRAM_ID = new PublicKey(
  "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
);

const PERMISSION_SEED = Buffer.from("permission:");

export function getBidPda(
  bidder: PublicKey,
  nonce: number
): [PublicKey, number] {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(BigInt(nonce));
  return PublicKey.findProgramAddressSync(
    [BID_SEED, bidder.toBuffer(), buf],
    PROGRAM_ID
  );
}

export function getPermissionPda(account: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [PERMISSION_SEED, account.toBuffer()],
    PERMISSION_PROGRAM_ID
  );
}

export function getEscrowPda(listingId: number): [PublicKey, number] {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64LE(BigInt(listingId));
  return PublicKey.findProgramAddressSync(
    [ESCROW_SEED, buf],
    PROGRAM_ID
  );
}

export function getProviderPda(provider: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [PROVIDER_SEED, provider.toBuffer()],
    PROGRAM_ID
  );
}
