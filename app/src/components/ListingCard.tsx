"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AuctionTimeProgress } from "~/components/AuctionTimeProgress";
import { ListingStateActions } from "~/components/ListingStateActions";
import {
  deriveListingDisplay,
  getListingStateTransitionLine,
} from "~/lib/listingStateTime";

interface ListingCardProps {
  listingId: number;
  title: string;
  description: string;
  category: string;
  minBid: number;
  status: string;
  bidCount: number;
  provider: string;
  mint: string;
  auctionStart: number;
  auctionEnd: number;
  deliveryTimeframeSec: number;
  /** Refetch listings after a successful on-chain state update */
  onChainUpdate?: () => void;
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
  mint,
  auctionStart,
  auctionEnd,
  deliveryTimeframeSec,
  onChainUpdate,
}: ListingCardProps) {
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

  const timeInput = useMemo(
    () => ({ status, auctionStart, auctionEnd, deliveryTimeframeSec }),
    [status, auctionStart, auctionEnd, deliveryTimeframeSec],
  );

  const { displayLabel, badgeClass, phase } = useMemo(() => {
    const t = nowSec ?? auctionStart;
    return deriveListingDisplay(timeInput, t);
  }, [timeInput, nowSec, auctionStart]);

  const stateLine = useMemo(() => {
    const t = nowSec ?? auctionStart;
    return getListingStateTransitionLine(timeInput, t);
  }, [timeInput, nowSec, auctionStart]);

  const showAuctionProgress = phase === "bidding";
  const showLive = nowSec != null && showAuctionProgress;
  const progressNowSec = nowSec ?? auctionStart;

  return (
    <article className="card group flex flex-col h-full">
      <Link href={`/listing/${listingId}`} className="block min-w-0 flex-1">
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs font-mono text-gray-500">#{listingId}</span>
        <span
          className={`text-xs px-2 py-0.5 rounded-full border ${badgeClass}`}
        >
          {displayLabel}
        </span>
      </div>
      <h3 className="text-lg font-semibold text-gray-100 group-hover:text-primary-400 transition-colors mb-1">
        {title}
      </h3>
      <p className="text-sm text-gray-400 mb-4 line-clamp-2">{description}</p>
      {showAuctionProgress ? (
        <div className="mb-3">
          <AuctionTimeProgress
            auctionStart={auctionStart}
            auctionEnd={auctionEnd}
            nowSec={progressNowSec}
          />
        </div>
      ) : stateLine ? (
        <div className="mb-3 text-xs leading-relaxed">
          <span className="text-gray-500">{stateLine.label}</span>
          <span className="text-gray-400"> — </span>
          <span className="text-gray-300 tabular-nums">{stateLine.detail}</span>
        </div>
      ) : null}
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
      <ListingStateActions
        listingId={listingId}
        status={status}
        provider={provider}
        mint={mint}
        auctionStart={auctionStart}
        auctionEnd={auctionEnd}
        deliveryTimeframeSec={deliveryTimeframeSec}
        onSuccess={onChainUpdate}
        compact
        className="mt-3 pt-3 border-t border-gray-800/80"
      />
    </article>
  );
}
