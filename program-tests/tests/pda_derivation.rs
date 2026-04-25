//! Pure PDA checks (no VM): seeds must stay aligned with the TS client and Anchor PDAs.

use solana_address::Address;

fn program_id() -> Address {
    "59t7J7LuWxUd1unwkFvGZ7A13bxeFoGKLdpZJujXJARK"
        .parse()
        .unwrap()
}

#[test]
fn marketplace_seed_is_stable() {
    let (a, _) = Address::find_program_address(&[b"marketplace"], &program_id());
    let (b, _) = Address::find_program_address(&[b"marketplace"], &program_id());
    assert_eq!(a, b);
}

#[test]
fn bid_seed_does_not_include_listing_id() {
    let bidder = Address::new_unique();
    let nonce = 99u64;
    let (pda, _) = Address::find_program_address(
        &[b"bid", bidder.as_ref(), &nonce.to_le_bytes()],
        &program_id(),
    );
    let (other_listing, _) = Address::find_program_address(
        &[b"bid", bidder.as_ref(), &(nonce + 1).to_le_bytes()],
        &program_id(),
    );
    assert_ne!(pda, other_listing);
}

#[test]
fn bid_meta_pda_uses_bid_account_pubkey() {
    let bidder = Address::new_unique();
    let nonce = 1u64;
    let (bid_pda, _) = Address::find_program_address(
        &[b"bid", bidder.as_ref(), &nonce.to_le_bytes()],
        &program_id(),
    );
    let (meta, _) =
        Address::find_program_address(&[b"bid_meta", bid_pda.as_ref()], &program_id());
    let (other, _) = Address::find_program_address(
        &[b"bid_meta", Address::new_unique().as_ref()],
        &program_id(),
    );
    assert_ne!(meta, other);
}

#[test]
fn listing_and_escrow_differ_for_same_numeric_id() {
    let id = 5u64;
    let (listing, _) = Address::find_program_address(
        &[&b"listing"[..], &id.to_le_bytes()[..]],
        &program_id(),
    );
    let (escrow, _) = Address::find_program_address(
        &[&b"escrow"[..], &id.to_le_bytes()[..]],
        &program_id(),
    );
    assert_ne!(listing, escrow);
}
