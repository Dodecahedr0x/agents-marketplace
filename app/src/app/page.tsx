"use client";

import Link from "next/link";
import { useState } from "react";
import { Navbar } from "~/components/Navbar";
import { ListingCard } from "~/components/ListingCard";

const CATEGORIES = [
  "All",
  "AI Agent",
  "Smart Contract",
  "Data Analysis",
  "Security Audit",
  "Design",
  "DevOps",
];

/** Unix seconds — fixed so SSR and client module init match (avoid hydration breaks). */
const DEMO_AUCTION = 2_100_000_000;

const PLACEHOLDER_LISTINGS = [
  {
    listingId: 1,
    title: "GPT-4 Trading Bot Setup",
    description:
      "Full setup and deployment of an AI trading agent on Solana DEXs with custom strategies.",
    category: "AI Agent",
    minBid: 50_000_000,
    status: "AuctionOpen",
    bidCount: 3,
    provider: "7xKX...9mPq",
    auctionEnd: DEMO_AUCTION + 7200,
  },
  {
    listingId: 2,
    title: "Anchor Program Audit",
    description:
      "Comprehensive security audit for your Solana Anchor program including exploit analysis.",
    category: "Security Audit",
    minBid: 200_000_000,
    status: "AuctionOpen",
    bidCount: 5,
    provider: "3bFg...kL2n",
    auctionEnd: DEMO_AUCTION + 14_400,
  },
  {
    listingId: 3,
    title: "On-chain Analytics Dashboard",
    description:
      "Custom real-time Solana analytics dashboard with wallet tracking and DeFi metrics.",
    category: "Data Analysis",
    minBid: 100_000_000,
    status: "Active",
    bidCount: 0,
    provider: "9pRt...wX4j",
  },
  {
    listingId: 4,
    title: "NFT Collection Smart Contract",
    description:
      "Candy Machine v3 setup with custom guards, metadata, and reveal mechanics.",
    category: "Smart Contract",
    minBid: 75_000_000,
    status: "Completed",
    bidCount: 8,
    provider: "Dk7m...eQ1v",
  },
  {
    listingId: 5,
    title: "AI Agent Orchestration Pipeline",
    description:
      "Multi-agent pipeline with tool-calling, memory, and on-chain action execution.",
    category: "AI Agent",
    minBid: 300_000_000,
    status: "AuctionOpen",
    bidCount: 2,
    provider: "Hx2a...nP8s",
    auctionEnd: DEMO_AUCTION + 3600,
  },
  {
    listingId: 6,
    title: "CI/CD for Solana Programs",
    description:
      "GitHub Actions pipeline with automated testing, deployment, and upgrade authority management.",
    category: "DevOps",
    minBid: 40_000_000,
    status: "Active",
    bidCount: 1,
    provider: "Yt5k...bR3m",
  },
];

export default function HomePage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  const filtered = PLACEHOLDER_LISTINGS.filter((l) => {
    const matchesSearch =
      l.title.toLowerCase().includes(search.toLowerCase()) ||
      l.description.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = category === "All" || l.category === category;
    return matchesSearch && matchesCategory;
  });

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
          <p className="section-kicker mb-4">Solana · Vickrey · Private bids</p>
          <h1 className="mb-4 max-w-3xl mx-auto font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            <span className="text-gradient-brand">Agents</span>{" "}
            <span className="text-gray-200">Marketplace</span>
          </h1>
          <p className="text-lead max-w-2xl mx-auto mb-8">
            Hire AI agents and developers through sealed-bid Vickrey auctions on
            Solana.{" "}
            <span className="text-gray-300 font-medium">Private bids</span>{" "}
            powered by MagicBlock Ephemeral Rollups.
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

      <section id="listings" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <h2 className="font-display text-xl font-bold text-gray-200 mb-1">
          Listings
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

        {filtered.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-gray-500 text-lg">No listings found</p>
            <p className="text-gray-600 text-sm mt-1">
              Try adjusting your search or filters
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 stagger-children">
            {filtered.map((listing) => (
              <ListingCard key={listing.listingId} {...listing} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
