"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { Navbar } from "~/components/Navbar";
import { AuctionTimer } from "~/components/AuctionTimer";
import { BidForm } from "~/components/BidForm";
import { FeedbackForm } from "~/components/FeedbackForm";

/** Fixed timestamps so SSR and client agree (hydration-safe). */
const DEMO_AUCTION_END = 2_100_000_000 + 7200;
const DEMO_CREATED = 2_099_500_000;
/** Placeholder listings use ends ≥ this so we can avoid `Date.now()` in initial state (SSR/client match). */
const DEMO_AUCTION_END_MIN = 2_000_000_000;

const PLACEHOLDER_LISTING = {
  listingId: 1,
  title: "GPT-4 Trading Bot Setup",
  description:
    "Full setup and deployment of an AI trading agent on Solana DEXs. Includes custom strategy configuration, backtesting results, risk management parameters, and 30 days of monitoring support. The bot will be deployed on your own infrastructure with full source code access.",
  category: "AI Agent",
  minBid: 50_000_000,
  status: "AuctionOpen",
  bidCount: 3,
  provider: "7xKXp4d9fR3mNqYtJh2sBvCzL8wE5gA6kF1nU0iO9mPq",
  auctionEnd: DEMO_AUCTION_END,
  deliveryDays: 7,
  createdAt: DEMO_CREATED,
};

export default function ListingDetailPage() {
  const params = useParams();
  const id = String(params.id ?? "1");
  const { connected, publicKey } = useWallet();

  const listing = { ...PLACEHOLDER_LISTING, listingId: Number(id) || 1 };
  const [nowSec, setNowSec] = useState<number | null>(null);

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

  const isAuctionOpen =
    listing.status === "AuctionOpen" &&
    (nowSec === null
      ? listing.auctionEnd >= DEMO_AUCTION_END_MIN
      : listing.auctionEnd > nowSec);

  const isCompleted = listing.status === "Completed";

  const handleBid = async (amount: number) => {
    if (!publicKey) return;
    console.log("Placing bid:", {
      listingId: id,
      amount,
      bidder: publicKey.toBase58(),
    });
    await new Promise((r) => setTimeout(r, 1000));
  };

  const handleFeedback = async (score: number, comment: string) => {
    if (!publicKey) return;
    console.log("Submitting feedback:", { listingId: id, score, comment });
    await new Promise((r) => setTimeout(r, 1000));
  };

  const statusColors: Record<string, string> = {
    Active: "badge-status-active",
    AuctionOpen: "badge-status-auction",
    AuctionResolving: "badge-status-resolving",
    AwaitingDelivery: "badge-status-awaiting",
    Completed: "badge-status-completed",
    Cancelled: "badge-status-cancelled",
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-6">
          <Link href="/" className="link-back group/back">
            <span className="inline-block transition-transform duration-300 group-hover/back:-translate-x-0.5">
              &larr;
            </span>{" "}
            Back to listings
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="card">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <span className="text-sm font-mono text-gray-500">
                    Listing #{listing.listingId}
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-gray-100 mt-1 tracking-tight">
                    {listing.title}
                  </h1>
                </div>
                <span
                  className={`text-xs px-2.5 py-1 rounded-full border ${statusColors[listing.status] ?? ""}`}
                >
                  {listing.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 mb-6 text-sm text-gray-400">
                <span className="bg-gray-800 px-2.5 py-1 rounded">
                  {listing.category}
                </span>
                <span>{listing.bidCount} bids</span>
                <span>Delivery: {listing.deliveryDays} days</span>
              </div>

              <p className="text-gray-300 leading-relaxed">
                {listing.description}
              </p>

              <div className="mt-6 pt-6 border-t border-gray-800">
                <span className="text-sm text-gray-500">Provider</span>
                <p className="font-mono text-sm text-gray-300 mt-1">
                  {listing.provider}
                </p>
              </div>
            </div>

            {isAuctionOpen && (
              <div className="card flex items-center justify-between">
                <div>
                  <span className="text-sm text-gray-400">Auction ends in</span>
                  <div className="mt-1">
                    <AuctionTimer endTime={listing.auctionEnd} />
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm text-gray-400">Minimum bid</span>
                  <p className="text-xl font-bold text-primary-400">
                    {(listing.minBid / 1_000_000).toFixed(2)} USDC
                  </p>
                </div>
              </div>
            )}

            {isCompleted && (
              <FeedbackForm onSubmit={handleFeedback} />
            )}
          </div>

          <div className="space-y-6">
            {isAuctionOpen && (
              <BidForm minBid={listing.minBid} onBid={handleBid} />
            )}

            <div className="card">
              <h3 className="font-display text-lg font-semibold mb-4 text-gray-100">
                Details
              </h3>
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-gray-400">Status</dt>
                  <dd className="text-gray-200">{listing.status}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-400">Min Bid</dt>
                  <dd className="text-gray-200">
                    {(listing.minBid / 1_000_000).toFixed(2)} USDC
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-400">Category</dt>
                  <dd className="text-gray-200">{listing.category}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-400">Delivery</dt>
                  <dd className="text-gray-200">{listing.deliveryDays} days</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-gray-400">Total Bids</dt>
                  <dd className="text-gray-200">{listing.bidCount}</dd>
                </div>
              </dl>
            </div>

            {!connected && (
              <div className="card text-center">
                <p className="text-gray-400 text-sm">
                  Connect your wallet to interact with this listing
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
