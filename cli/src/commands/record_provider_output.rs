use std::fs;
use std::str::FromStr;

use anchor_lang::{InstructionData, ToAccountMetas};
use anyhow::Context;
use clap::Args;
use marketplace::state::BidDetails;
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

#[derive(Args)]
pub struct RecordProviderOutputArgs {
    /// Listing ID in `AwaitingDelivery` with a resolved winner
    #[arg(long)]
    pub listing_id: u64,
    /// UTF-8 delivery text or links (max 4096 bytes). Ignored if `--output-file` is set.
    #[arg(long)]
    pub output: Option<String>,
    /// Read provider output from this file (UTF-8)
    #[arg(long)]
    pub output_file: Option<String>,
    /// SealedBid account pubkey; required only if the listing has no `winning_bid` (legacy accounts)
    #[arg(long)]
    pub bid_pda: Option<String>,
}

pub async fn execute(args: RecordProviderOutputArgs) -> anyhow::Result<()> {
    let text = match (&args.output_file, &args.output) {
        (Some(path), _) => fs::read_to_string(path)?,
        (None, Some(s)) => s.clone(),
        (None, None) => anyhow::bail!("Provide --output or --output-file"),
    };
    if text.len() > marketplace::state::MAX_PROVIDER_OUTPUT_LEN {
        anyhow::bail!(
            "provider output exceeds {} bytes",
            marketplace::state::MAX_PROVIDER_OUTPUT_LEN
        );
    }

    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let provider = keypair.pubkey();
    let (listing_pda, _) = Pubkey::find_program_address(
        &[b"listing", &args.listing_id.to_le_bytes()],
        &program_id,
    );

    let listing_data = client.get_account_data(&listing_pda)?;
    let listing: marketplace::state::ServiceListing =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &listing_data[..])?;

    let bid_pk = match (listing.winning_bid, args.bid_pda.as_deref()) {
        (Some(w), _) => w,
        (None, Some(s)) => Pubkey::from_str(s).context("Invalid --bid-pda")?,
        (None, None) => anyhow::bail!(
            "This listing has no on-chain winning_bid; pass --bid-pda (SealedBid pubkey)"
        ),
    };

    let (bid_details_pda, _) =
        Pubkey::find_program_address(&[BidDetails::SEED, bid_pk.as_ref()], &program_id);

    let accounts = marketplace::accounts::RecordProviderOutput {
        listing: listing_pda,
        bid: bid_pk,
        bid_details: bid_details_pda,
        provider,
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::RecordProviderOutput { provider_output: text }.data(),
    };

    let recent_blockhash = client.get_latest_blockhash()?;
    let tx = Transaction::new_signed_with_payer(&[ix], Some(&provider), &[&keypair], recent_blockhash);

    let sig = client.send_and_confirm_transaction(&tx)?;
    println!("Recorded provider output for listing {}.", args.listing_id);
    println!("  Bid (SealedBid): {}", bid_pk);
    println!("  Bid meta PDA: {}", bid_details_pda);
    println!("  Signature: {}", sig);

    Ok(())
}
