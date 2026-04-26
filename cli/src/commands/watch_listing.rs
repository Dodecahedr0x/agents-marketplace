//! WebSocket + timer subscription for agent automation (stdout: one JSON object per line).

use anchor_lang::AccountDeserialize;
use anyhow::Context;
use clap::Args;
use futures_util::StreamExt;
use marketplace::state::ListingAuctionPrivate;
use marketplace::state::ListingState;
use marketplace::state::ListingStatus;
use solana_client::nonblocking::pubsub_client::PubsubClient;
use solana_client::rpc_config::RpcAccountInfoConfig;
use solana_sdk::commitment_config::CommitmentConfig;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signature::Signer;
use std::str::FromStr;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tokio::sync::Mutex;
use tokio::time::{Duration, MissedTickBehavior};

use crate::suggested_action::{self, action_audience, RESOLVE_DUE};
use crate::utils;
use crate::watch_common::{
    fetch_auction_private, http_to_ws, json_line, maybe_emit_line, now_ts, should_emit,
    winning_bidder_for, WatchRoleFilter,
};

type Snapshot = (ListingState, ListingAuctionPrivate);

#[derive(Args)]
pub struct WatchListingArgs {
    /// Service listing id
    #[arg(long)]
    pub listing_id: u64,
    /// Only print lines that apply to this role
    #[arg(long, value_enum)]
    pub role: Option<WatchRoleFilter>,
    /// Wallet pubkey for next-step disambiguation (default: from config keypair if `--role` is set)
    #[arg(long = "self")]
    pub self_pubkey: Option<String>,
    /// Optional SealedBid pubkey — subscribes to `bid-details` PDA for `provider_output` changes (rollup account; public RPC may be a no-op)
    #[arg(long)]
    pub bid_pda: Option<String>,
    /// Poll interval for the off-chain `resolve_due` signal (seconds)
    #[arg(long, default_value = "10")]
    pub poll_secs: u64,
}

pub(crate) fn bid_details_pda(bid: &Pubkey) -> (Pubkey, u8) {
    Pubkey::find_program_address(
        &[marketplace::state::BidDetails::SEED, bid.as_ref()],
        &utils::program_id(),
    )
}

pub async fn execute(args: WatchListingArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let program_id = utils::program_id();
    let (listing_pda, _) =
        Pubkey::find_program_address(&[b"listing", &args.listing_id.to_le_bytes()], &program_id);

    let self_key: Option<Pubkey> = if let Some(s) = &args.self_pubkey {
        Some(Pubkey::from_str(s).context("Invalid --self pubkey")?)
    } else if args.role.is_some() {
        Some(utils::load_keypair(&config)?.pubkey())
    } else {
        utils::load_keypair(&config).ok().map(|k| k.pubkey())
    };

    let role = args.role;
    let listing_id = args.listing_id;
    let poll_secs = args.poll_secs.max(1);

    let ws_url = http_to_ws(&config.rpc_url);

    let last_listing: Arc<Mutex<Option<Snapshot>>> = Arc::new(Mutex::new(None));
    let resolve_due_latched: Arc<AtomicBool> = Arc::new(AtomicBool::new(false));

    // --- optional bid_meta (own PubsubClient so the stream is 'static in the task)
    let bid_handle = if let Some(ref s) = args.bid_pda {
        let bid_pk = Pubkey::from_str(s).context("Invalid --bid-pda")?;
        let (meta_pda, _) = bid_details_pda(&bid_pk);
        let bid_cfg = RpcAccountInfoConfig {
            commitment: Some(CommitmentConfig::confirmed()),
            min_context_slot: None,
            data_slice: None,
            ..Default::default()
        };
        let ws_b = ws_url.clone();
        let last_output = Arc::new(Mutex::new(None::<bool>));
        let last_out = last_output;
        let cfg_poll = config.clone();
        Some(tokio::spawn(async move {
            let pubsub = match PubsubClient::new(&ws_b).await {
                Ok(c) => c,
                Err(_) => return,
            };
            let (mut bid_stream, _unsub_b) =
                match pubsub.account_subscribe(&meta_pda, Some(bid_cfg)).await {
                    Ok(s) => s,
                    Err(_) => return,
                };
            let rpc = utils::get_rpc_client(&cfg_poll);
            while bid_stream.next().await.is_some() {
                let data = match rpc.get_account_data(&meta_pda) {
                    Ok(d) => d,
                    Err(_) => continue,
                };
                let ready = if data.len() > 8 {
                    marketplace::state::BidDetails::read(&data[8..])
                        .map(|d| !d.provider_output.is_empty())
                        .unwrap_or(false)
                } else {
                    false
                };
                let mut prev = last_out.lock().await;
                if prev.is_none() || *prev != Some(ready) {
                    let v = serde_json::json!({
                        "kind": "bid_details_update",
                        "bid_pda": bid_pk.to_string(),
                        "bid_details_pda": meta_pda.to_string(),
                        "provider_output_non_empty": ready,
                        "now": now_ts(),
                    });
                    *prev = Some(ready);
                    json_line(&v);
                }
            }
        }))
    } else {
        None
    };

    // --- listing
    let listing_cfg = RpcAccountInfoConfig {
        commitment: Some(CommitmentConfig::confirmed()),
        min_context_slot: None,
        data_slice: None,
        ..Default::default()
    };
    let last_listing2 = last_listing.clone();
    let latch2 = resolve_due_latched.clone();
    let cfg_l = config.clone();
    let ws_l = ws_url.clone();
    let program_id_l = program_id;
    let h_listing = tokio::spawn(async move {
        let pubsub = match PubsubClient::new(&ws_l).await {
            Ok(c) => c,
            Err(e) => {
                eprintln!("listing pubsub connect failed: {e}");
                return;
            }
        };
        let (mut listing_stream, _unsub_l) = match pubsub
            .account_subscribe(&listing_pda, Some(listing_cfg))
            .await
        {
            Ok(s) => s,
            Err(e) => {
                eprintln!("listing account_subscribe failed: {e}");
                return;
            }
        };
        let rpc = utils::get_rpc_client(&cfg_l);
        while (listing_stream.next().await).is_some() {
            let data = match rpc.get_account_data(&listing_pda) {
                Ok(d) => d,
                Err(_) => continue,
            };
            let listing: ListingState = match ListingState::try_deserialize(&mut &data[..]) {
                Ok(l) => l,
                Err(_) => continue,
            };
            if listing.listing_id != listing_id {
                continue;
            }
            let private = match fetch_auction_private(&rpc, &program_id_l, listing_id) {
                Some(p) => p,
                None => continue,
            };
            let now = now_ts();
            let prev = last_listing2
                .lock()
                .await
                .replace((listing.clone(), private.clone()));
            if !matches!(listing.status, ListingStatus::AuctionOpen) {
                latch2.store(false, Ordering::Relaxed);
            }
            let wb = winning_bidder_for(&rpc, private.winning_bid);
            if let Some((ref p_listing, ref p_priv)) = prev {
                if p_listing.status != listing.status
                    || p_priv.winning_bid != private.winning_bid
                    || p_priv.winning_price != private.winning_price
                {
                    maybe_emit_line(
                        role,
                        &listing,
                        now,
                        self_key,
                        wb,
                        "listing_transition",
                        serde_json::json!({
                            "from_status": format!("{:?}", p_listing.status),
                            "to_status": format!("{:?}", listing.status),
                            "winning_bidder": wb.map(|w| w.to_string()),
                        }),
                    );
                }
            } else {
                maybe_emit_line(
                    role,
                    &listing,
                    now,
                    self_key,
                    wb,
                    "listing_snapshot",
                    serde_json::json!({}),
                );
            }
        }
    });

    // --- poll
    let last_listing3 = last_listing.clone();
    let latch3 = resolve_due_latched;
    let cfg_p = config.clone();
    let program_id_p = program_id;
    let h_poll = tokio::spawn(async move {
        let rpc = utils::get_rpc_client(&cfg_p);
        let mut intv = tokio::time::interval(Duration::from_secs(poll_secs));
        intv.set_missed_tick_behavior(MissedTickBehavior::Delay);
        intv.tick().await;
        loop {
            intv.tick().await;
            let data = match rpc.get_account_data(&listing_pda) {
                Ok(d) => d,
                Err(_) => continue,
            };
            let listing: ListingState = match ListingState::try_deserialize(&mut &data[..]) {
                Ok(l) => l,
                Err(_) => continue,
            };
            if listing.listing_id != listing_id {
                continue;
            }
            let _private = match fetch_auction_private(&rpc, &program_id_p, listing_id) {
                Some(p) => p,
                None => continue,
            };
            let now = now_ts();
            *last_listing3.lock().await = Some((listing.clone(), _private.clone()));
            let wb = winning_bidder_for(&rpc, _private.winning_bid);
            let a = suggested_action::suggested_action(&listing, now, self_key.as_ref(), wb);
            if a == RESOLVE_DUE {
                if !latch3.load(Ordering::Relaxed) {
                    latch3.store(true, Ordering::Relaxed);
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
                        });
                        json_line(&v);
                    }
                }
            } else {
                latch3.store(false, Ordering::Relaxed);
            }
        }
    });

    // initial snapshot
    {
        let rpc0 = utils::get_rpc_client(&config);
        if let Ok(data) = rpc0.get_account_data(&listing_pda) {
            if let Ok(listing) = ListingState::try_deserialize(&mut &data[..]) {
                if let Some(p) = fetch_auction_private(&rpc0, &program_id, listing_id) {
                    let wb = winning_bidder_for(&rpc0, p.winning_bid);
                    *last_listing.lock().await = Some((listing.clone(), p));
                    maybe_emit_line(
                        role,
                        &listing,
                        now_ts(),
                        self_key,
                        wb,
                        "listing_snapshot",
                        serde_json::json!({"source":"initial"}),
                    );
                }
            }
        }
    }

    tokio::signal::ctrl_c()
        .await
        .context("wait for interrupt")?;
    h_listing.abort();
    h_poll.abort();
    if let Some(h) = bid_handle {
        h.abort();
    }
    Ok(())
}
