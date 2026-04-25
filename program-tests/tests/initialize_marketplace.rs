mod common;

use common::*;

#[test]
fn initializes_marketplace_with_fee_and_usdc_mint() {
    let (mut svm, payer) = setup_svm();
    let (mkt_pda, _) = marketplace_pda();

    init_marketplace_ix(&mut svm, &payer, 250).unwrap();

    let account = svm.get_account(&mkt_pda).unwrap();
    let config = decode_marketplace(&account.data);
    assert_eq!(config.fee_bps, 250);
    assert_eq!(config.listing_count, 0);
}

#[test]
fn initializes_marketplace_with_fee_above_10000() {
    let (mut svm, payer) = setup_svm();

    let res = init_marketplace_ix(&mut svm, &payer, 10001);
    assert!(res.is_err());
}
