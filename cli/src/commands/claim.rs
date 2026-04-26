use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

#[derive(Args)]
pub struct ClaimArgs {
    /// Listing ID in `AwaitingDelivery` (after the delivery period has passed)
    #[arg(long)]
    pub listing_id: u64,
}

pub async fn execute(args: ClaimArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let payer = keypair.pubkey();
    let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], &program_id);
    let (listing_pda, _) =
        Pubkey::find_program_address(&[b"listing", &args.listing_id.to_le_bytes()], &program_id);
    let (listing_auction_private, _) = Pubkey::find_program_address(
        &[b"listing-sec", &args.listing_id.to_le_bytes()],
        &program_id,
    );

    let listing_data = client.get_account_data(&listing_pda)?;
    let listing: marketplace::state::ListingState =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &listing_data[..])?;
    let mint = listing.mint;
    let provider = listing.provider;

    let escrow_vault =
        spl_associated_token_account::get_associated_token_address(&listing_pda, &mint);
    let provider_token_account =
        spl_associated_token_account::get_associated_token_address(&provider, &mint);

    let accounts = marketplace::accounts::Claim {
        marketplace: marketplace_pda,
        listing: listing_pda,
        auction_private: listing_auction_private,
        escrow_vault,
        provider_token_account,
        mint,
        provider,
        token_program: spl_token::id(),
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::Claim {}.data(),
    };

    let recent_blockhash = client.get_latest_blockhash()?;
    let tx = Transaction::new_signed_with_payer(&[ix], Some(&payer), &[&keypair], recent_blockhash);

    let sig = client.send_and_confirm_transaction(&tx)?;
    println!(
        "Claim executed for listing {} (funds to provider, fee to marketplace).",
        args.listing_id
    );
    println!("  Signature: {}", sig);

    Ok(())
}
