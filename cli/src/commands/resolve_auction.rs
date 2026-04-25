use anchor_lang::{InstructionData, ToAccountMetas};
use clap::Args;
use solana_client::rpc_client::RpcClient;
use solana_sdk::instruction::{AccountMeta, Instruction};
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signature::{Keypair, Signature};
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

#[derive(Args)]
pub struct ResolveAuctionArgs {
    /// Listing ID to resolve
    #[arg(long)]
    pub listing_id: u64,
    /// Bidder info: "pubkey:nonce" pairs (comma-separated)
    #[arg(long, value_delimiter = ',')]
    pub bidders: Vec<String>,
}

/// `client` is used for on-chain config (e.g. USDC mint). `tx_client` is typically the TEE RPC for
/// `get_latest_blockhash` + `send_and_confirm` (per MagicBlock flow).
pub fn send_resolve_transaction(
    client: &RpcClient,
    tx_client: &RpcClient,
    keypair: &Keypair,
    listing_id: u64,
    bidders: &[String],
) -> anyhow::Result<Signature> {
    let program_id = utils::program_id();

    let payer = keypair.pubkey();
    let (marketplace_pda, _) = Pubkey::find_program_address(&[b"marketplace"], &program_id);

    let marketplace_data = client.get_account_data(&marketplace_pda)?;
    let marketplace_config: marketplace::state::MarketplaceConfig =
        anchor_lang::AccountDeserialize::try_deserialize(&mut &marketplace_data[..])?;

    let (listing_pda, _) = Pubkey::find_program_address(
        &[b"listing", &listing_id.to_le_bytes()],
        &program_id,
    );
    let (escrow_pda, _) = Pubkey::find_program_address(
        &[b"escrow", &listing_id.to_le_bytes()],
        &program_id,
    );

    let permission_program_id: Pubkey = "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        .parse()
        .unwrap();
    let magic_program_id: Pubkey = "MagicProgram1111111111111111111111111111111"
        .parse()
        .unwrap_or(Pubkey::default());
    let magic_context_id: Pubkey = "MagicContext1111111111111111111111111111111"
        .parse()
        .unwrap_or(Pubkey::default());

    let mut remaining_accounts = Vec::new();
    let mut bid_pubkeys = Vec::new();
    let num_bids = bidders.len() as u8;

    for bidder_str in bidders {
        let parts: Vec<&str> = bidder_str.split(':').collect();
        let bidder: Pubkey = parts[0].parse()?;
        let nonce: u64 = parts.get(1).unwrap_or(&"0").parse()?;

        let (bid_pda, _) = Pubkey::find_program_address(
            &[b"bid", bidder.as_ref(), &nonce.to_le_bytes()],
            &program_id,
        );
        let bidder_ata = spl_associated_token_account::get_associated_token_address(
            &bidder,
            &marketplace_config.usdc_mint,
        );
        remaining_accounts.push(AccountMeta::new(bid_pda, false));
        remaining_accounts.push(AccountMeta::new(bidder_ata, false));
        bid_pubkeys.push(bid_pda);
    }

    let (listing_perm, _) = Pubkey::find_program_address(
        &[b"permission:", listing_pda.as_ref()],
        &permission_program_id,
    );
    remaining_accounts.push(AccountMeta::new(listing_perm, false));

    for bid_pk in &bid_pubkeys {
        let (bid_perm, _) = Pubkey::find_program_address(
            &[b"permission:", bid_pk.as_ref()],
            &permission_program_id,
        );
        remaining_accounts.push(AccountMeta::new(bid_perm, false));
    }

    let accounts = marketplace::accounts::ResolveAuction {
        listing: listing_pda,
        escrow_vault: escrow_pda,
        payer,
        token_program: spl_token::id(),
        system_program: solana_sdk::system_program::id(),
        permission_program: permission_program_id,
        magic_program: magic_program_id,
        magic_context: magic_context_id,
    };

    let mut account_metas = accounts.to_account_metas(None);
    account_metas.extend(remaining_accounts);

    let ix = Instruction {
        program_id,
        accounts: account_metas,
        data: marketplace::instruction::ResolveAuction { num_bids }.data(),
    };

    let recent_blockhash = tx_client.get_latest_blockhash()?;
    let tx = Transaction::new_signed_with_payer(&[ix], Some(&payer), &[&keypair], recent_blockhash);

    Ok(tx_client.send_and_confirm_transaction(&tx)?)
}

pub async fn execute(args: ResolveAuctionArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let tee_client = utils::get_tee_rpc_client(&config);

    let tee_rpc = utils::tee_rpc_url_for_config(&config);
    println!("Resolving auction via TEE at {}...", tee_rpc);

    let sig = send_resolve_transaction(
        &client,
        &tee_client,
        &keypair,
        args.listing_id,
        &args.bidders,
    )?;
    println!("Auction resolved for listing {}!", args.listing_id);
    println!("  Signature: {}", sig);

    Ok(())
}
