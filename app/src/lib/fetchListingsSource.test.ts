import { describe, expect, it } from "vitest";
import { BN } from "@coral-xyz/anchor";
import { Keypair, PublicKey } from "@solana/web3.js";
import {
  chooseListingDetailAccounts,
  chooseProviderProfileAccount,
  toMarketplaceListingDetail,
  type BidDetailsAccount,
  type ListingAuctionPrivateAccount,
  type ListingStateAccount,
} from "./fetchListings";

describe("chooseListingDetailAccounts", () => {
  it("prefers ephemeral listing accounts when they are available", () => {
    const devnet = {
      state: { source: "devnet", bidCount: 0 },
      privateAccount: { source: "devnet" },
    };
    const ephemeral = {
      state: { source: "ephemeral", bidCount: 2 },
      privateAccount: { source: "ephemeral" },
    };

    expect(chooseListingDetailAccounts(devnet, ephemeral)).toBe(ephemeral);
  });

  it("falls back to devnet listing accounts when ephemeral is unavailable", () => {
    const devnet = {
      state: { source: "devnet", bidCount: 0 },
      privateAccount: { source: "devnet" },
    };

    expect(chooseListingDetailAccounts(devnet, null)).toBe(devnet);
  });
});

describe("chooseProviderProfileAccount", () => {
  it("prefers the ephemeral profile when it is available", () => {
    const devnet = { source: "devnet", ratingCount: 0 };
    const ephemeral = { source: "ephemeral", ratingCount: 3 };

    expect(chooseProviderProfileAccount(devnet, ephemeral)).toBe(ephemeral);
  });

  it("falls back to the devnet profile when ephemeral is unavailable", () => {
    const devnet = { source: "devnet", ratingCount: 0 };

    expect(chooseProviderProfileAccount(devnet, null)).toBe(devnet);
  });
});

describe("toMarketplaceListingDetail", () => {
  it("includes provider delivery details from the winning bid details account", () => {
    const provider = Keypair.generate().publicKey;
    const mint = Keypair.generate().publicKey;
    const winningBid = Keypair.generate().publicKey;
    const state = {
      listingId: new BN(7),
      title: "Agent setup",
      description: "Configure the agent",
      category: "Automation",
      minBid: new BN(10_000_000),
      status: { awaitingDelivery: {} },
      bidCount: 3,
      provider,
      mint,
      auctionStart: new BN(1_000),
      auctionDuration: new BN(600),
      deliveryTimeframe: new BN(86_400),
    } as ListingStateAccount;
    const privateAccount = {
      winningPrice: new BN(12_000_000),
      secondHighestBid: new BN(11_000_000),
      winningBid,
    } as ListingAuctionPrivateAccount;
    const bidDetails = {
      bidderNeed: "Please configure Discord alerts",
      providerOutput: "Repository: https://example.test/repo",
    } as BidDetailsAccount;

    expect(
      toMarketplaceListingDetail(state, privateAccount, bidDetails)
        .providerDeliveryDetails,
    ).toBe("Repository: https://example.test/repo");
  });
});
