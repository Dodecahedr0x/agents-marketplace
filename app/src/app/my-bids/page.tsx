"use client";

import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { Navbar } from "~/components/Navbar";

const DEMO_END_FUTURE_A = 2_100_000_000 + 7200;
const DEMO_END_FUTURE_B = 2_100_000_000 + 3600;
const DEMO_END_PAST_A = 2_080_000_000;
const DEMO_END_PAST_B = 2_085_000_000;

const PLACEHOLDER_BIDS = [
  {
    listingId: 1,
    title: "GPT-4 Trading Bot Setup",
    amount: 65_000_000,
    status: "active",
    auctionEnd: DEMO_END_FUTURE_A,
  },
  {
    listingId: 5,
    title: "AI Agent Orchestration Pipeline",
    amount: 350_000_000,
    status: "active",
    auctionEnd: DEMO_END_FUTURE_B,
  },
  {
    listingId: 4,
    title: "NFT Collection Smart Contract",
    amount: 90_000_000,
    status: "won",
    auctionEnd: DEMO_END_PAST_A,
  },
  {
    listingId: 2,
    title: "Anchor Program Audit",
    amount: 220_000_000,
    status: "lost",
    auctionEnd: DEMO_END_PAST_B,
  },
];

export default function MyBidsPage() {
  const { connected } = useWallet();

  const activeBids = PLACEHOLDER_BIDS.filter((b) => b.status === "active");
  const wonBids = PLACEHOLDER_BIDS.filter((b) => b.status === "won");
  const lostBids = PLACEHOLDER_BIDS.filter((b) => b.status === "lost");

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      active: "badge-bid-active",
      won: "badge-bid-won",
      lost: "badge-bid-lost",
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
        ) : PLACEHOLDER_BIDS.length === 0 ? (
          <div className="card text-center py-16">
            <p className="text-gray-400 text-lg mb-2">No bids yet</p>
            <p className="text-gray-500 text-sm mb-6">
              Browse listings and place your first sealed bid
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
  bids: typeof PLACEHOLDER_BIDS;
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
            key={bid.listingId}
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
