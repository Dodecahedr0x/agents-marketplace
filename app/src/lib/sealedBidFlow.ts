import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import type { Wallet } from "@coral-xyz/anchor/dist/cjs/provider";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import type { Marketplace } from "~/idl/marketplace";
import { getProgram, prepareBidAccount } from "~/lib/marketplaceActions";
import {
  getBidDetailsPda,
  getBidPdaSeeds,
  getListingAuctionPrivatePda,
  getListingEscrowAta,
  getListingPda,
  getMarketplacePda,
  getPermissionPda,
} from "~/lib/program";
import {
  EPHEMERAL_RPC,
  getDelegatedOnEphemeral,
  getEphemeralValidator,
} from "~/lib/rpc";

const SET_DETAILS_MAX_CHUNK_BYTES = 600;

function listingStateIsActive(s: { status: object }): boolean {
  return "active" in s.status;
}

function listingStateIsAuctionOpen(s: { status: object }): boolean {
  return "auctionOpen" in s.status;
}

/**
 * 1) Devnet: init bid account (if new), then delegate the bid PDA.
 * 2) Ephemeral: assume bidder funds already exist on the rollup, place bid, then set bidder `bid_details` in byte chunks.
 */
export async function executeSealedBidOnEphemeral(
  devnet: Connection,
  /** Browser wallets (`AnchorWallet`) satisfy {@link Wallet} at runtime. */
  wallet: Wallet,
  input: {
    listingId: number;
    amountBaseUnits: number;
    bidderDetails: string;
    mint: PublicKey;
    provider: PublicKey;
  },
): Promise<void> {
  const { listingId, amountBaseUnits, bidderDetails, mint } = input;
  if (!Number.isFinite(amountBaseUnits) || amountBaseUnits < 0) {
    throw new Error("Invalid bid amount");
  }

  const devProgram = getProgram(devnet, wallet) as Program<Marketplace>;
  const bidder = wallet.publicKey;
  const [listingPda] = getListingPda(listingId);
  const [listingAuctionPrivatePda] = getListingAuctionPrivatePda(listingId);
  const [marketplacePda] = getMarketplacePda();
  const ephemeralConnection = new Connection(EPHEMERAL_RPC, "confirmed");
  const ephProgram = getProgram(
    ephemeralConnection,
    wallet,
  ) as Program<Marketplace>;

  const { bidPda, nonce, needsInit } = await prepareBidAccount(
    devProgram,
    bidder,
  );
  const nonceN = nonce.toNumber();
  const bidSeedsTup = getBidPdaSeeds(bidder, nonceN);
  const escrowVault = getListingEscrowAta(listingPda, mint);

  const bidderAta = getAssociatedTokenAddressSync(
    mint,
    bidder,
    false,
    TOKEN_PROGRAM_ID,
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );

  const validator = await getEphemeralValidator();
  const devnetIxs = [];
  if (needsInit) {
    const [bidPermission] = getPermissionPda(bidPda);
    devnetIxs.push(
      await devProgram.methods
        .initBid(nonce, 8_000)
        .accounts({
          bidPermission,
          bidder,
        })
        .instruction(),
    );
  }

  if (!(await getDelegatedOnEphemeral(bidPda))) {
    devnetIxs.push(
      await devProgram.methods
        .delegate([...bidSeedsTup])
        .accountsPartial({ pda: bidPda, validator })
        .instruction(),
    );
  }
  if (devnetIxs.length > 0) {
    const devProvider = devProgram.provider as AnchorProvider;
    await devProvider.sendAndConfirm(new Transaction().add(...devnetIxs), []);
  }

  let listingOnEph: Awaited<
    ReturnType<typeof ephProgram.account.listingState.fetch>
  >;
  try {
    listingOnEph = await ephProgram.account.listingState.fetch(listingPda);
  } catch {
    throw new Error(
      "This listing is not visible on the ephemeral rollup yet. Wait for sync, or ensure the listing exists on MagicBlock devnet.",
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const shouldStartAuction =
    listingStateIsActive(listingOnEph) &&
    nowSec >= listingOnEph.auctionStart.toNumber();
  if (!listingStateIsAuctionOpen(listingOnEph) && !shouldStartAuction) {
    throw new Error(
      "This listing is not open for bidding on the ephemeral rollup. Start the auction when the scheduled time is reached.",
    );
  }

  const ephemeralIxs = [];
  if (shouldStartAuction) {
    ephemeralIxs.push(
      await ephProgram.methods
        .startAuction()
        .accountsPartial({
          marketplace: marketplacePda,
          listing: listingPda,
          systemProgram: SystemProgram.programId,
        })
        .instruction(),
    );
  }

  ephemeralIxs.push(
    await ephProgram.methods
      .placeBid(new BN(amountBaseUnits))
      .accountsPartial({
        marketplace: marketplacePda,
        listing: listingPda,
        auctionPrivate: listingAuctionPrivatePda,
        bid: bidPda,
        mint,
        bidder,
        bidderTokenAccount: bidderAta,
        escrowVault,
      })
      .instruction(),
  );

  const det = (bidderDetails ?? "").trim();
  if (det.length > 0) {
    const [bidDetailsPda] = getBidDetailsPda(bidPda);
    const data = new TextEncoder().encode(det);
    let byteOffset = 0;
    while (byteOffset < data.length) {
      const end = Math.min(
        byteOffset + SET_DETAILS_MAX_CHUNK_BYTES,
        data.length,
      );
      const piece = new TextDecoder().decode(data.subarray(byteOffset, end));
      ephemeralIxs.push(
        await ephProgram.methods
          .setDetails(false, new BN(byteOffset), piece)
          .accountsPartial({
            marketplace: marketplacePda,
            listing: listingPda,
            bid: bidPda,
            bidDetails: bidDetailsPda,
            signer: bidder,
            systemProgram: SystemProgram.programId,
            vault: new PublicKey("MagicVau1t999999999999999999999999999999999"),
            magicProgram: new PublicKey(
              "Magic11111111111111111111111111111111111111",
            ),
          })
          .instruction(),
      );
      byteOffset = end;
    }
  }

  const ephProvider = ephProgram.provider as AnchorProvider;
  await ephProvider.sendAndConfirm(new Transaction().add(...ephemeralIxs), []);
}
