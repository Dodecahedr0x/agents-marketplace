//! Poll all listings whose `provider` matches the configured wallet; JSON lines like `watch-listing`.

use std::collections::HashMap;
use std::str::FromStr;
use std::sync::Arc;

use anchor_lang::AccountDeserialize;
use anyhow::Context;
use clap::Args;
use marketplace::state::ListingAuctionPrivate;
use marketplace::state::ListingState;
use marketplace::state::ListingStatus;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signature::Signer;
use tokio::sync::Mutex;
use tokio::time::{Duration, MissedTickBehavior};

use crate::suggested_action::{self, action_audience, RESOLVE_DUE};
use crate::utils;

use crate::watch_common::{
    fetch_auction_private, json_line, maybe_emit_line, now_ts, should_emit, winning_bidder_for,
    WatchRoleFilter,
};

type ProviderSnapshot = (ListingState, ListingAuctionPrivate);

#[derive(Args)]
pub struct WatchProviderArgs {
    /// Wallet pubkey for role disambiguation (default: keypair from config)
    #[arg(long = "self")]
    pub self_pubkey: Option<String>,
    /// Seconds between full marketplace scans
    #[arg(long, default_value = "10")]
    pub poll_secs: u64,
}

pub async fn execute(args: WatchProviderArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let program_id = utils::program_id();

    let self_key = if let Some(s) = &args.self_pubkey {
        Pubkey::from_str(s).context("Invalid --self pubkey")?
    } else {
        utils::load_keypair(&config)?.pubkey()
    };

    let provider_filter = self_key;
    let poll_secs = args.poll_secs.max(1);
    let role = Some(WatchRoleFilter::Provider);

    let cache: Arc<Mutex<HashMap<u64, ProviderSnapshot>>> = Arc::new(Mutex::new(HashMap::new()));
    let resolve_latched: Arc<Mutex<HashMap<u64, bool>>> = Arc::new(Mutex::new(HashMap::new()));

    let rpc0 = utils::get_rpc_client(&config);
    let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], &program_id);
    let mkt_data = rpc0.get_account_data(&marketplace_pda)?;
    let mkt: marketplace::state::MarketplaceConfig =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &mkt_data[..])?;

    // Initial snapshot for all provider listings
    {
        let now = now_ts();
        for i in 0..mkt.listing_count {
            let (listing_pda, _) =
                Pubkey::find_program_address(&[b"listing", &i.to_le_bytes()], &program_id);
            let Ok(data) = rpc0.get_account_data(&listing_pda) else {
                continue;
            };
            let Ok(listing) = ListingState::try_deserialize(&mut &data[..]) else {
                continue;
            };
            if listing.provider != provider_filter {
                continue;
            }
            let Some(priv_p) = fetch_auction_private(&rpc0, &program_id, i) else {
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
                serde_json::json!({"source":"initial","scope":"watch-provider"}),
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

                for i in 0..mkt.listing_count {
                    let (listing_pda, _) =
                        Pubkey::find_program_address(&[b"listing", &i.to_le_bytes()], &program_id);
                    let Ok(data) = rpc.get_account_data(&listing_pda) else {
                        continue;
                    };
                    let Ok(listing) = ListingState::try_deserialize(&mut &data[..]) else {
                        continue;
                    };
                    if listing.provider != provider_filter {
                        continue;
                    }
                    let Some(priv_p) = fetch_auction_private(&rpc, &program_id, i) else {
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
                            let mut lat = resolve_latched.lock().await;
                            lat.insert(listing.listing_id, false);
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
                                    "winning_bid": priv_p.winning_bid.map(|w| w.to_string()),
                                    "scope": "watch-provider",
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
                            serde_json::json!({"scope":"watch-provider","reason":"new_listing"}),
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
                                    "scope": "watch-provider",
                                });
                                json_line(&v);
                            }
                        }
                    } else {
                        let mut lat = resolve_latched.lock().await;
                        lat.insert(listing.listing_id, false);
                    }
                }
            }
        }
    }

    Ok(())
}
