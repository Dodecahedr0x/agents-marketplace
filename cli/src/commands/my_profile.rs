use solana_sdk::pubkey::Pubkey;
use solana_sdk::signer::Signer;

use crate::utils;

pub async fn execute() -> anyhow::Result<()> {
    let config = utils::load_config()?;
    let keypair = utils::load_keypair(&config)?;
    let client = utils::get_rpc_client(&config);
    let program_id = utils::program_id();

    let provider = keypair.pubkey();
    let (profile_pda, _) =
        Pubkey::find_program_address(&[b"provider", provider.as_ref()], &program_id);

    match client.get_account_data(&profile_pda) {
        Ok(data) => {
            let profile: marketplace::state::ProviderProfile =
                anchor_lang::AccountDeserialize::try_deserialize(&mut &data[..])?;

            println!("Provider Profile");
            println!("  Address: {}", profile.provider);
            println!("  Services Listed: {}", profile.services_listed);
            println!("  Services Completed: {}", profile.services_completed);
            println!("  Total Score: {}", profile.total_score);
            println!("  Ratings: {}", profile.rating_count);
            if profile.rating_count > 0 {
                let avg = profile.total_score as f64 / profile.rating_count as f64;
                println!("  Average Rating: {:.1}/5", avg);
            }
        }
        Err(_) => {
            println!("No provider profile found for {}.", provider);
            println!("Create one with: agents-marketplace-cli create-profile");
        }
    }

    Ok(())
}
