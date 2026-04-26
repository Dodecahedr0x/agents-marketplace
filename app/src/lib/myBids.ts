import { Connection, PublicKey } from "@solana/web3.js";
import {
  fetchListing,
  fetchSealedBidsByBidder,
  type BidAccount,
  type MarketplaceListingDetail,
} from "~/lib/fetchListings";
import { EPHEMERAL_RPC } from "~/lib/rpc";
import { userBidUiStatus, type UserBidUiStatus } from "~/lib/userBidStatus";

export type BidRow = {
  listingId: number;
  title: string;
  amount: number;
  status: UserBidUiStatus;
  auctionEnd: number;
  bidPubkey: string;
};

type SealedBidWithPubkey = {
  publicKey: PublicKey;
  account: Pick<BidAccount, "listingId" | "amount" | "isRefunded">;
};

type FetchSealedBids = (
  connection: Connection,
  bidder: PublicKey,
) => Promise<SealedBidWithPubkey[]>;

type FetchListingDetail = (
  connection: Connection,
  listingId: number,
) => Promise<MarketplaceListingDetail | null>;

export async function fetchMyBidRows({
  connection,
  bidder,
  ephemeralConnection = new Connection(EPHEMERAL_RPC, "confirmed"),
  fetchSealedBids = fetchSealedBidsByBidder,
  fetchListingDetail = fetchListing,
}: {
  connection: Connection;
  bidder: PublicKey;
  ephemeralConnection?: Connection;
  fetchSealedBids?: FetchSealedBids;
  fetchListingDetail?: FetchListingDetail;
}): Promise<BidRow[]> {
  const [devnetBids, ephemeralBids] = await Promise.all([
    fetchSealedBids(connection, bidder),
    fetchSealedBids(ephemeralConnection, bidder).catch(() => []),
  ]);
  const bids = mergeSealedBidsByPubkey(devnetBids, ephemeralBids);
  const rows: BidRow[] = [];

  for (const { publicKey: bidPk, account } of bids) {
    if (account.listingId == null) continue;
    const listingId = account.listingId.toNumber();
    const detail =
      (await fetchListingDetail(ephemeralConnection, listingId)) ??
      (await fetchListingDetail(connection, listingId));
    const bidPubkey = bidPk.toBase58();
    const status = userBidUiStatus(bidPubkey, detail, {
      isRefunded: account.isRefunded,
      hasListingId: true,
    });

    rows.push({
      listingId,
      title: detail?.title ?? `Listing #${listingId}`,
      amount: account.amount.toNumber(),
      status,
      auctionEnd: detail?.auctionEnd ?? 0,
      bidPubkey,
    });
  }

  return rows;
}

function mergeSealedBidsByPubkey(
  devnetBids: SealedBidWithPubkey[],
  ephemeralBids: SealedBidWithPubkey[],
): SealedBidWithPubkey[] {
  const byPubkey = new Map<string, SealedBidWithPubkey>();
  for (const bid of devnetBids) {
    byPubkey.set(bid.publicKey.toBase58(), bid);
  }
  for (const bid of ephemeralBids) {
    byPubkey.set(bid.publicKey.toBase58(), bid);
  }
  return [...byPubkey.values()];
}
