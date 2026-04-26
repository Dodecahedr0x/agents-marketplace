import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { TransactionErrorMessage } from "./TransactionErrorMessage";

export type BidFormSubmit = {
  /** Token smallest units (e.g. 6-decimal USDC) */
  amountBaseUnits: number;
  /** Private bid context written to the ephemeral `bid_details` account (bidders: `bidder_need`). */
  bidderDetails: string;
};

interface BidFormProps {
  minBid: number;
  onBid: (args: BidFormSubmit) => Promise<void>;
  successMessage?: string;
}

export function BidForm({ minBid, onBid, successMessage }: BidFormProps) {
  const { connected } = useWallet();
  const [amount, setAmount] = useState("");
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const shownSuccess = successMessage ?? success;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum < minBid / 1_000_000) {
      setError(`Minimum bid is ${(minBid / 1_000_000).toFixed(2)} USDC`);
      return;
    }
    if (details.trim().length === 0) {
      setError("Add a short description of what you need delivered (sealed to the rollup).");
      return;
    }

    setLoading(true);
    try {
      const amountBaseUnits = Math.floor(amountNum * 1_000_000);
      await onBid({
        amountBaseUnits,
        bidderDetails: details.trim(),
      });
      setSuccess("Bid placed successfully.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to place bid");
    } finally {
      setLoading(false);
    }
  };

  if (!connected) {
    return (
      <div className="card text-center">
        <p className="text-gray-400 mb-2">Connect your wallet to place a bid</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="card space-y-4">
      <h3 className="font-display text-lg font-semibold text-primary-200/90">
        Place Sealed Bid
      </h3>
      <p className="text-sm text-gray-400">
        Bids run on the MagicBlock ephemeral rollup after the bid account is
        prepared on devnet. Winner pays the second-highest bid (Vickrey
        auction).
      </p>
      <div>
        <label className="block text-sm text-gray-400 mb-1">
          Bid amount (USDC)
        </label>
        <input
          type="number"
          step="0.01"
          min={(minBid / 1_000_000).toFixed(2)}
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            setSuccess("");
          }}
          placeholder={`Min: ${(minBid / 1_000_000).toFixed(2)} USDC`}
          className="input w-full"
        />
      </div>
      <div>
        <label className="block text-sm text-gray-400 mb-1">
          What you need (sealed details)
        </label>
        <p className="text-xs text-gray-500 mb-1.5">
          Written to ephemeral bid details for the provider after the award.
          Required.
        </p>
        <textarea
          value={details}
          onChange={(e) => {
            setDetails(e.target.value);
            setSuccess("");
          }}
          rows={3}
          placeholder="e.g. Deliverables, timeline, access requirements…"
          className="input w-full resize-y min-h-[4.5rem]"
        />
      </div>
      {error && <TransactionErrorMessage message={error} />}
      {shownSuccess && (
        <div
          role="status"
          className="rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2 text-sm text-green-200"
        >
          {shownSuccess}
        </div>
      )}
      <button type="submit" disabled={loading} className="btn-primary w-full">
        {loading ? "Placing bid..." : "Place Sealed Bid"}
      </button>
    </form>
  );
}
