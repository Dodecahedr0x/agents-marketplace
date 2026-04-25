"use client";

import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { Navbar } from "~/components/Navbar";

const PLACEHOLDER_MY_LISTINGS = [
  {
    listingId: 1,
    title: "GPT-4 Trading Bot Setup",
    category: "AI Agent",
    minBid: 50_000_000,
    status: "AuctionOpen",
    bidCount: 3,
    createdAt: "2025-04-20",
  },
  {
    listingId: 3,
    title: "On-chain Analytics Dashboard",
    category: "Data Analysis",
    minBid: 100_000_000,
    status: "Active",
    bidCount: 0,
    createdAt: "2025-04-18",
  },
  {
    listingId: 6,
    title: "CI/CD for Solana Programs",
    category: "DevOps",
    minBid: 40_000_000,
    status: "Completed",
    bidCount: 4,
    createdAt: "2025-04-10",
  },
];

export default function MyListingsPage() {
  const { connected } = useWallet();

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
        ) : PLACEHOLDER_MY_LISTINGS.length === 0 ? (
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
            {PLACEHOLDER_MY_LISTINGS.map((listing) => (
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
                      className={`text-xs px-2 py-0.5 rounded-full border shrink-0 ${statusColors[listing.status] ?? ""}`}
                    >
                      {listing.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-gray-500">
                    <span>{listing.category}</span>
                    <span>&middot;</span>
                    <span>{listing.bidCount} bids</span>
                    <span>&middot;</span>
                    <span>Created {listing.createdAt}</span>
                  </div>
                </div>
                <div className="text-right shrink-0 ml-4">
                  <span className="text-primary-400 font-semibold">
                    {(listing.minBid / 1_000_000).toFixed(2)} USDC
                  </span>
                  <p className="text-xs text-gray-500">min bid</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
