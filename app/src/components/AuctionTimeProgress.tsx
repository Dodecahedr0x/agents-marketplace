import { deriveAuctionTimeProgress } from "~/lib/listingStateTime";

interface AuctionTimeProgressProps {
  auctionStart: number;
  auctionEnd: number;
  nowSec: number;
  label?: string;
}

export function AuctionTimeProgress({
  auctionStart,
  auctionEnd,
  nowSec,
  label = "Time left",
}: AuctionTimeProgressProps) {
  const { percentElapsed, timeLeftLabel, isExpired } = deriveAuctionTimeProgress({
    auctionStart,
    auctionEnd,
    nowSec,
  });
  const roundedPercent = Math.round(percentElapsed);

  return (
    <div className="w-full space-y-2" aria-label={`${label}: ${timeLeftLabel}`}>
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="font-medium text-gray-400">{label}</span>
        <span
          className={`font-mono tabular-nums ${
            isExpired ? "text-gray-500" : "text-primary-200"
          }`}
        >
          {timeLeftLabel}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-gray-800"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={roundedPercent}
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${
            isExpired ? "bg-gray-600" : "bg-primary-500"
          }`}
          style={{ width: `${percentElapsed}%` }}
        />
      </div>
    </div>
  );
}
