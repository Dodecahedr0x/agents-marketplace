use std::fs;

use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
use ephemeral_rollups_sdk::consts::{EPHEMERAL_VAULT_ID, MAGIC_PROGRAM_ID};
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

#[derive(Args)]
pub struct SetDetailsArgs {
    /// Listing ID
    #[arg(long)]
    pub listing_id: u64,
    /// SealedBid account pubkey (defaults to `listing.winning_bid` when set)
    #[arg(long)]
    pub bid: Option<String>,
    /// `true` = append to provider output, `false` = bidder need (typical: bidder during `AuctionOpen`)
    #[arg(long)]
    pub is_provider: bool,
    /// Byte offset for insert (see on-chain `set_details`)
    #[arg(long, default_value = "0")]
    pub offset: u64,
    /// UTF-8 text to insert
    #[arg(long)]
    pub text: Option<String>,
    /// Read text from file (overrides `--text`)
    #[arg(long)]
    pub file: Option<String>,
}

pub async fn execute(args: SetDetailsArgs) -> anyhow::Result<()> {
    let new_data = match (&args.file, &args.text) {
        (Some(path), _) => fs::read_to_string(path)?,
        (None, Some(s)) => s.clone(),
        (None, None) => anyhow::bail!("Provide --text or --file"),
    };

    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let public_client = utils::get_rpc_client(&config);
    let tee_client = utils::get_tee_rpc_client(&config);
    let program_id = utils::program_id();
    let signer = keypair.pubkey();

    let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], &program_id);
    let (listing_pda, _) =
        Pubkey::find_program_address(&[b"listing", &args.listing_id.to_le_bytes()], &program_id);
    let (auction_private_pda, _) = Pubkey::find_program_address(
        &[b"listing-sec", &args.listing_id.to_le_bytes()],
        &program_id,
    );
    let listing_data = public_client.get_account_data(&listing_pda)?;
    let listing: marketplace::state::ListingState =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &listing_data[..])?;

    let bid_pk: Pubkey = match &args.bid {
        Some(s) => s.parse()?,
        None => {
            let auction_private_data = tee_client
                .get_account_data(&auction_private_pda)
                .or_else(|_| public_client.get_account_data(&auction_private_pda))?;
            let auction_private: marketplace::state::ListingAuctionPrivate =
                anchor_lang::AccountDeserialize::try_deserialize(&mut &auction_private_data[..])?;
            auction_private.winning_bid.ok_or_else(|| {
                anyhow::anyhow!("Listing has no winning bid; pass --bid (SealedBid pubkey)")
            })?
        }
    };

    let bid_data = public_client.get_account_data(&bid_pk)?;
    let bid: marketplace::state::SealedBid =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &bid_data[..])?;
    if bid.bidder != signer && listing.provider != signer {
        anyhow::bail!(
            "Keypair must be the bid's bidder or the listing provider for this SealedBid"
        );
    }

    let (bid_details_pda, _) = Pubkey::find_program_address(
        &[marketplace::state::BidDetails::SEED, bid_pk.as_ref()],
        &program_id,
    );
    let vault = Pubkey::new_from_array(EPHEMERAL_VAULT_ID.to_bytes());
    let magic_program = Pubkey::new_from_array(MAGIC_PROGRAM_ID.to_bytes());

    let accounts = marketplace::accounts::SetDetails {
        marketplace: marketplace_pda,
        listing: listing_pda,
        bid: bid_pk,
        signer,
        bid_details: bid_details_pda,
        system_program: solana_sdk::system_program::id(),
        vault,
        magic_program,
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::SetDetails {
            is_provider: args.is_provider,
            offset: args.offset,
            new_data,
        }
        .data(),
    };

    let tee_rpc = utils::tee_rpc_url_for_config(&config);
    println!("Sending set_details via rollup at {} ...", tee_rpc);
    let recent_blockhash = tee_client.get_latest_blockhash()?;
    let tx =
        Transaction::new_signed_with_payer(&[ix], Some(&signer), &[&keypair], recent_blockhash);
    let sig = tee_client.send_and_confirm_transaction(&tx)?;
    println!("set_details sent.");
    println!("  Signature: {}", sig);
    Ok(())
}
