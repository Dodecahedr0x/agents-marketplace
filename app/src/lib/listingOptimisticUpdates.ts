import type { MarketplaceListingDetail } from "./fetchListings";

export function incrementListingBidCount(
  listing: MarketplaceListingDetail | null,
): MarketplaceListingDetail | null {
  if (listing == null) return null;
  return {
    ...listing,
    bidCount: listing.bidCount + 1,
  };
}
