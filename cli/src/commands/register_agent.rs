use clap::Args;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::metaplex_agent::{
    asset_display_name, find_agent_identity_pda, mpl_core_create_v2_ix, register_identity_v1_ix,
};
use crate::utils;

#[derive(Args)]
pub struct RegisterAgentArgs {
    /// Agent name
    #[arg(long)]
    pub name: String,
    /// Agent description
    #[arg(long)]
    pub description: String,
    /// URI for agent registration document (JSON hosted on Arweave/IPFS)
    #[arg(long)]
    pub registration_uri: String,
}

pub async fn execute(args: RegisterAgentArgs) -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);

    let payer = keypair.pubkey();
    let asset = solana_sdk::signature::Keypair::new();
    let asset_pk = asset.pubkey();

    let display = asset_display_name(&args.name, &args.description);
    let create_ix = mpl_core_create_v2_ix(&asset, &payer, &display, &args.registration_uri);

    let (identity_pda, _bump) = find_agent_identity_pda(&asset_pk);
    let register_ix = register_identity_v1_ix(
        identity_pda,
        asset_pk,
        payer,
        &args.registration_uri,
    );

    let recent_blockhash = client.get_latest_blockhash()?;
    let tx = Transaction::new_signed_with_payer(
        &[create_ix, register_ix],
        Some(&payer),
        &[&keypair, &asset],
        recent_blockhash,
    );

    println!("Registering Metaplex agent on-chain...");
    println!("  Wallet (payer / authority): {}", payer);
    println!("  MPL Core asset (new): {}", asset_pk);
    println!("  Agent identity PDA: {}", identity_pda);
    println!("  Registration URI: {}", args.registration_uri);

    let sig = client.send_and_confirm_transaction(&tx)?;
    println!("Transaction confirmed.");
    println!("  Signature: {}", sig);

    Ok(())
}
