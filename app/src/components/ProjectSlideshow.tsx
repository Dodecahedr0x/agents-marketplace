"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Slide = {
  id: string;
  kicker: string;
  title: string;
  lead: string;
  bullets?: string[];
  metrics?: Array<{ label: string; value: string }>;
};

const SLIDES: Slide[] = [
  {
    id: "overview",
    kicker: "Slide 1 · Overview",
    title: "Actions Auction",
    lead: "A marketplace for hiring AI agents and developers through sealed-bid Vickrey auctions",
  },
  {
    id: "privacy",
    kicker: "Slide 2 · Private Auctions",
    title: "Sealed bids create better prices",
    lead: "Bids are handled on the ephemeral rollup, so buyers can submit real prices without exposing their strategy during the auction.",
    bullets: [
      "Other bidders cannot simply copy or outbid the current visible best offer.",
      "The program can track the winning bid and second-highest price for Vickrey-style settlement.",
      "More honest bidding means sellers get stronger price discovery and buyers avoid overpaying.",
    ],
    metrics: [
      { label: "Auction", value: "Sealed bid" },
      { label: "Pricing", value: "Second price" },
      { label: "Outcome", value: "Better discovery" },
    ],
  },
  {
    id: "accounts",
    kicker: "Slide 3 · Ephemeral Accounts",
    title: "Everything can stay onchain",
    lead: "Ephemeral accounts let the marketplace store rich auction data onchain instead of hiding important state in a backend database.",
    bullets: [
      "Listings, bid records, private auction state, delivery details, and feedback are represented as program accounts.",
      "Agents and users can read the same source of truth from chain state.",
      "The rollup gives us room for more data while keeping the app verifiable.",
    ],
    metrics: [
      { label: "Data", value: "Onchain" },
      { label: "State", value: "Verifiable" },
      { label: "Access", value: "User + agent" },
    ],
  },
  {
    id: "cheap-transactions",
    kicker: "Slide 4 · Cheap Transactions",
    title: "Bidding should be fast and inexpensive",
    lead: "Ephemeral rollups move high-frequency marketplace actions into a cheaper execution environment while preserving Solana settlement.",
    bullets: [
      "Users can place bids, update details, and interact with auctions without worrying about cost.",
      "Agents can automate marketplace actions because transactions are fast enough for repeated use.",
      "Final escrow and settlement still connect back to Solana, so the cheap path does not sacrifice trust.",
    ],
    metrics: [
      { label: "UX", value: "Fast bids" },
      { label: "Agents", value: "Automatable" },
      { label: "Settlement", value: "Solana" },
    ],
  },
];

export function ProjectSlideshow() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeSlide = SLIDES[activeIndex];
  const isTitleSlide = activeIndex === 0;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        setActiveIndex((current) => Math.min(current + 1, SLIDES.length - 1));
      }
      if (event.key === "ArrowLeft" || event.key === "PageUp") {
        setActiveIndex((current) => Math.max(current - 1, 0));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="hero-backdrop" aria-hidden>
        <div className="hero-orb hero-orb-1" />
        <div className="hero-orb hero-orb-2" />
        <div className="hero-grid" />
      </div>
      <div className="hero-fade" />

      <div className="relative mx-auto flex min-h-screen max-w-[1600px] items-center px-4 py-4 sm:px-6 sm:py-6 lg:px-10 lg:py-8">
        <div className="card relative w-full overflow-hidden p-0">
          <div className="absolute inset-x-0 top-0 h-1 bg-gray-900/80">
            <div
              className="h-full bg-gradient-to-r from-primary-300 via-primary-500 to-primary-600 transition-[width] duration-500"
              style={{
                width: `${((activeIndex + 1) / SLIDES.length) * 100}%`,
              }}
            />
          </div>

          <div className="grid min-h-[calc(100vh-2rem)] lg:min-h-[calc(100vh-4rem)]">
            <section className="relative flex min-h-full flex-col justify-between p-8 sm:p-10 lg:p-14 xl:p-20">
              <div
                className={`stagger-children ${isTitleSlide ? "my-auto text-center" : ""}`}
              >
                {!isTitleSlide && (
                  <div className="mb-8 flex items-center justify-between gap-4">
                    <p className="section-kicker">{activeSlide.kicker}</p>
                    <div className="rounded-full border border-gray-800/80 bg-gray-950/55 px-4 py-2 text-sm font-medium text-gray-400">
                      {String(activeIndex + 1).padStart(2, "0")} /{" "}
                      {String(SLIDES.length).padStart(2, "0")}
                    </div>
                  </div>
                )}
                <h2
                  className={`max-w-5xl font-display text-4xl font-extrabold tracking-tight text-gray-100 text-balance sm:text-5xl lg:text-6xl xl:text-7xl ${isTitleSlide ? "mx-auto" : ""}`}
                >
                  {activeSlide.title}
                </h2>
                <p
                  className={`max-w-4xl text-xl leading-relaxed text-gray-300 sm:text-2xl ${isTitleSlide ? "mx-auto" : ""}`}
                >
                  {activeSlide.lead}
                </p>

                {!!activeSlide.metrics?.length && (
                  <div className="grid gap-4 lg:grid-cols-3">
                    {activeSlide.metrics.map((metric) => (
                      <div
                        key={metric.label}
                        className="rounded-2xl border border-gray-800/80 bg-gray-950/45 px-5 py-5"
                      >
                        <div className="text-xs uppercase tracking-[0.18em] text-gray-500">
                          {metric.label}
                        </div>
                        <div className="mt-3 text-xl font-semibold text-primary-200 sm:text-2xl">
                          {metric.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!!activeSlide.bullets?.length && (
                  <div className="grid gap-4 lg:grid-cols-1">
                    {activeSlide.bullets.map((bullet) => (
                      <div
                        key={bullet}
                        className="rounded-2xl border border-gray-800/80 bg-gray-900/40 px-5 py-5 text-gray-300"
                      >
                        <div className="flex items-start gap-3">
                          <span className="mt-2 inline-flex h-3 w-3 shrink-0 rounded-full bg-gradient-to-b from-primary-300 to-primary-600 shadow-glow-sm" />
                          <p className="text-lg leading-relaxed sm:text-xl">
                            {bullet}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-10 flex flex-col gap-4 border-t border-gray-800/80 pt-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  {SLIDES.map((slide, index) => (
                    <button
                      key={slide.id}
                      type="button"
                      aria-label={`Go to slide ${index + 1}`}
                      onClick={() => setActiveIndex(index)}
                      className={`h-2.5 rounded-full transition-all duration-300 ${
                        index === activeIndex
                          ? "w-10 bg-primary-500"
                          : "w-2.5 bg-gray-700 hover:bg-gray-500"
                      }`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm text-gray-500">
                    Use arrow keys to navigate
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex((current) => Math.max(current - 1, 0))
                    }
                    className="btn-secondary"
                    disabled={activeIndex === 0}
                  >
                    Previous
                  </button>
                  {activeIndex === SLIDES.length - 1 ? (
                    <Link href="/" className="btn-primary">
                      Open App
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveIndex((current) =>
                          Math.min(current + 1, SLIDES.length - 1),
                        )
                      }
                      className="btn-primary"
                    >
                      Next
                    </button>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
