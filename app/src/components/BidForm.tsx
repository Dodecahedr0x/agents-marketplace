import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";

interface BidFormProps {
  minBid: number;
  onBid: (amount: number) => Promise<void>;
}

export function BidForm({ minBid, onBid }: BidFormProps) {
  const { connected } = useWallet();
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum < minBid / 1_000_000) {
      setError(`Minimum bid is ${(minBid / 1_000_000).toFixed(2)} USDC`);
      return;
    }

    setLoading(true);
    try {
      await onBid(amountNum * 1_000_000);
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
        Your bid is hidden via Private Ephemeral Rollups until the auction ends.
        Winner pays the second-highest bid (Vickrey auction).
      </p>
      <div>
        <label className="block text-sm text-gray-400 mb-1">
          Bid Amount (USDC)
        </label>
        <input
          type="number"
          step="0.01"
          min={(minBid / 1_000_000).toFixed(2)}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={`Min: ${(minBid / 1_000_000).toFixed(2)} USDC`}
          className="input w-full"
        />
      </div>
      {error && <p className="text-red-400 text-sm">{error}</p>}
      <button type="submit" disabled={loading} className="btn-primary w-full">
        {loading ? "Placing bid..." : "Place Sealed Bid"}
      </button>
    </form>
  );
}
