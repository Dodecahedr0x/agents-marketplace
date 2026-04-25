mod common;

use common::*;
use solana_keypair::Keypair;
use solana_signer::Signer;
use solana_transaction::Transaction;
use spl_associated_token_account_interface::address::get_associated_token_address_with_program_id;

#[test]
fn resolve_with_no_bids_cancels_listing() {
    let (mut svm, payer) = setup_svm();
    set_unix_timestamp(&mut svm, 1_700_000_000);
    let mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();
    create_profile_ix(&mut svm, &payer).unwrap();
    let (profile, _) = provider_pda(&payer.pubkey());
    let (listing_pk, _) = listing_pda(0);
    create_listing_ix(
        &mut svm,
        &payer,
        profile,
        mint,
        0,
        marketplace::instructions::CreateListingArgs {
            title: "T".to_string(),
            description: "D".to_string(),
            category: "C".to_string(),
            min_bid: 1_000_000,
            start_time: 3600,
            auction_duration: 86400,
            delivery_timeframe: 86400,
        },
    )
    .unwrap();
    start_auction_ix(&mut svm, &payer, listing_pk).unwrap();
    let listing = decode_listing(&svm.get_account(&listing_pk).unwrap().data);
    set_unix_timestamp(
        &mut svm,
        listing.auction_start + listing.auction_duration + 1,
    );
    resolve_listing_ix(&mut svm, &payer, listing_pk).unwrap();
    let listing = decode_listing(&svm.get_account(&listing_pk).unwrap().data);
    assert_eq!(listing.status, marketplace::state::ListingStatus::Cancelled);
}

#[test]
fn resolve_with_bids_sets_awaiting_delivery() {
    let (mut svm, payer) = setup_svm();
    let bidder = Keypair::new();
    svm.send_transaction(Transaction::new_signed_with_payer(
        &[solana_system_interface::instruction::transfer(
            &payer.pubkey(),
            &bidder.pubkey(),
            5_000_000_000,
        )],
        Some(&payer.pubkey()),
        &[&payer],
        svm.latest_blockhash(),
    ))
    .unwrap();

    set_unix_timestamp(&mut svm, 1_700_000_000);
    let mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();
    create_profile_ix(&mut svm, &payer).unwrap();
    let (profile, _) = provider_pda(&payer.pubkey());
    let (listing_pk, _) = listing_pda(0);
    let start_time = get_unix_timestamp(&svm);
    create_listing_ix(
        &mut svm,
        &payer,
        profile,
        mint,
        0,
        marketplace::instructions::CreateListingArgs {
            title: "T".to_string(),
            description: "D".to_string(),
            category: "C".to_string(),
            min_bid: 1_000_000,
            start_time,
            auction_duration: 86400,
            delivery_timeframe: 86400,
        },
    )
    .unwrap();
    start_auction_ix(&mut svm, &payer, listing_pk).unwrap();
    init_bid_ix(
        &mut svm,
        &bidder,
        0,
        marketplace::state::BidDetails::min_ephemeral_data_len(),
    )
    .unwrap();
    ensure_associated_token_account(&mut svm, &payer, &bidder.pubkey(), &mint);
    let bidder_ata = get_associated_token_address_with_program_id(
        &bidder.pubkey(),
        &mint,
        &spl_token_interface::ID,
    );
    mint_to_account(&mut svm, &payer, &mint, &bidder_ata, 50_000_000);
    let (bid_pk, _) = bid_pda(&bidder.pubkey(), 0);
    place_bid_ix(
        &mut svm, &bidder, listing_pk, bid_pk, bidder_ata, mint, 10_000_000,
    )
    .unwrap();

    let listing = decode_listing(&svm.get_account(&listing_pk).unwrap().data);
    set_unix_timestamp(
        &mut svm,
        listing.auction_start + listing.auction_duration + 1,
    );
    resolve_listing_ix(&mut svm, &payer, listing_pk).unwrap();
    let listing = decode_listing(&svm.get_account(&listing_pk).unwrap().data);
    assert_eq!(
        listing.status,
        marketplace::state::ListingStatus::AwaitingDelivery
    );
}

#[test]
fn resolve_fails_before_auction_end() {
    let (mut svm, payer) = setup_svm();
    set_unix_timestamp(&mut svm, 1_700_000_000);
    let mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();
    create_profile_ix(&mut svm, &payer).unwrap();
    let (profile, _) = provider_pda(&payer.pubkey());
    let (listing_pk, _) = listing_pda(0);
    create_listing_ix(
        &mut svm,
        &payer,
        profile,
        mint,
        0,
        marketplace::instructions::CreateListingArgs {
            title: "T".to_string(),
            description: "D".to_string(),
            category: "C".to_string(),
            min_bid: 1_000_000,
            start_time: 3600,
            auction_duration: 86400,
            delivery_timeframe: 86400,
        },
    )
    .unwrap();
    start_auction_ix(&mut svm, &payer, listing_pk).unwrap();
    let listing = decode_listing(&svm.get_account(&listing_pk).unwrap().data);
    set_unix_timestamp(
        &mut svm,
        listing.auction_start + listing.auction_duration - 1,
    );
    let res = resolve_listing_ix(&mut svm, &payer, listing_pk);
    assert!(res.is_err());
}
