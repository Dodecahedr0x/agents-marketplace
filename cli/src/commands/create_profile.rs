use anchor_lang::{InstructionData, ToAccountMetas};
use solana_sdk::instruction::Instruction;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;
use solana_sdk::transaction::Transaction;

use crate::utils;

pub async fn execute() -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let provider = keypair.pubkey();
    let (profile_pda, _) =
        Pubkey::find_program_address(&[b"provider", provider.as_ref()], &program_id);

    let accounts = marketplace::accounts::CreateProviderProfile {
        profile: profile_pda,
        provider,
        system_program: solana_sdk::system_program::id(),
    };

    let ix = Instruction {
        program_id,
        accounts: accounts.to_account_metas(None),
        data: marketplace::instruction::CreateProviderProfile.data(),
    };

    let recent_blockhash = client.get_latest_blockhash()?;
    let tx =
        Transaction::new_signed_with_payer(&[ix], Some(&provider), &[&keypair], recent_blockhash);

    let sig = client.send_and_confirm_transaction(&tx)?;
    println!("Provider profile created!");
    println!("  Profile PDA: {}", profile_pda);
    println!("  Signature: {}", sig);

    Ok(())
}
