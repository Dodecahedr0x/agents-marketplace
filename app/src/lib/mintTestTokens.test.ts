import { describe, expect, it } from "vitest";
import { Keypair, PublicKey, TransactionInstruction } from "@solana/web3.js";
import { buildMintTestTokenTransactionSteps } from "./mintTestTokens";

const programId = new PublicKey("11111111111111111111111111111111");

function instruction(id: number) {
  return new TransactionInstruction({
    programId,
    keys: [
      {
        pubkey: new PublicKey(id.toString().padStart(32, "1")),
        isSigner: false,
        isWritable: false,
      },
    ],
  });
}

describe("buildMintTestTokenTransactionSteps", () => {
  it("splits setup, mint, shuttle ATA, and delegate instructions into smaller transactions", () => {
    const payer = Keypair.generate().publicKey;
    const mint = Keypair.generate();
    const mintAuthority = Keypair.generate();
    const userAta = Keypair.generate().publicKey;
    const shuttleEphemeralAta = Keypair.generate().publicKey;
    const shuttleWalletAta = Keypair.generate().publicKey;
    const delegateInstructions = [instruction(1), instruction(2), instruction(3)];

    const steps = buildMintTestTokenTransactionSteps({
      payer,
      mint,
      mintAuthority,
      mintExists: false,
      mintRentLamports: 1_000_000,
      userAta,
      userAtaExists: false,
      shuttleEphemeralAta,
      shuttleWalletAta,
      delegateInstructions,
      mintAmountRaw: BigInt(42),
      mintDecimals: 6,
    });

    expect(steps.map((step) => step.instructions.length)).toEqual([
      2, 1, 1, 1, 1, 1, 1,
    ]);
    expect(steps[0]?.signers.map((signer) => signer.publicKey)).toEqual([
      mint.publicKey,
    ]);
    expect(steps[2]?.signers.map((signer) => signer.publicKey)).toEqual([
      mintAuthority.publicKey,
    ]);
    expect(steps.slice(4).map((step) => step.instructions[0])).toEqual(
      delegateInstructions,
    );
  });

  it("skips minting when only moving an existing devnet balance to the rollup", () => {
    const payer = Keypair.generate().publicKey;
    const mint = Keypair.generate();
    const mintAuthority = Keypair.generate();
    const userAta = Keypair.generate().publicKey;
    const shuttleEphemeralAta = Keypair.generate().publicKey;
    const shuttleWalletAta = Keypair.generate().publicKey;
    const delegateInstructions = [instruction(1), instruction(2), instruction(3)];

    const steps = buildMintTestTokenTransactionSteps({
      payer,
      mint,
      mintAuthority,
      mintExists: true,
      mintRentLamports: 0,
      userAta,
      userAtaExists: true,
      shuttleEphemeralAta,
      shuttleWalletAta,
      delegateInstructions,
      mintAmountRaw: BigInt(0),
      mintDecimals: 6,
    });

    expect(steps.map((step) => step.instructions.length)).toEqual([
      1, 1, 1, 1,
    ]);
    expect(steps.flatMap((step) => step.signers)).toEqual([]);
    expect(steps.slice(1).map((step) => step.instructions[0])).toEqual(
      delegateInstructions,
    );
  });
});
