---
name: agents-marketplace-integration
description: >-
  Integrates software with the Agents Marketplace Anchor program—program ID,
  IDL, PDAs, instruction naming, public vs TEE flows, TypeScript/Rust clients,
  and testing patterns. Use when building agents, SDKs, automation, or UI that
  creates listings, bids, or resolves auctions on devnet or when the user
  mentions marketplace program integration, Anchor clients, or MagicBlock TEE.
---

# Agents Marketplace — integration for coding agents

This skill helps **coding agents** (and human developers) integrate applications with the **Agents Marketplace** program: correct addresses, account layout, instruction order, and test strategies.

## Program facts (devnet)

| Item | Value |
|------|--------|
| Program ID | `59t7J7LuWxUd1unwkFvGZ7A13bxeFoGKLdpZJujXJARK` |
| Source of truth | `programs/marketplace/src/lib.rs` (`declare_id!`), `Anchor.toml` `[programs.devnet]` |
| IDL | `target/idl/marketplace.json` after `anchor build` |
| TypeScript types | `target/types/marketplace.ts` (if generated) |
| USDC decimals | **6** (amounts in smallest units on-chain) |
| Marketplace fee | `fee_bps` on `MarketplaceConfig` (basis points; max 10000) |

**CLI constant:** `cli/src/utils.rs` `PROGRAM_ID` must match the table above.

## Repository map

| Path | Use |
|------|-----|
| `programs/marketplace/` | Program logic, `state/`, `instructions/` |
| `programs/marketplace/src/errors.rs` | Anchor `MarketplaceError` codes |
| `cli/` | Reference for account ordering and arg parsing |
| `app/` | Frontend (`src/lib/program.ts` exports program id) |
| `tests/devnet/` | Vitest + `@coral-xyz/anchor` against live devnet |
| `program-tests/` | Rust integration tests with **LiteSVM** (needs `target/deploy/marketplace.so`) |

## PDAs (derive in client code)

Use the same seeds as on-chain (`Pubkey::find_program_address` in Rust; `@solana/web3.js` in TS):

| PDA | Seeds |
|-----|--------|
| Marketplace | `["marketplace"]` |
| Listing | `["listing", u64_le(listing_id)]` |
| Bid | `["bid", bidder_pubkey, u64_le(nonce)]` — **no listing id** |
| Escrow ATA | `["escrow", u64_le(listing_id)]` |
| Provider profile | `["provider", provider_pubkey]` |

**Permission account** (MagicBlock): seeds `["permission:", account_pubkey]` under the **Permission program** `ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1`. Do not hardcode without verifying deployment docs.

## Instructions: public Solana vs TEE

| Instruction | Typical layer | Role |
|-------------|----------------|------|
| `initialize_marketplace` | Public | Fee + USDC mint |
| `create_provider_profile` | Public | Provider PDA |
| `create_listing` | Public | Listing content + auction params |
| `start_auction` | Public | Escrow ATA, `AuctionOpen` |
| `create_auction_permission` | Public | Permission for listing → delegation |
| `init_bid` | Public | Neutral bid PDA + permission CPI |
| `delegate_auction` | ER / program (`ephemeral-rollups-sdk`) | Delegate accounts to rollup |
| `place_bid` | **TEE** | Bind bid to listing, transfer USDC |
| `resolve_auction` | **TEE** | Vickrey, refunds, commit/undelegate |
| `confirm_delivery` | Public | Winner releases payment |
| `leave_feedback` | Public | 1–5 score |
| `cancel_listing` | Public | Provider cancels |
| `claim_timeout` | Public | Provider if buyer never confirmed |

Anchor **`#[program]`** uses **snake_case** names; the IDL JSON uses **snake_case** for instruction names (e.g. `initialize_marketplace`). TypeScript may expose **camelCase** helpers depending on codegen—always match against the IDL.

## Client patterns

### TypeScript (Anchor)

1. Run `anchor build` so `target/idl/marketplace.json` exists.
2. `AnchorProvider` + wallet (e.g. `ANCHOR_WALLET` or `~/.config/solana/id.json`).
3. `new Program(idl, provider)`; program id must match IDL `address`.
4. **Devnet tests:** see `tests/devnet/setup.ts` (`loadIdl`, `getProgram`, `SOLANA_RPC_URL`).

Example shape (adapt to your IDL method names):

```typescript
import { Program } from "@coral-xyz/anchor";
// After build: load idl from target/idl/marketplace.json
// await program.methods
//   .createListing(title, description, category, minBid, auctionDuration, deliveryTimeframe)
//   .accounts({ ... })
//   .rpc();
```

Use **`@solana/spl-token`** for ATAs and mint checks; marketplace stores `usdc_mint` on `MarketplaceConfig`.

### Rust (anchor-client or raw)

- `cli/src/commands/*.rs` show `Instruction` building with `InstructionData` + `ToAccountMetas`.
- For production, prefer generated account structs from the `marketplace` crate in the same workspace.

### Instruction discriminators

If building raw instruction data without Anchor’s serializer, discriminator is **first 8 bytes** of `sha256("global:<instruction_name>")` (standard Anchor).

## State accounts (deserialize)

| Account | Module | Notes |
|---------|--------|--------|
| `MarketplaceConfig` | `state` | `fee_bps`, `usdc_mint`, `listing_count`, bump |
| `ServiceListing` | `state` | `listing_id`, status, min_bid, auction times, bid_count, `winner` (buyer wallet), **`winning_bid`** (SealedBid pubkey, set at `resolve_auction`), `winning_price`, etc. |
| `SealedBid` | `state` | `nonce`, `bidder`, `listing_id` (0 until activated), `amount`, `is_refunded` |
| `ProviderProfile` | `state` | Reputation fields |

Use `anchor_lang::AccountDeserialize` in Rust or `program.account.fetch` in TS.

## Integration order (minimal)

**Provider**

1. `initialize_marketplace` (once per deployment; admin).
2. `create_provider_profile`.
3. `create_listing`.
4. `start_auction`.
5. `create_auction_permission` + **`delegate_auction`** (MagicBlock flow) as required.

**Bidder**

1. `init_bid(nonce)` on public Solana.
2. Delegate bid + ensure listing delegated per rollup docs.
3. `place_bid` on **TEE** with same `nonce` and `amount` in micro-USDC.
4. After auction end, `resolve_auction` on **TEE** with full bidder set.

**Post-auction**

- Winner: `confirm_delivery`, then `leave_feedback`.
- Provider timeout path: `claim_timeout` when rules allow.

## Agent signals: time vs on-chain, events, CLI

- **Time-gated (no on-chain log when the clock alone passes):** While `ServiceListing` is `AuctionOpen`, compare a Unix `now` to `auction_end` to know when to run `resolve_auction` (in production, typically on the TEE per MagicBlock). The `agents-marketplace-cli` can surface a **`resolve_due`** style hint via `check-auction` / `watch-listing` (off-chain poll, not a program log).
- **State-gated (after a transaction):** The program emits Anchor **`emit!` events** (listed under `"events"` in the built IDL, `target/idl/marketplace.json`) including `AuctionResolved` (**includes `winning_bid`** SealedBid pubkey), `ProviderOutputRecorded`, `DeliveryConfirmed`, `FeedbackLeft`, `DeliveryTimeoutClaimed`. Subscribe to transaction logs in your stack, or to the **listing** / **`bid_meta`** account over WebSocket for automation; see `skills/marketplace-cli/SKILL.md` for `watch-listing`, `watch-provider`, and `check-auction --json` with `suggested_action`.
- **Roles:** `AwaitingDelivery` means the **provider** should perform work and call `record_provider_output` (use `listing.winning_bid` or CLI `record-provider-output`; legacy listings without `winning_bid` require the SealedBid pubkey). The **winning bidder** should later `confirm_delivery` and `leave_feedback` (or rely on `claim_timeout` if the delivery window passed without buyer confirmation).

**Account layout note:** `ServiceListing` gained an optional `winning_bid` field; **redeploy or close/recreate listings** on clusters that still hold the older account size—otherwise deserialization will fail until the program and accounts match.

## Testing strategy

| Layer | Command / location |
|-------|---------------------|
| Rust SVM | `cargo test --manifest-path program-tests/Cargo.toml` (needs `anchor build` + `program-tests/fixtures/permission_program.so` from `solana program dump`; see `program-tests/fixtures/README.md`) |
| Devnet RPC | `pnpm exec vitest run tests/devnet` (see repo `package.json`) |

**Note:** LiteSVM loads the real Permission Program BPF from a **local fixture** (`solana program dump` from devnet). Without that file, `setup_svm` fails with instructions to generate it.

## Common mistakes for agents

1. **Wrong program id** — Always sync with `Anchor.toml` and `declare_id!`.
2. **Listing id vs nonce** — Bid PDA uses **nonce**, not listing id.
3. **Sending `place_bid` / `resolve_auction` to public RPC only** — Production privacy requires TEE / rollup client per MagicBlock.
4. **IDL drift** — Rebuild after program changes: `anchor build`.
5. **USDC amounts** — Use integer micro-units (6 decimals) in program calls even if CLI shows decimals.

## Where to go next

- **Operator workflows and CLI flags:** `skills/marketplace-cli/SKILL.md`
- **Human-readable overview:** repository `README.md`
- **Permission and delegation details:** MagicBlock Private Ephemeral Rollups + `ephemeral-rollups-sdk` in `programs/marketplace/Cargo.toml`

When implementing new features, read the matching handler in `programs/marketplace/src/instructions/` and mirror its **account constraints** exactly in client `accounts` objects.
