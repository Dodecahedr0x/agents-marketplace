mod common;

use common::*;
use solana_program_pack::Pack;
use solana_signer::Signer;
use spl_associated_token_account_interface::address::get_associated_token_address_with_program_id;

#[test]
fn start_auction_creates_escrow_and_opens_bidding() {
    let (mut svm, payer) = setup_svm();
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
            title: "Auctionable".to_string(),
            description: "Desc".to_string(),
            category: "Cat".to_string(),
            min_bid: 5_000_000,
            start_time,
            auction_duration: 86400,
            delivery_timeframe: 86400,
        },
    )
    .unwrap();
    start_auction_ix(&mut svm, &payer, listing_pda).unwrap();

    let listing_acc = svm.get_account(&listing_pda).unwrap();
    let listing = decode_listing(&listing_acc.data);
    assert_eq!(
        listing.status,
        marketplace::state::ListingStatus::AuctionOpen
    );
    assert!(listing.auction_start + listing.auction_duration > listing.auction_start);

    let escrow_acc = svm.get_account(&escrow_vault).unwrap();
    let escrow = spl_token_interface::state::Account::unpack(&escrow_acc.data).unwrap();
    assert_eq!(escrow.mint, usdc_mint);
}
