import { AnchorProvider, BN, Program, type Idl } from "@coral-xyz/anchor";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  type TransactionInstruction,
} from "@solana/web3.js";
import type { Wallet } from "@coral-xyz/anchor/dist/cjs/provider";
import {
  DELEGATION_PROGRAM_ID,
  EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
  delegateBufferPdaFromDelegatedAccountAndOwnerProgram,
  delegationMetadataPdaFromDelegatedAccount,
  delegationRecordPdaFromDelegatedAccount,
  deriveEphemeralAta,
} from "~/lib/ephemeralRollupSdk";
import marketplaceIdl from "~/idl/marketplace.json";
import { Marketplace } from "~/idl/marketplace";
import { fetchMarketplace } from "~/lib/fetchListings";
import {
  getBidDetailsPda,
  getBidPda,
  getListingAuctionPrivatePda,
  getListingAuctionPrivatePdaSeeds,
  getListingEscrowAta,
  getListingPda,
  getListingPdaSeeds,
  getMarketplacePda,
  getPermissionPda,
  getProviderPda,
  getProviderProfilePdaSeeds,
} from "~/lib/program";
import {
  EPHEMERAL_RPC,
  accountOwnedByDelegationProgram,
  getEphemeralValidator,
} from "~/lib/rpc";
import { DEV_TEST_MINT } from "./dev-test-mint";

const EPHEMERAL_BID_DATA_LEN = 8_000;
const SET_DETAILS_MAX_CHUNK_BYTES = 600;
const MAGIC_VAULT = new PublicKey(
  "MagicVau1t999999999999999999999999999999999",
);
const MAGIC_PROGRAM = new PublicKey(
  "Magic11111111111111111111111111111111111111",
);

export function buildCreateListingTransaction(ixs: {
  createIx: TransactionInstruction;
  delegateEscrowIx: TransactionInstruction;
  startAuctionIx: TransactionInstruction;
  delegatePrivateIx: TransactionInstruction;
  delegateStateIx: TransactionInstruction;
}): Transaction {
  return new Transaction().add(
    ixs.createIx,
    ixs.delegateEscrowIx,
    ixs.startAuctionIx,
    ixs.delegatePrivateIx,
    ixs.delegateStateIx,
  );
}

/** On-chain `Clock` for the tx; avoids `AuctionNotStarted` when wall clock is ahead of the cluster. */
async function listingAuctionStartUnix(
  connection: Connection,
): Promise<number> {
  try {
    const slot = await connection.getSlot("confirmed");
    const t = await connection.getBlockTime(slot);
    if (t != null) {
      return t;
    }
  } catch {
    /* RPC may omit block time */
  }
  return Math.floor(Date.now() / 1000) - 30;
}

export function getProgram(
  connection: Connection,
  wallet: Wallet,
): Program<Marketplace> {
  const idl = marketplaceIdl as Idl;
  const provider = new AnchorProvider(connection, wallet, {
    commitment: "confirmed",
  });
  return new Program<Marketplace>(idl, provider);
}

/** Program instance wired to the MagicBlock ephemeral RPC (delegated listing lifecycle). */
export function getEphemeralProgram(wallet: Wallet): Program<Marketplace> {
  return getProgram(new Connection(EPHEMERAL_RPC, "confirmed"), wallet);
}

/**
 * Instructions so the provider profile exists and is delegated (owner = delegation program).
 * Empty when already done. Compose with other instructions in one transaction.
 */
export async function ensureProviderProfile(
  program: Program<Marketplace>,
  provider: PublicKey,
  payer: PublicKey,
): Promise<TransactionInstruction[]> {
  const connection = program.provider.connection;
  const [profilePda] = getProviderPda(provider);
  const acc = await connection.getAccountInfo(profilePda, "confirmed");
  if (accountOwnedByDelegationProgram(acc)) {
    return [];
  }

  const ixs: TransactionInstruction[] = [];
  if (acc === null) {
    ixs.push(
      await program.methods
        .createProviderProfile()
        .accounts({ provider, payer })
        .instruction(),
    );
  }

  const validator = await getEphemeralValidator();
  const profileSeeds = Array.from(getProviderProfilePdaSeeds(provider));
  ixs.push(
    await program.methods
      .delegate(profileSeeds)
      .accountsPartial({
        payer,
        pda: profilePda,
        validator,
      })
      .instruction(),
  );

  return ixs;
}

export async function startAuctionOnListing(
  program: Program<Marketplace>,
  listingPda: PublicKey,
): Promise<void> {
  const [marketplacePda] = getMarketplacePda();
  await program.methods
    .startAuction()
    .accountsPartial({
      marketplace: marketplacePda,
      listing: listingPda,
      systemProgram: SystemProgram.programId,
    })
    .rpc();
}

export async function resolveAuctionOnListing(
  program: Program<Marketplace>,
  listingPda: PublicKey,
  listingId: number,
): Promise<void> {
  const [auctionPrivatePda] = getListingAuctionPrivatePda(listingId);
  await program.methods
    .resolveListing()
    .accountsPartial({
      listing: listingPda,
      auctionPrivate: auctionPrivatePda,
    })
    .rpc();
}

export async function cancelListingByProvider(
  program: Program<Marketplace>,
  listingPda: PublicKey,
  provider: PublicKey,
): Promise<void> {
  await program.methods
    .cancelListing()
    .accountsPartial({
      listing: listingPda,
      provider,
    })
    .rpc();
}

export async function claimListingEscrow(
  program: Program<Marketplace>,
  params: {
    listingPda: PublicKey;
    listingId: number;
    provider: PublicKey;
    mint: PublicKey;
  },
): Promise<void> {
  const { listingPda, listingId, provider, mint } = params;
  const [marketplacePda] = getMarketplacePda();
  const [auctionPrivate] = getListingAuctionPrivatePda(listingId);
  const escrowVault = getListingEscrowAta(listingPda, mint);
  const providerTokenAccount = getAssociatedTokenAddressSync(
    mint,
    provider,
    false,
    TOKEN_PROGRAM_ID,
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );
  await program.methods
    .claim()
    .accountsPartial({
      marketplace: marketplacePda,
      listing: listingPda,
      auctionPrivate,
      escrowVault,
      providerTokenAccount,
      mint,
      provider,
    })
    .rpc();
}

export async function createServiceListing(
  program: Program<Marketplace>,
  provider: PublicKey,
  form: {
    title: string;
    description: string;
    category: string;
    minBidRaw: number;
    auctionDurationSec: number;
    deliveryTimeframeSec: number;
  },
): Promise<void> {
  const connection = program.provider.connection;
  const marketplace = await fetchMarketplace(connection);
  const listingIndex = marketplace.listingCount.toNumber();
  const [listingPda] = getListingPda(listingIndex);
  const [listingAuctionPrivatePda] = getListingAuctionPrivatePda(listingIndex);
  const mint = DEV_TEST_MINT;
  const escrowVault = getListingEscrowAta(listingPda, mint);
  const [privatePermission] = getPermissionPda(listingAuctionPrivatePda);
  const [marketplacePda] = getMarketplacePda();
  const startTime = await listingAuctionStartUnix(connection);
  const validator = await getEphemeralValidator();
  const listingSeeds = Array.from(getListingPdaSeeds(listingIndex));
  const auctionPrivateSeeds = Array.from(
    getListingAuctionPrivatePdaSeeds(listingIndex),
  );
  const [ephemeralAta] = deriveEphemeralAta(listingPda, mint);
  const delegationBuffer = delegateBufferPdaFromDelegatedAccountAndOwnerProgram(
    ephemeralAta,
    EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
  );
  const delegationRecord =
    delegationRecordPdaFromDelegatedAccount(ephemeralAta);
  const delegationMetadata =
    delegationMetadataPdaFromDelegatedAccount(ephemeralAta);
  const createIx = await program.methods
    .createListing({
      title: form.title,
      description: form.description,
      category: form.category,
      minBid: new BN(form.minBidRaw),
      startTime: new BN(startTime),
      auctionDuration: new BN(form.auctionDurationSec),
      deliveryTimeframe: new BN(form.deliveryTimeframeSec),
    })
    .accountsPartial({
      provider,
      mint,
      listing: listingPda,
      listingAuctionPrivate: listingAuctionPrivatePda,
      escrowVault,
      privatePermission,
    })
    .instruction();

  const delegateEscrowIx = await program.methods
    .delegateEscrow()
    .accountsPartial({
      listing: listingPda,
      escrow: escrowVault,
      mint,
      ephemeralAta,
      delegationBuffer,
      delegationRecord,
      delegationMetadata,
      esplProgram: EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
      delegationProgram: DELEGATION_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
      thisProgram: program.programId,
      tokenProgram: TOKEN_PROGRAM_ID,
      validator,
      payer: provider,
    })
    .instruction();

  const startAuctionIx = await program.methods
    .startAuction()
    .accountsPartial({
      marketplace: marketplacePda,
      listing: listingPda,
      systemProgram: SystemProgram.programId,
    })
    .instruction();

  const delegatePrivateIx = await program.methods
    .delegate(auctionPrivateSeeds)
    .accountsPartial({
      payer: provider,
      pda: listingAuctionPrivatePda,
      validator,
    })
    .instruction();

  const delegateStateIx = await program.methods
    .delegate(listingSeeds)
    .accountsPartial({
      payer: provider,
      pda: listingPda,
      validator,
    })
    .instruction();

  const tx = buildCreateListingTransaction({
    createIx,
    delegateEscrowIx,
    startAuctionIx,
    delegatePrivateIx,
    delegateStateIx,
  });
  const anchorProvider = program.provider as AnchorProvider;
  await anchorProvider.sendAndConfirm(tx, []);
}

/**
 * Picks a sealed-bid PDA: existing account with `listingId == null` (inited, unused),
 * or the first free nonce to call `initBid`.
 */
export async function prepareBidAccount(
  program: Program<Marketplace>,
  bidder: PublicKey,
): Promise<{ bidPda: PublicKey; nonce: BN; needsInit: boolean }> {
  for (let n = 0; n < 64; n++) {
    const nonce = new BN(n);
    const [bidPda] = getBidPda(bidder, n);
    const acc = await program.provider.connection.getAccountInfo(bidPda);
    if (!acc) {
      return { bidPda, nonce, needsInit: true };
    }
    if (accountOwnedByDelegationProgram(acc)) {
      continue;
    }
    const bid = await program.account.sealedBid.fetch(bidPda);
    if (bid.listingId == null) {
      return { bidPda, nonce, needsInit: false };
    }
  }
  throw new Error(
    "No free bid slot (increase max nonces or reuse refunded bids).",
  );
}

export async function initBidIfNeeded(
  program: Program<Marketplace>,
  bidder: PublicKey,
  bidPda: PublicKey,
  nonce: BN,
  needsInit: boolean,
): Promise<void> {
  if (!needsInit) return;
  const [bidPermission] = getPermissionPda(bidPda);
  await program.methods
    .initBid(nonce, EPHEMERAL_BID_DATA_LEN)
    .accounts({
      bidPermission,
      bidder,
    })
    .rpc();
}

export async function submitListingFeedback(
  program: Program<Marketplace>,
  params: {
    listingPda: PublicKey;
    listingId: number;
    provider: PublicKey;
    payer: PublicKey;
    profilePda: PublicKey;
    bidPubkey: PublicKey;
    bidder: PublicKey;
    score: number;
  },
): Promise<void> {
  const { listingPda, listingId, profilePda, bidPubkey, bidder, score } =
    params;
  const [auctionPrivate] = getListingAuctionPrivatePda(listingId);
  if (score < 1 || score > 5) {
    throw new Error("Score must be between 1 and 5");
  }
  const w = program.provider.wallet;
  if (!w) {
    throw new Error("Wallet required to submit feedback");
  }
  const profilePreparationIxs = await ensureProviderProfile(
    program,
    params.provider,
    params.payer,
  );
  const preparationTx = buildFeedbackPreparationTransaction(
    profilePreparationIxs,
  );
  if (preparationTx) {
    const provider = program.provider as AnchorProvider;
    await provider.sendAndConfirm(preparationTx, []);
  }

  const eph = getEphemeralProgram(w);
  await eph.methods
    .leaveFeedback(score)
    .accountsPartial({
      listing: listingPda,
      auctionPrivate,
      profile: profilePda,
      bid: bidPubkey,
      bidder,
    })
    .rpc();
}

export function buildFeedbackPreparationTransaction(
  profilePreparationIxs: TransactionInstruction[],
): Transaction | null {
  if (profilePreparationIxs.length === 0) return null;
  return new Transaction().add(...profilePreparationIxs);
}

export function chunkUtf8ForSetDetails(
  text: string,
  maxChunkBytes = SET_DETAILS_MAX_CHUNK_BYTES,
): Array<{ offset: number; text: string }> {
  const chunks: Array<{ offset: number; text: string }> = [];
  let offset = 0;
  let current = "";
  let currentBytes = 0;
  const encoder = new TextEncoder();

  for (const char of text) {
    const charBytes = encoder.encode(char).length;
    if (current && currentBytes + charBytes > maxChunkBytes) {
      chunks.push({ offset, text: current });
      offset += currentBytes;
      current = "";
      currentBytes = 0;
    }
    current += char;
    currentBytes += charBytes;
  }

  if (current) {
    chunks.push({ offset, text: current });
  }

  return chunks;
}

export async function submitProviderDeliveryDetails(
  program: Program<Marketplace>,
  params: {
    listingPda: PublicKey;
    bidPubkey: PublicKey;
    provider: PublicKey;
    details: string;
  },
): Promise<void> {
  const details = params.details.trim();
  if (!details) {
    throw new Error("Delivery details are required");
  }

  const wallet = program.provider.wallet;
  if (!wallet) {
    throw new Error("Wallet required to submit delivery details");
  }

  const eph = getEphemeralProgram(wallet);
  const [marketplacePda] = getMarketplacePda();
  const [bidDetailsPda] = getBidDetailsPda(params.bidPubkey);
  const instructions = await Promise.all(
    chunkUtf8ForSetDetails(details).map((chunk) =>
      eph.methods
        .setDetails(true, new BN(chunk.offset), chunk.text)
        .accountsPartial({
          marketplace: marketplacePda,
          listing: params.listingPda,
          bid: params.bidPubkey,
          bidDetails: bidDetailsPda,
          signer: params.provider,
          systemProgram: SystemProgram.programId,
          vault: MAGIC_VAULT,
          magicProgram: MAGIC_PROGRAM,
        })
        .instruction(),
    ),
  );

  const ephProvider = eph.provider as AnchorProvider;
  await ephProvider.sendAndConfirm(new Transaction().add(...instructions), []);
}
