use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;
use std::str::FromStr;
use std::time::{SystemTime, UNIX_EPOCH};

use crate::utils;

const PERM_PROG: &str = "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1";
/// Default devnet USDC (6 decimals) — pass `--mint` to use another token.
const DEFAULT_DEVNET_USDC: &str = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

#[derive(Args)]
pub struct ListServiceArgs {
    /// Service title (max 64 chars)
    #[arg(long)]
    pub title: String,
    /// Service description (max 512 chars)
    #[arg(long)]
    pub description: String,
    /// Service category
    #[arg(long)]
    pub category: String,
    /// Minimum bid in USDC (as a decimal, e.g. 10.5)
    #[arg(long)]
    pub min_bid: f64,
    /// When the listing auction window starts (Unix seconds). Default: now
    #[arg(long)]
    pub start_time: Option<i64>,
    /// Auction duration in seconds
    #[arg(long)]
    pub auction_duration: i64,
    /// Delivery timeframe in seconds
    #[arg(long)]
    pub delivery_timeframe: i64,
    /// SPL token mint (base58) for bids and escrow
    #[arg(long, default_value = DEFAULT_DEVNET_USDC)]
    pub mint: String,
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

    let (listing_pda, _) =
        Pubkey::find_program_address(&[b"listing", &listing_id.to_le_bytes()], &program_id);
    let (listing_auction_private_pda, _) =
        Pubkey::find_program_address(&[b"listing-sec", &listing_id.to_le_bytes()], &program_id);
    let min_bid_lamports = (args.min_bid * 1_000_000.0) as u64;

    let mint = Pubkey::from_str(&args.mint).map_err(|e| anyhow::anyhow!("Invalid --mint: {e}"))?;
    let escrow_vault =
        spl_associated_token_account::get_associated_token_address(&listing_pda, &mint);
    let permission_program: Pubkey = PERM_PROG.parse()?;
    let (private_permission, _) = Pubkey::find_program_address(
        &[b"permission:", listing_auction_private_pda.as_ref()],
        &permission_program,
    );

    let start_time = if let Some(t) = args.start_time {
        t
    } else {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs() as i64)
            .unwrap_or(0)
    };

    let args_struct = marketplace::instructions::CreateListingArgs {
        title: args.title.clone(),
        description: args.description.clone(),
        category: args.category.clone(),
        min_bid: min_bid_lamports,
        start_time,
        auction_duration: args.auction_duration,
        delivery_timeframe: args.delivery_timeframe,
    };

    let accounts = marketplace::accounts::CreateListing {
        marketplace: marketplace_pda,
        listing: listing_pda,
        listing_auction_private: listing_auction_private_pda,
        escrow_vault,
        provider,
        mint,
        private_permission,
        permission_program,
        token_program: spl_token::id(),
        associated_token_program: spl_associated_token_account::ID,
        system_program: solana_sdk::system_program::id(),
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::CreateListing { args: args_struct }.data(),
    };

    let recent_blockhash = client.get_latest_blockhash()?;
    let tx =
        Transaction::new_signed_with_payer(&[ix], Some(&provider), &[&keypair], recent_blockhash);

    let sig = client.send_and_confirm_transaction(&tx)?;
    println!("Service listed!");
    println!("  Listing ID: {}", listing_id);
    println!("  Title: {}", args.title);
    println!("  Listing PDA: {}", listing_pda);
    println!("  Signature: {}", sig);

    Ok(())
}
