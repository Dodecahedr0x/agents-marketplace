import { BN } from "@coral-xyz/anchor";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { PublicKey } from "@solana/web3.js";

export const PROGRAM_ID = new PublicKey(
  "mktPTwEAGZTU4Saaz73gQr88XAdrMkDQebJA7xYMv4y",
);

const MARKETPLACE_SEED = Buffer.from("marketplace");
const LISTING_SEED = Buffer.from("listing");
const LISTING_AUCTION_PRIVATE_SEED = Buffer.from("listing-sec");
const BID_SEED = Buffer.from("bid");
const BID_DETAILS_SEED = Buffer.from("bid-details");
const PROVIDER_SEED = Buffer.from("provider");

export function getMarketplacePda(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([MARKETPLACE_SEED], PROGRAM_ID);
}

export function getListingPda(id: number): [PublicKey, number] {
  const buf = new BN(id).toArrayLike(Buffer, "le", 8);
  return PublicKey.findProgramAddressSync([LISTING_SEED, buf], PROGRAM_ID);
}

/** PDA for permissioned Vickrey fields: winning bid, prices. */
export function getListingAuctionPrivatePda(id: number): [PublicKey, number] {
  const buf = new BN(id).toArrayLike(Buffer, "le", 8);
  return PublicKey.findProgramAddressSync(
    [LISTING_AUCTION_PRIVATE_SEED, buf],
    PROGRAM_ID,
  );
}

export const PERMISSION_PROGRAM_ID = new PublicKey(
  "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1",
);

const PERMISSION_SEED = Buffer.from("permission:");

export function getBidPda(
  bidder: PublicKey,
  nonce: number,
): [PublicKey, number] {
  const buf = new BN(nonce).toArrayLike(Buffer, "le", 8);
  return PublicKey.findProgramAddressSync(
    [BID_SEED, bidder.toBuffer(), buf],
    PROGRAM_ID,
  );
}

export function getBidPdaSeeds(
  bidder: PublicKey,
  nonce: number,
): [Buffer, Buffer, Buffer] {
  const nonceBuf = new BN(nonce).toArrayLike(Buffer, "le", 8);
  return [BID_SEED, bidder.toBuffer(), nonceBuf] as [Buffer, Buffer, Buffer];
}

export function getListingPdaSeeds(id: number): [Buffer, Buffer] {
  const buf = new BN(id).toArrayLike(Buffer, "le", 8);
  return [LISTING_SEED, buf] as [Buffer, Buffer];
}

export function getListingAuctionPrivatePdaSeeds(id: number): [Buffer, Buffer] {
  const buf = new BN(id).toArrayLike(Buffer, "le", 8);
  return [LISTING_AUCTION_PRIVATE_SEED, buf] as [Buffer, Buffer];
}

export function getProviderProfilePdaSeeds(
  provider: PublicKey,
): [Buffer, Buffer] {
  return [PROVIDER_SEED, provider.toBuffer()] as [Buffer, Buffer];
}

export function getBidDetailsPda(bid: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [BID_DETAILS_SEED, bid.toBuffer()],
    PROGRAM_ID,
  );
}

export function getPermissionPda(account: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [PERMISSION_SEED, account.toBuffer()],
    PERMISSION_PROGRAM_ID,
  );
}

/** Escrow is the listing PDA’s ATA for the listing mint (not a `["escrow", …]` program PDA). */
export function getListingEscrowAta(
  listing: PublicKey,
  mint: PublicKey,
): PublicKey {
  return getAssociatedTokenAddressSync(mint, listing, true);
}

export function getProviderPda(provider: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [PROVIDER_SEED, provider.toBuffer()],
    PROGRAM_ID,
  );
}
