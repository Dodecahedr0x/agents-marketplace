use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
use ephemeral_rollups_sdk::ephemeral_accounts::rent;
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

/// Default = [`marketplace::state::BidDetails::min_ephemeral_data_len`].
const DEFAULT_EPHEMERAL_DATA_LEN: u32 = marketplace::state::BidDetails::min_ephemeral_data_len();

#[derive(Args)]
pub struct InitBidArgs {
    /// Unique nonce for this bid (allows multiple bids per bidder)
    #[arg(long)]
    pub nonce: u64,
    /// Byte length for the bid-details ephemeral account on ER (min = full details payload; larger reserves more for future use; bid PDA is prefunded for `rent` at this size).
    #[arg(long, default_value_t = DEFAULT_EPHEMERAL_DATA_LEN)]
    pub ephemeral_data_len: u32,
}

pub async fn execute(args: InitBidArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let bidder = keypair.pubkey();
    let (bid_pda, _) = Pubkey::find_program_address(
        &[b"bid", bidder.as_ref(), &args.nonce.to_le_bytes()],
        &program_id,
    );

    // Permission PDA is derived by the Permission Program
    let permission_program_id: Pubkey = "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        .parse()
        .unwrap();
    let (permission_pda, _) =
        Pubkey::find_program_address(&[b"permission:", bid_pda.as_ref()], &permission_program_id);

    let accounts = marketplace::accounts::InitBid {
        bid: bid_pda,
        bid_permission: permission_pda,
        permission_program: permission_program_id,
        bidder,
        system_program: solana_sdk::system_program::id(),
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::InitBid {
            nonce: args.nonce,
            ephemeral_data_len: args.ephemeral_data_len,
        }
        .data(),
    };

    let recent_blockhash = client.get_latest_blockhash()?;
    let tx =
        Transaction::new_signed_with_payer(&[ix], Some(&bidder), &[&keypair], recent_blockhash);

    let sig = client.send_and_confirm_transaction(&tx)?;
    let prefund = rent(args.ephemeral_data_len);
    println!("Bid account initialized!");
    println!("  Nonce: {}", args.nonce);
    println!(
        "  Ephemeral data len: {} (prefunded {} lamports to bid PDA for ER rent)",
        args.ephemeral_data_len, prefund
    );
    println!("  Bid PDA: {}", bid_pda);
    println!("  Permission: {}", permission_pda);
    println!("  Signature: {}", sig);
    println!("\nUse `place-bid` to activate this bid on the listing (public Solana). Optional: delegate accounts via the program `delegate` instruction for ER workflows.");

    Ok(())
}
