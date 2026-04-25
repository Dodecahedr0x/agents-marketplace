import {
  Program,
  AnchorProvider,
  type Idl,
  BN,
  IdlAccounts,
} from "@coral-xyz/anchor";
import { Connection, Keypair } from "@solana/web3.js";
import type { Wallet } from "@coral-xyz/anchor/dist/cjs/provider";
import marketplaceIdl from "~/idl/marketplace.json";
import { Marketplace } from "~/idl/marketplace";
import { getListingPda, getMarketplacePda } from "./program";

export type MarketplaceAccount = IdlAccounts<Marketplace>["marketplaceConfig"];
export type ListingAccount = IdlAccounts<Marketplace>["serviceListing"];
export type BidAccount = IdlAccounts<Marketplace>["sealedBid"];
export type BidDetailsAccount = IdlAccounts<Marketplace>["bidDetails"];

const STATUS_KEYS: Record<string, string> = {
  active: "Active",
  auctionOpen: "AuctionOpen",
  auctionResolving: "AuctionResolving",
  awaitingDelivery: "AwaitingDelivery",
  completed: "Completed",
  cancelled: "Cancelled",
};

function statusFromAccount(status: object): string {
  const k = Object.keys(status)[0];
  if (!k) return "Active";
  return STATUS_KEYS[k] ?? k;
}

function shortenAddress(pk: string): string {
  if (pk.length <= 12) return pk;
  return `${pk.slice(0, 4)}...${pk.slice(-4)}`;
}

// Anchor needs a provider wallet; account fetches are read-only and never sign.
const READ_ONLY_KEYPAIR = Keypair.generate();
const READ_ONLY_WALLET: Wallet = {
  publicKey: READ_ONLY_KEYPAIR.publicKey,
  signTransaction: async (tx) => tx,
  signAllTransactions: async (txs) => txs,
};

function readOnlyProvider(connection: Connection) {
  return new AnchorProvider(connection, READ_ONLY_WALLET, {
    commitment: "confirmed",
  });
}

export type MarketplaceListing = {
  listingId: number;
  title: string;
  description: string;
  category: string;
  minBid: number;
  status: string;
  bidCount: number;
  provider: string;
  auctionEnd?: number;
};

export function toMarketplaceListing(
  listing: ListingAccount,
): MarketplaceListing {
  return {
    listingId: listing.listingId.toNumber(),
    title: listing.title,
    description: listing.description,
    category: listing.category,
    minBid: listing.minBid.toNumber(),
    status: statusFromAccount(listing.status),
    bidCount: listing.bidCount,
    provider: listing.provider.toBase58(),
    auctionEnd:
      listing.auctionStart.toNumber() + listing.auctionDuration.toNumber(),
  } satisfies MarketplaceListing;
}

export async function fetchListings(
  connection: Connection,
): Promise<MarketplaceListing[]> {
  const idl = marketplaceIdl as Idl;
  const provider = readOnlyProvider(connection);
  const program = new Program<Marketplace>(idl, provider);

  const marketplace = await fetchMarketplace(connection);
  const listingsKeys = new Array(marketplace.listingCount.toNumber())
    .fill(0)
    .map((_, i) => getListingPda(i)[0]);
  const listings =
    await program.account.serviceListing.fetchMultiple(listingsKeys);
  return listings.filter((l) => l !== null).map(toMarketplaceListing);
}

export async function fetchMarketplace(
  connection: Connection,
): Promise<MarketplaceAccount> {
  const idl = marketplaceIdl as Idl;
  const provider = readOnlyProvider(connection);
  const program = new Program<Marketplace>(idl, provider);

  const [marketplacePda] = getMarketplacePda();
  const market = await program.account.marketplaceConfig.fetch(marketplacePda);
  return market;
}
