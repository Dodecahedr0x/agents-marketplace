use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

#[derive(Args)]
pub struct ConfirmDeliveryArgs {
    /// Listing ID to confirm delivery for
    #[arg(long)]
    pub listing_id: u64,
}

pub async fn execute(args: ConfirmDeliveryArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let buyer = keypair.pubkey();
    let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], &program_id);
    let (listing_pda, _) = Pubkey::find_program_address(
        &[b"listing", &args.listing_id.to_le_bytes()],
        &program_id,
    );
    let (escrow_pda, _) = Pubkey::find_program_address(
        &[b"escrow", &args.listing_id.to_le_bytes()],
        &program_id,
    );

    let listing_data = client.get_account_data(&listing_pda)?;
    let listing: marketplace::state::ServiceListing =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &listing_data[..])?;

    let marketplace_data = client.get_account_data(&marketplace_pda)?;
    let marketplace_config: marketplace::state::MarketplaceConfig =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &marketplace_data[..])?;

    let provider_ata = spl_associated_token_account::get_associated_token_address(
        &listing.provider,
        &marketplace_config.usdc_mint,
    );

    let accounts = marketplace::accounts::ConfirmDelivery {
        marketplace: marketplace_pda,
        listing: listing_pda,
        escrow_vault: escrow_pda,
        provider_token_account: provider_ata,
        buyer,
        token_program: spl_token::id(),
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::ConfirmDelivery.data(),
    };

    let recent_blockhash = client.get_latest_blockhash()?;
    let tx = Transaction::new_signed_with_payer(&[ix], Some(&buyer), &[&keypair], recent_blockhash);

    let sig = client.send_and_confirm_transaction(&tx)?;
    println!("Delivery confirmed for listing {}!", args.listing_id);
    println!("  Signature: {}", sig);

    Ok(())
}
