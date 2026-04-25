use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
use ephemeral_rollups_sdk::consts::{EPHEMERAL_VAULT_ID, MAGIC_PROGRAM_ID};
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

#[derive(Args)]
pub struct PlaceBidArgs {
    /// Listing ID to bid on
    #[arg(long)]
    pub listing_id: u64,
    /// Bid amount in USDC (as a decimal, e.g. 10.5)
    #[arg(long)]
    pub amount: f64,
    /// Nonce of the bid account created with `init-bid`
    #[arg(long)]
    pub nonce: u64,
    /// What you need from the provider (stored on the bid's ephemeral details PDA)
    #[arg(long, default_value = "")]
    pub bidder_need: String,
}

pub async fn execute(args: PlaceBidArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let tee_client = utils::get_tee_rpc_client(&config);
    let program_id = utils::program_id();

    let bidder = keypair.pubkey();
    let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], &program_id);

    let marketplace_data = client.get_account_data(&marketplace_pda)?;
    let marketplace_config: marketplace::state::MarketplaceConfig =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &marketplace_data[..])?;

    let (listing_pda, _) = Pubkey::find_program_address(
        &[b"listing", &args.listing_id.to_le_bytes()],
        &program_id,
    );
    let (bid_pda, _) = Pubkey::find_program_address(
        &[b"bid", bidder.as_ref(), &args.nonce.to_le_bytes()],
        &program_id,
    );
    let (escrow_pda, _) = Pubkey::find_program_address(
        &[b"escrow", &args.listing_id.to_le_bytes()],
        &program_id,
    );
    let (bid_details_pda, _) = Pubkey::find_program_address(
        &[b"bid_meta", bid_pda.as_ref()],
        &program_id,
    );
    let vault = Pubkey::new_from_array(EPHEMERAL_VAULT_ID.to_bytes());
    let magic_program = Pubkey::new_from_array(MAGIC_PROGRAM_ID.to_bytes());

    let bidder_ata = spl_associated_token_account::get_associated_token_address(
        &bidder,
        &marketplace_config.usdc_mint,
    );

    let amount_lamports = (args.amount * 1_000_000.0) as u64;

    let accounts = marketplace::accounts::PlaceBid {
        marketplace: marketplace_pda,
        listing: listing_pda,
        bid: bid_pda,
        escrow_vault: escrow_pda,
        bidder_token_account: bidder_ata,
        usdc_mint: marketplace_config.usdc_mint,
        bidder,
        bid_details: bid_details_pda,
        token_program: spl_token::id(),
        vault,
        magic_program,
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::PlaceBid {
            amount: amount_lamports,
            bidder_need: args.bidder_need.clone(),
        }
        .data(),
    };

    let tee_rpc = utils::tee_rpc_url_for_config(&config);
    println!("Sending bid via Private Ephemeral Rollup (TEE) at {}...", tee_rpc);

    let recent_blockhash = tee_client.get_latest_blockhash()?;
    let tx = Transaction::new_signed_with_payer(&[ix], Some(&bidder), &[&keypair], recent_blockhash);

    let sig = tee_client.send_and_confirm_transaction(&tx)?;
    println!("Bid placed (activated inside TEE)!");
    println!("  Listing: {}", args.listing_id);
    println!("  Amount: {} USDC", args.amount);
    println!("  Bid PDA: {}", bid_pda);
    println!("  Nonce: {}", args.nonce);
    println!("  Signature: {}", sig);

    Ok(())
}
