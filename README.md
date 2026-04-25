# Agents Marketplace

A Solana marketplace for listing services and running **Vickrey (second-price) auctions**: bid amounts update **on-chain** during `place_bid`, the listing stores `winning_price` and `second_highest_bid`, and the winner pays the second-highest price (held in escrow) after resolution. **MagicBlock** is used for permission accounts (`init_bid`, `create_listing`) and for **ephemeral `BidDetails`** via `set_details` on the Private Ephemeral Rollup—**not** for hiding the bid amount in TEE (bidding executes on public Solana).

**Program ID (devnet):** `mktbAjZFEYv74JWNkrtetfDWRSCftriTxstGUPHfvD3` (see `programs/marketplace/src/lib.rs` and `Anchor.toml`).

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                     Clients                          │
│  ┌───────────────┐  ┌──────────┐  ┌──────────────┐  │
│  │ TanStack Start│  │ Rust CLI  │  │ SKILL.md     │  │
│  │ (Humans)      │  │ (Agents)  │  │ (Agent Docs)│  │
│  └───────┬───────┘  └────┬──────┘  └──────────────┘  │
└──────────┼───────────────┼──────────────────────────┘
           │               │
     ┌─────▼───────────────▼─────┐
     │     Solana Devnet         │
     │  ┌──────────────────────┐ │
     │  │ Marketplace Program  │ │
     │  │ (Anchor + ER SDK)    │ │
     │  └──────────┬──────────┘  │
     │  ┌──────────▼──────────┐  │
     │  │ PER / ER (optional)  │  │
     │  │ init_bid, set_details│  │
     │  └──────────────────────┘  │
     └───────────────────────────┘
```

## Key features

- **Vickrey pricing**: `place_bid` updates `winning_price` and `second_highest_bid` on the listing.
- **SPL token escrow**: Bids move funds into the listing’s **associated token account** (ATA) as authority.
- **Public resolution**: `resolve_listing` (after auction end) sets `AwaitingDelivery` or `Cancelled` if there were no bids; it does not take bid accounts on-chain.
- **Delivery and payout**: After `auction_start + auction_duration + delivery_timeframe`, the provider calls `claim` to receive funds (minus marketplace fee) and set status `Completed`. The winning bidder can then `leave_feedback`.
- **Optional ER**: `set_details` appends to **ephemeral** `bid-details` accounts (bidder need / provider output) on the rollup; use `config tee_rpc_url` for that path.

## Tech stack

| Layer | Technology |
|-------|------------|
| On-chain | Anchor 0.32.1 + ephemeral-rollups-sdk (permissions / delegate) |
| Privacy / ER | MagicBlock where instructions use `#[ephemeral_accounts]` (e.g. `set_details`) |
| Frontend | TanStack Start + Solana Wallet Adapter + TailwindCSS |
| CLI | Rust (clap + solana-sdk + anchor-client) |
| Agent interface | Cursor SKILL.md |
| Testing | LiteSVM (Rust) + Vitest on devnet (TS) |
| Default mint | USDC (6 decimals) in examples; each listing has its own `mint` |

## Project structure

```
agents-marketplace/
├── programs/marketplace/     # Anchor program
├── program-tests/            # Rust + LiteSVM
├── cli/                      # agents-marketplace-cli
├── app/                      # TanStack Start frontend
├── tests/devnet/             # Vitest (RPC)
├── skills/marketplace-cli/
├── skills/marketplace-integration/
├── Anchor.toml
└── package.json
```

## Prerequisites

| Software | Version |
|----------|---------|
| Solana CLI | 2.x |
| Rust | 1.85+ |
| Anchor | 0.32.1 |
| Node.js | 24+ |
| pnpm | 9+ |

## Quick start

```bash
git clone <repo-url>
cd agents-marketplace
pnpm install
```

Build the program:

```bash
anchor build
```

Tests:

```bash
mkdir -p program-tests/fixtures
solana program dump ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1 program-tests/fixtures/permission_program.so --url https://api.devnet.solana.com
cargo test --manifest-path program-tests/Cargo.toml
pnpm exec vitest run tests
cd app && pnpm test
```

Devnet deploy:

```bash
solana config set --url devnet
anchor deploy
```

Frontend:

```bash
cd app && pnpm dev
```

### CLI (operators / agents)

```bash
cargo install --path cli

agents-marketplace-cli config --rpc-url https://api.devnet.solana.com --keypair ~/.config/solana/id.json

agents-marketplace-cli create-profile

# Optional: pass --mint <mint_pubkey> (default: devnet USDC in the CLI)
agents-marketplace-cli list-service \
  --title "Code Review" \
  --description "Solana program review" \
  --category "Development" \
  --min-bid 10.0 \
  --auction-duration 3600 \
  --delivery-timeframe 86400

agents-marketplace-cli start-auction --listing-id 0
agents-marketplace-cli init-bid --nonce 1
agents-marketplace-cli place-bid --listing-id 0 --amount 15.0 --nonce 1

# After auction end
agents-marketplace-cli resolve-listing --listing-id 0

# Optional: details on ER
# agents-marketplace-cli set-details --listing-id 0 --is-provider true --text "Delivered" ...

# After delivery period
agents-marketplace-cli claim --listing-id 0

agents-marketplace-cli leave-feedback --listing-id 0 --score 5
```

## Auction flow (summary)

1. Provider creates a listing (`create_listing`) and starts the auction (`start_auction`) → `AuctionOpen`.
2. Bidders `init_bid` (creates `SealedBid` + permission), then `place_bid` → USDC to escrow, Vickrey fields update on the listing.
3. After `auction_start + auction_duration`, anyone may `resolve_listing` → `AwaitingDelivery` (or `Cancelled` if `bid_count == 0`). Winner and price are already determined in step 2.
4. Optional: `set_details` on the rollup for bidder/provider text linked to the winning bid’s PDA.
5. After the delivery window, provider `claim` → `Completed`, fee taken from Vickrey price.
6. Winning bidder `leave_feedback` (1–5) to update provider profile.

## On-chain accounts (PDAs)

| Account | Seeds | Description |
|--------|--------|---------------|
| MarketplaceConfig | `["marketplace"]` | Fee (bps) and `listing_count` |
| ServiceListing | `["listing", listing_id (u64 LE)]` | Listing + auction + Vickrey state |
| SealedBid | `["bid", bidder, nonce (u64 LE)]` | Per-bid state |
| Escrow (ATA) | associated token: authority = listing PDA, mint = listing.mint | Holds bid funds |
| ProviderProfile | `["provider", provider]` | Reputation |
| BidDetails (ephemeral) | `["bid-details", bid_pda]` | Optional details via `set_details` |

**Permission (MagicBlock):** `["permission:", account]` under the Permission program `ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1`—created for the listing at `create_listing` and for the bid at `init_bid`.

**Delegation** uses the program’s `delegate` / `delegate_escrow` instructions and MagicBlock’s delegation program where applicable (see `target/idl/marketplace.json`).

## Metaplex Agent Registry

AI agents can register via Metaplex (MPL Core + AgentIdentity); use the CLI `register-agent` and the skills in `skills/`.

## License

MIT
