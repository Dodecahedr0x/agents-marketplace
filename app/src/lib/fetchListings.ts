import {
  Program,
  AnchorProvider,
  type Idl,
  BN,
  IdlAccounts,
} from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import type { Wallet } from "@coral-xyz/anchor/dist/cjs/provider";
import marketplaceIdl from "~/idl/marketplace.json";
import { Marketplace } from "~/idl/marketplace";
import { EPHEMERAL_RPC } from "~/lib/rpc";
import {
  getBidDetailsPda,
  getListingAuctionPrivatePda,
  getListingPda,
  getMarketplacePda,
  getProviderPda,
} from "./program";

export type MarketplaceAccount = IdlAccounts<Marketplace>["marketplaceConfig"];
export type ListingStateAccount = IdlAccounts<Marketplace>["listingState"];
export type ListingAuctionPrivateAccount =
  IdlAccounts<Marketplace>["listingAuctionPrivate"];
export type BidAccount = IdlAccounts<Marketplace>["sealedBid"];
export type BidDetailsAccount = IdlAccounts<Marketplace>["bidDetails"];
export type ProviderProfileAccount =
  IdlAccounts<Marketplace>["providerProfile"];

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
  /** Raw on-chain `ListingStatus`; use `deriveListingDisplay` in the UI. */
  status: string;
  bidCount: number;
  provider: string;
  /** Quote mint (e.g. USDC) for escrow / `claim` instructions. */
  mint: string;
  /** Unix sec: earliest `start_auction` (scheduled). */
  auctionStart: number;
  /** If auction were active, bidding would end at this Unix sec. */
  auctionEnd: number;
  /** Seconds: delivery must complete by `auctionEnd + deliveryTimeframeSec` in AwaitingDelivery. */
  deliveryTimeframeSec: number;
};

/** On-chain fields for the listing detail view (fetched in one account read). */
export type MarketplaceListingDetail = MarketplaceListing & {
  winningPrice: number;
  secondHighestBid: number;
  /** Sealed bid PDA after resolve, or null. */
  winningBid: string | null;
  /** Provider-submitted output for the winning bid, when present. */
  providerDeliveryDetails: string | null;
};

export function toMarketplaceListing(
  state: ListingStateAccount,
): MarketplaceListing {
  const auctionStart = state.auctionStart.toNumber();
  return {
    listingId: state.listingId.toNumber(),
    title: state.title,
    description: state.description,
    category: state.category,
    minBid: state.minBid.toNumber(),
    status: statusFromAccount(state.status),
    bidCount: state.bidCount,
    provider: state.provider.toBase58(),
    mint: state.mint.toBase58(),
    auctionStart,
    auctionEnd: auctionStart + state.auctionDuration.toNumber(),
    deliveryTimeframeSec: state.deliveryTimeframe.toNumber(),
  } satisfies MarketplaceListing;
}

export function toMarketplaceListingDetail(
  state: ListingStateAccount,
  privateAccount: ListingAuctionPrivateAccount,
  bidDetails: BidDetailsAccount | null = null,
): MarketplaceListingDetail {
  const base = toMarketplaceListing(state);
  const providerDeliveryDetails = bidDetails?.providerOutput.trim() || null;
  return {
    ...base,
    winningPrice: privateAccount.winningPrice.toNumber(),
    secondHighestBid: privateAccount.secondHighestBid.toNumber(),
    winningBid: privateAccount.winningBid
      ? privateAccount.winningBid.toBase58()
      : null,
    providerDeliveryDetails,
  };
}

type ListingDetailAccounts<
  TState = ListingStateAccount,
  TPrivate = ListingAuctionPrivateAccount,
  TBidDetails = BidDetailsAccount | null,
> = {
  state: TState;
  privateAccount: TPrivate;
  bidDetails?: TBidDetails;
};

export function chooseListingDetailAccounts<TState, TPrivate, TBidDetails>(
  devnet: ListingDetailAccounts<TState, TPrivate, TBidDetails>,
  ephemeral: ListingDetailAccounts<TState, TPrivate, TBidDetails> | null,
): ListingDetailAccounts<TState, TPrivate, TBidDetails> {
  return ephemeral ?? devnet;
}

export function chooseProviderProfileAccount<TProfile>(
  devnet: TProfile | null,
  ephemeral: TProfile | null,
): TProfile | null {
  return ephemeral ?? devnet;
}

async function fetchBidDetailsAccount(
  program: Program<Marketplace>,
  winningBid: PublicKey | null,
): Promise<BidDetailsAccount | null> {
  if (!winningBid) return null;
  const [bidDetailsPda] = getBidDetailsPda(winningBid);
  return program.account.bidDetails.fetchNullable(bidDetailsPda).catch(() => null);
}

async function fetchListingDetailAccounts(
  program: Program<Marketplace>,
  listingPda: PublicKey,
  privatePda: PublicKey,
): Promise<ListingDetailAccounts> {
  const [state, privateAccount] = await Promise.all([
    program.account.listingState.fetch(listingPda),
    program.account.listingAuctionPrivate.fetch(privatePda),
  ]);
  const bidDetails = await fetchBidDetailsAccount(
    program,
    privateAccount.winningBid ?? null,
  );
  return { state, privateAccount, bidDetails };
}

/**
 * Fetches a single listing by on-chain id. Returns null if the id is out of range
 * or the account is missing.
 */
export async function fetchListing(
  connection: Connection,
  listingId: number,
): Promise<MarketplaceListingDetail | null> {
  if (!Number.isFinite(listingId) || listingId < 0) return null;

  const idl = marketplaceIdl as Idl;
  const provider = readOnlyProvider(connection);
  const program = new Program<Marketplace>(idl, provider);
  const ephemeralConnection = new Connection(EPHEMERAL_RPC, "confirmed");
  const ephemeralProgram = new Program<Marketplace>(
    idl,
    readOnlyProvider(ephemeralConnection),
  );

  const marketplace = await fetchMarketplace(connection);
  const count = marketplace.listingCount.toNumber();
  if (listingId >= count) return null;

  const [listingPda] = getListingPda(listingId);
  const [privatePda] = getListingAuctionPrivatePda(listingId);
  try {
    const ephemeralAccounts = await fetchListingDetailAccounts(
      ephemeralProgram,
      listingPda,
      privatePda,
    ).catch(() => null);
    const devnetAccounts =
      ephemeralAccounts ?? (await fetchListingDetailAccounts(program, listingPda, privatePda));
      const { state, privateAccount, bidDetails } = chooseListingDetailAccounts(
      devnetAccounts,
      ephemeralAccounts,
    );
      return toMarketplaceListingDetail(state, privateAccount, bidDetails ?? null);
  } catch {
    return null;
  }
}

/** Formats on-chain `deliveryTimeframe` (seconds) for the UI. */
export function formatDeliveryTimeframeSeconds(sec: number): string {
  if (sec <= 0) return "—";
  if (sec % 86_400 === 0) {
    const d = sec / 86_400;
    if (d >= 1) return `${d} day${d === 1 ? "" : "s"}`;
  }
  if (sec % 3600 === 0) {
    const h = sec / 3600;
    if (h >= 1) return `${h} hour${h === 1 ? "" : "s"}`;
  }
  return `${sec} sec`;
}

export async function fetchListings(
  connection: Connection,
): Promise<MarketplaceListing[]> {
  const idl = marketplaceIdl as Idl;
  const provider = readOnlyProvider(connection);
  const program = new Program<Marketplace>(idl, provider);

  const marketplace = await fetchMarketplace(connection);
  const n = marketplace.listingCount.toNumber();
  const stateKeys = new Array(n).fill(0).map((_, i) => getListingPda(i)[0]);
  const infos = await connection.getMultipleAccountsInfo(stateKeys);
  const states = infos.map((info) =>
    info ? program.coder.accounts.decode("listingState", info.data) : null,
  );
  const out: MarketplaceListing[] = [];
  for (let i = 0; i < n; i++) {
    const s = states[i];
    if (s == null) continue;
    out.push(toMarketplaceListing(s));
  }
  return out;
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

/** Provider profile PDA, or null if the wallet has not created a profile. */
export async function fetchProviderProfile(
  connection: Connection,
  provider: PublicKey,
): Promise<ProviderProfileAccount | null> {
  const idl = marketplaceIdl as Idl;
  const devnetProgram = new Program<Marketplace>(
    idl,
    readOnlyProvider(connection),
  );
  const ephemeralProgram = new Program<Marketplace>(
    idl,
    readOnlyProvider(new Connection(EPHEMERAL_RPC, "confirmed")),
  );
  const [pda] = getProviderPda(provider);
  const ephemeralProfile = await ephemeralProgram.account.providerProfile
    .fetchNullable(pda)
    .catch(() => null);
  const devnetProfile = ephemeralProfile
    ? null
    : await devnetProgram.account.providerProfile
        .fetchNullable(pda)
        .catch(() => null);
  return chooseProviderProfileAccount(devnetProfile, ephemeralProfile);
}

type SealedBidWithPubkey = {
  publicKey: PublicKey;
  account: BidAccount;
};

/**
 * All sealed-bid accounts owned by the bidder, via memcmp on the `bidder` field
 * (8-byte discriminator + 8-byte nonce, then 32-byte pubkey at offset 16).
 */
export async function fetchSealedBidsByBidder(
  connection: Connection,
  bidder: PublicKey,
): Promise<SealedBidWithPubkey[]> {
  const idl = marketplaceIdl as Idl;
  const ro = readOnlyProvider(connection);
  const program = new Program<Marketplace>(idl, ro);
  return program.account.sealedBid.all([
    {
      memcmp: {
        offset: 16,
        bytes: bidder.toBase58(),
      },
    },
  ]);
}

export async function fetchSealedBidByAddress(
  connection: Connection,
  bid: PublicKey,
): Promise<BidAccount | null> {
  const idl = marketplaceIdl as Idl;
  const ephemeralProgram = new Program<Marketplace>(
    idl,
    readOnlyProvider(new Connection(EPHEMERAL_RPC, "confirmed")),
  );
  const devnetProgram = new Program<Marketplace>(
    idl,
    readOnlyProvider(connection),
  );
  return (
    (await ephemeralProgram.account.sealedBid.fetchNullable(bid).catch(() => null)) ??
    (await devnetProgram.account.sealedBid.fetchNullable(bid).catch(() => null))
  );
}
