import { describe, expect, it } from "vitest";
import { Keypair, TransactionInstruction } from "@solana/web3.js";
import { buildCreateListingTransaction } from "./marketplaceActions";

describe("buildCreateListingTransaction", () => {
  it("includes escrow delegation after creating the listing", () => {
    const createIx = ix("create");
    const delegateEscrowIx = ix("delegate-escrow");
    const startAuctionIx = ix("start");
    const delegatePrivateIx = ix("delegate-private");
    const delegateStateIx = ix("delegate-state");

    const tx = buildCreateListingTransaction({
      createIx,
      delegateEscrowIx,
      startAuctionIx,
      delegatePrivateIx,
      delegateStateIx,
    });

    expect(tx.instructions).toEqual([
      createIx,
      delegateEscrowIx,
      startAuctionIx,
      delegatePrivateIx,
      delegateStateIx,
    ]);
  });
});

function ix(label: string): TransactionInstruction {
  return new TransactionInstruction({
    programId: Keypair.generate().publicKey,
    keys: [],
    data: Buffer.from(label),
  });
}
