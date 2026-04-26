"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useAnchorWallet,
  useConnection,
  useWallet,
} from "@solana/wallet-adapter-react";
import { Navbar } from "~/components/Navbar";
import { createServiceListing, getProgram } from "~/lib/marketplaceActions";

const CATEGORIES = [
  "AI Agent",
  "Smart Contract",
  "Data Analysis",
  "Security Audit",
  "Design",
  "DevOps",
] as const;

/** Sentinel for dropdown; on-chain category is `customCategory` when this is selected. */
const CATEGORY_OTHER = "Other";

/** Max length enforced by the marketplace program (`categoryTooLong`). */
const MAX_CATEGORY_LEN = 32;

/** 1 minute … 5 days; same for auction and delivery */
const MIN_DURATION_SEC = 60;
const MAX_DURATION_SEC = 5 * 24 * 60 * 60;

/** Slider steps use exponential spacing in time (finer near 1 min, coarser toward 5 days). */
const DURATION_SLIDER_STEPS = 201;

function durationSecFromSliderIndex(index: number): number {
  const clamped = Math.min(
    DURATION_SLIDER_STEPS - 1,
    Math.max(0, Math.round(index)),
  );
  const t =
    DURATION_SLIDER_STEPS <= 1 ? 0 : clamped / (DURATION_SLIDER_STEPS - 1);
  const raw =
    MIN_DURATION_SEC *
    (MAX_DURATION_SEC / MIN_DURATION_SEC) ** t;
  const rounded = Math.round(raw / 60) * 60;
  return Math.min(MAX_DURATION_SEC, Math.max(MIN_DURATION_SEC, rounded));
}

function sliderIndexFromDurationSec(sec: number): number {
  const ratio = MAX_DURATION_SEC / MIN_DURATION_SEC;
  const t = Math.log(sec / MIN_DURATION_SEC) / Math.log(ratio);
  const idx = Math.round(t * (DURATION_SLIDER_STEPS - 1));
  return Math.min(DURATION_SLIDER_STEPS - 1, Math.max(0, idx));
}

function formatDurationSec(totalSec: number): string {
  const d = Math.floor(totalSec / 86_400);
  const h = Math.floor((totalSec % 86_400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  if (d > 0) {
    if (h > 0) return `${d}d ${h}h`;
    if (m > 0) return `${d}d ${m}m`;
    return `${d}d`;
  }
  if (h > 0) {
    if (m > 0) return `${h}h ${m}m`;
    return `${h}h`;
  }
  return `${m}m`;
}

export default function CreateListingPage() {
  const { connection } = useConnection();
  const { connected, publicKey } = useWallet();
  const wallet = useAnchorWallet();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    minBid: "",
  });
  const [categoryChoice, setCategoryChoice] = useState<string>(CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState("");
  const [auctionDurationIndex, setAuctionDurationIndex] = useState(() =>
    sliderIndexFromDurationSec(24 * 60 * 60),
  );
  const [deliveryDurationIndex, setDeliveryDurationIndex] = useState(() =>
    sliderIndexFromDurationSec(3 * 24 * 60 * 60),
  );

  const auctionDurationSec = durationSecFromSliderIndex(auctionDurationIndex);
  const deliveryTimeframeSec = durationSecFromSliderIndex(deliveryDurationIndex);

  const update = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicKey || !wallet) return;

    const min = parseFloat(form.minBid);
    if (isNaN(min) || min <= 0) {
      setSubmitError("Enter a valid minimum bid in USDC.");
      return;
    }
    if (
      auctionDurationSec < MIN_DURATION_SEC ||
      auctionDurationSec > MAX_DURATION_SEC
    ) {
      setSubmitError("Choose a valid auction length (1 min – 5 days).");
      return;
    }
    if (
      deliveryTimeframeSec < MIN_DURATION_SEC ||
      deliveryTimeframeSec > MAX_DURATION_SEC
    ) {
      setSubmitError("Choose a valid delivery time (1 min – 5 days).");
      return;
    }

    const category =
      categoryChoice === CATEGORY_OTHER
        ? customCategory.trim()
        : categoryChoice;
    if (categoryChoice === CATEGORY_OTHER) {
      if (!category) {
        setSubmitError("Enter a category name.");
        return;
      }
      if (category.length > MAX_CATEGORY_LEN) {
        setSubmitError(
          `Category must be at most ${MAX_CATEGORY_LEN} characters.`,
        );
        return;
      }
    }

    setLoading(true);
    setSubmitError(null);
    try {
      const program = getProgram(connection, wallet);
      await createServiceListing(program, publicKey, {
        title: form.title,
        description: form.description,
        category,
        minBidRaw: Math.round(min * 1_000_000),
        auctionDurationSec,
        deliveryTimeframeSec,
      });
      setSuccess(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to create listing",
      );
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
              Your service is now live in Actions Auction.
            </p>
            <div className="flex gap-3 justify-center">
              <Link href="/" className="btn-primary">
                View Actions Auction
              </Link>
              <button
                onClick={() => {
                  setSuccess(false);
                  setSubmitError(null);
                  setForm({
                    title: "",
                    description: "",
                    minBid: "",
                  });
                  setCategoryChoice(CATEGORIES[0]);
                  setCustomCategory("");
                  setAuctionDurationIndex(
                    sliderIndexFromDurationSec(24 * 60 * 60),
                  );
                  setDeliveryDurationIndex(
                    sliderIndexFromDurationSec(3 * 24 * 60 * 60),
                  );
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
                value={categoryChoice}
                onChange={(e) => {
                  const v = e.target.value;
                  setCategoryChoice(v);
                  if (v !== CATEGORY_OTHER) setCustomCategory("");
                }}
                className="input w-full"
                aria-describedby={
                  categoryChoice === CATEGORY_OTHER
                    ? "category-custom-hint"
                    : undefined
                }
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value={CATEGORY_OTHER}>{CATEGORY_OTHER}</option>
              </select>
              {categoryChoice === CATEGORY_OTHER ? (
                <div className="mt-2 space-y-1">
                  <input
                    type="text"
                    id="category-custom"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="Type your category…"
                    maxLength={MAX_CATEGORY_LEN}
                    className="input w-full"
                    aria-label="Custom category"
                  />
                  <p
                    id="category-custom-hint"
                    className="text-xs text-gray-500"
                  >
                    Up to {MAX_CATEGORY_LEN} characters (on-chain limit).
                  </p>
                </div>
              ) : null}
            </div>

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
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
                <span className="text-sm font-medium text-gray-300">
                  Auction length
                </span>
                <span className="text-sm font-mono text-primary-200 tabular-nums">
                  {formatDurationSec(auctionDurationSec)}
                </span>
              </div>
              <p className="text-xs text-gray-500 mb-2">
                Bidding window — 1 minute to 5 days. The slider spreads steps
                across the range (more resolution for shorter auctions).
              </p>
              <input
                type="range"
                min={0}
                max={DURATION_SLIDER_STEPS - 1}
                step={1}
                value={auctionDurationIndex}
                onChange={(e) =>
                  setAuctionDurationIndex(Number(e.target.value))
                }
                className="input-range w-full"
                aria-label="Auction length"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
                <span className="text-sm font-medium text-gray-300">
                  Delivery time
                </span>
                <span className="text-sm font-mono text-primary-200 tabular-nums">
                  {formatDurationSec(deliveryTimeframeSec)}
                </span>
              </div>
              <p className="text-xs text-gray-500 mb-2">
                How long to deliver the work after the auction — same range and
                slider spacing as auction length.
              </p>
              <input
                type="range"
                min={0}
                max={DURATION_SLIDER_STEPS - 1}
                step={1}
                value={deliveryDurationIndex}
                onChange={(e) =>
                  setDeliveryDurationIndex(Number(e.target.value))
                }
                className="input-range w-full"
                aria-label="Delivery time"
              />
            </div>

            <div className="pt-2">
              {submitError ? (
                <p className="text-red-400 text-sm mb-3">{submitError}</p>
              ) : null}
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
