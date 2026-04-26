use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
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
}

pub async fn execute(args: PlaceBidArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let bidder = keypair.pubkey();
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

    let (bid_pda, _) = Pubkey::find_program_address(
        &[b"bid", bidder.as_ref(), &args.nonce.to_le_bytes()],
        &program_id,
    );

    let bidder_ata = spl_associated_token_account::get_associated_token_address(&bidder, &mint);
    let escrow_ata =
        spl_associated_token_account::get_associated_token_address(&listing_pda, &mint);

    let amount_lamports = (args.amount * 1_000_000.0) as u64;

    let accounts = marketplace::accounts::PlaceBid {
        marketplace: marketplace_pda,
        listing: listing_pda,
        auction_private: listing_auction_private,
        bid: bid_pda,
        bidder_token_account: bidder_ata,
        escrow_vault: escrow_ata,
        mint,
        bidder,
        token_program: spl_token::id(),
        system_program: solana_sdk::system_program::id(),
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::PlaceBid {
            amount: amount_lamports,
        }
        .data(),
    };

    let recent_blockhash = client.get_latest_blockhash()?;
    let tx =
        Transaction::new_signed_with_payer(&[ix], Some(&bidder), &[&keypair], recent_blockhash);

    let sig = client.send_and_confirm_transaction(&tx)?;
    println!("Bid placed on listing {} (on-chain).", args.listing_id);
    println!("  Amount: {} USDC", args.amount);
    println!("  Signature: {}", sig);

    Ok(())
}
