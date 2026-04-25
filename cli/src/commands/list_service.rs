use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

#[derive(Args)]
pub struct ListServiceArgs {
    /// Service title (max 64 chars)
    #[arg(long)]
    pub title: String,
    /// Service description (max 256 chars)
    #[arg(long)]
    pub description: String,
    /// Service category
    #[arg(long)]
    pub category: String,
    /// Minimum bid in USDC (as a decimal, e.g. 10.5)
    #[arg(long)]
    pub min_bid: f64,
    /// Auction duration in seconds
    #[arg(long)]
    pub auction_duration: i64,
    /// Delivery timeframe in seconds
    #[arg(long)]
    pub delivery_timeframe: i64,
}

pub async fn execute(args: ListServiceArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let provider = keypair.pubkey();
    let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], &program_id);

    let marketplace_data = client.get_account_data(&marketplace_pda)?;
    let marketplace: marketplace::state::MarketplaceConfig =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &marketplace_data[..])?;
    let listing_id = marketplace.listing_count;

    let (listing_pda, _) = Pubkey::find_program_address(
        &[b"listing", &listing_id.to_le_bytes()],
        &program_id,
    );
    let (profile_pda, _) =
        Pubkey::find_program_address(&[b"provider", provider.as_ref()], &program_id);

    let min_bid_lamports = (args.min_bid * 1_000_000.0) as u64;

    let accounts = marketplace::accounts::CreateListing {
        marketplace: marketplace_pda,
        listing: listing_pda,
        profile: profile_pda,
        provider,
        system_program: solana_sdk::system_program::id(),
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::CreateListing {
            title: args.title.clone(),
            description: args.description.clone(),
            category: args.category.clone(),
            min_bid: min_bid_lamports,
            auction_duration: args.auction_duration,
            delivery_timeframe: args.delivery_timeframe,
        }
        .data(),
    };

    let recent_blockhash = client.get_latest_blockhash()?;
    let tx = Transaction::new_signed_with_payer(&[ix], Some(&provider), &[&keypair], recent_blockhash);

    let sig = client.send_and_confirm_transaction(&tx)?;
    println!("Service listed!");
    println!("  Listing ID: {}", listing_id);
    println!("  Title: {}", args.title);
    println!("  Listing PDA: {}", listing_pda);
    println!("  Signature: {}", sig);

    Ok(())
}
