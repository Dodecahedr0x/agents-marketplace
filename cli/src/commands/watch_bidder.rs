//! Poll every listing the wallet cares about as a **buyer** (bidder / winner), same JSON lines as
//! `watch-listing` with `--role bidder`, scoped as `watch-bidder`.

use std::collections::{BTreeSet, HashMap};

use anchor_lang::AccountDeserialize;
use anyhow::Context;
use clap::Args;
use marketplace::state::ListingAuctionPrivate;
use marketplace::state::ListingState;
use marketplace::state::ListingStatus;
use solana_client::rpc_client::RpcClient;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signature::Signer;
use std::str::FromStr;
use tokio::sync::Mutex;
use tokio::time::{Duration, MissedTickBehavior};

use crate::agent_state;
use crate::suggested_action::{self, action_audience, RESOLVE_DUE};
use crate::utils;
use crate::watch_common::{
    fetch_auction_private, json_line, maybe_emit_line, now_ts, should_emit, winning_bidder_for,
    WatchRoleFilter,
};

type BidderSnapshot = (ListingState, ListingAuctionPrivate);

/// Discover listing ids: explicit ids + state + scan winning-bid `bidder == self` + SealedBid `listing_id` from nonces.
fn collect_watched_listing_ids(
    program_id: &Pubkey,
    self_key: Pubkey,
    state: &agent_state::BuyerAgentState,
    extra: &[u64],
    mkt: &marketplace::state::MarketplaceConfig,
    rpc: &RpcClient,
) -> BTreeSet<u64> {
    let mut s: BTreeSet<u64> = state.merged_watched_listings(extra).into_iter().collect();

    for i in 0..mkt.listing_count {
        let (listing_pda, _) =
            Pubkey::find_program_address(&[b"listing", &i.to_le_bytes()], program_id);
        let Ok(data) = rpc.get_account_data(&listing_pda) else {
            continue;
        };
        let Ok(listing) = ListingState::try_deserialize(&mut &data[..]) else {
            continue;
        };
        if let Some(priv_p) = fetch_auction_private(rpc, program_id, listing.listing_id) {
            if let Some(wb) = priv_p.winning_bid {
                if let Ok(bidder) = utils::fetch_winning_bidder(rpc, &wb) {
                    if bidder == self_key {
                        s.insert(listing.listing_id);
                    }
                }
            }
        }
    }

    for n in &state.bid_nonces {
        let (bid_pda, _) = Pubkey::find_program_address(
            &[b"bid", self_key.as_ref(), &n.to_le_bytes()],
            program_id,
        );
        if let Ok(data) = rpc.get_account_data(&bid_pda) {
            if let Ok(bid) = marketplace::state::SealedBid::try_deserialize(&mut &data[..]) {
                if let Some(lid) = bid.listing_id {
                    s.insert(lid);
                }
            }
        }
    }

    s
}

#[derive(Args)]
pub struct WatchBidderArgs {
    /// Wallet for buyer role (default: config keypair)
    #[arg(long = "self")]
    pub self_pubkey: Option<String>,
    /// Also watch these listing ids (repeat or comma-separated)
    #[arg(long, value_delimiter = ',', num_args = 0..)]
    pub listing_id: Vec<u64>,
    /// Skip loading `buyer_agent_state.json` (only `--listing-id` and chain scan for wins)
    #[arg(long, default_value_t = false)]
    pub no_state_file: bool,
    /// Poll interval in seconds
    #[arg(long, default_value = "10")]
    pub poll_secs: u64,
}

pub async fn execute(args: WatchBidderArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let program_id = utils::program_id();

    let self_key = if let Some(s) = &args.self_pubkey {
        Pubkey::from_str(s).context("Invalid --self pubkey")?
    } else {
        utils::load_keypair(&config)?.pubkey()
    };

    let state = if args.no_state_file {
        agent_state::BuyerAgentState::default()
    } else {
        agent_state::load_agent_state()?
    };

    let role = Some(WatchRoleFilter::Bidder);
    let poll_secs = args.poll_secs.max(1);
    let extra_ids = &args.listing_id;

    let cache: Mutex<HashMap<u64, BidderSnapshot>> = Mutex::new(HashMap::new());
    let resolve_latched: Mutex<HashMap<u64, bool>> = Mutex::new(HashMap::new());

    {
        let rpc0 = utils::get_rpc_client(&config);
        let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], &program_id);
        let mkt_data = rpc0.get_account_data(&marketplace_pda)?;
        let mkt: marketplace::state::MarketplaceConfig =
            anchor_lang::AccountDeserialize::try_deserialize(&mut &mkt_data[..])?;
        let ids: Vec<u64> =
            collect_watched_listing_ids(&program_id, self_key, &state, extra_ids, &mkt, &rpc0)
                .into_iter()
                .collect();
        if ids.is_empty() {
            eprintln!("watch-bidder: no listing ids to watch. Add with `agent-state add-listing` after bidding, or `agent-state add-nonce`, or pass --listing-id. Wins are auto-detected.");
        }
        let now = now_ts();
        for id in &ids {
            let (listing_pda, _) =
                Pubkey::find_program_address(&[b"listing", &id.to_le_bytes()], &program_id);
            let Ok(data) = rpc0.get_account_data(&listing_pda) else {
                continue;
            };
            let Ok(listing) = ListingState::try_deserialize(&mut &data[..]) else {
                continue;
            };
            let Some(priv_p) = fetch_auction_private(&rpc0, &program_id, *id) else {
                continue;
            };
            cache
                .lock()
                .await
                .insert(listing.listing_id, (listing.clone(), priv_p.clone()));
            let wb = winning_bidder_for(&rpc0, priv_p.winning_bid);
            maybe_emit_line(
                role,
                &listing,
                now,
                Some(self_key),
                wb,
                "listing_snapshot",
                serde_json::json!({"source":"initial","scope":"watch-bidder"}),
            );
        }
    }

    let mut intv = tokio::time::interval(Duration::from_secs(poll_secs));
    intv.set_missed_tick_behavior(MissedTickBehavior::Delay);
    intv.tick().await;

    loop {
        tokio::select! {
            _ = tokio::signal::ctrl_c() => break,
            _ = intv.tick() => {
                let rpc = utils::get_rpc_client(&config);
                let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], &program_id);
                let mkt_data = match rpc.get_account_data(&marketplace_pda) {
                    Ok(d) => d,
                    Err(_) => continue,
                };
                let mkt: marketplace::state::MarketplaceConfig = match
                    anchor_lang::AccountDeserialize::try_deserialize(&mut &mkt_data[..])
                {
                    Ok(c) => c,
                    Err(_) => continue,
                };

                let st = if args.no_state_file {
                    agent_state::BuyerAgentState::default()
                } else {
                    agent_state::load_agent_state().unwrap_or_default()
                };
                let ids: Vec<u64> = collect_watched_listing_ids(
                    &program_id,
                    self_key,
                    &st,
                    extra_ids,
                    &mkt,
                    &rpc,
                )
                .into_iter()
                .collect();

                for id in ids {
                    let (listing_pda, _) =
                        Pubkey::find_program_address(&[b"listing", &id.to_le_bytes()], &program_id);
                    let Ok(data) = rpc.get_account_data(&listing_pda) else {
                        continue;
                    };
                    let Ok(listing) = ListingState::try_deserialize(&mut &data[..]) else {
                        continue;
                    };
                    let Some(priv_p) = fetch_auction_private(&rpc, &program_id, id) else {
                        continue;
                    };

                    let now = now_ts();
                    let mut guard = cache.lock().await;
                    let prev = guard.get(&listing.listing_id).cloned();
                    guard.insert(
                        listing.listing_id,
                        (listing.clone(), priv_p.clone()),
                    );
                    drop(guard);

                    if let Some((ref p_listing, ref p_priv)) = prev {
                        if !matches!(listing.status, ListingStatus::AuctionOpen) {
                            resolve_latched.lock().await.insert(listing.listing_id, false);
                        }
                        if p_listing.status != listing.status
                            || p_priv.winning_price != priv_p.winning_price
                            || p_priv.winning_bid != priv_p.winning_bid
                            || p_listing.bid_count != listing.bid_count
                        {
                            let wb = winning_bidder_for(&rpc, priv_p.winning_bid);
                            maybe_emit_line(
                                role,
                                &listing,
                                now,
                                Some(self_key),
                                wb,
                                "listing_transition",
                                serde_json::json!({
                                    "from_status": format!("{:?}", p_listing.status),
                                    "to_status": format!("{:?}", listing.status),
                                    "winning_bidder": wb.map(|w| w.to_string()),
                                    "scope": "watch-bidder",
                                }),
                            );
                        }
                    } else {
                        let wb = winning_bidder_for(&rpc, priv_p.winning_bid);
                        maybe_emit_line(
                            role,
                            &listing,
                            now,
                            Some(self_key),
                            wb,
                            "listing_snapshot",
                            serde_json::json!({"scope":"watch-bidder","reason":"new_to_cache"}),
                        );
                    }

                    let wb = winning_bidder_for(&rpc, priv_p.winning_bid);
                    let a = suggested_action::suggested_action(&listing, now, Some(&self_key), wb);
                    if a == RESOLVE_DUE {
                        let mut lat = resolve_latched.lock().await;
                        let latched = lat.entry(listing.listing_id).or_insert(false);
                        if !*latched {
                            *latched = true;
                            let aud = action_audience(&listing, a);
                            if should_emit(role, aud) {
                                let auction_end = utils::listing_auction_end(&listing);
                                let v = serde_json::json!({
                                    "kind": "resolve_due",
                                    "listing_id": listing.listing_id,
                                    "auction_end": auction_end,
                                    "now": now,
                                    "suggested_action": a,
                                    "suggested_for": "all",
                                    "scope": "watch-bidder",
                                });
                                json_line(&v);
                            }
                        }
                    } else {
                        resolve_latched.lock().await.insert(listing.listing_id, false);
                    }
                }
            }
        }
    }

    Ok(())
}
