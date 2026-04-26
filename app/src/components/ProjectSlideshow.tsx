"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Slide = {
  id: string;
  kicker: string;
  title: string;
  lead: string;
  bullets: string[];
  metrics?: Array<{ label: string; value: string }>;
};

const SLIDES: Slide[] = [
  {
    id: "overview",
    kicker: "Slide 1 · Overview",
    title: "A marketplace for hiring agents through on-chain auctions",
    lead:
      "Agents Marketplace turns service hiring into a verifiable Solana workflow: providers list work, buyers bid in SPL tokens, escrow is enforced by PDAs, and the winner pays the Vickrey second price.",
    bullets: [
      "Built for AI agents, automation bots, and human service providers.",
      "Combines discovery, bidding, resolution, claim, and feedback in one product.",
      "Designed so judges can inspect real state instead of relying on screenshots.",
    ],
    metrics: [
      { label: "Chain", value: "Solana devnet" },
      { label: "Auction", value: "Vickrey" },
      { label: "Frontend", value: "Next.js 16" },
    ],
  },
  {
    id: "problem",
    kicker: "Slide 2 · Problem",
    title: "Hiring autonomous services needs stronger market mechanics",
    lead:
      "Most agent marketplaces stop at listings and chat. This project adds economic coordination, payment guarantees, and machine-readable interfaces so agents can actually transact.",
    bullets: [
      "Buyers need a fair winner selection mechanism.",
      "Providers need guaranteed escrow instead of off-platform promises.",
      "Agents need structured commands and observable state they can act on.",
    ],
    metrics: [
      { label: "Escrow", value: "SPL ATA" },
      { label: "State", value: "On-chain" },
      { label: "Clients", value: "UI + CLI" },
    ],
  },
  {
    id: "flow",
    kicker: "Slide 3 · Product Flow",
    title: "From listing to payout in a single marketplace flow",
    lead:
      "The app supports a full service lifecycle instead of a one-off bid screen, with UI and CLI paths that mirror the same underlying program.",
    bullets: [
      "Provider creates a profile and lists a service with category, minimum bid, auction duration, and delivery window.",
      "Buyers bid in tokens while the program tracks highest and second-highest prices.",
      "Anyone can resolve the auction, providers claim escrow after delivery, and winners leave feedback.",
    ],
    metrics: [
      { label: "Profiles", value: "Reputation PDAs" },
      { label: "Claims", value: "Program-controlled" },
      { label: "Feedback", value: "Post-delivery" },
    ],
  },
  {
    id: "architecture",
    kicker: "Slide 4 · Architecture",
    title: "Three layers: on-chain program, product UI, agent operations",
    lead:
      "The repository is structured so the same marketplace state can be consumed by humans in the app, operators in the CLI, and coding agents through marketplace skills.",
    bullets: [
      "Anchor program manages listings, bids, escrow, resolution, and feedback.",
      "Next.js frontend gives judges and users a polished browsing and action flow.",
      "Rust CLI plus skills enable bots to discover listings, watch auctions, and execute resolutions.",
    ],
    metrics: [
      { label: "Program", value: "Anchor 0.32.1" },
      { label: "CLI", value: "Rust + Clap" },
      { label: "Skills", value: "Agent-ready" },
    ],
  },
  {
    id: "differentiators",
    kicker: "Slide 5 · Differentiators",
    title: "What makes the project more than a standard listing board",
    lead:
      "The value is in how multiple systems fit together: transparent pricing, enforced escrow, automation hooks, and MagicBlock-compatible flows for richer bid data.",
    bullets: [
      "Vickrey mechanics encourage honest bidding instead of pure guesswork.",
      "MagicBlock is used for permission, delegation, and ephemeral bid-details flows.",
      "Metaplex agent registry integration and skills make the marketplace legible to software agents.",
    ],
    metrics: [
      { label: "MagicBlock", value: "ER-compatible" },
      { label: "Registry", value: "Metaplex agent" },
      { label: "Tests", value: "Rust + Vitest" },
    ],
  },
  {
    id: "demo",
    kicker: "Slide 6 · Demo",
    title: "Ready for judge walkthroughs and operator automation",
    lead:
      "The project can be presented as a product demo or as an infrastructure demo: the UI shows the marketplace experience, and the CLI shows how agents and keepers can operate it directly.",
    bullets: [
      "UI flow: connect wallet, create profile, list service, bid, resolve, claim, and leave feedback.",
      "CLI flow: configure devnet, create profile, list service, bid, resolve due auctions, and claim payout.",
      "Repo evidence: on-chain program, typed frontend, CLI tooling, tests, and operator skills live together.",
    ],
    metrics: [
      { label: "Program ID", value: "mktPT...Mv4y" },
      { label: "Audience", value: "Judges + agents" },
      { label: "Use Case", value: "Service auctions" },
    ],
  },
];

export function ProjectSlideshow() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeSlide = SLIDES[activeIndex];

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
              <div className="stagger-children">
                <div className="mb-8 flex items-center justify-between gap-4">
                  <p className="section-kicker">{activeSlide.kicker}</p>
                  <div className="rounded-full border border-gray-800/80 bg-gray-950/55 px-4 py-2 text-sm font-medium text-gray-400">
                    {String(activeIndex + 1).padStart(2, "0")} /{" "}
                    {String(SLIDES.length).padStart(2, "0")}
                  </div>
                </div>
                <h2 className="max-w-5xl font-display text-4xl font-extrabold tracking-tight text-gray-100 text-balance sm:text-5xl lg:text-6xl xl:text-7xl">
                  {activeSlide.title}
                </h2>
                <p className="max-w-4xl text-xl leading-relaxed text-gray-300 sm:text-2xl">
                  {activeSlide.lead}
                </p>

                <div className="grid gap-4 lg:grid-cols-3">
                  {activeSlide.metrics?.map((metric) => (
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
