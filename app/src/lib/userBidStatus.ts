import type { MarketplaceListingDetail } from "~/lib/fetchListings";

export type UserBidUiStatus = "active" | "won" | "lost" | "refunded";

/**
 * Maps a sealed bid + listing to UI sections on “My Bids”.
 */
export function userBidUiStatus(
  bidPda: string,
  listing: MarketplaceListingDetail | null,
  options: { isRefunded: boolean; hasListingId: boolean },
): UserBidUiStatus {
  if (options.isRefunded) return "refunded";
  if (!options.hasListingId || !listing) return "active";

  const weWon = listing.winningBid === bidPda;

  if (listing.status === "AwaitingDelivery" || listing.status === "Completed") {
    return weWon ? "won" : "lost";
  }
  if (listing.status === "Cancelled") {
    return "lost";
  }
  return "active";
}
