"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useCallback, useEffect, useState } from "react";
import { useEphemeralConnection } from "~/hooks/useEphemeralConnection";
import {
  DEV_TEST_TOKEN_DECIMALS,
  DEV_TEST_TOKEN_MINT,
  formatTokenAmount,
  readSplTokenBalance,
} from "~/lib/tokenBalances";

const REFRESH_MS = 12_000;

export function UsdcBalanceBadge() {
  const { publicKey } = useWallet();
  const { connection: devnetConnection } = useConnection();
  const ephemeralConnection = useEphemeralConnection();
  const [devnetRaw, setDevnetRaw] = useState<bigint | null>(null);
  const [ephemeralRaw, setEphemeralRaw] = useState<bigint | null>(null);

  const refresh = useCallback(async () => {
    if (publicKey == null) {
      return;
    }
    const [d, e] = await Promise.all([
      readSplTokenBalance(devnetConnection, publicKey, DEV_TEST_TOKEN_MINT),
      readSplTokenBalance(ephemeralConnection, publicKey, DEV_TEST_TOKEN_MINT),
    ]);
    setDevnetRaw(d);
    setEphemeralRaw(e);
  }, [devnetConnection, ephemeralConnection, publicKey]);

  useEffect(() => {
    if (publicKey == null) {
      return;
    }
    const id = setInterval(() => {
      void refresh();
    }, REFRESH_MS);
    queueMicrotask(() => {
      void refresh();
    });
    return () => clearInterval(id);
  }, [publicKey, refresh]);

  if (publicKey == null) {
    return null;
  }

  const loading = devnetRaw === null || ephemeralRaw === null;

  return (
    <div
      className="hidden sm:flex items-center rounded-full border border-gray-700/90 bg-gray-900/70 px-2.5 py-1 text-[11px] leading-tight text-gray-200 tabular-nums shadow-sm"
      title={`Dev test token (${DEV_TEST_TOKEN_MINT.toBase58()}): SPL balance in your ATA on Solana devnet vs. EphemeralAta balance on the MagicBlock rollup.`}
    >
      <span className="text-gray-500 font-medium pr-1">TEST</span>
      <span className="text-gray-500">Dev</span>
      <span className="px-0.5 font-medium text-gray-100">
        {loading
          ? "..."
          : formatTokenAmount(devnetRaw ?? BigInt(0), DEV_TEST_TOKEN_DECIMALS)}
      </span>
      <span className="text-gray-600" aria-hidden>
        |
      </span>
      <span className="text-gray-500">ER</span>
      <span className="pl-0.5 font-medium text-cyan-200/90">
        {loading
          ? "..."
          : formatTokenAmount(
              ephemeralRaw ?? BigInt(0),
              DEV_TEST_TOKEN_DECIMALS,
            )}
      </span>
    </div>
  );
}
