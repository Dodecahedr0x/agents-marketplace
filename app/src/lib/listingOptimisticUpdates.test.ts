import { describe, expect, it } from "vitest";
import { PublicKey } from "@solana/web3.js";
import { incrementListingBidCount } from "./listingOptimisticUpdates";
import type { MarketplaceListingDetail } from "./fetchListings";

describe("incrementListingBidCount", () => {
  it("increments the displayed bid count after a successful ER bid", () => {
    const listing = sampleListing({ bidCount: 2 });

    expect(incrementListingBidCount(listing)?.bidCount).toBe(3);
  });

  it("preserves null listing state", () => {
    expect(incrementListingBidCount(null)).toBeNull();
  });
});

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
