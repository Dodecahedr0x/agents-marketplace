import { BN } from "@coral-xyz/anchor";
import { PERMISSION_PROGRAM_ID } from "@magicblock-labs/ephemeral-rollups-sdk";
import { PublicKey } from "@solana/web3.js";
import MarketplaceIdl from "../target/idl/marketplace.json";

export function listingSeeds(id: BN): Buffer[] {
  const idBuf = new BN(id).toArrayLike(Buffer, "le", 8);
  return [Buffer.from("listing"), idBuf];
}

export function listingAuctionPrivateSeeds(id: BN): Buffer[] {
  const idBuf = new BN(id).toArrayLike(Buffer, "le", 8);
  return [Buffer.from("listing-sec"), idBuf];
}

export function bidSeeds(bidder: PublicKey, nonce: BN): Buffer[] {
  const nonceBuf = new BN(nonce).toArrayLike(Buffer, "le", 8);
  return [Buffer.from("bid"), bidder.toBuffer(), nonceBuf];
}

export function providerSeeds(provider: PublicKey): Buffer[] {
  return [Buffer.from("provider"), provider.toBuffer()];
}

export function findMarketplacePda(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("marketplace")],
    new PublicKey(MarketplaceIdl.address),
  );
}

export function findProviderProfilePda(
  provider: PublicKey,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    providerSeeds(provider),
    new PublicKey(MarketplaceIdl.address),
  );
}

export function findListingPda(id: BN): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    listingSeeds(id),
    new PublicKey(MarketplaceIdl.address),
  );
}

export function findListingAuctionPrivatePda(id: BN): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    listingAuctionPrivateSeeds(id),
    new PublicKey(MarketplaceIdl.address),
  );
}

export function findBidPda(
  bidder: PublicKey,
  nonce: BN | number,
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    bidSeeds(bidder, nonce),
    new PublicKey(MarketplaceIdl.address),
  );
}

export function findBidDetailsPda(bid: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("bid-details"), bid.toBuffer()],
    new PublicKey(MarketplaceIdl.address),
  );
}
export function findProviderPda(provider: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("provider"), provider.toBuffer()],
    new PublicKey(MarketplaceIdl.address),
  );
}
