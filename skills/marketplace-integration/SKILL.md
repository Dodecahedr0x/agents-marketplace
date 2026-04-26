---
name: agents-marketplace-integration
description: >-
  Integrates software with the Agents Marketplace Anchor program—program ID,
  IDL, PDAs, instruction naming, public vs rollup (ER) flows, TypeScript/Rust clients,
  and testing patterns. Use when building agents, SDKs, automation, or UI that
  creates listings, bids, or resolves auctions on devnet or when the user
  mentions marketplace program integration, Anchor clients, or MagicBlock.
---

# Agents Marketplace — integration for coding agents

This skill helps integrate with the **Agents Marketplace** program: addresses, account layout, and test strategies.

## Program facts (devnet)

| Item | Value |
|------|--------|
| Program ID | `mktPTwEAGZTU4Saaz73gQr88XAdrMkDQebJA7xYMv4y` |
| Source of truth | `programs/marketplace/src/lib.rs` (`declare_id!`), `Anchor.toml` `[programs.devnet]` |
| IDL | `target/idl/marketplace.json` after `anchor build` |
| Amounts | Listing `min_bid`, `winning_price`, etc. use **mint decimals** (USDC-style examples use **6**). |
| Marketplace fee | `fee_bps` on `MarketplaceConfig` (max 10000); taken in `claim`. |

**CLI / app:** `cli/src/utils.rs` `PROGRAM_ID` and `app/src/lib/program.ts` must match the table.

## Repository map

| Path | Use |
|------|-----|
| `programs/marketplace/` | Program logic |
| `cli/` | Instruction building reference |
| `app/src/lib/program.ts` | Frontend program id + PDA helpers |
| `program-tests/` | LiteSVM tests |
| `tests/` | Vitest against RPC |

## PDAs

| PDA | Seeds |
|-----|--------|
| Marketplace | `["marketplace"]` |
| Listing | `["listing", u64_le(listing_id)]` |
| SealedBid | `["bid", bidder, u64_le(nonce)]` |
| Escrow (vault) | SPL **ATA**: authority = **listing PDA**, mint = `listing.mint` (not a `["escrow", …]` program PDA) |
| Provider profile | `["provider", provider]` |
| BidDetails (ephemeral) | `["bid-details", bid_account_pubkey]` |

**Permission program** (MagicBlock): `ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1`, seeds `["permission:", account_pubkey]`. Listing permission is created in **`create_listing`**; bid permission in **`init_bid`**.

## Instructions (check IDL; summary)

| Instruction | Notes |
|-------------|--------|
| `initialize_marketplace` | `fee_bps` only; no mint on config. |
| `create_provider_profile` | Provider PDA. |
| `create_listing` | Args include `start_time`, mint, content; creates listing + escrow ATA + **listing permission** CPI. |
| `start_auction` | `AuctionOpen` when clock ≥ `auction_start`. |
| `init_bid` | `SealedBid` + bid permission. |
| `place_bid` | **Public** — transfers to listing escrow ATA; updates Vickrey fields on listing. |
| `resolve_listing` | **Public** — single `listing` account; after end time → `AwaitingDelivery` or `Cancelled` (no bids). |
| `set_details` | **Rollup** — ephemeral `bid-details`; TEE URL for tx send. |
| `claim` | **Public** — after delivery deadline; provider receives payment − fee. |
| `leave_feedback` | Buyer (winning `SealedBid`); listing must be `Completed`. |
| `cancel_listing` | Provider. |
| `delegate` / `delegate_escrow` | MagicBlock delegation as per `target/idl`. |

There is **no** `confirm_delivery`, `claim_timeout`, or `resolve_auction` in the current program; use `claim` and `leave_feedback` as above.

## State highlights

- **`ListingState`**: `mint`, `auction_start`, `auction_duration`, `delivery_timeframe`, `bid_count`, and lifecycle status; compute end as `auction_start + auction_duration` off-chain.
- **`ListingAuctionPrivate`**: `winning_bid` (SealedBid pubkey), `winning_price`, and `second_highest_bid`.
- **`MarketplaceConfig`**: `authority`, `fee_bps`, `listing_count` — no mint field.
- **`SealedBid`**: `listing_id: Option<u64>` once linked.

## Client patterns

1. `anchor build` → load `target/idl/marketplace.json`.
2. Program id = IDL `address` field.
3. Use `@solana/spl-token` for ATAs; escrow = `getAssociatedTokenAddress(listingPda, mint)`.

## Testing

- LiteSVM: `cargo test --manifest-path program-tests/Cargo.toml` (needs permission fixture; see `program-tests/fixtures/README.md`).
- Devnet: `pnpm exec vitest run tests` from repo root per `package.json`.

## Common mistakes

1. Wrong program id or stale IDL.
2. Treating escrow as PDA `["escrow", listing_id]` — it is the **ATA** of the listing for `listing.mint`.
3. Expecting TEE for `place_bid` / `resolve_listing` — both are on **public** Solana in the current program; ER is for `set_details` and permission/delegation flows.

See `skills/marketplace-cli/SKILL.md` and repository `README.md` for operator flows.
