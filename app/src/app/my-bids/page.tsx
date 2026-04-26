"use client";

import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Navbar } from "~/components/Navbar";
import { fetchMyBidRows, type BidRow } from "~/lib/myBids";

export default function MyBidsPage() {
  const { connection } = useConnection();
  const { connected, publicKey } = useWallet();
  const [rows, setRows] = useState<BidRow[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ok" | "error">(
    "loading",
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refetchId, setRefetchId] = useState(0);

  const load = useCallback(async () => {
    if (!publicKey) return;
    setLoadState("loading");
    setLoadError(null);
    try {
      setRows(await fetchMyBidRows({ connection, bidder: publicKey }));
      setLoadState("ok");
    } catch (e) {
      setRows([]);
      setLoadState("error");
      setLoadError(e instanceof Error ? e.message : "Failed to load bids");
    }
  }, [connection, publicKey]);

  useEffect(() => {
    if (!connected || !publicKey) return;
    queueMicrotask(() => {
      void load();
    });
  }, [connected, publicKey, load, refetchId]);

  const { activeBids, wonBids, lostBids, refundedBids } = useMemo(() => {
    const activeBids = rows.filter((b) => b.status === "active");
    const wonBids = rows.filter((b) => b.status === "won");
    const lostBids = rows.filter((b) => b.status === "lost");
    const refundedBids = rows.filter((b) => b.status === "refunded");
    return { activeBids, wonBids, lostBids, refundedBids };
  }, [rows]);

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      active: "badge-bid-active",
      won: "badge-bid-won",
      lost: "badge-bid-lost",
      refunded: "badge-bid-lost",
    };
    return `text-xs px-2 py-0.5 rounded-full border ${styles[status] ?? ""}`;
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="page-title mb-2">My Bids</h1>
        <p className="text-lead max-w-2xl mb-8">
          Track your auction bids and won services
        </p>

        {!connected ? (
          <div className="card text-center py-16">
            <p className="text-gray-400 text-lg mb-2">Wallet not connected</p>
            <p className="text-gray-500 text-sm">
              Connect your wallet to view your bids
            </p>
          </div>
        ) : loadState === "loading" ? (
          <div className="card text-center py-16 text-gray-500">
            Loading your bids…
          </div>
        ) : loadState === "error" ? (
          <div className="card text-center py-16 space-y-3">
            <p className="text-gray-400">Couldn’t load bids</p>
            {loadError ? (
              <p className="text-gray-600 text-sm font-mono break-all max-w-lg mx-auto">
                {loadError}
              </p>
            ) : null}
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setRefetchId((n) => n + 1)}
            >
              Retry
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="card text-center py-16">
            <p className="text-gray-400 text-lg mb-2">No bids yet</p>
            <p className="text-gray-500 text-sm mb-6">
              Browse listings and place a sealed bid
            </p>
            <Link href="/" className="btn-primary">
              Browse Listings
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {activeBids.length > 0 && (
              <BidSection
                title="Active Bids"
                bids={activeBids}
                badge={statusBadge}
              />
            )}
            {wonBids.length > 0 && (
              <BidSection
                title="Won Auctions"
                bids={wonBids}
                badge={statusBadge}
              />
            )}
            {lostBids.length > 0 && (
              <BidSection
                title="Past Bids"
                bids={lostBids}
                badge={statusBadge}
              />
            )}
            {refundedBids.length > 0 && (
              <BidSection
                title="Refunded / closed"
                bids={refundedBids}
                badge={statusBadge}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function BidSection({
  title,
  bids,
  badge,
}: {
  title: string;
  bids: BidRow[];
  badge: (status: string) => string;
}) {
  return (
    <div>
      <h2 className="font-display text-lg font-semibold mb-3 text-primary-200/90">
        {title}
      </h2>
      <div className="space-y-3">
        {bids.map((bid) => (
          <Link
            key={bid.bidPubkey}
            href={`/listing/${bid.listingId}`}
            className="card flex items-center justify-between block"
          >
            <div>
              <h3 className="font-medium text-gray-100">{bid.title}</h3>
              <span className="text-xs text-gray-500 font-mono">
                Listing #{bid.listingId}
              </span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-primary-400 font-semibold">
                {(bid.amount / 1_000_000).toFixed(2)} USDC
              </span>
              <span className={badge(bid.status)}>{bid.status}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
