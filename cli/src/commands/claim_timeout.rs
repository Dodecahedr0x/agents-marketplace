use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

#[derive(Args)]
pub struct ClaimTimeoutArgs {
    /// Listing ID to claim timeout for
    #[arg(long)]
    pub listing_id: u64,
}

pub async fn execute(args: ClaimTimeoutArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let provider = keypair.pubkey();
    let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], &program_id);
    let (listing_pda, _) = Pubkey::find_program_address(
        &[b"listing", &args.listing_id.to_le_bytes()],
        &program_id,
    );
    let (escrow_pda, _) = Pubkey::find_program_address(
        &[b"escrow", &args.listing_id.to_le_bytes()],
        &program_id,
    );

    let marketplace_data = client.get_account_data(&marketplace_pda)?;
    let marketplace_config: marketplace::state::MarketplaceConfig =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &marketplace_data[..])?;

    let provider_ata = spl_associated_token_account::get_associated_token_address(
        &provider,
        &marketplace_config.usdc_mint,
    );

    let accounts = marketplace::accounts::ClaimTimeout {
        marketplace: marketplace_pda,
        listing: listing_pda,
        escrow_vault: escrow_pda,
        provider_token_account: provider_ata,
        provider,
        token_program: spl_token::id(),
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::ClaimTimeout.data(),
    };

    let recent_blockhash = client.get_latest_blockhash()?;
    let tx =
        Transaction::new_signed_with_payer(&[ix], Some(&provider), &[&keypair], recent_blockhash);

    let sig = client.send_and_confirm_transaction(&tx)?;
    println!("Timeout claimed for listing {}!", args.listing_id);
    println!("  Signature: {}", sig);

    Ok(())
}
