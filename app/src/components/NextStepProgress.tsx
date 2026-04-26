import type { NextStepProgress as NextStepProgressModel } from "~/lib/listingStateTime";

interface NextStepProgressProps {
  progress: NextStepProgressModel;
}

export function NextStepProgress({ progress }: NextStepProgressProps) {
  const roundedPercent = Math.round(progress.percentElapsed);

  return (
    <div
      className="card space-y-3"
      aria-label={`${progress.label}: ${progress.timeLeftLabel}`}
    >
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-medium text-gray-300">Next step</span>
        <span className="font-mono text-xs tabular-nums text-primary-200">
          {progress.timeLeftLabel}
        </span>
      </div>
      <div className="flex items-center justify-between gap-3 text-xs text-gray-500">
        <span>{progress.label}</span>
        <span>{roundedPercent}% elapsed</span>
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
            progress.isExpired ? "bg-gray-600" : "bg-primary-500"
          }`}
          style={{ width: `${progress.percentElapsed}%` }}
        />
      </div>
    </div>
  );
}
