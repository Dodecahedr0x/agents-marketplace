use std::time::{SystemTime, UNIX_EPOCH};

use clap::Args;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signature::Signer;

use crate::suggested_action;
use crate::utils;

#[derive(Args)]
pub struct CheckAuctionArgs {
    /// Listing ID to check
    #[arg(long)]
    pub listing_id: u64,
    /// Print machine-readable JSON (includes `suggested_action`)
    #[arg(long)]
    pub json: bool,
}

fn now_ts() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

pub async fn execute(args: CheckAuctionArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let (listing_pda, _) =
        Pubkey::find_program_address(&[b"listing", &args.listing_id.to_le_bytes()], &program_id);
    let (private_pda, _) = Pubkey::find_program_address(
        &[b"listing-sec", &args.listing_id.to_le_bytes()],
        &program_id,
    );

    let listing_data = client.get_account_data(&listing_pda)?;
    let listing: marketplace::state::ListingState =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &listing_data[..])?;
    let private_data = client.get_account_data(&private_pda)?;
    let private: marketplace::state::ListingAuctionPrivate =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &private_data[..])?;

    let self_key = utils::load_keypair(&config).ok().map(|k| k.pubkey());
    let now = now_ts();
    let winning_bidder = private
        .winning_bid
        .and_then(|wb| utils::fetch_winning_bidder(&client, &wb).ok());
    let suggested =
        suggested_action::suggested_action(&listing, now, self_key.as_ref(), winning_bidder);
    let auction_end = utils::listing_auction_end(&listing);

    if args.json {
        let v = serde_json::json!({
            "listing_id": listing.listing_id,
            "title": listing.title,
            "provider": listing.provider.to_string(),
            "category": listing.category,
            "min_bid_micro": listing.min_bid,
            "status": format!("{:?}", listing.status),
            "bid_count": listing.bid_count,
            "auction_start": listing.auction_start,
            "auction_duration": listing.auction_duration,
            "auction_end": auction_end,
            "winning_bidder": winning_bidder.map(|w| w.to_string()),
            "winning_bid": private.winning_bid.map(|w| w.to_string()),
            "winning_price_micro": private.winning_price,
            "second_highest_bid_micro": private.second_highest_bid,
            "now": now,
            "self_pubkey": self_key.map(|k| k.to_string()),
            "suggested_action": suggested,
        });
        println!("{}", serde_json::to_string_pretty(&v)?);
        return Ok(());
    }

    println!("Listing #{}", listing.listing_id);
    println!("  Title: {}", listing.title);
    println!("  Provider: {}", listing.provider);
    println!("  Category: {}", listing.category);
    println!("  Min Bid: {} USDC", listing.min_bid as f64 / 1_000_000.0);
    println!("  Status: {:?}", listing.status);
    println!("  Bid Count: {}", listing.bid_count);
    println!("  Suggested action: {suggested}");

    if listing.auction_start > 0 || listing.auction_duration > 0 {
        println!("  Auction Start: {}", listing.auction_start);
        println!("  Auction End: {}", auction_end);
    }

    if let Some(wb) = winning_bidder {
        println!("  Winning bidder: {}", wb);
    }
    if let Some(b) = private.winning_bid {
        println!("  Winning SealedBid: {}", b);
    }
    println!(
        "  Vickrey price (winning) / second-highest: {} / {} USDC",
        private.winning_price as f64 / 1_000_000.0,
        private.second_highest_bid as f64 / 1_000_000.0
    );

    Ok(())
}
