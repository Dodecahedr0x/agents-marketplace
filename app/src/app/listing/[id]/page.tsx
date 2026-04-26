"use client";

import type { Wallet } from "@coral-xyz/anchor/dist/cjs/provider";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  useAnchorWallet,
  useConnection,
  useWallet,
} from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Navbar } from "~/components/Navbar";
import { BidForm, type BidFormSubmit } from "~/components/BidForm";
import { FeedbackForm } from "~/components/FeedbackForm";
import { ListingStateActions } from "~/components/ListingStateActions";
import { NextStepProgress } from "~/components/NextStepProgress";
import { ProviderDeliveryDetails } from "~/components/ProviderDeliveryDetails";
import { ProviderDeliveryForm } from "~/components/ProviderDeliveryForm";
import {
  fetchListing,
  fetchSealedBidByAddress,
  formatDeliveryTimeframeSeconds,
  type MarketplaceListingDetail,
} from "~/lib/fetchListings";
import {
  getProgram,
  submitListingFeedback,
  submitProviderDeliveryDetails,
} from "~/lib/marketplaceActions";
import { getListingPda, getProviderPda } from "~/lib/program";
import { providerProfilePath } from "~/lib/profileRoutes";
import { executeSealedBidOnEphemeral } from "~/lib/sealedBidFlow";
import { deriveListingDisplay, deriveNextStepProgress } from "~/lib/listingStateTime";
import { incrementListingBidCount } from "~/lib/listingOptimisticUpdates";

export default function ListingDetailPage() {
  const params = useParams();
  const idParam = String(params.id ?? "");
  const listingId = Number.parseInt(idParam, 10);
  const idValid = Number.isFinite(listingId) && listingId >= 0;

  const { connection } = useConnection();
  const { connected, publicKey } = useWallet();
  const wallet = useAnchorWallet();

  const [listing, setListing] = useState<MarketplaceListingDetail | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ok" | "error" | "notFound">(
    "loading",
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refetchId, setRefetchId] = useState(0);

  const refetchListing = useCallback(() => {
    setRefetchId((n) => n + 1);
  }, []);

  const [nowSec, setNowSec] = useState<number | null>(null);
  const [isWinningBidder, setIsWinningBidder] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!idValid) {
        setLoadState("notFound");
        setListing(null);
        return;
      }
      setLoadState("loading");
      setLoadError(null);
      try {
        const data = await fetchListing(connection, listingId);
        if (cancelled) return;
        if (!data) {
          setListing(null);
          setLoadState("notFound");
          return;
        }
        setListing(data);
        setLoadState("ok");
      } catch (e) {
        if (cancelled) return;
        setListing(null);
        setLoadState("error");
        setLoadError(
          e instanceof Error ? e.message : "Failed to load listing",
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [connection, listingId, idValid, refetchId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!listing?.winningBid || !publicKey) {
        setIsWinningBidder(false);
        return;
      }
      const acc = await fetchSealedBidByAddress(
        connection,
        new PublicKey(listing.winningBid),
      );
      if (cancelled) return;
      setIsWinningBidder(
        !!acc && acc.bidder.toBase58() === publicKey.toBase58(),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [connection, listing?.winningBid, publicKey]);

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

  const handleBid = async ({
    amountBaseUnits,
    bidderDetails,
  }: BidFormSubmit) => {
    if (!publicKey || !wallet) {
      throw new Error("Connect a wallet to place a bid");
    }
    if (!listing) {
      throw new Error("Listing not loaded");
    }
    const [listingPda] = getListingPda(listingId);
    const mint = new PublicKey(listing.mint);
    const provider = new PublicKey(listing.provider);

    await executeSealedBidOnEphemeral(
      connection,
      wallet as Wallet,
      {
        listingId,
        amountBaseUnits,
        bidderDetails,
        mint,
        provider,
      },
    );
    setListing((current) => incrementListingBidCount(current));
  };

  const handleFeedback = async (score: number) => {
    if (!publicKey || !wallet || !listing?.winningBid) {
      throw new Error("Cannot submit feedback");
    }
    const program = getProgram(connection, wallet);
    const [listingPda] = getListingPda(listingId);
    const [profilePda] = getProviderPda(new PublicKey(listing.provider));
    const provider = new PublicKey(listing.provider);
    await submitListingFeedback(program, {
      listingPda,
      listingId,
      provider,
      payer: publicKey,
      profilePda,
      bidPubkey: new PublicKey(listing.winningBid),
      bidder: publicKey,
      score,
    });
    await new Promise((r) => setTimeout(r, 400));
    refetchListing();
  };

  const handleDeliveryDetails = async (details: string) => {
    if (!publicKey || !wallet || !listing?.winningBid) {
      throw new Error("Cannot submit delivery details");
    }
    if (publicKey.toBase58() !== listing.provider) {
      throw new Error("Only the listing provider can submit delivery details");
    }
    const program = getProgram(connection, wallet);
    const [listingPda] = getListingPda(listingId);
    await submitProviderDeliveryDetails(program, {
      listingPda,
      bidPubkey: new PublicKey(listing.winningBid),
      provider: publicKey,
      details,
    });
    await new Promise((r) => setTimeout(r, 400));
    refetchListing();
  };

  const ui = useMemo(() => {
    if (!listing) return null;
    const t = nowSec ?? listing.auctionStart;
    return deriveListingDisplay(
      {
        status: listing.status,
        auctionStart: listing.auctionStart,
        auctionEnd: listing.auctionEnd,
        deliveryTimeframeSec: listing.deliveryTimeframeSec,
      },
      t,
    );
  }, [listing, nowSec]);

  const nextStepProgress = useMemo(() => {
    if (!listing) return null;
    const t = nowSec ?? listing.auctionStart;
    return deriveNextStepProgress(
      {
        status: listing.status,
        auctionStart: listing.auctionStart,
        auctionEnd: listing.auctionEnd,
        deliveryTimeframeSec: listing.deliveryTimeframeSec,
      },
      t,
    );
  }, [listing, nowSec]);

  if (loadState === "loading") {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center text-gray-500">
          Loading listing…
        </div>
      </div>
    );
  }

  if (loadState === "error") {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-4">
          <p className="text-gray-400">Couldn’t load this listing</p>
          {loadError ? (
            <p className="text-gray-600 text-sm font-mono break-all max-w-lg mx-auto">
              {loadError}
            </p>
          ) : null}
          <div className="flex gap-3 justify-center">
            <button
              type="button"
              onClick={() => {
                refetchListing();
              }}
              className="btn-secondary"
            >
              Retry
            </button>
            <Link href="/" className="btn-primary">
              Back to listings
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loadState === "notFound" || !listing) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-4">
          <h1 className="font-display text-xl font-bold text-gray-200">
            Listing not found
          </h1>
          <p className="text-gray-500 text-sm max-w-md mx-auto">
            {idValid
              ? "There is no on-chain listing for this id, or it is still syncing."
              : "Invalid listing id in the URL."}
          </p>
          <Link href="/" className="btn-primary inline-block">
            Back to listings
          </Link>
        </div>
      </div>
    );
  }

  const isAuctionOpen =
    listing.status === "AuctionOpen" &&
    (nowSec === null ? true : nowSec < listing.auctionEnd);

  const isCompleted = listing.status === "Completed";
  const canLeaveFeedback = isCompleted && isWinningBidder;
  const canSubmitDeliveryDetails =
    listing.status === "AwaitingDelivery" &&
    !!listing.winningBid &&
    !!publicKey &&
    publicKey.toBase58() === listing.provider;
  const isProvider = !!publicKey && publicKey.toBase58() === listing.provider;
  const canViewProviderDeliveryDetails =
    !!listing.providerDeliveryDetails && (isProvider || isWinningBidder);
  const showAuctionResult =
    listing.winningPrice > 0 || listing.secondHighestBid > 0;
  const deliveryLabel = formatDeliveryTimeframeSeconds(
    listing.deliveryTimeframeSec,
  );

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
                  className={`text-xs px-2.5 py-1 rounded-full border ${ui?.badgeClass ?? ""}`}
                >
                  {ui?.displayLabel ?? "—"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-4 mb-6 text-sm text-gray-400">
                <span className="bg-gray-800 px-2.5 py-1 rounded">
                  {listing.category}
                </span>
                <span>{listing.bidCount} bids</span>
                <span>Delivery: {deliveryLabel}</span>
              </div>

              <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">
                {listing.description}
              </p>

              <div className="mt-6 pt-6 border-t border-gray-800">
                <span className="text-sm text-gray-500">Provider</span>
                <Link
                  href={providerProfilePath(listing.provider)}
                  className="mt-1 block break-all font-mono text-sm text-primary-300 underline-offset-4 hover:text-primary-200 hover:underline focus:outline-none focus:ring-2 focus:ring-primary-500/60 rounded"
                >
                  {listing.provider}
                </Link>
              </div>
            </div>

            {nextStepProgress && <NextStepProgress progress={nextStepProgress} />}

            {canSubmitDeliveryDetails && (
              <ProviderDeliveryForm onSubmit={handleDeliveryDetails} />
            )}

            {canViewProviderDeliveryDetails && listing.providerDeliveryDetails && (
              <ProviderDeliveryDetails details={listing.providerDeliveryDetails} />
            )}

            {canLeaveFeedback && <FeedbackForm onSubmit={handleFeedback} />}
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
                <div className="flex justify-between gap-4">
                  <dt className="text-gray-400 shrink-0">Status</dt>
                  <dd className="text-gray-200 text-right">
                    {ui?.displayLabel ?? "—"}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-gray-400 shrink-0">Min bid</dt>
                  <dd className="text-gray-200 text-right">
                    {(listing.minBid / 1_000_000).toFixed(2)} USDC
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-gray-400 shrink-0">Category</dt>
                  <dd className="text-gray-200 text-right">{listing.category}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-gray-400 shrink-0">Delivery window</dt>
                  <dd className="text-gray-200 text-right">{deliveryLabel}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-gray-400 shrink-0">Total bids</dt>
                  <dd className="text-gray-200 text-right">{listing.bidCount}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-gray-400 shrink-0">Mint</dt>
                  <dd className="text-gray-200 text-right font-mono text-xs break-all max-w-[12rem] sm:max-w-[16rem]">
                    {listing.mint}
                  </dd>
                </div>
                {showAuctionResult && (
                  <>
                    <div className="flex justify-between gap-4 pt-2 border-t border-gray-800">
                      <dt className="text-gray-400 shrink-0">Winning price</dt>
                      <dd className="text-gray-200 text-right">
                        {(listing.winningPrice / 1_000_000).toFixed(2)} USDC
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-gray-400 shrink-0">Second price</dt>
                      <dd className="text-gray-200 text-right">
                        {(listing.secondHighestBid / 1_000_000).toFixed(2)} USDC
                      </dd>
                    </div>
                    {listing.winningBid && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-gray-400 shrink-0">Winning bid PDA</dt>
                        <dd className="text-gray-200 text-right font-mono text-xs break-all max-w-[12rem] sm:max-w-[16rem]">
                          {listing.winningBid}
                        </dd>
                      </div>
                    )}
                  </>
                )}
              </dl>
            </div>

            <div className="card">
              <h3 className="font-display text-lg font-semibold mb-2 text-gray-100">
                On-chain actions
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                Open the auction, resolve when bidding ends, cancel before it
                opens (provider only), or complete after the delivery window
                to release escrow to the provider.
              </p>
              <ListingStateActions
                listingId={listing.listingId}
                status={listing.status}
                provider={listing.provider}
                mint={listing.mint}
                auctionStart={listing.auctionStart}
                auctionEnd={listing.auctionEnd}
                deliveryTimeframeSec={listing.deliveryTimeframeSec}
                onSuccess={refetchListing}
                emptyHint
              />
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
