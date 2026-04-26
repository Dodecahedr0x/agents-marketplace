import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  type PublicKey,
  type Signer,
  SystemProgram,
  type TransactionInstruction,
} from "@solana/web3.js";

export type MintTestTokenTransactionStep = {
  instructions: TransactionInstruction[];
  signers: Signer[];
};

type BuildMintTestTokenTransactionStepsInput = {
  payer: PublicKey;
  mint: Signer;
  mintAuthority: Signer;
  mintExists: boolean;
  mintRentLamports: number;
  mintDecimals: number;
  userAta: PublicKey;
  userAtaExists: boolean;
  shuttleEphemeralAta: PublicKey;
  shuttleWalletAta: PublicKey;
  mintAmountRaw: bigint;
  delegateInstructions: TransactionInstruction[];
};

export function buildMintTestTokenTransactionSteps({
  payer,
  mint,
  mintAuthority,
  mintExists,
  mintRentLamports,
  mintDecimals,
  userAta,
  userAtaExists,
  shuttleEphemeralAta,
  shuttleWalletAta,
  mintAmountRaw,
  delegateInstructions,
}: BuildMintTestTokenTransactionStepsInput): MintTestTokenTransactionStep[] {
  const steps: MintTestTokenTransactionStep[] = [];

  if (!mintExists) {
    steps.push({
      instructions: [
        SystemProgram.createAccount({
          fromPubkey: payer,
          newAccountPubkey: mint.publicKey,
          space: MINT_SIZE,
          lamports: mintRentLamports,
          programId: TOKEN_PROGRAM_ID,
        }),
        createInitializeMint2Instruction(
          mint.publicKey,
          mintDecimals,
          mintAuthority.publicKey,
          null,
          TOKEN_PROGRAM_ID,
        ),
      ],
      signers: [mint],
    });
  }

  if (!userAtaExists) {
    steps.push({
      instructions: [
        createAssociatedTokenAccountIdempotentInstruction(
          payer,
          userAta,
          payer,
          mint.publicKey,
          TOKEN_PROGRAM_ID,
        ),
      ],
      signers: [],
    });
  }

  if (mintAmountRaw > BigInt(0)) {
    steps.push({
      instructions: [
        createMintToInstruction(
          mint.publicKey,
          userAta,
          mintAuthority.publicKey,
          mintAmountRaw,
          [],
          TOKEN_PROGRAM_ID,
        ),
      ],
      signers: [mintAuthority],
    });
  }

  steps.push({
    instructions: [
      createAssociatedTokenAccountIdempotentInstruction(
        payer,
        shuttleWalletAta,
        shuttleEphemeralAta,
        mint.publicKey,
        TOKEN_PROGRAM_ID,
        ASSOCIATED_TOKEN_PROGRAM_ID,
      ),
    ],
    signers: [],
  });

  for (const instruction of delegateInstructions) {
    steps.push({
      instructions: [instruction],
      signers: [],
    });
  }

  return steps;
}
