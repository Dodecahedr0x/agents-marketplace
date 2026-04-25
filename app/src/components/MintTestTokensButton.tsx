"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
  getMinimumBalanceForRentExemptMint,
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  SystemProgram,
  Transaction,
  type TransactionInstruction,
} from "@solana/web3.js";
import { useState } from "react";
import {
  DEV_TEST_MINT_AUTHORITY_KEYPAIR,
  DEV_TEST_MINT_DECIMALS,
  DEV_TEST_MINT_KEYPAIR,
  DEV_TEST_MINT_PER_CLICK_RAW,
} from "~/lib/dev-test-mint";

export function MintTestTokensButton() {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleMint = async () => {
    setError(null);
    if (!publicKey || !signTransaction) {
      setError("Wallet not ready");
      return;
    }

    setLoading(true);
    try {
      const mint = DEV_TEST_MINT_KEYPAIR;
      const mintAuth = DEV_TEST_MINT_AUTHORITY_KEYPAIR;
      const mintPub = mint.publicKey;
      const ata = getAssociatedTokenAddressSync(mintPub, publicKey, false);

      const instructions: TransactionInstruction[] = [];

      const mintInfo = await connection.getAccountInfo(mintPub);
      if (mintInfo === null) {
        const lamports = await getMinimumBalanceForRentExemptMint(connection);
        instructions.push(
          SystemProgram.createAccount({
            fromPubkey: publicKey,
            newAccountPubkey: mintPub,
            space: MINT_SIZE,
            lamports,
            programId: TOKEN_PROGRAM_ID,
          }),
          createInitializeMint2Instruction(
            mintPub,
            DEV_TEST_MINT_DECIMALS,
            mintAuth.publicKey,
            null,
            TOKEN_PROGRAM_ID
          )
        );
      }

      const ataInfo = await connection.getAccountInfo(ata);
      if (ataInfo === null) {
        instructions.push(
          createAssociatedTokenAccountIdempotentInstruction(
            publicKey,
            ata,
            publicKey,
            mintPub,
            TOKEN_PROGRAM_ID
          )
        );
      }

      instructions.push(
        createMintToInstruction(
          mintPub,
          ata,
          mintAuth.publicKey,
          DEV_TEST_MINT_PER_CLICK_RAW,
          [],
          TOKEN_PROGRAM_ID
        )
      );

      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash("confirmed");
      const tx = new Transaction();
      for (const ix of instructions) {
        tx.add(ix);
      }
      tx.feePayer = publicKey;
      tx.recentBlockhash = blockhash;

      if (mintInfo === null) {
        tx.partialSign(mint);
      }
      tx.partialSign(mintAuth);

      const signed = await signTransaction(tx);
      const raw = signed.serialize();
      const signature = await connection.sendRawTransaction(raw, {
        skipPreflight: false,
        maxRetries: 3,
      });
      await connection.confirmTransaction(
        { signature, blockhash, lastValidBlockHeight },
        "confirmed"
      );
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Mint failed");
    } finally {
      setLoading(false);
    }
  };

  if (!publicKey) {
    return null;
  }

  return (
    <div className="flex flex-col items-end gap-0.5">
      <button
        type="button"
        onClick={handleMint}
        disabled={loading}
        className="btn-secondary text-sm py-1.5 px-3 whitespace-nowrap"
        title="Mint dev test tokens (1M per click) to this wallet. Devnet only."
      >
        {loading ? "Minting…" : "Mint test tokens"}
      </button>
      {error && (
        <p className="text-xs text-red-400 max-w-[14rem] text-right" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
