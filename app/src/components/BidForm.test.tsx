import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { BidForm } from "./BidForm";

vi.mock("@solana/wallet-adapter-react", () => ({
  useWallet: () => ({ connected: true }),
}));

describe("BidForm", () => {
  it("renders a success status after a bid is placed", () => {
    const html = renderToStaticMarkup(
      <BidForm
        minBid={1_000_000}
        onBid={async () => undefined}
        successMessage="Bid placed successfully."
      />,
    );

    expect(html).toContain('role="status"');
    expect(html).toContain("Bid placed successfully.");
  });
});
