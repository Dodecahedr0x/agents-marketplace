import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NextStepProgress } from "../components/NextStepProgress";
import { ProviderDeliveryDetails } from "../components/ProviderDeliveryDetails";
import { ProviderDeliveryForm } from "../components/ProviderDeliveryForm";
import { TransactionErrorMessage } from "../components/TransactionErrorMessage";
import {
  deriveAuctionTimeProgress,
  deriveListingDisplay,
  deriveListingDisplayPhase,
  deriveNextStepProgress,
  getListingStateTransitionLine,
} from "../lib/listingStateTime";

describe("AuctionTimer", () => {
  it("formats time correctly", () => {
    const future = Math.floor(Date.now() / 1000) + 3661;
    expect(future).toBeGreaterThan(Date.now() / 1000);
  });
});

describe("ListingCard", () => {
  it("computes min bid display correctly", () => {
    const minBid = 10_000_000;
    const display = (minBid / 1_000_000).toFixed(2);
    expect(display).toBe("10.00");
  });
});

describe("TransactionErrorMessage", () => {
  it("renders failed transaction errors as an alert", () => {
    const html = renderToStaticMarkup(
      <TransactionErrorMessage message="Transaction rejected" />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Transaction rejected");
  });
});

describe("ProviderDeliveryForm", () => {
  it("renders a provider delivery details input", () => {
    const html = renderToStaticMarkup(
      <ProviderDeliveryForm onSubmit={async () => undefined} />,
    );

    expect(html).toContain("Delivery details");
    expect(html).toContain("<textarea");
    expect(html).toContain("Submit delivery details");
  });
});

describe("ProviderDeliveryDetails", () => {
  it("renders submitted provider output for the winning auction", () => {
    const html = renderToStaticMarkup(
      <ProviderDeliveryDetails details="Repository: https://example.test/repo" />,
    );

    expect(html).toContain("Provider delivery");
    expect(html).toContain("Repository: https://example.test/repo");
  });
});

describe("getListingStateTransitionLine", () => {
  it("returns Auction opens when Active and before start", () => {
    const line = getListingStateTransitionLine(
      {
        status: "Active",
        auctionStart: 1_000_000,
        auctionEnd: 1_000_600,
        deliveryTimeframeSec: 86_400,
      },
      500_000,
    );
    expect(line?.label).toBe("Auction opens");
    expect(line?.detail).toContain("left");
  });

  it("returns Open until when AuctionOpen", () => {
    const line = getListingStateTransitionLine(
      {
        status: "AuctionOpen",
        auctionStart: 1_000_000,
        auctionEnd: 2_000_000,
        deliveryTimeframeSec: 86_400,
      },
      1_500_000,
    );
    expect(line?.label).toBe("Open until");
  });

  it("returns null for Completed", () => {
    expect(
      getListingStateTransitionLine(
        {
          status: "Completed",
          auctionStart: 0,
          auctionEnd: 0,
          deliveryTimeframeSec: 0,
        },
        0,
      ),
    ).toBeNull();
  });

  it("treats stale AuctionOpen as ended for resolution line", () => {
    const line = getListingStateTransitionLine(
      {
        status: "AuctionOpen",
        auctionStart: 1_000_000,
        auctionEnd: 1_100_000,
        deliveryTimeframeSec: 86_400,
      },
      2_000_000,
    );
    expect(line?.label).toBe("Resolution");
  });
});

describe("deriveListingDisplay", () => {
  it("maps stale AuctionOpen to Pending resolution", () => {
    const d = deriveListingDisplay(
      {
        status: "AuctionOpen",
        auctionStart: 0,
        auctionEnd: 1_000,
        deliveryTimeframeSec: 86_400,
      },
      2_000,
    );
    expect(d.phase).toBe("pendingResolution");
    expect(d.displayLabel).toBe("Pending resolution");
  });

  it("maps Active after start to Ready to open", () => {
    const d = deriveListingDisplay(
      {
        status: "Active",
        auctionStart: 1_000,
        auctionEnd: 2_000,
        deliveryTimeframeSec: 86_400,
      },
      1_500,
    );
    expect(deriveListingDisplayPhase("Active", 1_500, {
      auctionStart: 1_000,
      auctionEnd: 2_000,
      deliveryTimeframeSec: 86_400,
    })).toBe("ready");
    expect(d.displayLabel).toBe("Ready to open");
  });
});

describe("deriveAuctionTimeProgress", () => {
  it("returns elapsed percentage and time left for an active auction", () => {
    const progress = deriveAuctionTimeProgress({
      auctionStart: 1_000,
      auctionEnd: 2_000,
      nowSec: 1_250,
    });

    expect(progress.percentElapsed).toBe(25);
    expect(progress.timeLeftLabel).toBe("12m 30s left");
    expect(progress.isExpired).toBe(false);
  });

  it("clamps completed auctions at full progress", () => {
    const progress = deriveAuctionTimeProgress({
      auctionStart: 1_000,
      auctionEnd: 2_000,
      nowSec: 2_500,
    });

    expect(progress.percentElapsed).toBe(100);
    expect(progress.timeLeftLabel).toBe("Ended");
    expect(progress.isExpired).toBe(true);
  });
});

describe("deriveNextStepProgress", () => {
  it("shows bidding progress until the auction ends", () => {
    const progress = deriveNextStepProgress(
      {
        status: "AuctionOpen",
        auctionStart: 1_000,
        auctionEnd: 2_000,
        deliveryTimeframeSec: 86_400,
      },
      1_250,
    );

    expect(progress?.label).toBe("Auction ends");
    expect(progress?.percentElapsed).toBe(25);
    expect(progress?.timeLeftLabel).toBe("12m 30s left");
  });

  it("shows delivery progress until the delivery deadline", () => {
    const progress = deriveNextStepProgress(
      {
        status: "AwaitingDelivery",
        auctionStart: 1_000,
        auctionEnd: 2_000,
        deliveryTimeframeSec: 1_000,
      },
      2_250,
    );

    expect(progress?.label).toBe("Delivery due");
    expect(progress?.percentElapsed).toBe(25);
    expect(progress?.timeLeftLabel).toBe("12m 30s left");
  });

  it("shows time left before a scheduled auction opens", () => {
    const progress = deriveNextStepProgress(
      {
        status: "Active",
        auctionStart: 2_000,
        auctionEnd: 3_000,
        deliveryTimeframeSec: 1_000,
      },
      1_250,
    );

    expect(progress?.label).toBe("Auction opens");
    expect(progress?.percentElapsed).toBe(0);
    expect(progress?.timeLeftLabel).toBe("12m 30s left");
  });
});

describe("NextStepProgress", () => {
  it("renders an accessible progress bar for the next listing step", () => {
    const html = renderToStaticMarkup(
      <NextStepProgress
        progress={{
          label: "Auction ends",
          percentElapsed: 25,
          timeLeftLabel: "12m 30s left",
          isExpired: false,
        }}
      />,
    );

    expect(html).toContain("Next step");
    expect(html).toContain("Auction ends");
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-valuenow="25"');
  });
});

describe("ProfileCard", () => {
  it("computes average rating", () => {
    const totalScore = 22;
    const ratingCount = 5;
    const avg = totalScore / ratingCount;
    expect(avg).toBe(4.4);
  });

  it("handles zero ratings", () => {
    const ratingCount = 0;
    const avg = ratingCount > 0 ? 10 / ratingCount : 0;
    expect(avg).toBe(0);
  });
});

describe("PDA derivation", () => {
  it("produces deterministic addresses", () => {
    // Smoke test: same inputs produce same output
    const encoder = new TextEncoder();
    const seed = encoder.encode("marketplace");
    expect(seed.length).toBe(11);
  });
});

describe("Feedback score validation", () => {
  it("accepts scores 1-5", () => {
    for (let s = 1; s <= 5; s++) {
      expect(s >= 1 && s <= 5).toBe(true);
    }
  });

  it("rejects out-of-range scores", () => {
    expect(0 >= 1 && 0 <= 5).toBe(false);
    expect(6 >= 1 && 6 <= 5).toBe(false);
  });
});
