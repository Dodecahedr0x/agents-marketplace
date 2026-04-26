mod common;

use common::*;

#[test]
fn creates_listing_and_increments_marketplace_counter() {
    let (mut svm, payer) = setup_svm();
    let usdc_mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();

    let (listing_pda, _) = listing_pda(0);
    let (listing_auction_private_pda, _) = listing_auction_private_pda(0);
    let title = "Code Review";
    let desc = "Review Solana programs";
    let cat = "Development";
    create_listing_ix(
        &mut svm,
        &payer,
        usdc_mint,
        0,
        marketplace::instructions::CreateListingArgs {
            title: title.to_string(),
            description: desc.to_string(),
            category: cat.to_string(),
            min_bid: 10_000_000,
            start_time: 3600,
            auction_duration: 86400,
            delivery_timeframe: 86400,
        },
    )
    .unwrap();

    let account = svm.get_account(&listing_pda).unwrap();
    let listing = decode_listing_state(&account.data);
    let priv_account = svm.get_account(&listing_auction_private_pda).unwrap();
    let ap = decode_listing_auction_private(&priv_account.data);
    assert_eq!(listing.listing_id, 0);
    assert_eq!(listing.title, title);
    assert_eq!(listing.min_bid, 10_000_000);
    assert_eq!(listing.status, marketplace::state::ListingStatus::Active);
    assert_eq!(ap.winning_bid, None);
    assert_eq!(ap.winning_price, 0);

    let (mkt_pda, _) = marketplace_pda();
    let mkt = svm.get_account(&mkt_pda).unwrap();
    let cfg = decode_marketplace(&mkt.data);
    assert_eq!(cfg.listing_count, 1);
}

#[test]
fn creates_listing_without_provider_profile() {
    let (mut svm, payer) = setup_svm();
    let usdc_mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();

    let res = create_listing_ix(
        &mut svm,
        &payer,
        usdc_mint,
        0,
        marketplace::instructions::CreateListingArgs {
            title: "Code Review".to_string(),
            description: "Review Solana programs".to_string(),
            category: "Development".to_string(),
            min_bid: 10_000_000,
            start_time: 3600,
            auction_duration: 86400,
            delivery_timeframe: 86400,
        },
    );

    assert!(res.is_ok());
}

#[test]
fn rejects_zero_min_bid() {
    let (mut svm, payer) = setup_svm();
    let usdc_mint = create_usdc_mint(&mut svm, &payer);
    init_marketplace_ix(&mut svm, &payer, 250).unwrap();

    let res = create_listing_ix(
        &mut svm,
        &payer,
        usdc_mint,
        0,
        marketplace::instructions::CreateListingArgs {
            title: "Title".to_string(),
            description: "Description".to_string(),
            category: "Category".to_string(),
            min_bid: 0,
            start_time: 3600,
            auction_duration: 86400,
            delivery_timeframe: 86400,
        },
    );
    assert!(res.is_err());
}
