//! Scan the marketplace for auctions past `auction_end` that still need on-chain resolution.
//! Emits JSON lines; with `--execute` and hints in `buyer_agent_state.json`, calls `resolve_auction` via TEE (same as `resolve-auction`).

use std::time::{SystemTime, UNIX_EPOCH};

use anchor_lang::AccountDeserialize;
use clap::Args;
use marketplace::state::ListingStatus;
use marketplace::state::ServiceListing;
use solana_sdk::pubkey::Pubkey;

use crate::agent_state;
use crate::commands::resolve_auction::send_resolve_transaction;
use crate::utils;
use crate::watch_common::json_line;

fn now_ts() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

#[derive(Args)]
pub struct ResolveKeeperArgs {
    /// Seconds between full scans
    #[arg(long, default_value = "30")]
    pub poll_secs: u64,
    /// Run a single scan and exit
    #[arg(long)]
    pub once: bool,
    /// Send `resolve_auction` when bidder hints exist for a listing
    #[arg(long)]
    pub execute: bool,
    /// Do not read `resolution_hints` from `buyer_agent_state.json` (use `--bidders` + `--listing-id` only)
    #[arg(long)]
    pub no_state_file: bool,
    /// Comma-separated `pubkey:nonce` (overrides state file for this run, same listing as `--listing-id`)
    #[arg(long)]
    pub bidders: Option<String>,
    /// Listing id to resolve when using `--bidders` without state file
    #[arg(long)]
    pub listing_id: Option<u64>,
}

fn scan(
    program_id: &Pubkey,
    rpc: &solana_client::rpc_client::RpcClient,
) -> anyhow::Result<(marketplace::state::MarketplaceConfig, Vec<(u64, ServiceListing)>)> {
    let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], program_id);
    let mkt_data = rpc.get_account_data(&marketplace_pda)?;
    let mkt: marketplace::state::MarketplaceConfig =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &mkt_data[..])?;
    let mut due = Vec::new();
    let now = now_ts();
    for i in 0..mkt.listing_count {
        let (listing_pda, _) = Pubkey::find_program_address(&[b"listing", &i.to_le_bytes()], program_id);
        let Ok(data) = rpc.get_account_data(&listing_pda) else {
            continue;
        };
        let Ok(listing) = ServiceListing::try_deserialize(&mut &data[..]) else {
            continue;
        };
        if listing.status == ListingStatus::AuctionOpen
            && now >= listing.auction_end
            && listing.bid_count > 0
        {
            due.push((listing.listing_id, listing));
        }
    }
    Ok((mkt, due))
}

pub async fn execute(args: ResolveKeeperArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let tee_client = utils::get_tee_rpc_client(&config);
    let program_id = utils::program_id();
    let poll_secs = args.poll_secs.max(1);

    let mut intv = tokio::time::interval(std::time::Duration::from_secs(poll_secs));
    intv.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);

    loop {
        let state = if args.no_state_file {
            agent_state::BuyerAgentState::default()
        } else {
            agent_state::load_agent_state().unwrap_or_default()
        };

        let (_mkt, due) = scan(&program_id, &client)?;
        for (lid, listing) in &due {
            let key = format!("{}", lid);
            let from_state = state
                .resolution_hints
                .get(&key)
                .cloned()
                .unwrap_or_default();
            let from_cli = if args.listing_id == Some(*lid) {
                args.bidders
                    .as_ref()
                    .map(|s| s.split(',').map(|t| t.trim().to_string()).filter(|t| !t.is_empty()).collect())
                    .unwrap_or_default()
            } else {
                vec![]
            };
            let bidders: Vec<String> = if !from_cli.is_empty() {
                from_cli
            } else {
                from_state
            };
            let v = serde_json::json!({
                "kind": "resolve_keeper",
                "listing_id": listing.listing_id,
                "auction_end": listing.auction_end,
                "bid_count": listing.bid_count,
                "now": now_ts(),
                "has_bidder_hint": !bidders.is_empty(),
                "tee_rpc": utils::tee_rpc_url_for_config(&config),
            });
            json_line(&v);

            if args.execute && !bidders.is_empty() {
                match send_resolve_transaction(&client, &tee_client, &keypair, *lid, &bidders) {
                    Ok(sig) => {
                        let ok = serde_json::json!({
                            "kind": "resolve_keeper_executed",
                            "listing_id": lid,
                            "signature": sig.to_string(),
                        });
                        json_line(&ok);
                    }
                    Err(e) => eprintln!("resolve-keeper: execute failed for listing {}: {e}", lid),
                }
            } else if args.execute && bidders.is_empty() {
                eprintln!(
                    "resolve-keeper: --execute for listing {} skipped (add agent-state set-resolution-hint or pass --listing-id and --bidders)",
                    lid
                );
            }
        }

        if args.once {
            break;
        }

        tokio::select! {
            _ = tokio::signal::ctrl_c() => break,
            _ = intv.tick() => {}
        }
    }

    Ok(())
}
