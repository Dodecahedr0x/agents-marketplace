import { BN } from "@coral-xyz/anchor";
import type { Wallet } from "@coral-xyz/anchor/dist/cjs/provider";
import { Keypair, PublicKey, TransactionInstruction } from "@solana/web3.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

const delegateSplMock = vi.fn();
const getDelegatedOnEphemeralMock = vi.fn();
const delegateEscrowMock = vi.fn(async () => undefined);
const delegatePdaMock = vi.fn(async () => undefined);
const devSendAndConfirmMock = vi.fn(async () => "devnet-signature");
const ephSendAndConfirmMock = vi.fn(async () => "ephemeral-signature");
const initBidInstruction = testInstruction();
const delegateBidInstruction = testInstruction();
const placeBidInstruction = testInstruction();
const setDetailsInstruction = testInstruction();
let getProgramCallCount = 0;

const bidPda = Keypair.generate().publicKey;
const listingPda = Keypair.generate().publicKey;
const auctionPrivatePda = Keypair.generate().publicKey;
const marketplacePda = Keypair.generate().publicKey;
const escrowVault = Keypair.generate().publicKey;
const bidDetailsPda = Keypair.generate().publicKey;

function testInstruction(): TransactionInstruction {
  return new TransactionInstruction({
    programId: Keypair.generate().publicKey,
    keys: [],
    data: Buffer.alloc(0),
  });
}

vi.mock("~/lib/ephemeralRollupSdk", () => ({
  DELEGATION_PROGRAM_ID: Keypair.generate().publicKey,
  EPHEMERAL_SPL_TOKEN_PROGRAM_ID: Keypair.generate().publicKey,
  delegateBufferPdaFromDelegatedAccountAndOwnerProgram: () =>
    Keypair.generate().publicKey,
  delegateSpl: delegateSplMock,
  delegationMetadataPdaFromDelegatedAccount: () => Keypair.generate().publicKey,
  delegationRecordPdaFromDelegatedAccount: () => Keypair.generate().publicKey,
  deriveEphemeralAta: () => [Keypair.generate().publicKey],
}));

vi.mock("~/lib/marketplaceActions", () => ({
  getProgram: vi.fn(() => {
    getProgramCallCount += 1;
    return getProgramCallCount === 1 ? devProgram : ephemeralProgram;
  }),
  initBidIfNeeded: vi.fn(),
  prepareBidAccount: vi.fn(async () => ({
    bidPda,
    nonce: new BN(0),
    needsInit: true,
  })),
}));

vi.mock("~/lib/program", () => ({
  getBidDetailsPda: () => [bidDetailsPda],
  getBidPdaSeeds: () => [Buffer.from("bid")],
  getListingAuctionPrivatePda: () => [auctionPrivatePda],
  getListingAuctionPrivatePdaSeeds: () => [Buffer.from("listing-sec")],
  getListingEscrowAta: () => escrowVault,
  getListingPda: () => [listingPda],
  getListingPdaSeeds: () => [Buffer.from("listing")],
  getMarketplacePda: () => [marketplacePda],
  getPermissionPda: () => [Keypair.generate().publicKey],
  PROGRAM_ID: Keypair.generate().publicKey,
}));

vi.mock("~/lib/rpc", () => ({
  EPHEMERAL_RPC: "https://example.invalid",
  getDelegatedOnEphemeral: getDelegatedOnEphemeralMock,
  getEphemeralValidator: vi.fn(async () => Keypair.generate().publicKey),
  signAndSendAndConfirm: vi.fn(),
}));

const devProgram = {
  provider: {
    sendAndConfirm: devSendAndConfirmMock,
  },
  methods: {
    initBid: () => ({
      accounts: () => ({ instruction: vi.fn(async () => initBidInstruction) }),
    }),
    delegateEscrow: () => ({
      accountsPartial: () => ({ rpc: delegateEscrowMock }),
    }),
    delegate: (seeds: Buffer[]) => ({
      accountsPartial: () => ({
        instruction: vi.fn(async () => delegateBidInstruction),
        rpc: async () => {
          await delegatePdaMock(seeds);
        },
      }),
    }),
  },
};

const ephemeralProgram = {
  provider: {
    sendAndConfirm: ephSendAndConfirmMock,
  },
  account: {
    listingState: {
      fetch: vi.fn(async () => ({
        status: { auctionOpen: {} },
        auctionStart: new BN(0),
      })),
    },
  },
  methods: {
    placeBid: () => ({
      accountsPartial: () => ({
        instruction: vi.fn(async () => placeBidInstruction),
        rpc: vi.fn(async () => undefined),
      }),
    }),
    setDetails: () => ({
      accountsPartial: () => ({
        instruction: vi.fn(async () => setDetailsInstruction),
        rpc: vi.fn(async () => undefined),
      }),
    }),
    startAuction: () => ({
      accountsPartial: () => ({
        instruction: vi.fn(async () => testInstruction()),
        rpc: vi.fn(async () => undefined),
      }),
    }),
  },
};

describe("executeSealedBidOnEphemeral", () => {
  beforeEach(() => {
    getProgramCallCount = 0;
    delegateSplMock.mockClear();
    delegateEscrowMock.mockClear();
    delegatePdaMock.mockClear();
    devSendAndConfirmMock.mockClear();
    ephSendAndConfirmMock.mockClear();
    delegateSplMock.mockResolvedValue([]);
    getDelegatedOnEphemeralMock.mockReset();
    getDelegatedOnEphemeralMock.mockResolvedValue(false);
  });

  it("uses at most one devnet tx and one ephemeral tx to place a bid", async () => {
    const { executeSealedBidOnEphemeral } = await import("./sealedBidFlow");
    const bidder = Keypair.generate().publicKey;
    const wallet = {
      publicKey: bidder,
      signTransaction: vi.fn(),
      signAllTransactions: vi.fn(),
    } as unknown as Wallet;

    await executeSealedBidOnEphemeral({ kind: "devnet" } as never, wallet, {
      listingId: 0,
      amountBaseUnits: 5_000_000,
      bidderDetails: "deliver this",
      mint: Keypair.generate().publicKey,
      provider: PublicKey.default,
    });

    expect(delegateSplMock).not.toHaveBeenCalled();
    expect(delegateEscrowMock).not.toHaveBeenCalled();
    expect(delegatePdaMock).not.toHaveBeenCalled();
    expect(devSendAndConfirmMock).toHaveBeenCalledTimes(1);
    expect(ephSendAndConfirmMock).toHaveBeenCalledTimes(1);
  });
});
