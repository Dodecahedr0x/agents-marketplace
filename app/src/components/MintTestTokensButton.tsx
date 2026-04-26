"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  delegateSpl,
  deriveShuttleEphemeralAta,
  deriveShuttleWalletAta,
} from "~/lib/ephemeralRollupSdk";
import {
  getAssociatedTokenAddressSync,
  getMinimumBalanceForRentExemptMint,
} from "@solana/spl-token";
import { Transaction } from "@solana/web3.js";
import { useState } from "react";
import {
  DEV_TEST_MINT_AUTHORITY_KEYPAIR,
  DEV_TEST_MINT_DECIMALS,
  DEV_TEST_MINT_KEYPAIR,
  DEV_TEST_MINT_PER_CLICK_RAW,
  DEV_TEST_MINT_SHUTTLE_ID,
} from "~/lib/dev-test-mint";
import { buildMintTestTokenTransactionSteps } from "~/lib/mintTestTokens";
import { getEphemeralValidator } from "~/lib/rpc";
import { readSplTokenBalance } from "~/lib/tokenBalances";
import { TransactionErrorMessage } from "./TransactionErrorMessage";

export function MintTestTokensButton() {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleMint = async () => {
    setError(null);
    if (!wallet.publicKey || !wallet.signAllTransactions) {
      setError("Wallet not ready");
      return;
    }

    const payer = wallet.publicKey;
    const signAllTransactions = wallet.signAllTransactions;
    setLoading(true);
    try {
      const mint = DEV_TEST_MINT_KEYPAIR;
      const mintAuth = DEV_TEST_MINT_AUTHORITY_KEYPAIR;
      const mintPub = mint.publicKey;
      const ata = getAssociatedTokenAddressSync(
        mintPub,
        payer,
        false,
      );

      const mintInfo = await connection.getAccountInfo(mintPub);
      const mintExists = mintInfo !== null;
      const mintRentLamports = mintExists
        ? 0
        : await getMinimumBalanceForRentExemptMint(connection);

      const ataInfo = await connection.getAccountInfo(ata);
      const existingDevnetBalance = await readSplTokenBalance(
        connection,
        payer,
        mintPub,
      );
      const mintAmountRaw =
        existingDevnetBalance > BigInt(0)
          ? BigInt(0)
          : DEV_TEST_MINT_PER_CLICK_RAW;
      const delegateAmountRaw =
        existingDevnetBalance > BigInt(0)
          ? existingDevnetBalance
          : DEV_TEST_MINT_PER_CLICK_RAW;

      const validator = await getEphemeralValidator();
      const [shuttleEphemeralAta] = deriveShuttleEphemeralAta(
        payer,
        mintPub,
        DEV_TEST_MINT_SHUTTLE_ID,
      );
      const shuttleWalletAta = deriveShuttleWalletAta(
        mintPub,
        shuttleEphemeralAta,
      );

      const delegateInstructions = await delegateSpl(
        payer,
        mintPub,
        delegateAmountRaw,
        {
          payer,
          validator,
          initIfMissing: true,
          initVaultIfMissing: true,
        },
      );
      const steps = buildMintTestTokenTransactionSteps({
        payer,
        mint,
        mintAuthority: mintAuth,
        mintExists,
        mintRentLamports,
        mintDecimals: DEV_TEST_MINT_DECIMALS,
        userAta: ata,
        userAtaExists: ataInfo !== null,
        shuttleEphemeralAta,
        shuttleWalletAta,
        mintAmountRaw,
        delegateInstructions,
      });

      const { blockhash, lastValidBlockHeight } =
        await connection.getLatestBlockhash("confirmed");
      const transactions = steps.map((step) => {
        const transaction = new Transaction();
        transaction.add(...step.instructions);
        transaction.feePayer = payer;
        transaction.recentBlockhash = blockhash;

        if (step.signers.length > 0) {
          transaction.partialSign(...step.signers);
        }

        return transaction;
      });

      const signedTransactions = await signAllTransactions(transactions);
      for (const signed of signedTransactions) {
        const signature = await connection.sendRawTransaction(
          signed.serialize(),
          {
            skipPreflight: false,
            maxRetries: 3,
          },
        );
        await connection.confirmTransaction(
          { signature, blockhash, lastValidBlockHeight },
          "confirmed",
        );
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Mint failed");
    } finally {
      setLoading(false);
    }
  };

  if (!wallet.publicKey) {
    return null;
  }

  return (
    <div className="flex flex-col items-end gap-0.5">
      <button
        type="button"
        onClick={handleMint}
        disabled={loading}
        className="btn-secondary text-sm py-1.5 px-3 whitespace-nowrap"
        title="Move existing dev test tokens to the rollup, or mint 1M first if your devnet balance is empty."
      >
        {loading ? "Preparing…" : "Get test tokens"}
      </button>
      {error && (
        <TransactionErrorMessage
          message={error}
          className="text-xs text-red-400 max-w-[14rem] text-right break-words"
        />
      )}
    </div>
  );
}
