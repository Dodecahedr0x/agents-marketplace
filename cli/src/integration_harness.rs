//! On-chain helpers for tests: `delegate` (MagicBlock) — not exposed as a CLI subcommand.
//! `create_listing` already creates the listing’s permission; no separate
//! `create_auction_permission` instruction exists in the current program.
//!
//! Uses public devnet RPC. Rollup-only instructions use
//! `utils::get_tee_rpc_client` or the `set-details` / `init-bid` paths.

use anchor_lang::{InstructionData, ToAccountMetas};
use ephemeral_rollups_sdk::delegate_args::DelegateAccounts;
use marketplace::state::SealedBid;
use marketplace::state::ServiceListing;
use solana_client::rpc_client::RpcClient;
use solana_sdk::commitment_config::CommitmentConfig;
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signature::{Keypair, Signature, Signer};
use solana_sdk::transaction::Transaction;
use std::str::FromStr;

/// Program id (devnet) — must match `programs/marketplace` and `Anchor.toml`.
pub const PROGRAM_ID: &str = "mktbAjZFEYv74JWNkrtetfDWRSCftriTxstGUPHfvD3";

fn program_id() -> Pubkey {
    Pubkey::from_str(PROGRAM_ID).unwrap()
}

/// Public devnet helper (e.g. `https://api.devnet.solana.com`).
pub fn rpc_client_public(url: &str) -> RpcClient {
    RpcClient::new_with_commitment(url, CommitmentConfig::confirmed())
}

/// Listing PDA seeds for `delegate` (order matches on-chain PDA).
pub fn listing_delegate_seeds(listing_id: u64) -> Vec<Vec<u8>> {
    vec![
        ServiceListing::SEED.to_vec(),
        listing_id.to_le_bytes().to_vec(),
    ]
}

/// Bid PDA seeds for `delegate`.
pub fn bid_delegate_seeds(bidder: &Pubkey, nonce: u64) -> Vec<Vec<u8>> {
    vec![
        SealedBid::SEED.to_vec(),
        bidder.to_bytes().to_vec(),
        nonce.to_le_bytes().to_vec(),
    ]
}

/// Delegate the listing account to the rollup (payer signs).
pub fn delegate_listing(
    client: &RpcClient,
    payer: &Keypair,
    listing_id: u64,
) -> anyhow::Result<Signature> {
    delegate_pda(
        client,
        payer,
        &listing_delegate_seeds(listing_id),
    )
}

/// Delegate the bid account to the rollup (bidder pays).
pub fn delegate_bid(
    client: &RpcClient,
    bidder: &Keypair,
    nonce: u64,
) -> anyhow::Result<Signature> {
    let seeds = bid_delegate_seeds(&bidder.pubkey(), nonce);
    delegate_pda(client, bidder, &seeds)
}

fn delegate_pda(
    client: &RpcClient,
    payer: &Keypair,
    seeds: &[Vec<u8>],
) -> anyhow::Result<Signature> {
    let owner = program_id();
    let (pda, _) = Pubkey::find_program_address(
        &seeds.iter().map(|s| s.as_slice()).collect::<Vec<_>>(),
        &owner,
    );
    let da = DelegateAccounts::new(pda, owner);
    let acc = marketplace::accounts::Delegate {
        payer: payer.pubkey(),
        buffer_pda: da.delegate_buffer,
        delegation_record_pda: da.delegation_record,
        delegation_metadata_pda: da.delegation_metadata,
        pda: da.delegated_account,
        validator: None,
        owner_program: da.owner_program,
        delegation_program: da.delegation_program,
        system_program: da.system_program,
    };
    let ix = Instruction {
        program_id: owner,
        accounts: acc.to_account_metas(None),
        data: marketplace::instruction::Delegate {
            seeds: seeds.to_vec(),
        }
        .data(),
    };
    let recent = client.get_latest_blockhash()?;
    let tx = Transaction::new_signed_with_payer(
        &[ix],
        Some(&payer.pubkey()),
        &[payer],
        recent,
    );
    Ok(client.send_and_confirm_transaction(&tx)?)
}
