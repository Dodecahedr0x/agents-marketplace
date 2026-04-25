mod common;

use common::*;
use solana_instruction::Instruction;
use solana_signer::Signer;
use solana_transaction::Transaction;

#[test]
fn provider_can_cancel_active_listing() {
    let (mut svm, payer) = setup_svm();
    let usdc_mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();
    create_profile_ix(&mut svm, &payer).unwrap();

    let (profile_pda, _) = provider_pda(&payer.pubkey());
    let (listing_pda, _) = listing_pda(0);
    create_listing_ix(
        &mut svm,
        &payer,
        profile_pda,
        usdc_mint,
        0,
        marketplace::instructions::CreateListingArgs {
            title: "Svc".to_string(),
            description: "D".to_string(),
            category: "C".to_string(),
            min_bid: 1_000_000,
            start_time: 3600,
            auction_duration: 86400,
            delivery_timeframe: 86400,
        },
    )
    .unwrap();

    let ix = Instruction {
        program_id: program_id(),
        accounts: vec![
            solana_instruction::AccountMeta::new(listing_pda, false),
            solana_instruction::AccountMeta::new_readonly(payer.pubkey(), true),
        ],
        data: ix_data("cancel_listing", &[]),
    };
    send_tx(&mut svm, &payer, &[ix], &[]).unwrap();

    let account = svm.get_account(&listing_pda).unwrap();
    let listing = decode_listing(&account.data);
    assert_eq!(listing.status, marketplace::state::ListingStatus::Cancelled);
}

#[test]
fn cannot_cancel_after_auction_started() {
    let (mut svm, payer) = setup_svm();
    let usdc_mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();
    create_profile_ix(&mut svm, &payer).unwrap();
    let (profile_pda, _) = provider_pda(&payer.pubkey());
    let (listing_pda, _) = listing_pda(0);
    create_listing_ix(
        &mut svm,
        &payer,
        profile_pda,
        usdc_mint,
        0,
        marketplace::instructions::CreateListingArgs {
            title: "Svc".to_string(),
            description: "D".to_string(),
            category: "C".to_string(),
            min_bid: 1_000_000,
            start_time: 0,
            auction_duration: 86400,
            delivery_timeframe: 86400,
        },
    )
    .unwrap();
    start_auction_ix(&mut svm, &payer, listing_pda).unwrap();

    let ix = Instruction {
        program_id: program_id(),
        accounts: vec![
            solana_instruction::AccountMeta::new(listing_pda, false),
            solana_instruction::AccountMeta::new_readonly(payer.pubkey(), true),
        ],
        data: ix_data("cancel_listing", &[]),
    };
    let tx = Transaction::new_signed_with_payer(
        &[ix],
        Some(&payer.pubkey()),
        &[&payer],
        svm.latest_blockhash(),
    );
    assert!(svm.send_transaction(tx).is_err());
}
