use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

#[derive(Args)]
pub struct LeaveFeedbackArgs {
    /// Listing ID to leave feedback for
    #[arg(long)]
    pub listing_id: u64,
    /// Score (1-5)
    #[arg(long)]
    pub score: u8,
    /// SealedBid pubkey (defaults to `listing.winning_bid`)
    #[arg(long)]
    pub bid: Option<String>,
}

pub async fn execute(args: LeaveFeedbackArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let buyer = keypair.pubkey();
    let (listing_pda, _) =
        Pubkey::find_program_address(&[b"listing", &args.listing_id.to_le_bytes()], &program_id);
    let (auction_private_pda, _) = Pubkey::find_program_address(
        &[b"listing-sec", &args.listing_id.to_le_bytes()],
        &program_id,
    );

    let listing_data = client.get_account_data(&listing_pda)?;
    let listing: marketplace::state::ListingState =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &listing_data[..])?;

    let private_data = client.get_account_data(&auction_private_pda)?;
    let private: marketplace::state::ListingAuctionPrivate =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &private_data[..])?;

    let bid_pk: Pubkey = match (&args.bid, private.winning_bid) {
        (Some(s), _) => s.parse()?,
        (None, Some(b)) => b,
        (None, None) => {
            anyhow::bail!("Pass --bid (SealedBid pubkey) or ensure listing has a winning bid")
        }
    };

    let (profile_pda, _) =
        Pubkey::find_program_address(&[b"provider", listing.provider.as_ref()], &program_id);

    let accounts = marketplace::accounts::LeaveFeedback {
        listing: listing_pda,
        auction_private: auction_private_pda,
        profile: profile_pda,
        bid: bid_pk,
        bidder: buyer,
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::LeaveFeedback { score: args.score }.data(),
    };

    let recent_blockhash = client.get_latest_blockhash()?;
    let tx = Transaction::new_signed_with_payer(&[ix], Some(&buyer), &[&keypair], recent_blockhash);

    let sig = client.send_and_confirm_transaction(&tx)?;
    println!(
        "Feedback left for listing {}! Score: {}/5",
        args.listing_id, args.score
    );
    println!("  Signature: {}", sig);

    Ok(())
}
