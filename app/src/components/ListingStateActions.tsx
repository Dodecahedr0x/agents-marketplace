"use client";

import type { Program } from "@coral-xyz/anchor";
import { useWallet, useAnchorWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Marketplace } from "~/idl/marketplace";
import {
  cancelListingByProvider,
  claimListingEscrow,
  getEphemeralProgram,
  resolveAuctionOnListing,
  startAuctionOnListing,
} from "~/lib/marketplaceActions";
import { getListingPda } from "~/lib/program";
import { TransactionErrorMessage } from "./TransactionErrorMessage";

export type ListingStateActionsProps = {
  listingId: number;
  status: string;
  provider: string;
  mint: string;
  auctionStart: number;
  auctionEnd: number;
  deliveryTimeframeSec: number;
  onSuccess?: () => void;
  /** Slightly smaller controls for grid cards */
  compact?: boolean;
  className?: string;
  /** When set and no action applies, show a short line instead of rendering nothing. */
  emptyHint?: boolean;
};

export function ListingStateActions({
  listingId,
  status,
  provider,
  mint,
  auctionStart,
  auctionEnd,
  deliveryTimeframeSec,
  onSuccess,
  compact,
  className,
  emptyHint,
}: ListingStateActionsProps) {
  const { publicKey, connected } = useWallet();
  const wallet = useAnchorWallet();
  const [nowSec, setNowSec] = useState(() => Date.now() / 1000);
  const [loading, setLoading] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  const run = useCallback(
    async (
      key: string,
      action: (program: Program<Marketplace>) => Promise<void>,
    ) => {
      if (!publicKey || !wallet) {
        setErr("Connect a wallet to send this transaction.");
        return;
      }
      setErr(null);
      setLoading(key);
      try {
        const program = getEphemeralProgram(wallet);
        await action(program);
        // Short pause so a follow-up account fetch often sees the updated state
        // (devnet / some RPCs lag briefly after .rpc() returns).
        await new Promise((r) => setTimeout(r, 400));
        onSuccessRef.current?.();
      } catch (e) {
        setErr(e instanceof Error ? e.message : "Transaction failed");
      } finally {
        setLoading(null);
      }
    },
    [publicKey, wallet],
  );

  useEffect(() => {
    const id = setInterval(() => setNowSec(Date.now() / 1000), 1000);
    return () => clearInterval(id);
  }, []);

  const [listingPda, providerPk, mintPk] = useMemo(
    () => [getListingPda(listingId)[0], new PublicKey(provider), new PublicKey(mint)],
    [listingId, provider, mint],
  );

  const isProvider =
    publicKey != null && publicKey.toBase58() === provider;

  const canStart =
    status === "Active" && nowSec >= auctionStart;
  const canCancel = status === "Active" && isProvider;
  const canResolve = status === "AuctionOpen" && nowSec >= auctionEnd;
  const claimDeadline = auctionEnd + deliveryTimeframeSec;
  const canClaim =
    status === "AwaitingDelivery" && nowSec > claimDeadline;

  const hasAnyAction = canStart || canCancel || canResolve || canClaim;
  if (!hasAnyAction) {
    if (emptyHint) {
      return (
        <p className="text-sm text-gray-500">
          No program actions are available for this time and status (for example,
          the listing is finished, or you need to wait for the next phase).
        </p>
      );
    }
    return null;
  }

  const rootClass = [className, compact ? "space-y-1.5" : "space-y-2"]
    .filter(Boolean)
    .join(" ");

  const btn = compact ? "btn-secondary text-xs py-1.5 px-2.5" : "btn-secondary text-sm";

  return (
    <div className={rootClass}>
      {err ? (
        <TransactionErrorMessage
          message={err}
          className="text-red-400 text-xs break-words"
        />
      ) : null}
      {!connected && (
        <p className="text-gray-500 text-xs">Connect a wallet to update listing state on-chain.</p>
      )}
      <div
        className={
          compact
            ? "flex flex-wrap gap-1.5"
            : "flex flex-wrap gap-2"
        }
      >
        {canStart && (
          <button
            type="button"
            disabled={!wallet || loading !== null}
            onClick={() =>
              run("start", (p) => startAuctionOnListing(p, listingPda))
            }
            className={btn}
          >
            {loading === "start" ? "…" : "Start auction"}
          </button>
        )}
        {canCancel && (
          <button
            type="button"
            disabled={!wallet || loading !== null}
            onClick={() =>
              run("cancel", (p) =>
                cancelListingByProvider(p, listingPda, providerPk),
              )
            }
            className={btn}
          >
            {loading === "cancel" ? "…" : "Cancel listing"}
          </button>
        )}
        {canResolve && (
          <button
            type="button"
            disabled={!wallet || loading !== null}
            onClick={() =>
              run("resolve", (p) =>
                resolveAuctionOnListing(p, listingPda, listingId),
              )
            }
            className={btn}
          >
            {loading === "resolve" ? "…" : "Resolve auction"}
          </button>
        )}
        {canClaim && (
          <button
            type="button"
            disabled={!wallet || loading !== null}
            onClick={() =>
              run("claim", (p) =>
                claimListingEscrow(p, {
                  listingPda,
                  listingId,
                  provider: providerPk,
                  mint: mintPk,
                }),
              )
            }
            className={
              compact
                ? `${btn} border-primary-500/40`
                : "btn-primary text-sm py-2 px-3"
            }
          >
            {loading === "claim" ? "…" : "Complete & claim (provider payout)"}
          </button>
        )}
      </div>
    </div>
  );
}
