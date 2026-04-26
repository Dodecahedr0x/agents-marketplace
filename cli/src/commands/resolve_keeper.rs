//! Scan the marketplace for `AuctionOpen` listings past `auction_start + auction_duration`
//! that still need `resolve_listing`. Emits JSON lines; with `--execute`, calls `resolve-listing`.

use std::time::{SystemTime, UNIX_EPOCH};

use anchor_lang::AccountDeserialize;
use clap::Args;
use marketplace::state::ListingState;
use marketplace::state::ListingStatus;
use solana_sdk::pubkey::Pubkey;

use crate::commands::resolve_listing::send_resolve_listing_transaction;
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
    /// Send `resolve_listing` for each due listing (any wallet can pay fees)
    #[arg(long)]
    pub execute: bool,
}

fn scan(
    program_id: &Pubkey,
    rpc: &solana_client::rpc_client::RpcClient,
) -> anyhow::Result<(
    marketplace::state::MarketplaceConfig,
    Vec<(u64, ListingState)>,
)> {
    let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], program_id);
    let mkt_data = rpc.get_account_data(&marketplace_pda)?;
    let mkt: marketplace::state::MarketplaceConfig =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &mkt_data[..])?;
    let mut due = Vec::new();
    let now = now_ts();
    for i in 0..mkt.listing_count {
        let (listing_pda, _) =
            Pubkey::find_program_address(&[b"listing", &i.to_le_bytes()], program_id);
        let Ok(data) = rpc.get_account_data(&listing_pda) else {
            continue;
        };
        let Ok(listing) = ListingState::try_deserialize(&mut &data[..]) else {
            continue;
        };
        let auction_end = utils::listing_auction_end(&listing);
        if listing.status == ListingStatus::AuctionOpen
            && now >= auction_end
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
    let program_id = utils::program_id();
    let poll_secs = args.poll_secs.max(1);

    let mut intv = tokio::time::interval(std::time::Duration::from_secs(poll_secs));
    intv.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);

    loop {
        let (_mkt, due) = scan(&program_id, &client)?;
        for (lid, listing) in &due {
            let auction_end = utils::listing_auction_end(listing);
            let v = serde_json::json!({
                "kind": "resolve_keeper",
                "listing_id": listing.listing_id,
                "auction_end": auction_end,
                "bid_count": listing.bid_count,
                "now": now_ts(),
            });
            json_line(&v);

            if args.execute {
                match send_resolve_listing_transaction(&client, &keypair, *lid) {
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
