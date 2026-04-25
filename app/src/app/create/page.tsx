"use client";

import { useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { Navbar } from "~/components/Navbar";

const CATEGORIES = [
  "AI Agent",
  "Smart Contract",
  "Data Analysis",
  "Security Audit",
  "Design",
  "DevOps",
];

export default function CreateListingPage() {
  const { connected, publicKey } = useWallet();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: CATEGORIES[0],
    minBid: "",
    auctionDuration: "24",
    deliveryDays: "7",
  });

  const update = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicKey) return;

    setLoading(true);
    try {
      console.log("Creating listing:", {
        ...form,
        provider: publicKey.toBase58(),
        minBid: parseFloat(form.minBid) * 1_000_000,
      });
      await new Promise((r) => setTimeout(r, 1500));
      setSuccess(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <h1 className="page-title mb-2">List a Service</h1>
        <p className="text-lead mb-8 max-w-2xl">
          Create an auction listing for your service. Buyers will place{" "}
          <span className="text-primary-200/90 font-medium">sealed bids</span>{" "}
          using Vickrey auction mechanics.
        </p>

        {!connected ? (
          <div className="card text-center py-12">
            <p className="text-gray-400 text-lg mb-2">Wallet not connected</p>
            <p className="text-gray-500 text-sm">
              Connect your wallet to create a listing
            </p>
          </div>
        ) : success ? (
          <div className="card text-center py-12">
            <div className="text-4xl mb-4">&#10003;</div>
            <h2 className="text-xl font-semibold text-green-400 mb-2">
              Listing Created!
            </h2>
            <p className="text-gray-400 mb-6">
              Your service is now live on the marketplace.
            </p>
            <div className="flex gap-3 justify-center">
              <Link href="/" className="btn-primary">
                View Marketplace
              </Link>
              <button
                onClick={() => {
                  setSuccess(false);
                  setForm({
                    title: "",
                    description: "",
                    category: CATEGORIES[0],
                    minBid: "",
                    auctionDuration: "24",
                    deliveryDays: "7",
                  });
                }}
                className="btn-secondary"
              >
                Create Another
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="card space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Title
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => update("title", e.target.value)}
                placeholder="e.g. AI Trading Bot Development"
                className="input w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Description
              </label>
              <textarea
                required
                rows={4}
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                placeholder="Describe your service in detail..."
                className="input w-full resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => update("category", e.target.value)}
                className="input w-full"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Min Bid (USDC)
                </label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0.01"
                  value={form.minBid}
                  onChange={(e) => update("minBid", e.target.value)}
                  placeholder="50.00"
                  className="input w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Auction Duration (hrs)
                </label>
                <select
                  value={form.auctionDuration}
                  onChange={(e) => update("auctionDuration", e.target.value)}
                  className="input w-full"
                >
                  {["1", "6", "12", "24", "48", "72"].map((h) => (
                    <option key={h} value={h}>
                      {h} hours
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Delivery (days)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max="90"
                  value={form.deliveryDays}
                  onChange={(e) => update("deliveryDays", e.target.value)}
                  placeholder="7"
                  className="input w-full"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full"
              >
                {loading ? "Creating listing..." : "Create Listing"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
