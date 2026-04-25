mod common;

use common::*;
use solana_keypair::Keypair;
use solana_signer::Signer;
use solana_system_interface::instruction as system_ix;
use solana_transaction::Transaction;

#[test]
fn init_bid_creates_neutral_bid_account_without_listing_link() {
    let (mut svm, payer) = setup_svm();
    let bidder = Keypair::new();
    let nonce = 7u64;

    let fund_ix = system_ix::transfer(&payer.pubkey(), &bidder.pubkey(), 5_000_000_000);
    let tx = Transaction::new_signed_with_payer(
        &[fund_ix],
        Some(&payer.pubkey()),
        &[&payer],
        svm.latest_blockhash(),
    );
    svm.send_transaction(tx).unwrap();

    init_marketplace_ix(&mut svm, &payer, 250).unwrap();

    let (bid_pk, _) = bid_pda(&bidder.pubkey(), nonce);
    init_bid_ix(
        &mut svm,
        &bidder,
        nonce,
        marketplace::state::BidDetails::min_ephemeral_data_len(),
    )
    .unwrap();

    let acc = svm.get_account(&bid_pk).unwrap();
    let bid = decode_bid(&acc.data);
    assert_eq!(bid.nonce, nonce);
    assert_eq!(bid.bidder, to_program_pubkey(bidder.pubkey()));
    assert_eq!(bid.listing_id, None);
    assert_eq!(bid.amount, 0);
    assert!(!bid.is_refunded);
    assert_eq!(
        bid.ephemeral_data_len,
        marketplace::state::BidDetails::min_ephemeral_data_len()
    );
}

#[test]
fn init_bid_rejects_ephemeral_len_below_minimum() {
    let (mut svm, payer) = setup_svm();
    let bidder = Keypair::new();
    let nonce = 0u64;
    let fund_ix = system_ix::transfer(&payer.pubkey(), &bidder.pubkey(), 5_000_000_000);
    svm.send_transaction(Transaction::new_signed_with_payer(
        &[fund_ix],
        Some(&payer.pubkey()),
        &[&payer],
        svm.latest_blockhash(),
    ))
    .unwrap();

    init_marketplace_ix(&mut svm, &payer, 250).unwrap();

    let min = marketplace::state::BidDetails::min_ephemeral_data_len();
    let res = init_bid_ix(&mut svm, &bidder, nonce, min - 1);
    assert!(res.is_err());
}
