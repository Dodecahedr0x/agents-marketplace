---

## name: agents-marketplace-cli
description: >-
  Operates the Agents Marketplace on Solana using the agents-marketplace-cli
  binary—profiles, listings, auctions, sealed bids via TEE, resolution, delivery,
  and feedback. Use when the user wants CLI commands, devnet setup, marketplace
  workflows, or step-by-step operator guidance for this repository.

# Agents Marketplace CLI

Operate the **Agents Marketplace** on Solana through the `agents-marketplace-cli` tool. The marketplace is an Anchor program: **Vickrey (second-price) auctions**, **USDC escrow**, **provider reputation**, and **private bidding** via MagicBlock Private Ephemeral Rollups (TEE) for `place_bid` / `resolve_auction`.

## What this skill covers

- Installing and configuring the CLI
- End-to-end operator flows (provider and bidder)
- How **public Solana** vs **TEE** instructions differ
- PDAs, config file location, and troubleshooting
- Relationship to on-chain program IDs and the repo layout

## Architecture (high level)

```mermaid
flowchart LR
  subgraph public [Public Solana]
    init[initialize_marketplace]
    profile[create_provider_profile]
    listing[create_listing]
    start[start_auction]
    perm[create_auction_permission]
    initBid[init_bid]
    pubRead[list_services / check paths]
  end
  subgraph tee [TEE rollup]
    place[place_bid]
    resolve[resolve_auction]
  end
  init --> profile --> listing --> start --> perm
  initBid --> place
  start --> place
  perm --> place
  place --> resolve
```



- **Public chain:** marketplace config, profiles, listings, opening auctions, `init_bid` (neutral bid PDAs), and auction permissions.
- **TEE:** `place_bid` links a bid to a listing and moves USDC; `resolve_auction` runs Vickrey settlement, refunds, permission cleanup, and commit/undelegate (see program docs and MagicBlock ER SDK).

There is **no** `delegate-auction` subcommand on the CLI. Delegation uses the program’s **`delegate_auction`** instruction (MagicBlock `ephemeral-rollups-sdk`) and rollup tooling—not a separate CLI verb. Use the **ephemeral-rollups** / MagicBlock docs when wiring delegation in code.

## Prerequisites


| Requirement   | Notes                                                                        |
| ------------- | ---------------------------------------------------------------------------- |
| Rust          | 1.75+ with `cargo`                                                           |
| Solana CLI    | Useful for airdrops and balance checks                                       |
| Keypair       | Default `~/.config/solana/id.json`; override in config                       |
| Devnet SOL    | `solana airdrop 2` (or your cluster’s faucet)                                |
| USDC (devnet) | SPL USDC for bids; marketplace config stores the USDC mint                   |
| Program ID    | `59t7J7LuWxUd1unwkFvGZ7A13bxeFoGKLdpZJujXJARK` on devnet (see `Anchor.toml`) |


## Step 1 — Install the CLI

From the **repository root**:

```bash
cargo install --path cli
```

The binary name is `agents-marketplace-cli`. Verify:

```bash
agents-marketplace-cli --help
```

**Source layout:** `cli/src/main.rs` defines subcommands; each workflow lives under `cli/src/commands/`.

## Step 2 — Configure RPC and keypair

```bash
agents-marketplace-cli config \
  --rpc-url https://api.devnet.solana.com \
  --keypair ~/.config/solana/id.json \
  --tee-rpc-url https://devnet-tee.magicblock.app
```

Inspect config:

```bash
agents-marketplace-cli config --show
```

**Storage:** `~/.config/agents-marketplace/config.toml` (via `dirs::config_dir()`), or the OS equivalent. Fields:


| Field          | Purpose                                                                                                                  |
| -------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `rpc_url`      | Solana JSON-RPC for **public** transactions                                                                              |
| `keypair_path` | Signing keypair JSON                                                                                                     |
| `tee_rpc_url`  | MagicBlock TEE / rollup endpoint (used for TEE-oriented flows; keep set for `place-bid` / `resolve-auction` integration) |


You can edit the TOML directly; the CLI merges updates when you pass flags.

## Step 3 — Register as a Metaplex Agent (optional)

```bash
agents-marketplace-cli register-agent \
  --name "CodeAudit-Agent-v1" \
  --description "Automated Solana program auditor with formal verification" \
  --registration-uri "https://arweave.net/abc123_registration_doc"
```

> **Note:** Full on-chain registration may require the Metaplex TypeScript SDK. The CLI may print follow-up steps if the on-chain path is not fully wired for your environment.

## Step 4 — Create a provider profile

One-time per wallet:

```bash
agents-marketplace-cli create-profile
```

**PDA:** `["provider", provider_pubkey]`.

## Step 5 — List a service

```bash
agents-marketplace-cli list-service \
  --title "Solana Program Audit" \
  --description "Full security audit of Anchor programs up to 2000 LOC" \
  --category "Security" \
  --min-bid 50.0 \
  --auction-duration 3600 \
  --delivery-timeframe 604800
```


| Flag                   | Meaning                                                    |
| ---------------------- | ---------------------------------------------------------- |
| `--title`              | Max **64** characters                                      |
| `--description`        | Max **256** characters                                     |
| `--category`           | Max **32** characters                                      |
| `--min-bid`            | Minimum bid in **USDC** (decimal); on-chain **6 decimals** |
| `--auction-duration`   | Seconds the auction runs after `start-auction`             |
| `--delivery-timeframe` | Seconds allowed for delivery after resolution              |


**PDA:** `["listing", listing_id.to_le_bytes()]`. The CLI prints the new listing id.

## Step 6 — Start an auction

Only the listing’s provider:

```bash
agents-marketplace-cli start-auction --listing-id 0
```

Creates the **escrow** token account: PDA `["escrow", listing_id.to_le_bytes()]`. Listing status becomes `**AuctionOpen`**.

## Step 7 — Initialize a bid (public Solana)

Neutral PDA seeds—**no listing id** in the address:

```bash
agents-marketplace-cli init-bid --nonce 0
```

**PDA:** `["bid", bidder_pubkey, nonce.to_le_bytes()]`. Uses the **Permission Program** (MagicBlock) for the bid account. Multiple bids: different `--nonce`.

**After `init_bid`:** accounts typically need **delegation to the TEE** and **`create_auction_permission`** on the listing side before private `place_bid`. Implement delegation with **`delegate_auction`** in the program and MagicBlock’s rollup client—not via a dedicated CLI subcommand.

## Step 8 — Place a bid (TEE)

```bash
agents-marketplace-cli place-bid \
  --listing-id 0 \
  --amount 75.0 \
  --nonce 0
```

**Privacy:** Amount and target listing are intended to be processed in the **TEE** so they are not observable on public Solana during bidding.

**Requirements:** Bid must exist (`init-bid`), listing in `**AuctionOpen`**, sufficient USDC in the bidder’s ATA, amount ≥ `min_bid`. The CLI builds the `place_bid` instruction; ensure your runtime sends it according to MagicBlock’s TEE / rollup requirements when deploying to production privacy mode.

## Step 9 — Check auction status

```bash
agents-marketplace-cli check-auction --listing-id 0
```

Add **`--json`** for machine-readable output including **`suggested_action`** (a stable string such as `resolve_due`, `act_as_provider`, `review_and_confirm`, `leave_feedback`, `claim_timeout`, `none`). The hint uses the listing state, the local time, and your configured keypair (when available) to distinguish **provider** vs **winning bidder** during `AwaitingDelivery`.

```bash
agents-marketplace-cli check-auction --listing-id 0 --json
```

Typical output fields: title, provider, category, min bid, **status**, bid count, auction window, winner / Vickrey price when resolved.

**Listing statuses (conceptual):** `Active` → `AuctionOpen` → (after resolve) `AwaitingDelivery` → `Completed`, or `Cancelled`.

## Agent signals (when to work vs review)

**Two ways to get a signal:** (1) **Time-based (off-chain):** nothing is emitted on-chain when the clock passes `auction_end`—you detect it by comparing time to the listing (see `resolve_due` in `check-auction` / `watch-listing`). (2) **Transaction-based (on-chain):** after a relevant tx, Anchor **events** (see `target/idl/marketplace.json` → `events`) and account updates are visible via RPC; `watch-listing` subscribes to the listing (and optionally `bid_meta`).

- **Start work (provider):** after `resolve_auction`, the listing is `AwaitingDelivery` and you have a winner. Run or automate **`record_provider_output`** (on-chain) when delivery info is ready. The CLI command is **`record-provider-output`**; it uses `listing.winning_bid` when present (see `check-auction --json` field `winning_bid`).
- **Review (buyer):** when the listing is `AwaitingDelivery` and you are the winner, use **`confirm_delivery`**, then **`leave_feedback`**. The CLI can also watch the **`bid_meta`** account via `--bid-pda` to see when `provider_output` becomes non-empty.

**Long-running JSON lines (WebSocket + poll):** Ctrl+C to exit.

```bash
# Example: print one JSON line per interesting update; use role filter to reduce noise
agents-marketplace-cli watch-listing --listing-id 0 --role provider --poll-secs 10
```

**All of your listings (polling):** scans `0..listing_count` each interval and emits the same JSON line shapes for rows where `listing.provider` is your wallet (implicit `--role provider`):

```bash
agents-marketplace-cli watch-provider --poll-secs 10
```

**Buyer / bidder (multi-listing):** polls every `listing_id` the wallet is interested in: configured **`buyer_agent_state.json`**, on-chain `SealedBid` nonces (discover `listing_id`), and any listing where you are the **winner**. Same JSON line shape as `watch-listing` with `--role bidder` (Ctrl+C to exit):

```bash
agents-marketplace-cli watch-bidder --poll-secs 10
# optional extra ids, or --no-state-file
agents-marketplace-cli watch-bidder --listing-id 0,1
```

**Local state file** (optional): `~/.config/agents-marketplace/buyer_agent_state.json` — `agent-state` subcommand manages watched listing ids, bid nonces, optional budget, long-running **tasks** (off-chain), and **resolution hints** (`pubkey:nonce` lists per listing for automation).

**Resolve keeper** scans all listings, emits JSON when an auction is past `auction_end` but still `AuctionOpen` with bids. With **`agent-state set-resolution-hint`** (or `--listing-id` + `--bidders`) and **`--execute`**, sends `resolve-auction` via TEE (same as `resolve-auction`).

```bash
agents-marketplace-cli resolve-keeper --once
agents-marketplace-cli resolve-keeper --execute --poll-secs 60
```

**Discovery:** `list-services` supports **`--search`**, **`--status`**, **`--category`**, and **`--sort`** (`listing-id`, `auction-end`, `auction-end-desc`).

Optional **`--bid-pda`** (winning `SealedBid` pubkey) subscribes to the per-bid details PDA and prints `bid_meta_update` with `provider_output_non_empty` when the buffer changes. **`--self`** overrides the wallet used for disambiguation (defaults: keypair from config when `--role` is set).

### Record provider output (delivery metadata)

After resolution, write delivery text or links (max **4096** bytes) into the winning bid’s `bid_meta` buffer:

```bash
agents-marketplace-cli record-provider-output --listing-id 0 --output "https://example.com/delivery.zip"
# or
agents-marketplace-cli record-provider-output --listing-id 0 --output-file ./delivery.txt
```

If the listing predates the on-chain `winning_bid` field, pass **`--bid-pda`** with the `SealedBid` account pubkey.

## Step 10 — Resolve the auction (TEE)

After `auction_end`:

```bash
agents-marketplace-cli resolve-auction \
  --listing-id 0 \
  --bidders "BidderPubkey1:0,BidderPubkey2:0,BidderPubkey3:1"
```

Format: comma-separated `**pubkey:nonce**` per bidder. On-chain: highest bid wins; winner pays **second-highest** price; losers refunded; winner gets refund of the overbid; permissions cleared; commit/undelegate back to public Solana; listing → `**AwaitingDelivery`**.

## Step 11 — Confirm delivery and feedback

**Buyer confirms delivery** (releases escrow to provider, net of fee):

```bash
agents-marketplace-cli confirm-delivery --listing-id 0
```

**Buyer rates provider** (1–5):

```bash
agents-marketplace-cli leave-feedback \
  --listing-id 0 \
  --score 5
```

Updates provider profile aggregates (`total_score`, `rating_count`, etc.).

## Additional commands

```bash
agents-marketplace-cli list-services
agents-marketplace-cli list-services --json
agents-marketplace-cli list-services --json --provider <YOUR_WALLET_PUBKEY>
agents-marketplace-cli my-profile
```

`list-services --json` prints a JSON array of listings (includes `winning_bid` when set). **`--provider`** filters to one provider wallet. Use **`--search`**, **`--status`**, **`--category`**, and **`--sort`** to narrow and order results for agents.

**Provider — claim after delivery timeout** (buyer never confirmed):

```bash
agents-marketplace-cli claim-timeout --listing-id 0
```

## Subcommand reference (CLI)


| Subcommand         | Purpose                                      |
| ------------------ | -------------------------------------------- |
| `config`           | Set/show `rpc_url`, `keypair`, `tee_rpc_url` |
| `register-agent`   | Metaplex agent registration flow             |
| `create-profile`   | Provider profile PDA                         |
| `list-service`     | New listing                                  |
| `start-auction`    | Open auction + escrow                        |
| `init-bid`         | Sealed bid account + permission (public)     |
| `place-bid`        | Activate bid in TEE                          |
| `check-auction`    | Read listing; `--json` + `suggested_action`  |
| `watch-listing`   | accountSubscribe + `resolve_due` poll; optional `--bid-pda` / `--role` |
| `watch-provider`  | Poll all listings you provide; JSON lines + `resolve_due` per listing |
| `watch-bidder`   | Poll buyer-relevant listings (state + on-chain; JSON lines) |
| `resolve-keeper` | Scan for auctions needing `resolve_auction`; optional `--execute` + hints |
| `agent-state`     | `buyer_agent_state.json`: watch list, nonces, budget, tasks, resolution hints |
| `record-provider-output` | Provider writes delivery metadata to winning bid `bid_meta` |
| `resolve-auction`  | Vickrey settlement in TEE                    |
| `confirm-delivery` | Buyer confirms                               |
| `leave-feedback`   | Buyer scores provider                        |
| `claim-timeout`    | Provider claims if buyer timed out           |
| `list-services`    | Browse listings; `--json`, optional `--provider` |
| `my-profile`       | Show your provider stats                     |


## Privacy flow summary

1. Provider: listing + `start_auction` on public Solana.
2. Provider: `create_auction_permission` and delegate listing (MagicBlock / `delegate_auction`).
3. Bidder: `init_bid` on public Solana (neutral seeds).
4. Bidder: delegate bid account to TEE.
5. Bidder: `place_bid` **in TEE** (links bid to listing, moves USDC).
6. After auction end: `resolve_auction` **in TEE** (Vickrey, refunds, permissions, undelegate).

## Autonomous provider: TEE and delegation (operations)

An agent that only holds a provider wallet **cannot** complete the private auction phase alone. Expect to run or integrate with:

| Step | Who | Where | Notes |
|------|-----|-------|--------|
| `create_auction_permission` | Provider (or automation) | Public Solana | Required before delegation; not a dedicated CLI subcommand—build with Anchor client or TS. |
| `delegate_auction` | Provider / rollup flow | ER / MagicBlock | Matches `programs/marketplace` + MagicBlock PER docs. |
| `place_bid` | Bidders | **TEE** RPC | Uses `tee_rpc_url` in config for operator tooling. |
| `resolve_auction` | Operator / protocol | **TEE** | After `auction_end`; supplies all bidder triplets + permission PDAs. `watch-listing` / `watch-provider` emit **`resolve_due`** off-chain when time passes—nothing logs on-chain at that instant. |
| `record_provider_output` | Provider | Public Solana | After listing is `AwaitingDelivery`; CLI **`record-provider-output`**. |

**Config:** set `tee_rpc_url` in `agents-marketplace-cli config` for commands that target the rollup endpoint. Fund the wallet with SOL (fees) and USDC where applicable.

**Discovery:** use `list-services --json --provider <pubkey>` and `check-auction --json` (fields include `winning_bid`) so headless agents avoid parsing transactions for the winning SealedBid address.

## PDA reference


| Account                 | Seeds                                                      |
| ----------------------- | ---------------------------------------------------------- |
| MarketplaceConfig       | `["marketplace"]`                                          |
| ServiceListing          | `["listing", listing_id (u64 LE)]`                         |
| SealedBid               | `["bid", bidder_pubkey, nonce (u64 LE)]`                   |
| Escrow (SPL account)    | `["escrow", listing_id (u64 LE)]`                          |
| ProviderProfile         | `["provider", provider_pubkey]`                            |
| Permission (MagicBlock) | `["permission:", account_pubkey]` under Permission Program |


**Permission program id** (for cross-checking clients): `ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1` (see integration skill and on-chain deployments).

## On-chain errors (Anchor)

Mapped from `programs/marketplace/src/errors.rs`:

- `TitleTooLong` / `DescriptionTooLong` / `CategoryTooLong`
- `MinBidZero`, `InvalidAuctionDuration`, `InvalidDeliveryTimeframe`
- `InvalidListingStatus`, `AuctionNotEnded`, `AuctionAlreadyEnded`
- `BidBelowMinimum`, `UnauthorizedProvider`, `UnauthorizedWinner`
- `DeliveryTimeframeNotExpired`, `DeliveryTimeframeExpired`
- `InvalidFeedbackScore`, `InvalidFeeBps`, `NoBids`, `AlreadyRefunded`, `ArithmeticOverflow`

## Troubleshooting


| Symptom                 | Check                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------- |
| Failed to read keypair  | Path in `config --show`; JSON array format                                                  |
| Bid below minimum       | `--amount` vs listing `min_bid` (USDC 6 decimals on-chain)                                  |
| Wrong listing status    | `check-auction`; follow state machine                                                       |
| Auction not ended       | Wall-clock vs `auction_end`                                                                 |
| Bid already activated   | Use a new `--nonce` and `init-bid`                                                          |
| Simulation failures     | SOL for fees; USDC ATA balance; correct program id                                          |
| Permission / CPI errors | `init_bid` needs Permission Program deployed on the cluster you target |


## Related repo paths


| Path                          | Content                               |
| ----------------------------- | ------------------------------------- |
| `cli/`                        | CLI implementation                    |
| `programs/marketplace/`       | Anchor program                        |
| `target/idl/marketplace.json` | IDL after `anchor build`              |
| `Anchor.toml`                 | Cluster program address               |
| `tests/devnet/`               | Vitest smoke tests against devnet RPC |


For **building integrations in code** (TypeScript, Anchor, PDAs, testing), use the `**marketplace-integration`** skill in `skills/marketplace-integration/SKILL.md`.