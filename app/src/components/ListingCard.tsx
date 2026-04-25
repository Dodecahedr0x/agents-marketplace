"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** Matches demo placeholder `auctionEnd` values (see app/page.tsx). */
const DEMO_AUCTION_END_MIN = 2_000_000_000;

interface ListingCardProps {
  listingId: number;
  title: string;
  description: string;
  category: string;
  minBid: number;
  status: string;
  bidCount: number;
  provider: string;
  auctionEnd?: number;
}

export function ListingCard({
  listingId,
  title,
  description,
  category,
  minBid,
  status,
  bidCount,
  provider,
  auctionEnd,
}: ListingCardProps) {
  const statusColors: Record<string, string> = {
    Active: "badge-status-active",
    AuctionOpen: "badge-status-auction",
    AuctionResolving: "badge-status-resolving",
    AwaitingDelivery: "badge-status-awaiting",
    Completed: "badge-status-completed",
    Cancelled: "badge-status-cancelled",
  };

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

  const showLive =
    status === "AuctionOpen" &&
    auctionEnd != null &&
    (nowSec === null
      ? auctionEnd >= DEMO_AUCTION_END_MIN
      : nowSec < auctionEnd);

  return (
    <Link href={`/listing/${listingId}`} className="card group block">
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs font-mono text-gray-500">#{listingId}</span>
        <span
          className={`text-xs px-2 py-0.5 rounded-full border ${
            statusColors[status] ?? "bg-gray-800/50 text-gray-400 border-gray-700"
          }`}
        >
          {status}
        </span>
      </div>
      <h3 className="text-lg font-semibold text-gray-100 group-hover:text-primary-400 transition-colors mb-1">
        {title}
      </h3>
      <p className="text-sm text-gray-400 mb-4 line-clamp-2">{description}</p>
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-3">
          <span className="text-gray-500">{category}</span>
          <span className="text-gray-600">|</span>
          <span className="text-gray-400">{bidCount} bids</span>
        </div>
        <span className="text-primary-400 font-semibold">
          {(minBid / 1_000_000).toFixed(2)} USDC min
        </span>
      </div>
      {showLive && (
        <div className="mt-3 flex items-center gap-2 text-xs text-primary-300">
          <span className="live-dot" />
          <span className="font-medium tracking-wide">Auction live</span>
        </div>
      )}
      <div className="mt-2 text-xs text-gray-600 font-mono truncate">
        Provider: {provider}
      </div>
    </Link>
  );
}
