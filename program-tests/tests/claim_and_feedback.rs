mod common;

use common::*;
use litesvm::LiteSVM;
use solana_keypair::Keypair;
use solana_program_pack::Pack;
use solana_pubkey::Pubkey;
use solana_signer::Signer;
use solana_system_interface::instruction as system_ix;
use solana_transaction::Transaction;
use spl_associated_token_account_interface::address::get_associated_token_address_with_program_id;

fn setup_resolved_auction_with_bid(
    svm: &mut LiteSVM,
    payer: &Keypair,
    bidder: &Keypair,
    mint: Pubkey,
    delivery_secs: i64,
    auction_secs: i64,
) -> (Pubkey, Pubkey) {
    let (profile, _) = provider_pda(&payer.pubkey());
    let (listing_pk, _) = listing_pda(0);
    create_listing_ix(
        svm,
        payer,
        profile,
        mint,
        0,
        marketplace::instructions::CreateListingArgs {
            title: "T".to_string(),
            description: "D".to_string(),
            category: "C".to_string(),
            min_bid: 1_000_000,
            start_time: get_unix_timestamp(svm),
            auction_duration: auction_secs,
            delivery_timeframe: delivery_secs,
        },
    )
    .unwrap();
    start_auction_ix(svm, payer, listing_pk).unwrap();
    init_bid_ix(
        svm,
        bidder,
        0,
        marketplace::state::BidDetails::min_ephemeral_data_len(),
    )
    .unwrap();
    ensure_associated_token_account(svm, payer, &bidder.pubkey(), &mint);
    let bidder_ata = get_associated_token_address_with_program_id(
        &bidder.pubkey(),
        &mint,
        &spl_token_interface::ID,
    );
    mint_to_account(svm, payer, &mint, &bidder_ata, 50_000_000);
    let (bid_pk, _) = bid_pda(&bidder.pubkey(), 0);
    place_bid_ix(
        svm, bidder, listing_pk, bid_pk, bidder_ata, mint, 10_000_000,
    )
    .unwrap();
    let listing = decode_listing(&svm.get_account(&listing_pk).unwrap().data);
    set_unix_timestamp(svm, listing.auction_start + listing.auction_duration + 1);
    resolve_listing_ix(svm, payer, listing_pk).unwrap();
    (listing_pk, bid_pk)
}

#[test]
fn claim_after_delivery_deadline_pays_provider_minus_fee() {
    let (mut svm, payer) = setup_svm();
    let bidder = Keypair::new();
    svm.send_transaction(Transaction::new_signed_with_payer(
        &[system_ix::transfer(
            &payer.pubkey(),
            &bidder.pubkey(),
            5_000_000_000,
        )],
        Some(&payer.pubkey()),
        &[&payer],
        svm.latest_blockhash(),
    ))
    .unwrap();

    set_unix_timestamp(&mut svm, 2_000_000_000);
    let mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();
    create_profile_ix(&mut svm, &payer).unwrap();

    let (listing_pk, _) =
        setup_resolved_auction_with_bid(&mut svm, &payer, &bidder, mint, 5_000, 1_000);

    let listing = decode_listing(&svm.get_account(&listing_pk).unwrap().data);
    assert_eq!(
        listing.status,
        marketplace::state::ListingStatus::AwaitingDelivery
    );
    let deadline = listing.auction_start + listing.auction_duration + listing.delivery_timeframe;
    set_unix_timestamp(&mut svm, deadline + 1);

    let bid_amt = 10_000_000u64;
    let fee = bid_amt * 250u64 / 10_000;

    claim_ix(&mut svm, &payer, listing_pk, mint).unwrap();

    let listing = decode_listing(&svm.get_account(&listing_pk).unwrap().data);
    assert_eq!(listing.status, marketplace::state::ListingStatus::Completed);

    let provider_ata = get_associated_token_address_with_program_id(
        &payer.pubkey(),
        &mint,
        &spl_token_interface::ID,
    );
    let ta =
        spl_token_interface::state::Account::unpack(&svm.get_account(&provider_ata).unwrap().data)
            .unwrap();
    assert_eq!(ta.amount, bid_amt - fee);

    let escrow =
        get_associated_token_address_with_program_id(&listing_pk, &mint, &spl_token_interface::ID);
    let escrow_ta =
        spl_token_interface::state::Account::unpack(&svm.get_account(&escrow).unwrap().data)
            .unwrap();
    assert_eq!(escrow_ta.amount, fee);
}

#[test]
fn claim_fails_before_delivery_deadline() {
    let (mut svm, payer) = setup_svm();
    let bidder = Keypair::new();
    svm.send_transaction(Transaction::new_signed_with_payer(
        &[system_ix::transfer(
            &payer.pubkey(),
            &bidder.pubkey(),
            5_000_000_000,
        )],
        Some(&payer.pubkey()),
        &[&payer],
        svm.latest_blockhash(),
    ))
    .unwrap();

    set_unix_timestamp(&mut svm, 2_000_000_000);
    let mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();
    create_profile_ix(&mut svm, &payer).unwrap();

    let (listing_pk, _) =
        setup_resolved_auction_with_bid(&mut svm, &payer, &bidder, mint, 50_000, 1_000);

    let listing = decode_listing(&svm.get_account(&listing_pk).unwrap().data);
    let deadline = listing.auction_start + listing.auction_duration + listing.delivery_timeframe;
    set_unix_timestamp(&mut svm, deadline - 1);

    let (mkt_pda, _) = marketplace_pda();
    let escrow_vault =
        get_associated_token_address_with_program_id(&listing_pk, &mint, &spl_token_interface::ID);
    ensure_associated_token_account(&mut svm, &payer, &payer.pubkey(), &mint);
    let provider_ata = get_associated_token_address_with_program_id(
        &payer.pubkey(),
        &mint,
        &spl_token_interface::ID,
    );
    let ix = solana_instruction::Instruction {
        program_id: program_id(),
        accounts: vec![
            solana_instruction::AccountMeta::new_readonly(mkt_pda, false),
            solana_instruction::AccountMeta::new(listing_pk, false),
            solana_instruction::AccountMeta::new(escrow_vault, false),
            solana_instruction::AccountMeta::new(provider_ata, false),
            solana_instruction::AccountMeta::new_readonly(mint, false),
            solana_instruction::AccountMeta::new(payer.pubkey(), true),
            solana_instruction::AccountMeta::new_readonly(spl_token_interface::ID, false),
        ],
        data: ix_data("claim", &[]),
    };
    let tx = Transaction::new_signed_with_payer(
        &[ix],
        Some(&payer.pubkey()),
        &[&payer],
        svm.latest_blockhash(),
    );
    assert!(svm.send_transaction(tx).is_err());
}

#[test]
fn leave_feedback_after_completion_updates_profile() {
    let (mut svm, payer) = setup_svm();
    let bidder = Keypair::new();
    svm.send_transaction(Transaction::new_signed_with_payer(
        &[system_ix::transfer(
            &payer.pubkey(),
            &bidder.pubkey(),
            5_000_000_000,
        )],
        Some(&payer.pubkey()),
        &[&payer],
        svm.latest_blockhash(),
    ))
    .unwrap();

    set_unix_timestamp(&mut svm, 2_000_000_000);
    let mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();
    create_profile_ix(&mut svm, &payer).unwrap();

    let (listing_pk, bid_pk) =
        setup_resolved_auction_with_bid(&mut svm, &payer, &bidder, mint, 5_000, 1_000);
    let listing = decode_listing(&svm.get_account(&listing_pk).unwrap().data);
    set_unix_timestamp(
        &mut svm,
        listing.auction_start + listing.auction_duration + listing.delivery_timeframe + 1,
    );
    claim_ix(&mut svm, &payer, listing_pk, mint).unwrap();

    leave_feedback_ix(&mut svm, &bidder, listing_pk, bid_pk, 4).unwrap();

    let (profile_pk, _) = provider_pda(&payer.pubkey());
    let profile = decode_profile(&svm.get_account(&profile_pk).unwrap().data);
    assert_eq!(profile.rating_count, 1);
    assert_eq!(profile.total_score, 4);
    assert_eq!(profile.services_completed, 1);
}

#[test]
fn leave_feedback_rejects_score_out_of_range() {
    let (mut svm, payer) = setup_svm();
    let bidder = Keypair::new();
    svm.send_transaction(Transaction::new_signed_with_payer(
        &[system_ix::transfer(
            &payer.pubkey(),
            &bidder.pubkey(),
            5_000_000_000,
        )],
        Some(&payer.pubkey()),
        &[&payer],
        svm.latest_blockhash(),
    ))
    .unwrap();

    set_unix_timestamp(&mut svm, 2_000_000_000);
    let mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();
    create_profile_ix(&mut svm, &payer).unwrap();

    let (listing_pk, bid_pk) =
        setup_resolved_auction_with_bid(&mut svm, &payer, &bidder, mint, 5_000, 1_000);
    let listing = decode_listing(&svm.get_account(&listing_pk).unwrap().data);
    set_unix_timestamp(
        &mut svm,
        listing.auction_start + listing.auction_duration + listing.delivery_timeframe + 1,
    );
    claim_ix(&mut svm, &payer, listing_pk, mint).unwrap();

    let (profile_pk, _) = provider_pda(&payer.pubkey());
    let ix = solana_instruction::Instruction {
        program_id: program_id(),
        accounts: vec![
            solana_instruction::AccountMeta::new_readonly(listing_pk, false),
            solana_instruction::AccountMeta::new(profile_pk, false),
            solana_instruction::AccountMeta::new_readonly(bid_pk, false),
            solana_instruction::AccountMeta::new(bidder.pubkey(), true),
        ],
        data: ix_data("leave_feedback", &[0u8]),
    };
    let tx = Transaction::new_signed_with_payer(
        &[ix],
        Some(&bidder.pubkey()),
        &[&bidder],
        svm.latest_blockhash(),
    );
    assert!(svm.send_transaction(tx).is_err());
}
