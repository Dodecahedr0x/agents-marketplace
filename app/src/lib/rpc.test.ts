import { describe, expect, it } from "vitest";
import {
  Keypair,
  LAMPORTS_PER_SOL,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import { signAndSendAndConfirm } from "./rpc";

describe("signAndSendAndConfirm", () => {
  it("signs with an explicit blockhash and sends the raw transaction", async () => {
    const payer = Keypair.generate();
    const recipient = Keypair.generate().publicKey;
    const transaction = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: payer.publicKey,
        toPubkey: recipient,
        lamports: LAMPORTS_PER_SOL / 100,
      }),
    );

    let sentRawTransaction = false;
    let confirmedSignature: string | null = null;
    const connection = {
      getLatestBlockhash: async () => ({
        blockhash: "11111111111111111111111111111111",
        lastValidBlockHeight: 123,
      }),
      sendRawTransaction: async (raw: Buffer | Uint8Array) => {
        sentRawTransaction = raw.length > 0;
        return "test-signature";
      },
      confirmTransaction: async ({ signature }: { signature: string }) => {
        confirmedSignature = signature;
        return { value: { err: null } };
      },
    };

    const signature = await signAndSendAndConfirm(
      async (tx) => {
        expect(tx.feePayer?.equals(payer.publicKey)).toBe(true);
        expect(tx.recentBlockhash).toBe("11111111111111111111111111111111");
        tx.partialSign(payer);
        return tx;
      },
      payer.publicKey,
      connection,
      transaction,
    );

    expect(signature).toBe("test-signature");
    expect(sentRawTransaction).toBe(true);
    expect(confirmedSignature).toBe("test-signature");
  });
});
