use std::str::FromStr;

use anchor_lang::AccountDeserialize;
use anyhow::Context;
use clap::{Args, ValueEnum};
use marketplace::state::{ListingAuctionPrivate, ListingState};
use serde::Serialize;
use solana_sdk::pubkey::Pubkey;

use crate::utils;

#[derive(Clone, Copy, Debug, ValueEnum)]
pub enum ListSort {
    /// By listing id ascending
    ListingId,
    /// Soonest `auction_end` first (0 ends sort last)
    AuctionEnd,
    /// Latest `auction_end` first
    AuctionEndDesc,
}

#[derive(Args)]
pub struct ListServicesArgs {
    /// Print JSON array (for agents); default is a human table
    #[arg(long)]
    pub json: bool,
    /// Only listings from this provider wallet (base58)
    #[arg(long)]
    pub provider: Option<String>,
    /// Case-insensitive substring match on title or description
    #[arg(long)]
    pub search: Option<String>,
    /// Filter by on-chain status (e.g. `AuctionOpen`, `AwaitingDelivery`)
    #[arg(long)]
    pub status: Option<String>,
    /// Filter by category (substring, case-insensitive)
    #[arg(long)]
    pub category: Option<String>,
    #[arg(long, value_enum)]
    pub sort: Option<ListSort>,
}

#[derive(Serialize)]
struct ListingRow {
    listing_id: u64,
    title: String,
    description: String,
    category: String,
    min_bid_micro: u64,
    status: String,
    provider: String,
    bid_count: u16,
    auction_start: i64,
    auction_duration: i64,
    auction_end: i64,
    winning_bidder: Option<String>,
    winning_bid: Option<String>,
    winning_price_micro: u64,
}

pub async fn execute(args: ListServicesArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let provider_filter: Option<Pubkey> = match &args.provider {
        Some(s) => Some(Pubkey::from_str(s).context("Invalid --provider pubkey")?),
        None => None,
    };

    let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], &program_id);

    let marketplace_data = client.get_account_data(&marketplace_pda)?;
    let marketplace: marketplace::state::MarketplaceConfig =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &marketplace_data[..])?;

    if marketplace.listing_count == 0 {
        if args.json {
            println!("[]");
        } else {
            println!("No listings found.");
        }
        return Ok(());
    }

    let mut raw: Vec<(ListingState, ListingAuctionPrivate, String)> = Vec::new();

    for i in 0..marketplace.listing_count {
        let (listing_pda, _) =
            Pubkey::find_program_address(&[b"listing", &i.to_le_bytes()], &program_id);
        let (private_pda, _) =
            Pubkey::find_program_address(&[b"listing-sec", &i.to_le_bytes()], &program_id);

        let (Ok(state_data), Ok(priv_data)) = (
            client.get_account_data(&listing_pda),
            client.get_account_data(&private_pda),
        ) else {
            continue;
        };
        let (Ok(listing), Ok(auction_private)) = (
            marketplace::state::ListingState::try_deserialize(&mut &state_data[..]),
            marketplace::state::ListingAuctionPrivate::try_deserialize(&mut &priv_data[..]),
        ) else {
            continue;
        };
        if let Some(pk) = provider_filter {
            if listing.provider != pk {
                continue;
            }
        }
        let status_s = format!("{:?}", listing.status);
        if let Some(ref want) = args.status {
            if !status_s.eq_ignore_ascii_case(want) {
                continue;
            }
        }
        if let Some(ref q) = args.search {
            let q = q.to_lowercase();
            if !listing.title.to_lowercase().contains(&q)
                && !listing.description.to_lowercase().contains(&q)
            {
                continue;
            }
        }
        if let Some(ref c) = args.category {
            if !listing.category.to_lowercase().contains(&c.to_lowercase()) {
                continue;
            }
        }
        raw.push((listing, auction_private, status_s));
    }

    if let Some(s) = args.sort {
        match s {
            ListSort::ListingId => raw.sort_by_key(|(l, _, _)| l.listing_id),
            ListSort::AuctionEnd => {
                raw.sort_by_key(|(l, _, _)| utils::listing_auction_end(l));
            }
            ListSort::AuctionEndDesc => {
                raw.sort_by_key(|(l, _, _)| std::cmp::Reverse(utils::listing_auction_end(l)))
            }
        }
    }

    let mut rows: Vec<ListingRow> = Vec::new();
    for (listing, auction_private, status_s) in raw {
        let auction_end = utils::listing_auction_end(&listing);
        let winning_bidder = auction_private
            .winning_bid
            .and_then(|wb| utils::fetch_winning_bidder(&client, &wb).ok())
            .map(|p| p.to_string());
        rows.push(ListingRow {
            listing_id: listing.listing_id,
            title: listing.title.clone(),
            description: listing.description.clone(),
            category: listing.category.clone(),
            min_bid_micro: listing.min_bid,
            status: status_s,
            provider: listing.provider.to_string(),
            bid_count: listing.bid_count,
            auction_start: listing.auction_start,
            auction_duration: listing.auction_duration,
            auction_end,
            winning_bidder,
            winning_bid: auction_private.winning_bid.map(|w| w.to_string()),
            winning_price_micro: auction_private.winning_price,
        });
    }

    if args.json {
        println!("{}", serde_json::to_string_pretty(&rows)?);
        return Ok(());
    }

    println!(
        "{:<4} {:<30} {:<15} {:<12} {:<15} {}",
        "ID", "Title", "Category", "Min Bid", "Status", "Provider"
    );
    println!("{}", "-".repeat(100));

    for listing in &rows {
        println!(
            "{:<4} {:<30} {:<15} {:<12.2} {:<15} {}",
            listing.listing_id,
            truncate(&listing.title, 28),
            truncate(&listing.category, 13),
            listing.min_bid_micro as f64 / 1_000_000.0,
            listing.status,
            &listing.provider[..8.min(listing.provider.len())],
        );
    }

    Ok(())
}

fn truncate(s: &str, max: usize) -> String {
    if s.len() > max {
        format!("{}...", &s[..max - 3])
    } else {
        s.to_string()
    }
}
