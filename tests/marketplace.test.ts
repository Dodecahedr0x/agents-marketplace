import { describe, it, expect, beforeAll } from "vitest";
import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import {
  delegateBufferPdaFromDelegatedAccountAndOwnerProgram,
  delegateSpl,
  DELEGATION_PROGRAM_ID,
  delegationMetadataPdaFromDelegatedAccount,
  delegationRecordPdaFromDelegatedAccount,
  deriveEphemeralAta,
  EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
  permissionPdaFromAccount,
} from "@magicblock-labs/ephemeral-rollups-sdk";
import {
  createAssociatedTokenAccountInstruction,
  createInitializeMintInstruction,
  createMintToCheckedInstruction,
  getAssociatedTokenAddressSync,
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  DEVNET_RPC,
  EPHEM_RPC,
  getDelegationStatus,
  getValidatorIdentity,
  randomString,
} from "./utils";
import {
  bidSeeds,
  findBidDetailsPda,
  findBidPda,
  findListingAuctionPrivatePda,
  findListingPda,
  findMarketplacePda,
  findProviderProfilePda,
  listingAuctionPrivateSeeds,
  listingSeeds,
  providerSeeds,
} from "./pdas";
import { Marketplace } from "../target/types/marketplace";
import MarketplaceIdl from "../target/idl/marketplace.json";
import { ASSOCIATED_PROGRAM_ID } from "@coral-xyz/anchor/dist/cjs/utils/token";
import { SYSTEM_PROGRAM_ID } from "@coral-xyz/anchor/dist/cjs/native/system";

const FEE_BPS = 100n;
const MINTED_AMOUNT = 1_000_000_000n;
const PRICE = MINTED_AMOUNT / 10n;
const AUCTION_DURATION = 15;
const DELIVERY_TIMEFRAME = 10;

const conn = new Connection(DEVNET_RPC, "confirmed");
const ephemConn = new Connection(EPHEM_RPC, "confirmed");

describe("Marketplace", () => {
  const wallet = AnchorProvider.env().wallet;
  const providerWallet = Keypair.generate();
  const bidderWallet = Keypair.generate();
  const provider = new AnchorProvider(conn, AnchorProvider.env().wallet, {
    commitment: "confirmed",
    preflightCommitment: "confirmed",
  });
  const ephemProvider = new AnchorProvider(
    ephemConn,
    AnchorProvider.env().wallet,
    {
      commitment: "confirmed",
      preflightCommitment: "confirmed",
    },
  );
  const program = new Program<Marketplace>(MarketplaceIdl, provider);
  const ephemProgram = new Program<Marketplace>(MarketplaceIdl, ephemProvider);
  const mintKp = Keypair.generate();
  const bidderAta = getAssociatedTokenAddressSync(
    mintKp.publicKey,
    bidderWallet.publicKey,
    true,
    TOKEN_PROGRAM_ID,
    ASSOCIATED_PROGRAM_ID,
  );
  const providerAta = getAssociatedTokenAddressSync(
    mintKp.publicKey,
    providerWallet.publicKey,
    true,
    TOKEN_PROGRAM_ID,
    ASSOCIATED_PROGRAM_ID,
  );
  let listingId: BN = new BN(0);

  beforeAll(async () => {
    // give some lamports to the provider and bidder
    const tx = new Transaction()
      .add(
        SystemProgram.transfer({
          fromPubkey: wallet.publicKey,
          toPubkey: providerWallet.publicKey,
          lamports: 0.1 * LAMPORTS_PER_SOL,
        }),
      )
      .add(
        SystemProgram.transfer({
          fromPubkey: wallet.publicKey,
          toPubkey: bidderWallet.publicKey,
          lamports: 0.1 * LAMPORTS_PER_SOL,
        }),
      );
    await provider.sendAndConfirm(tx);
    console.log("Mint:", mintKp.publicKey.toString());
    console.log("Bidder:", bidderWallet.publicKey.toString());
    console.log("Provider:", providerWallet.publicKey.toString());
    console.log("Wallet:", wallet.publicKey.toString());
    console.log("Wallet balance:", await conn.getBalance(wallet.publicKey));
    console.log(
      "Provider balance:",
      await conn.getBalance(providerWallet.publicKey),
    );
    console.log(
      "Bidder balance:",
      await conn.getBalance(bidderWallet.publicKey),
    );
  });

  it("initializes the marketplace (optional)", async () => {
    const [marketplacePda] = findMarketplacePda();
    let marketplace =
      await program.account.marketplaceConfig.fetchNullable(marketplacePda);

    if (marketplace) {
      // Next listing uses the current on-chain count as listing_id (not count + 1)
      listingId = new BN(marketplace.listingCount.toString());
      console.log("Marketplace already initialized");
      return;
    }

    // Initialize marketplace
    await program.methods
      .initializeMarketplace(Number(FEE_BPS))
      .accounts({
        authority: wallet.publicKey,
      })
      .rpc();
    marketplace = await program.account.marketplaceConfig.fetch(marketplacePda);
    expect(marketplace.authority.toString()).toBe(wallet.publicKey.toString());
    expect(marketplace.feeBps.toString()).toBe(FEE_BPS.toString());
    expect(marketplace.listingCount.toString()).toBe("0");
    expect(marketplace.bump).toBeDefined();
  });

  it("creates a provider profile", async () => {
    const [profilePda] = findProviderProfilePda(providerWallet.publicKey);
    await program.methods
      .createProviderProfile()
      .accounts({ provider: providerWallet.publicKey })
      .signers([providerWallet])
      .rpc();
    const profile = await program.account.providerProfile.fetch(profilePda);
    expect(profile.provider.toString()).toBe(
      providerWallet.publicKey.toString(),
    );
    expect(profile.totalScore.toString()).toBe("0");
    expect(profile.ratingCount.toString()).toBe("0");
    expect(profile.servicesCompleted.toString()).toBe("0");
  });

  it("creates a listing", async () => {
    const [marketplacePda] = findMarketplacePda();
    const marketplaceConfig =
      await program.account.marketplaceConfig.fetch(marketplacePda);
    listingId = new BN(marketplaceConfig.listingCount.toString());

    // Mint USDC token to the bidder and create provider ATA
    await provider.sendAndConfirm(
      new Transaction()
        .add(
          SystemProgram.createAccount({
            fromPubkey: wallet.publicKey,
            newAccountPubkey: mintKp.publicKey,
            lamports: await conn.getMinimumBalanceForRentExemption(MINT_SIZE),
            space: MINT_SIZE,
            programId: TOKEN_PROGRAM_ID,
          }),
        )
        .add(
          createInitializeMintInstruction(
            mintKp.publicKey,
            6,
            wallet.publicKey,
            wallet.publicKey,
          ),
        )
        .add(
          createAssociatedTokenAccountInstruction(
            wallet.publicKey,
            bidderAta,
            bidderWallet.publicKey,
            mintKp.publicKey,
            TOKEN_PROGRAM_ID,
            ASSOCIATED_PROGRAM_ID,
          ),
        )
        .add(
          createAssociatedTokenAccountInstruction(
            wallet.publicKey,
            providerAta,
            providerWallet.publicKey,
            mintKp.publicKey,
            TOKEN_PROGRAM_ID,
            ASSOCIATED_PROGRAM_ID,
          ),
        )
        .add(
          createMintToCheckedInstruction(
            mintKp.publicKey,
            bidderAta,
            wallet.publicKey,
            MINTED_AMOUNT,
            6,
          ),
        ),
      [mintKp, wallet.payer!],
    );

    const [listingPda] = findListingPda(listingId);
    const [listingAuctionPrivatePda] = findListingAuctionPrivatePda(listingId);
    const privatePermission = permissionPdaFromAccount(
      listingAuctionPrivatePda,
    );
    const escrowVault = getAssociatedTokenAddressSync(
      mintKp.publicKey,
      listingPda,
      true,
    );
    const minBid = new BN(1_000_000);
    const startTime = new BN(Date.now() / 1_000);
    const auctionDuration = new BN(AUCTION_DURATION);
    const deliveryTimeframe = new BN(DELIVERY_TIMEFRAME);
    await program.methods
      .createListing({
        title: "Test Listing",
        description: "Test Description",
        category: "Test Category",
        minBid: minBid,
        startTime: startTime,
        auctionDuration: auctionDuration,
        deliveryTimeframe: deliveryTimeframe,
      })
      .accountsPartial({
        provider: providerWallet.publicKey,
        mint: mintKp.publicKey,
        listing: listingPda,
        listingAuctionPrivate: listingAuctionPrivatePda,
        escrowVault: escrowVault,
        privatePermission: privatePermission,
      })
      .signers([providerWallet])
      .rpc();
    const [privPda] = findListingAuctionPrivatePda(listingId);
    const listing = await program.account.listingState.fetch(listingPda);
    const priv = await program.account.listingAuctionPrivate.fetch(privPda);
    expect(listing.title).toBe("Test Listing");
    expect(listing.minBid.toString()).toBe(minBid.toString());
    expect(priv.winningBid).toBe(null);
    expect(priv.winningPrice.toString()).toBe("0");
    expect(priv.secondHighestBid.toString()).toBe("0");
    expect(listing.status).toStrictEqual({ active: {} });
    expect(listing.bidCount.toString()).toBe("0");
    expect(listing.auctionStart.toString()).toBe(startTime.toString());
    expect(listing.auctionDuration.toString()).toBe(auctionDuration.toString());
    expect(listing.deliveryTimeframe.toString()).toBe(
      deliveryTimeframe.toString(),
    );
  });

  it("initializes a bid", async () => {
    const nonce = new BN(0);
    const dataLength = 8000;
    const [bidPda] = findBidPda(bidderWallet.publicKey, nonce);
    const permissionPda = permissionPdaFromAccount(bidPda);
    await program.methods
      .initBid(nonce, dataLength)
      .accounts({
        bidPermission: permissionPda,
        bidder: bidderWallet.publicKey,
      })
      .signers([bidderWallet])
      .rpc();

    const bid = await program.account.sealedBid.fetch(bidPda);
    expect(bid.nonce.toString()).toBe(nonce.toString());
    expect(bid.bidder.toString()).toBe(bidderWallet.publicKey.toString());
    expect(bid.amount.toString()).toBe("0");
    expect(bid.isRefunded).toBe(false);
    expect(bid.ephemeralDataLen.toString()).toBe(dataLength.toString());
  });

  it("delegates accounts", async () => {
    const validator = await getValidatorIdentity();
    const [listingPda] = findListingPda(listingId);
    const [listingAuctionPrivatePda] = findListingAuctionPrivatePda(listingId);

    // EATA
    let txHash;
    txHash = await conn.sendTransaction(
      new Transaction().add(
        ...(await delegateSpl(providerWallet.publicKey, mintKp.publicKey, 0n, {
          payer: providerWallet.publicKey,
          validator,
          initIfMissing: true,
          initVaultIfMissing: true,
        })),
      ),
      [providerWallet],
    );
    await conn.confirmTransaction(txHash);
    txHash = await conn.sendTransaction(
      new Transaction().add(
        ...(await delegateSpl(
          bidderWallet.publicKey,
          mintKp.publicKey,
          MINTED_AMOUNT,
          {
            payer: bidderWallet.publicKey,
            validator,
            initIfMissing: true,
            initVaultIfMissing: true,
          },
        )),
      ),
      [bidderWallet],
    );
    await conn.confirmTransaction(txHash);

    const escrowVault = getAssociatedTokenAddressSync(
      mintKp.publicKey,
      listingPda,
      true,
    );
    const [ephemeralAta] = deriveEphemeralAta(listingPda, mintKp.publicKey);
    const delegationBuffer =
      delegateBufferPdaFromDelegatedAccountAndOwnerProgram(
        ephemeralAta,
        EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
      );
    const delegationRecord =
      delegationRecordPdaFromDelegatedAccount(ephemeralAta);
    const delegationMetadata =
      delegationMetadataPdaFromDelegatedAccount(ephemeralAta);
    await program.methods
      .delegateEscrow()
      .accountsPartial({
        listing: listingPda,
        escrow: escrowVault,
        mint: mintKp.publicKey,
        ephemeralAta: ephemeralAta,
        delegationBuffer: delegationBuffer,
        delegationRecord: delegationRecord,
        delegationMetadata: delegationMetadata,
        esplProgram: EPHEMERAL_SPL_TOKEN_PROGRAM_ID,
        delegationProgram: DELEGATION_PROGRAM_ID,
        systemProgram: SYSTEM_PROGRAM_ID,
        validator,
      })
      .rpc();

    await program.methods
      .delegate(listingAuctionPrivateSeeds(listingId))
      .accounts({
        pda: listingAuctionPrivatePda,
        validator,
      })
      .rpc();
    const apAcc = await program.provider.connection.getAccountInfo(
      listingAuctionPrivatePda,
    );
    expect(apAcc?.owner.equals(DELEGATION_PROGRAM_ID)).toBe(true);

    await program.methods
      .delegate(listingSeeds(listingId))
      .accounts({
        pda: listingPda,
        validator,
      })
      .rpc();
    const listing =
      await program.provider.connection.getAccountInfo(listingPda);
    expect(listing?.owner.equals(DELEGATION_PROGRAM_ID)).toBe(true);

    const [bidPda] = findBidPda(bidderWallet.publicKey, 0);
    await program.methods
      .delegate(bidSeeds(bidderWallet.publicKey, 0))
      .accounts({
        pda: bidPda,
        validator,
      })
      .rpc();
    const bid = await program.provider.connection.getAccountInfo(bidPda);
    expect(bid?.owner.equals(DELEGATION_PROGRAM_ID)).toBe(true);

    const [providerPda] = findProviderProfilePda(providerWallet.publicKey);
    await program.methods
      .delegate(providerSeeds(providerWallet.publicKey))
      .accounts({
        pda: providerPda,
        validator,
      })
      .rpc();
    const providerProfile =
      await program.provider.connection.getAccountInfo(providerPda);
    expect(providerProfile?.owner.equals(DELEGATION_PROGRAM_ID)).toBe(true);
  });

  it("starts an auction", async () => {
    const [listingPda] = findListingPda(listingId);
    await ephemProgram.methods
      .startAuction()
      .accounts({ listing: listingPda })
      .rpc();
    const listing = await ephemProgram.account.listingState.fetch(listingPda);
    expect(listing.status).toStrictEqual({ auctionOpen: {} });
  });

  it("places a bid", async () => {
    const nonce = new BN(0);
    const [listingPda] = findListingPda(listingId);
    const [listingAuctionPrivatePda] = findListingAuctionPrivatePda(listingId);
    const [bidPda] = findBidPda(bidderWallet.publicKey, nonce);
    const escrowVault = getAssociatedTokenAddressSync(
      mintKp.publicKey,
      listingPda,
      true,
    );
    const bidAmount = new BN(PRICE.toString());

    console.log(
      "Listing:",
      listingPda.toString(),
      await getDelegationStatus(listingPda),
    );
    console.log("Bid:", bidPda.toString(), await getDelegationStatus(bidPda));
    console.log(
      "escrowVault:",
      escrowVault.toString(),
      await getDelegationStatus(escrowVault),
    );
    console.log(
      "bidderTokenAccount:",
      bidderAta.toString(),
      await getDelegationStatus(bidderAta),
    );
    await ephemProgram.methods
      .placeBid(bidAmount)
      .accountsPartial({
        listing: listingPda,
        auctionPrivate: listingAuctionPrivatePda,
        bid: bidPda,
        bidderTokenAccount: bidderAta,
        escrowVault: escrowVault,
        bidder: bidderWallet.publicKey,
        mint: mintKp.publicKey,
      })
      .signers([bidderWallet])
      .rpc();

    const bid = await ephemProgram.account.sealedBid.fetch(bidPda);
    expect(bid.nonce.toString()).toBe(nonce.toString());
    expect(bid.bidder.toString()).toBe(bidderWallet.publicKey.toString());
    expect(bid.amount.toString()).toBe(bidAmount.toString());
    expect(bid.isRefunded).toBe(false);
  });

  it("set bidder details", async () => {
    const [listingPda] = findListingPda(listingId);
    const [bidPda] = findBidPda(bidderWallet.publicKey, 0);
    const [bidDetailsPda] = findBidDetailsPda(bidPda);
    const details = randomString(2100);
    console.log(
      "Listing:",
      listingPda.toString(),
      await getDelegationStatus(listingPda),
    );
    console.log("Bid:", bidPda.toString(), await getDelegationStatus(bidPda));
    await ephemProgram.methods
      .setDetails(false, new BN(0), details.substring(0, 700))
      .accountsPartial({
        listing: listingPda,
        bid: bidPda,
        bidDetails: bidDetailsPda,
        signer: bidderWallet.publicKey,
      })
      .signers([bidderWallet])
      .rpc();
    await ephemProgram.methods
      .setDetails(false, new BN(700), details.substring(700, 1400))
      .accountsPartial({
        listing: listingPda,
        bid: bidPda,
        bidDetails: bidDetailsPda,
        signer: bidderWallet.publicKey,
      })
      .signers([bidderWallet])
      .rpc();
    await ephemProgram.methods
      .setDetails(false, new BN(1400), details.substring(1400, 2100))
      .accountsPartial({
        listing: listingPda,
        bid: bidPda,
        bidDetails: bidDetailsPda,
        signer: bidderWallet.publicKey,
      })
      .signers([bidderWallet])
      .rpc();

    const bidDetails =
      await ephemProgram.account.bidDetails.fetch(bidDetailsPda);
    expect(bidDetails.bidderNeed).toBe(details);

    // Provider cannot set details
    await expect(
      ephemProgram.methods
        .setDetails(true, new BN(0), details.substring(0, 700))
        .accountsPartial({
          listing: listingPda,
          bid: bidPda,
          bidDetails: bidDetailsPda,
        })
        .signers([providerWallet])
        .rpc(),
    ).rejects.toThrow();
  });

  it("resolves a listing", async () => {
    const [listingPda] = findListingPda(listingId);
    const [listingAuctionPrivatePda] = findListingAuctionPrivatePda(listingId);
    let listing = await ephemProgram.account.listingState.fetch(listingPda);

    // Wait for auction to end before resolving listing
    const endTime =
      Number(listing.auctionStart) + Number(listing.auctionDuration) + 1;
    const timeout = DELIVERY_TIMEFRAME + AUCTION_DURATION + 5;
    let waited = 0;
    while (Math.floor(Date.now() / 1000) < endTime) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      waited += 0.5;
      if (waited > timeout) {
        console.error("Timed out waiting for auction to end:");
        console.error("auctionStart:", listing.auctionStart.toString());
        console.error("auctionDuration:", listing.auctionDuration.toString());
        console.error("currentTime:", Math.floor(Date.now() / 1000));
        throw new Error(`Auction did not end within ${timeout} seconds`);
      }
      listing = await ephemProgram.account.listingState.fetch(listingPda);
    }

    await ephemProgram.methods
      .resolveListing()
      .accounts({
        listing: listingPda,
        auctionPrivate: listingAuctionPrivatePda,
      })
      .rpc({ skipPreflight: true });

    const [bidPda] = findBidPda(bidderWallet.publicKey, 0);
    listing = await ephemProgram.account.listingState.fetch(listingPda);
    const priv = await ephemProgram.account.listingAuctionPrivate.fetch(
      listingAuctionPrivatePda,
    );
    expect(listing.status).toStrictEqual({ awaitingDelivery: {} });
    expect(priv.winningBid).toEqual(bidPda);
  });

  it("set provider output", async () => {
    const [listingPda] = findListingPda(listingId);
    const [bidPda] = findBidPda(bidderWallet.publicKey, 0);
    const [bidDetailsPda] = findBidDetailsPda(bidPda);
    const details = randomString(2100);
    await ephemProgram.methods
      .setDetails(true, new BN(0), details.substring(0, 700))
      .accountsPartial({
        listing: listingPda,
        bid: bidPda,
        bidDetails: bidDetailsPda,
        signer: providerWallet.publicKey,
      })
      .signers([providerWallet])
      .rpc();
    await ephemProgram.methods
      .setDetails(true, new BN(700), details.substring(700, 1400))
      .accountsPartial({
        listing: listingPda,
        bid: bidPda,
        bidDetails: bidDetailsPda,
        signer: providerWallet.publicKey,
      })
      .signers([providerWallet])
      .rpc();
    await ephemProgram.methods
      .setDetails(true, new BN(1400), details.substring(1400, 2100))
      .accountsPartial({
        listing: listingPda,
        bid: bidPda,
        bidDetails: bidDetailsPda,
        signer: providerWallet.publicKey,
      })
      .signers([providerWallet])
      .rpc();

    const bidDetails =
      await ephemProgram.account.bidDetails.fetch(bidDetailsPda);
    expect(bidDetails.providerOutput).toBe(details);

    // Bidder cannot set details
    await expect(
      ephemProgram.methods
        .setDetails(false, new BN(0), details.substring(0, 700))
        .accountsPartial({
          listing: listingPda,
          bid: bidPda,
          bidDetails: bidDetailsPda,
          signer: bidderWallet.publicKey,
        })
        .signers([providerWallet])
        .rpc(),
    ).rejects.toThrow();
  });

  it("claims a listing", async () => {
    const [listingPda] = findListingPda(listingId);
    const [listingAuctionPrivatePda] = findListingAuctionPrivatePda(listingId);
    let listing = await ephemProgram.account.listingState.fetch(listingPda);

    // Wait until the listing's delivery timeframe has expired before claiming.
    const auctionEndTs =
      Number(listing.auctionStart) +
      Number(listing.auctionDuration) +
      Number(listing.deliveryTimeframe) +
      1;

    while (Date.now() / 1000 <= auctionEndTs) {
      // Sleep for a short interval (~0.5 seconds)
      await new Promise((resolve) => setTimeout(resolve, 500));
      listing = await ephemProgram.account.listingState.fetch(listingPda);
    }

    await ephemProgram.methods
      .claim()
      .accounts({
        listing: listingPda,
        auctionPrivate: listingAuctionPrivatePda,
      })
      .rpc({ skipPreflight: true });

    listing = await ephemProgram.account.listingState.fetch(listingPda);
    expect(listing.status).toStrictEqual({ completed: {} });

    const { value: providerToken } =
      await ephemProgram.provider.connection.getTokenAccountBalance(
        providerAta,
      );
    expect(providerToken.amount).toBe(
      ((PRICE * (10_000n - FEE_BPS)) / 10_000n).toString(),
    );
  });

  it("leaves feedback", async () => {
    const [listingPda] = findListingPda(listingId);
    const [listingAuctionPrivatePda] = findListingAuctionPrivatePda(listingId);
    const [profilePda] = findProviderProfilePda(providerWallet.publicKey);
    const [bidPda] = findBidPda(bidderWallet.publicKey, 0);
    await ephemProgram.methods
      .leaveFeedback(5)
      .accountsPartial({
        listing: listingPda,
        auctionPrivate: listingAuctionPrivatePda,
        profile: profilePda,
        bid: bidPda,
        bidder: bidderWallet.publicKey,
      })
      .signers([bidderWallet])
      .rpc();

    const profile =
      await ephemProgram.account.providerProfile.fetch(profilePda);
    expect(profile.totalScore.toString()).toBe("5");
    expect(profile.ratingCount.toString()).toBe("1");
    expect(profile.servicesCompleted.toString()).toBe("1");
  });
});
