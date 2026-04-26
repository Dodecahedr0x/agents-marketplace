"use client";

import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useCallback, useEffect, useState } from "react";
import { Navbar } from "~/components/Navbar";
import { fetchListings, type MarketplaceListing } from "~/lib/fetchListings";
import {
  deriveListingDisplay,
  formatListingTimestamp,
} from "~/lib/listingStateTime";

export default function MyListingsPage() {
  const { connection } = useConnection();
  const { connected, publicKey } = useWallet();
  const [nowSec, setNowSec] = useState<number | null>(null);
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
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
      const all = await fetchListings(connection);
      const mine = all.filter((l) => l.provider === publicKey.toBase58());
      setListings(mine);
      setLoadState("ok");
    } catch (e) {
      setListings([]);
      setLoadState("error");
      setLoadError(e instanceof Error ? e.message : "Failed to load listings");
    }
  }, [connection, publicKey]);

  useEffect(() => {
    if (!connected || !publicKey) return;
    queueMicrotask(() => {
      void load();
    });
  }, [connected, publicKey, load, refetchId]);

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval>;
    const frame = requestAnimationFrame(() => {
      setNowSec(Date.now() / 1000);
      intervalId = setInterval(() => setNowSec(Date.now() / 1000), 1000);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (intervalId !== undefined) clearInterval(intervalId);
    };
  }, []);

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex items-center justify-between mb-8 gap-4">
          <div>
            <h1 className="page-title mb-1">My Listings</h1>
            <p className="text-gray-500 text-sm sm:text-base max-w-md">
              Services you’ve listed on the marketplace
            </p>
          </div>
          <Link href="/create" className="btn-primary">
            + New Listing
          </Link>
        </div>

        {!connected ? (
          <div className="card text-center py-16">
            <p className="text-gray-400 text-lg mb-2">Wallet not connected</p>
            <p className="text-gray-500 text-sm">
              Connect your wallet to view your listings
            </p>
          </div>
        ) : loadState === "loading" ? (
          <div className="card text-center py-16 text-gray-500">
            Loading your listings…
          </div>
        ) : loadState === "error" ? (
          <div className="card text-center py-16 space-y-3">
            <p className="text-gray-400">Couldn’t load listings</p>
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
        ) : listings.length === 0 ? (
          <div className="card text-center py-16">
            <p className="text-gray-400 text-lg mb-2">No listings yet</p>
            <p className="text-gray-500 text-sm mb-6">
              Create your first service listing
            </p>
            <Link href="/create" className="btn-primary">
              Create Listing
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {listings.map((listing) => {
              const t = nowSec ?? listing.auctionStart;
              const { displayLabel, badgeClass } = deriveListingDisplay(
                {
                  status: listing.status,
                  auctionStart: listing.auctionStart,
                  auctionEnd: listing.auctionEnd,
                  deliveryTimeframeSec: listing.deliveryTimeframeSec,
                },
                t,
              );
              return (
                <Link
                  key={listing.listingId}
                  href={`/listing/${listing.listingId}`}
                  className="card flex items-center justify-between block"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-medium text-gray-100 truncate">
                        {listing.title}
                      </h3>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full border shrink-0 ${badgeClass}`}
                      >
                        {displayLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-gray-500">
                      <span>{listing.category}</span>
                      <span>&middot;</span>
                      <span>{listing.bidCount} bids</span>
                      <span>&middot;</span>
                      <span>
                        Auction start{" "}
                        {formatListingTimestamp(listing.auctionStart)}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-4">
                    <span className="text-primary-400 font-semibold">
                      {(listing.minBid / 1_000_000).toFixed(2)} USDC
                    </span>
                    <p className="text-xs text-gray-500">min bid</p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
