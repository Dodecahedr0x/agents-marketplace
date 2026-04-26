use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
use solana_client::rpc_client::RpcClient;
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signature::{Keypair, Signature};
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

#[derive(Args)]
pub struct ResolveListingArgs {
    /// Listing ID to resolve after the auction end time
    #[arg(long)]
    pub listing_id: u64,
}

pub fn send_resolve_listing_transaction(
    client: &RpcClient,
    keypair: &Keypair,
    listing_id: u64,
) -> anyhow::Result<Signature> {
    let program_id = utils::program_id();
    let payer = keypair.pubkey();
    let (listing_pda, _) =
        Pubkey::find_program_address(&[b"listing", &listing_id.to_le_bytes()], &program_id);
    let (auction_private, _) =
        Pubkey::find_program_address(&[b"listing-sec", &listing_id.to_le_bytes()], &program_id);
    let accounts = marketplace::accounts::ResolveListing {
        listing: listing_pda,
        auction_private,
    };
    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::ResolveListing {}.data(),
    };
    let recent_blockhash = client.get_latest_blockhash()?;
    let tx = Transaction::new_signed_with_payer(&[ix], Some(&payer), &[&keypair], recent_blockhash);
    Ok(client.send_and_confirm_transaction(&tx)?)
}

pub async fn execute(args: ResolveListingArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);

    let sig = send_resolve_listing_transaction(&client, &keypair, args.listing_id)?;
    println!(
        "Listing {} resolved (Vickrey fields were updated during bidding).",
        args.listing_id
    );
    println!("  Signature: {}", sig);

    Ok(())
}
