import { describe, expect, it } from "vitest";
import type { Program } from "@coral-xyz/anchor";
import { Keypair, TransactionInstruction, type AccountInfo } from "@solana/web3.js";
import type { Marketplace } from "~/idl/marketplace";
import {
  buildFeedbackPreparationTransaction,
  chunkUtf8ForSetDetails,
  prepareBidAccount,
} from "./marketplaceActions";
import { DELEGATION_PROGRAM_ID } from "./ephemeralRollupSdk";

function accountOwnedBy(owner: AccountInfo<Buffer>["owner"]): AccountInfo<Buffer> {
  return {
    data: Buffer.alloc(0),
    executable: false,
    lamports: 1,
    owner,
  };
}

describe("prepareBidAccount", () => {
  it("skips delegated bid accounts when choosing a nonce", async () => {
    const bidder = Keypair.generate().publicKey;
    const requestedAccounts: string[] = [];
    const program = {
      provider: {
        connection: {
          getAccountInfo: async (pubkey: { toBase58: () => string }) => {
            requestedAccounts.push(pubkey.toBase58());
            return requestedAccounts.length === 1
              ? accountOwnedBy(DELEGATION_PROGRAM_ID)
              : null;
          },
        },
      },
      account: {
        sealedBid: {
          fetch: async () => {
            throw new Error("delegated bid account should not be fetched");
          },
        },
      },
    } as unknown as Program<Marketplace>;

    const result = await prepareBidAccount(program, bidder);

    expect(result.needsInit).toBe(true);
    expect(result.nonce.toNumber()).toBe(1);
    expect(requestedAccounts).toHaveLength(2);
  });
});

describe("chunkUtf8ForSetDetails", () => {
  it("splits provider delivery details into offset chunks", () => {
    expect(chunkUtf8ForSetDetails("abcdef", 2)).toEqual([
      { offset: 0, text: "ab" },
      { offset: 2, text: "cd" },
      { offset: 4, text: "ef" },
    ]);
  });
});

describe("buildFeedbackPreparationTransaction", () => {
  it("batches provider profile preparation before ER feedback", () => {
    const ix = new TransactionInstruction({
      keys: [],
      programId: Keypair.generate().publicKey,
    });

    const tx = buildFeedbackPreparationTransaction([ix]);

    expect(tx).not.toBeNull();
    expect(tx?.instructions).toEqual([ix]);
  });

  it("returns null when the provider profile is already delegated", () => {
    expect(buildFeedbackPreparationTransaction([])).toBeNull();
  });
});
