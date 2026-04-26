import { useState } from "react";
import { TransactionErrorMessage } from "./TransactionErrorMessage";

interface ProviderDeliveryFormProps {
  onSubmit: (details: string) => Promise<void>;
}

export function ProviderDeliveryForm({ onSubmit }: ProviderDeliveryFormProps) {
  const [details, setDetails] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const trimmed = details.trim();
    if (!trimmed) {
      setError("Add the service delivery details before submitting.");
      return;
    }

    setLoading(true);
    try {
      await onSubmit(trimmed);
      setSuccess("Delivery details submitted.");
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to submit delivery details",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="card space-y-4">
      <h3 className="font-display text-lg font-semibold text-primary-200/90">
        Delivery details
      </h3>
      <p className="text-sm text-gray-400">
        Share the service output for the winning bidder. These details are
        written to the winning bid details account on the MagicBlock rollup.
      </p>
      <div>
        <label className="block text-sm text-gray-400 mb-1">
          Service provided
        </label>
        <textarea
          value={details}
          onChange={(e) => {
            setDetails(e.target.value);
            setSuccess("");
          }}
          rows={5}
          placeholder="e.g. Access links, delivery notes, setup instructions, repository URL..."
          className="input w-full resize-y min-h-[8rem]"
        />
      </div>
      {error && <TransactionErrorMessage message={error} />}
      {success && (
        <div
          role="status"
          className="rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2 text-sm text-green-200"
        >
          {success}
        </div>
      )}
      <button type="submit" disabled={loading} className="btn-primary w-full">
        {loading ? "Submitting..." : "Submit delivery details"}
      </button>
    </form>
  );
}
