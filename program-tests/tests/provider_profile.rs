mod common;

use anchor_lang::AccountDeserialize;
use common::*;
use solana_signer::Signer;

#[test]
fn creates_provider_profile_after_marketplace_init() {
    let (mut svm, payer) = setup_svm();
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();

    let (profile_pda, _) = provider_pda(&payer.pubkey());
    create_profile_ix(&mut svm, &payer).unwrap();

    let account = svm.get_account(&profile_pda).unwrap();
    let profile =
        marketplace::state::ProviderProfile::try_deserialize(&mut &account.data[..]).unwrap();
    assert_eq!(profile.provider, to_program_pubkey(payer.pubkey()));
    assert_eq!(profile.total_score, 0);
    assert_eq!(profile.services_completed, 0);
}
