export type ListingStateTimeInput = {
  /** On-chain `listingState.status` (Anchor enum string). */
  status: string;
  auctionStart: number;
  auctionEnd: number;
  deliveryTimeframeSec: number;
};

/** On-chain `ListingStatus` values shown by default on the browse page. */
const ONGOING_CHAIN_STATUSES = new Set([
  "Active",
  "AuctionOpen",
  "AwaitingDelivery",
]);

export function isOngoingChainListingStatus(status: string): boolean {
  return ONGOING_CHAIN_STATUSES.has(status);
}

export type ListingDisplayPhase =
  | "scheduled"
  | "ready"
  | "bidding"
  | "pendingResolution"
  | "resolving"
  | "inDelivery"
  | "deliveryOverdue"
  | "completed"
  | "cancelled"
  | "unknown";

const DISPLAY_LABEL: Record<ListingDisplayPhase, string> = {
  scheduled: "Scheduled",
  ready: "Ready to open",
  bidding: "Bidding open",
  pendingResolution: "Pending resolution",
  resolving: "Resolving",
  inDelivery: "Awaiting delivery",
  deliveryOverdue: "Delivery overdue",
  completed: "Completed",
  cancelled: "Cancelled",
  unknown: "Unknown",
};

const BADGE_CLASS: Record<ListingDisplayPhase, string> = {
  scheduled: "badge-status-active",
  ready: "badge-status-active",
  bidding: "badge-status-auction",
  pendingResolution: "badge-status-resolving",
  resolving: "badge-status-resolving",
  inDelivery: "badge-status-awaiting",
  deliveryOverdue: "badge-status-awaiting",
  completed: "badge-status-completed",
  cancelled: "badge-status-cancelled",
  unknown: "bg-gray-800/50 text-gray-400 border-gray-700",
};

/**
 * Maps on-chain status + wall clock to a user-facing phase. Auction-related
 * labels (bidding, pending resolution) follow `now`, not a stale `AuctionOpen` account.
 */
export function deriveListingDisplayPhase(
  accountStatus: string,
  nowSec: number,
  t: { auctionStart: number; auctionEnd: number; deliveryTimeframeSec: number },
): ListingDisplayPhase {
  if (accountStatus === "Completed") return "completed";
  if (accountStatus === "Cancelled") return "cancelled";

  if (accountStatus === "AwaitingDelivery") {
    const deadline = t.auctionEnd + t.deliveryTimeframeSec;
    return nowSec <= deadline ? "inDelivery" : "deliveryOverdue";
  }

  if (accountStatus === "AuctionResolving") {
    return "resolving";
  }

  if (accountStatus === "Active") {
    return nowSec < t.auctionStart ? "scheduled" : "ready";
  }

  if (accountStatus === "AuctionOpen") {
    return nowSec < t.auctionEnd ? "bidding" : "pendingResolution";
  }

  return "unknown";
}

export function listingPhaseDisplayLabel(phase: ListingDisplayPhase): string {
  return DISPLAY_LABEL[phase];
}

export function listingPhaseBadgeClass(phase: ListingDisplayPhase): string {
  return BADGE_CLASS[phase];
}

export function deriveListingDisplay(
  input: ListingStateTimeInput,
  nowSec: number,
): {
  phase: ListingDisplayPhase;
  displayLabel: string;
  badgeClass: string;
} {
  const phase = deriveListingDisplayPhase(
    input.status,
    nowSec,
    {
      auctionStart: input.auctionStart,
      auctionEnd: input.auctionEnd,
      deliveryTimeframeSec: input.deliveryTimeframeSec,
    },
  );
  const displayLabel =
    phase === "unknown" ? (input.status || "Unknown") : listingPhaseDisplayLabel(phase);
  return {
    phase,
    displayLabel,
    badgeClass: listingPhaseBadgeClass(phase),
  };
}

export function formatListingTimestamp(tsSeconds: number): string {
  return new Date(tsSeconds * 1000).toLocaleString(undefined, {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function formatCountdownShort(secondsLeft: number): string {
  if (secondsLeft <= 0) return "";
  const d = Math.floor(secondsLeft / 86_400);
  const h = Math.floor((secondsLeft % 86_400) / 3600);
  const m = Math.floor((secondsLeft % 3600) / 60);
  const s = secondsLeft % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export type ListingStateTransitionLine = {
  label: string;
  detail: string;
};

export type AuctionTimeProgress = {
  percentElapsed: number;
  timeLeftLabel: string;
  isExpired: boolean;
};

export type NextStepProgress = AuctionTimeProgress & {
  label: string;
};

function clampPercentage(value: number): number {
  return Math.min(100, Math.max(0, value));
}

export function deriveAuctionTimeProgress({
  auctionStart,
  auctionEnd,
  nowSec,
}: {
  auctionStart: number;
  auctionEnd: number;
  nowSec: number;
}): AuctionTimeProgress {
  const duration = auctionEnd - auctionStart;
  const secondsLeft = Math.max(0, Math.floor(auctionEnd - nowSec));
  const isExpired = secondsLeft <= 0;
  const percentElapsed =
    duration > 0 ? clampPercentage(((nowSec - auctionStart) / duration) * 100) : isExpired ? 100 : 0;

  return {
    percentElapsed,
    timeLeftLabel: isExpired ? "Ended" : `${formatCountdownShort(secondsLeft)} left`,
    isExpired,
  };
}

export function deriveNextStepProgress(
  input: ListingStateTimeInput,
  nowSec: number,
): NextStepProgress | null {
  const phase = deriveListingDisplayPhase(input.status, nowSec, {
    auctionStart: input.auctionStart,
    auctionEnd: input.auctionEnd,
    deliveryTimeframeSec: input.deliveryTimeframeSec,
  });

  if (phase === "scheduled") {
    return {
      ...deriveAuctionTimeProgress({
        auctionStart: nowSec,
        auctionEnd: input.auctionStart,
        nowSec,
      }),
      label: "Auction opens",
    };
  }

  if (phase === "bidding") {
    return {
      ...deriveAuctionTimeProgress({
        auctionStart: input.auctionStart,
        auctionEnd: input.auctionEnd,
        nowSec,
      }),
      label: "Auction ends",
    };
  }

  if (phase === "inDelivery") {
    const deadline = input.auctionEnd + input.deliveryTimeframeSec;
    return {
      ...deriveAuctionTimeProgress({
        auctionStart: input.auctionEnd,
        auctionEnd: deadline,
        nowSec,
      }),
      label: "Delivery due",
    };
  }

  return null;
}

/**
 * Explanations for the next on-chain or operational milestone, using time-derived
 * `ListingDisplayPhase` (see `deriveListingDisplayPhase`), not raw account status.
 */
export function getListingStateTransitionLine(
  input: ListingStateTimeInput,
  nowSec: number,
): ListingStateTransitionLine | null {
  const phase = deriveListingDisplayPhase(
    input.status,
    nowSec,
    {
      auctionStart: input.auctionStart,
      auctionEnd: input.auctionEnd,
      deliveryTimeframeSec: input.deliveryTimeframeSec,
    },
  );
  const { auctionStart, auctionEnd, deliveryTimeframeSec } = input;
  const abs = (t: number) => formatListingTimestamp(t);
  const withCountdown = (target: number) => {
    const left = Math.floor(target - nowSec);
    if (left <= 0) return abs(target);
    return `${abs(target)} · ${formatCountdownShort(left)} left`;
  };

  if (phase === "completed" || phase === "cancelled" || phase === "unknown") {
    return null;
  }

  if (phase === "scheduled") {
    return { label: "Auction opens", detail: withCountdown(auctionStart) };
  }

  if (phase === "ready") {
    return {
      label: "Auction can start",
      detail: `eligible since ${abs(auctionStart)}`,
    };
  }

  if (phase === "bidding") {
    return { label: "Open until", detail: withCountdown(auctionEnd) };
  }

  if (phase === "pendingResolution" || phase === "resolving") {
    return {
      label: "Resolution",
      detail: `auction ended ${abs(auctionEnd)}`,
    };
  }

  if (phase === "inDelivery") {
    const deadline = auctionEnd + deliveryTimeframeSec;
    return { label: "Delivery by", detail: withCountdown(deadline) };
  }

  if (phase === "deliveryOverdue") {
    const deadline = auctionEnd + deliveryTimeframeSec;
    return {
      label: "Delivery was due",
      detail: abs(deadline),
    };
  }

  return null;
}
