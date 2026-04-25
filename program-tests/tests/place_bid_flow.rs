mod common;

use common::*;
use solana_keypair::Keypair;
use solana_program_pack::Pack;
use solana_signer::Signer;
use solana_system_interface::instruction as system_ix;
use solana_transaction::Transaction;
use spl_associated_token_account_interface::address::get_associated_token_address_with_program_id;

#[test]
fn place_bid_links_listing_and_moves_usdc_to_escrow() {
    let (mut svm, payer) = setup_svm();
    let bidder = Keypair::new();
    let bid_nonce = 0u64;

    let fund_ix = system_ix::transfer(&payer.pubkey(), &bidder.pubkey(), 5_000_000_000);
    svm.send_transaction(Transaction::new_signed_with_payer(
        &[fund_ix],
        Some(&payer.pubkey()),
        &[&payer],
        svm.latest_blockhash(),
    ))
    .unwrap();

    let usdc_mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();
    create_profile_ix(&mut svm, &payer).unwrap();

    let (profile_pda, _) = provider_pda(&payer.pubkey());
    let (listing_pda, _) = listing_pda(0);
    let escrow_vault = get_associated_token_address_with_program_id(
        &listing_pda,
        &usdc_mint,
        &spl_token_interface::ID,
    );

    let start_time = get_unix_timestamp(&svm);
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
            start_time,
            auction_duration: 86400,
            delivery_timeframe: 86400,
        },
    )
    .unwrap();
    start_auction_ix(&mut svm, &payer, listing_pda).unwrap();

    init_bid_ix(
        &mut svm,
        &bidder,
        bid_nonce,
        marketplace::state::BidDetails::min_ephemeral_data_len(),
    )
    .unwrap();

    ensure_associated_token_account(&mut svm, &payer, &bidder.pubkey(), &usdc_mint);
    let bidder_ta = get_associated_token_address_with_program_id(
        &bidder.pubkey(),
        &usdc_mint,
        &spl_token_interface::ID,
    );
    mint_to_account(&mut svm, &payer, &usdc_mint, &bidder_ta, 50_000_000);

    let bid_amount = 10_000_000u64;
    let (bid_pk, _) = bid_pda(&bidder.pubkey(), bid_nonce);
    place_bid_ix(
        &mut svm,
        &bidder,
        listing_pda,
        bid_pk,
        bidder_ta,
        usdc_mint,
        bid_amount,
    )
    .unwrap();

    let bid_acc = svm.get_account(&bid_pk).unwrap();
    let bid = decode_bid(&bid_acc.data);
    assert_eq!(bid.amount, bid_amount);
    assert_eq!(bid.listing_id, Some(0));
    assert_eq!(bid.bidder, to_program_pubkey(bidder.pubkey()));

    let escrow_data = svm.get_account(&escrow_vault).unwrap().data;
    let escrow = spl_token_interface::state::Account::unpack(&escrow_data).unwrap();
    assert_eq!(escrow.amount, bid_amount);

    let listing_acc = svm.get_account(&listing_pda).unwrap();
    let listing = decode_listing(&listing_acc.data);
    assert_eq!(listing.bid_count, 1);
    assert_eq!(listing.winning_bid, Some(to_program_pubkey(bid_pk)));
    assert_eq!(listing.winning_price, bid_amount);
}

#[test]
fn place_bid_fails_after_auction_end() {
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

    set_unix_timestamp(&mut svm, 1_800_000_000);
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
    start_auction_ix(&mut svm, &payer, listing_pda).unwrap();
    init_bid_ix(
        &mut svm,
        &bidder,
        0,
        marketplace::state::BidDetails::min_ephemeral_data_len(),
    )
    .unwrap();
    ensure_associated_token_account(&mut svm, &payer, &bidder.pubkey(), &usdc_mint);
    let bidder_ta = get_associated_token_address_with_program_id(
        &bidder.pubkey(),
        &usdc_mint,
        &spl_token_interface::ID,
    );
    mint_to_account(&mut svm, &payer, &usdc_mint, &bidder_ta, 50_000_000);

    let listing = decode_listing(&svm.get_account(&listing_pda).unwrap().data);
    set_unix_timestamp(
        &mut svm,
        listing.auction_start + listing.auction_duration + 1,
    );

    let (bid_pk, _) = bid_pda(&bidder.pubkey(), 0);
    let res = place_bid_ix(
        &mut svm,
        &bidder,
        listing_pda,
        bid_pk,
        bidder_ta,
        usdc_mint,
        10_000_000,
    );
    assert!(res.is_err());
}
