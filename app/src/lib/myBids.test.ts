import { BN } from "@coral-xyz/anchor";
import { Keypair, PublicKey } from "@solana/web3.js";
import { describe, expect, it, vi } from "vitest";
import { fetchMyBidRows } from "./myBids";
import type { MarketplaceListingDetail } from "./fetchListings";

describe("fetchMyBidRows", () => {
  it("uses the ephemeral bid account when devnet still has an unused delegated copy", async () => {
    const bidder = Keypair.generate().publicKey;
    const bidPubkey = Keypair.generate().publicKey;
    const devnetConnection = { rpcEndpoint: "devnet" };
    const ephemeralConnection = { rpcEndpoint: "ephemeral" };
    const listing = sampleListing({
      listingId: 4,
      title: "Ephemeral bid listing",
    });

    const fetchSealedBids = vi
      .fn()
      .mockResolvedValueOnce([
        bidAccount({
          publicKey: bidPubkey,
          listingId: null,
          amount: 0,
        }),
      ])
      .mockResolvedValueOnce([
        bidAccount({
          publicKey: bidPubkey,
          listingId: new BN(4),
          amount: 2_500_000,
        }),
      ]);
    const fetchListingDetail = vi.fn(async () => listing);

    const rows = await fetchMyBidRows({
      connection: devnetConnection as never,
      ephemeralConnection: ephemeralConnection as never,
      bidder,
      fetchSealedBids,
      fetchListingDetail,
    });

    expect(fetchSealedBids).toHaveBeenCalledWith(devnetConnection, bidder);
    expect(fetchSealedBids).toHaveBeenCalledWith(ephemeralConnection, bidder);
    expect(rows).toEqual([
      {
        listingId: 4,
        title: "Ephemeral bid listing",
        amount: 2_500_000,
        status: "active",
        auctionEnd: listing.auctionEnd,
        bidPubkey: bidPubkey.toBase58(),
      },
    ]);
  });
});

function bidAccount({
  publicKey,
  listingId,
  amount,
}: {
  publicKey: PublicKey;
  listingId: BN | null;
  amount: number;
}) {
  return {
    publicKey,
    account: {
      listingId,
      amount: new BN(amount),
      isRefunded: false,
    },
  };
}

function sampleListing(
  overrides: Partial<MarketplaceListingDetail> = {},
): MarketplaceListingDetail {
  return {
    listingId: 0,
    title: "Listing",
    description: "Description",
    category: "Category",
    minBid: 1_000_000,
    status: "AuctionOpen",
    bidCount: 0,
    provider: PublicKey.default.toBase58(),
    mint: PublicKey.default.toBase58(),
    auctionStart: 1,
    auctionEnd: 2,
    deliveryTimeframeSec: 86_400,
    winningPrice: 0,
    secondHighestBid: 0,
    winningBid: null,
    ...overrides,
  };
}
