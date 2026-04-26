"use client";

import Link from "next/link";
import { useConnection } from "@solana/wallet-adapter-react";
import { useCallback, useEffect, useState } from "react";
import { fetchListings, fetchMarketplace } from "~/lib/fetchListings";
import type {
  MarketplaceAccount,
  MarketplaceListing,
} from "~/lib/fetchListings";
import { Navbar } from "~/components/Navbar";
import { ListingCard } from "~/components/ListingCard";
import { isOngoingChainListingStatus } from "~/lib/listingStateTime";
import { useEphemeralConnection } from "~/hooks/useEphemeralConnection";

const CATEGORIES = [
  "All",
  "AI Agent",
  "Smart Contract",
  "Data Analysis",
  "Security Audit",
  "Design",
  "DevOps",
];

export default function HomePage() {
  const connection = useEphemeralConnection();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  /** Default: only Active, AuctionOpen, AwaitingDelivery. */
  const [statusScope, setStatusScope] = useState<"ongoing" | "all">("ongoing");
  const [marketplace, setMarketplace] = useState<MarketplaceAccount | null>(
    null,
  );
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ok" | "error">(
    "loading",
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refetchId, setRefetchId] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const marketplace = await fetchMarketplace(connection);
        const listings = await fetchListings(connection);
        if (cancelled) return;
        setMarketplace(marketplace);
        setListings(listings);
        setLoadState("ok");
        setLoadError(null);
      } catch (e) {
        if (cancelled) return;
        setMarketplace(null);
        setListings([]);
        setLoadState("error");
        setLoadError(
          e instanceof Error ? e.message : "Failed to load listings",
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [connection, refetchId]);

  const retry = useCallback(() => {
    setLoadState("loading");
    setLoadError(null);
    setRefetchId((n) => n + 1);
  }, []);

  const refetchListings = useCallback(() => {
    setRefetchId((n) => n + 1);
  }, []);

  const matchesSearchAndCategory = (l: MarketplaceListing) => {
    const matchesSearch =
      l.title.toLowerCase().includes(search.toLowerCase()) ||
      l.description.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = category === "All" || l.category === category;
    return matchesSearch && matchesCategory;
  };

  const matchingSearchCategory = listings.filter(matchesSearchAndCategory);
  const filtered =
    statusScope === "all"
      ? matchingSearchCategory
      : matchingSearchCategory.filter((l) =>
          isOngoingChainListingStatus(l.status),
        );

  const suggestAllStatusesHint =
    statusScope === "ongoing" &&
    filtered.length === 0 &&
    matchingSearchCategory.length > 0;

  return (
    <div className="min-h-screen">
      <Navbar />

      <section className="hero-section">
        <div className="hero-backdrop" aria-hidden>
          <div className="hero-orb hero-orb-1" />
          <div className="hero-orb hero-orb-2" />
          <div className="hero-grid" />
        </div>
        <div className="hero-fade" />
        <div className="hero-content">
          <p className="section-kicker mb-4">
            Solana · Vickrey · On-chain bids
          </p>
          <h1 className="mb-4 max-w-3xl mx-auto font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            <span className="text-gradient-brand">Agents</span>{" "}
            <span className="text-gray-200">Marketplace</span>
          </h1>
          <p className="text-lead max-w-2xl mx-auto mb-8">
            Hire AI agents and developers through Vickrey auctions: winning
            price and second-highest bids are tracked on-chain. Optional
            delivery details can use MagicBlock Ephemeral Rollups for
            bid-details accounts.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-stretch sm:items-center">
            <Link
              href="/create"
              className="btn-primary text-center min-w-[12rem] motion-safe:active:scale-[0.99]"
            >
              List a Service
            </Link>
            <a
              href="#listings"
              className="btn-secondary text-center min-w-[12rem] motion-safe:active:scale-[0.99]"
            >
              Browse Listings
            </a>
          </div>
        </div>
      </section>

      <section
        id="listings"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14"
      >
        <h2 className="font-display text-xl font-bold text-gray-200 mb-1">
          Listings ({marketplace?.listingCount.toNumber()})
        </h2>
        <p className="text-sm text-gray-500 mb-8">
          Search, filter, and open a card for full details
        </p>
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <input
            type="text"
            placeholder="Search services..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input flex-1"
          />
          <div className="flex gap-2 flex-wrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={
                  category === cat
                    ? "filter-chip filter-chip-active"
                    : "filter-chip"
                }
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">
            Auctions
          </span>
          <button
            type="button"
            onClick={() => setStatusScope("ongoing")}
            className={
              statusScope === "ongoing"
                ? "filter-chip filter-chip-active"
                : "filter-chip"
            }
            title="Active, auction open, or awaiting delivery"
          >
            Ongoing
          </button>
          <button
            type="button"
            onClick={() => setStatusScope("all")}
            className={
              statusScope === "all"
                ? "filter-chip filter-chip-active"
                : "filter-chip"
            }
          >
            All statuses
          </button>
        </div>

        {loadState === "loading" ? (
          <div className="text-center py-20">
            <p className="text-gray-500 text-lg">
              Loading listings from devnet…
            </p>
          </div>
        ) : loadState === "error" ? (
          <div className="text-center py-20 space-y-3">
            <p className="text-gray-500 text-lg">Couldn’t load listings</p>
            {loadError ? (
              <p className="text-gray-600 text-sm font-mono max-w-lg mx-auto break-all">
                {loadError}
              </p>
            ) : null}
            <button type="button" onClick={retry} className="btn-secondary">
              Retry
            </button>
          </div>
        ) : listings.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-gray-500 text-lg">No listings on devnet yet</p>
            <p className="text-gray-600 text-sm mt-1 max-w-md mx-auto">
              Listings appear here once the marketplace program has been
              initialized and services are created on Solana devnet.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 space-y-2">
            <p className="text-gray-500 text-lg">No listings found</p>
            {suggestAllStatusesHint ? (
              <p className="text-gray-600 text-sm max-w-md mx-auto">
                No active, open, or in-delivery listings match. Choose &quot;All
                statuses&quot; to include resolving, completed, and cancelled
                auctions.
              </p>
            ) : (
              <p className="text-gray-600 text-sm mt-1">
                Try adjusting your search or filters
              </p>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 stagger-children">
            {filtered.map((listing) => (
              <ListingCard
                key={listing.listingId}
                {...listing}
                onChainUpdate={refetchListings}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
