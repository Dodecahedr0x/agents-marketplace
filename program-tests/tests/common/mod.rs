//! Shared helpers for marketplace integration tests (LiteSVM).
#![allow(dead_code)]

use anchor_lang::{AccountDeserialize, InstructionData, ToAccountMetas};
use litesvm::types::TransactionResult;
use litesvm::LiteSVM;
use solana_account::Account;
use solana_clock::Clock;
use solana_instruction::Instruction;
use solana_keypair::Keypair;
use solana_program_pack::Pack;
use solana_pubkey::Pubkey;
use solana_signer::Signer;
pub use solana_system_interface::program as system_program;
use solana_transaction::Transaction;
use spl_associated_token_account_interface::address::get_associated_token_address_with_program_id;
use std::env;
use std::path::PathBuf;

pub fn program_id() -> Pubkey {
    "mktPTwEAGZTU4Saaz73gQr88XAdrMkDQebJA7xYMv4y"
        .parse()
        .unwrap()
}

pub fn marketplace_pda() -> (Pubkey, u8) {
    Pubkey::find_program_address(&[b"marketplace"], &program_id())
}

pub fn listing_pda(id: u64) -> (Pubkey, u8) {
    Pubkey::find_program_address(&[b"listing", &id.to_le_bytes()], &program_id())
}

pub fn listing_auction_private_pda(id: u64) -> (Pubkey, u8) {
    Pubkey::find_program_address(&[b"listing-sec", &id.to_le_bytes()], &program_id())
}

pub fn provider_pda(pk: &Pubkey) -> (Pubkey, u8) {
    Pubkey::find_program_address(&[b"provider", pk.as_ref()], &program_id())
}

pub fn bid_pda(bidder: &Pubkey, nonce: u64) -> (Pubkey, u8) {
    Pubkey::find_program_address(
        &[b"bid", bidder.as_ref(), &nonce.to_le_bytes()],
        &program_id(),
    )
}

pub fn permission_program_id() -> Pubkey {
    "ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1"
        .parse()
        .unwrap()
}

pub fn permission_pda(permissioned: &Pubkey) -> (Pubkey, u8) {
    Pubkey::find_program_address(
        &[b"permission:", permissioned.as_ref()],
        &permission_program_id(),
    )
}

pub fn disc(namespace: &str, name: &str) -> [u8; 8] {
    let preimage = format!("{}:{}", namespace, name);
    let h = solana_sha256_hasher::hash(preimage.as_bytes());
    let mut d = [0u8; 8];
    d.copy_from_slice(&h.to_bytes()[..8]);
    d
}

pub fn ix_data(name: &str, args: &[u8]) -> Vec<u8> {
    let mut data = disc("global", name).to_vec();
    data.extend_from_slice(args);
    data
}

/// Normalizes a [`Pubkey`] for comparison with Anchor-deserialized account fields.
pub fn to_program_pubkey(p: Pubkey) -> Pubkey {
    p
}

fn permission_program_fixture() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("fixtures/permission_program.so")
}

/// Resolves `marketplace.so`: when `CARGO_TARGET_DIR` is set (e.g. IDE sandbox), the
/// artifact lives at `"$CARGO_TARGET_DIR/deploy/marketplace.so"`. Otherwise the default
/// is `../target/deploy/marketplace.so` from the `program-tests` crate.
fn marketplace_program_so() -> PathBuf {
    if let Some(dir) = env::var_os("CARGO_TARGET_DIR") {
        let p = PathBuf::from(&dir).join("deploy").join("marketplace.so");
        if p.is_file() {
            return p;
        }
    }
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../target/deploy/marketplace.so")
}

/// Loads the marketplace BPF (`marketplace.so`), the MagicBlock Permission Program from
/// `program-tests/fixtures/permission_program.so`, and returns a funded payer.
///
/// Generate the fixture once (from the repo root or `program-tests/`):
///
/// ```text
/// solana program dump ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1 program-tests/fixtures/permission_program.so --url https://api.devnet.solana.com
/// ```
///
/// (`*.so` is gitignored; keep the file locally or in CI cache.)
///
/// LiteSVM ships **SPL Token ~3.5** and **Associated Token Account ~1.1.1**, while Anchor 0.32 +
/// `spl-associated-token-account` 7.x CPIs expect **newer** token + ATA behavior (`GetAccountDataSize`,
/// immutable-owner, extension sizing). We **replace** those builtins with mainnet dumps (same ids
/// `Tokenkeg...` and `AToken...`).
pub fn setup_svm() -> (LiteSVM, Keypair) {
    let marketplace_so = marketplace_program_so();
    assert!(
        marketplace_so.is_file(),
        "Missing {}. Run `anchor build` (or `cargo build-sbf`) from the repository root, then re-run tests. \
         If you use a custom CARGO_TARGET_DIR, the program must be at that target's deploy/ directory.",
        marketplace_so.display()
    );
    let ata_fixture =
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("fixtures/spl_associated_token_account.so");
    assert!(
        ata_fixture.is_file(),
        "Missing {}.\n\
         LiteSVM's bundled SPL ATA is too old for Anchor 0.32 `init` associated token accounts.\n\
         Dump the live program (matches mainnet id):\n\
           solana program dump ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL {} --url https://api.mainnet-beta.solana.com\n\
         See program-tests/fixtures/README.md.",
        ata_fixture.display(),
        ata_fixture.display()
    );
    let token_fixture =
        PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("fixtures/spl_token_program.so");
    assert!(
        token_fixture.is_file(),
        "Missing {}.\n\
         LiteSVM ships **SPL Token ~3.5**, while Associated Token 7.x CPIs `GetAccountDataSize` / `InitializeImmutableOwner` on the token program.\n\
         Dump the live program (matches mainnet id):\n\
           solana program dump TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA {} --url https://api.mainnet-beta.solana.com\n\
         See program-tests/fixtures/README.md.",
        token_fixture.display(),
        token_fixture.display()
    );
    let permission_so = permission_program_fixture();
    assert!(
        permission_so.exists(),
        "Missing {}.\n\
         Dump the Permission Program BPF from devnet (matches ephemeral-rollups-sdk 0.8):\n\
           solana program dump ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1 {} --url https://api.devnet.solana.com\n\
         See program-tests/fixtures/README.md.",
        permission_so.display(),
        permission_so.display()
    );

    let mut svm = LiteSVM::new();
    svm.add_program_from_file(
        spl_associated_token_account_interface::program::ID,
        &ata_fixture,
    )
    .unwrap_or_else(|e| {
        panic!(
            "Failed to load SPL Associated Token Account from {}: {e}",
            ata_fixture.display()
        )
    });
    svm.add_program_from_file(spl_token_interface::ID, &token_fixture)
        .unwrap_or_else(|e| {
            panic!(
                "Failed to load SPL Token from {}: {e}",
                token_fixture.display()
            )
        });
    svm.add_program_from_file(permission_program_id(), &permission_so)
        .unwrap_or_else(|e| {
            panic!(
                "Failed to load Permission Program from {}: {e}\n\
                 Re-dump with: solana program dump ACLseoPoyC3cBqoUtkbjZ4aDrkurZW86v19pXz2XQnp1 {}",
                permission_so.display(),
                permission_so.display()
            )
        });
    svm.add_program_from_file(program_id(), &marketplace_so)
        .unwrap();
    let payer = Keypair::new();
    svm.airdrop(&payer.pubkey(), 10_000_000_000).unwrap();
    (svm, payer)
}

/// `init_bid` includes the permission PDA account; seed it so the address is reserved in LiteSVM.
pub fn add_empty_account(svm: &mut LiteSVM, pubkey: Pubkey) {
    let lamports = svm.minimum_balance_for_rent_exemption(0);
    svm.set_account(
        pubkey,
        Account {
            lamports,
            data: vec![],
            owner: system_program::ID,
            executable: false,
            rent_epoch: 0,
        },
    )
    .unwrap();
}

pub fn send_tx(
    svm: &mut LiteSVM,
    payer: &Keypair,
    instructions: &[Instruction],
    extra: &[&Keypair],
) -> TransactionResult {
    let bh = svm.latest_blockhash();
    let mut signers: Vec<&Keypair> = Vec::with_capacity(1 + extra.len());
    signers.push(payer);
    signers.extend_from_slice(extra);
    let tx = Transaction::new_signed_with_payer(instructions, Some(&payer.pubkey()), &signers, bh);
    svm.send_transaction(tx)
        .inspect_err(|tx| eprintln!("{}", tx.meta.pretty_logs()))
}

/// Sets `Clock::unix_timestamp` (preserves other fields) for auction / claim timing tests.
pub fn set_unix_timestamp(svm: &mut LiteSVM, unix_timestamp: i64) {
    let mut clock = svm.get_sysvar::<Clock>();
    clock.unix_timestamp = unix_timestamp;
    svm.set_sysvar(&clock);
}

pub fn get_unix_timestamp(svm: &LiteSVM) -> i64 {
    svm.get_sysvar::<Clock>().unix_timestamp
}

/// Creates the SPL associated token account for `owner` + `mint` if missing (payer funds rent).
pub fn ensure_associated_token_account(
    svm: &mut LiteSVM,
    payer: &Keypair,
    owner: &Pubkey,
    mint: &Pubkey,
) {
    let ix = spl_associated_token_account_interface::instruction::create_associated_token_account_idempotent(
        &payer.pubkey(),
        owner,
        mint,
        &spl_token_interface::ID,
    );
    send_tx(svm, payer, &[ix], &[]).unwrap();
}

pub fn create_usdc_mint(svm: &mut LiteSVM, payer: &Keypair) -> Pubkey {
    let mint = Keypair::new();
    let mint_pk = mint.pubkey();
    let mint_len = spl_token_interface::state::Mint::LEN;
    let create_ix = solana_system_interface::instruction::create_account(
        &payer.pubkey(),
        &mint_pk,
        svm.minimum_balance_for_rent_exemption(mint_len),
        mint_len as u64,
        &spl_token_interface::ID,
    );
    let init_ix = spl_token_interface::instruction::initialize_mint2(
        &spl_token_interface::ID,
        &mint_pk,
        &payer.pubkey(),
        None,
        6,
    )
    .unwrap();
    send_tx(svm, payer, &[create_ix, init_ix], &[&mint]).unwrap();
    mint_pk
}

pub fn create_token_account(
    svm: &mut LiteSVM,
    payer: &Keypair,
    mint: &Pubkey,
    owner: &Pubkey,
) -> Pubkey {
    let account = Keypair::new();
    let acc_pk = account.pubkey();
    let len = spl_token_interface::state::Account::LEN;
    let create_ix = solana_system_interface::instruction::create_account(
        &payer.pubkey(),
        &acc_pk,
        svm.minimum_balance_for_rent_exemption(len),
        len as u64,
        &spl_token_interface::ID,
    );
    let init_ix = spl_token_interface::instruction::initialize_account3(
        &spl_token_interface::ID,
        &acc_pk,
        mint,
        owner,
    )
    .unwrap();
    send_tx(svm, payer, &[create_ix, init_ix], &[&account]).unwrap();
    acc_pk
}

pub fn mint_to_account(
    svm: &mut LiteSVM,
    authority: &Keypair,
    mint: &Pubkey,
    dest: &Pubkey,
    amount: u64,
) {
    let ix = spl_token_interface::instruction::mint_to(
        &spl_token_interface::ID,
        mint,
        dest,
        &authority.pubkey(),
        &[],
        amount,
    )
    .unwrap();
    send_tx(svm, authority, &[ix], &[]).unwrap();
}

pub fn init_marketplace_ix(svm: &mut LiteSVM, payer: &Keypair, fee_bps: u16) -> TransactionResult {
    let (mkt_pda, _) = marketplace_pda();
    let accounts = marketplace::accounts::InitializeMarketplace {
        marketplace: mkt_pda,
        authority: payer.pubkey(),
        system_program: system_program::ID,
    }
    .to_account_metas(None);
    let data = marketplace::instruction::InitializeMarketplace { fee_bps: fee_bps }.data();
    let ix = Instruction {
        program_id: program_id(),
        accounts,
        data,
    };
    send_tx(svm, payer, &[ix], &[])
}

pub fn create_profile_ix(svm: &mut LiteSVM, payer: &Keypair) -> TransactionResult {
    let (profile_pda, _) = provider_pda(&payer.pubkey());
    let accounts = marketplace::accounts::CreateProviderProfile {
        profile: profile_pda,
        payer: payer.pubkey(),
        provider: payer.pubkey(),
        system_program: system_program::ID,
    }
    .to_account_metas(None);
    let data = marketplace::instruction::CreateProviderProfile {}.data();
    let ix = Instruction {
        program_id: program_id(),
        accounts,
        data,
    };
    send_tx(svm, payer, &[ix], &[])
}

pub fn create_listing_ix(
    svm: &mut LiteSVM,
    payer: &Keypair,
    mint: Pubkey,
    listing_id: u64,
    args: marketplace::instructions::CreateListingArgs,
) -> TransactionResult {
    let (mkt_pda, _) = marketplace_pda();
    let (listing_pk, _) = listing_pda(listing_id);
    let (listing_auction_private_pk, _) = listing_auction_private_pda(listing_id);
    let escrow_vault =
        get_associated_token_address_with_program_id(&listing_pk, &mint, &spl_token_interface::ID);
    let (private_perm, _) = permission_pda(&listing_auction_private_pk);
    let accounts = marketplace::accounts::CreateListing {
        marketplace: mkt_pda,
        listing: listing_pk,
        listing_auction_private: listing_auction_private_pk,
        escrow_vault: escrow_vault,
        provider: payer.pubkey(),
        mint: mint,
        private_permission: private_perm,
        permission_program: permission_program_id(),
        token_program: spl_token_interface::ID,
        associated_token_program: spl_associated_token_account_interface::program::ID,
        system_program: system_program::ID,
    }
    .to_account_metas(None);
    let data = marketplace::instruction::CreateListing { args }.data();
    let ix = Instruction {
        program_id: program_id(),
        accounts,
        data,
    };
    send_tx(svm, payer, &[ix], &[])
}

pub fn start_auction_ix(
    svm: &mut LiteSVM,
    payer: &Keypair,
    listing_pk: Pubkey,
) -> TransactionResult {
    let (mkt_pda, _) = marketplace_pda();
    let accounts = marketplace::accounts::StartAuction {
        marketplace: mkt_pda,
        listing: listing_pk,
        system_program: system_program::ID,
    }
    .to_account_metas(None);
    let data = marketplace::instruction::StartAuction {}.data();
    let ix = Instruction {
        program_id: program_id(),
        accounts,
        data,
    };
    send_tx(svm, payer, &[ix], &[])
}

pub fn place_bid_ix(
    svm: &mut LiteSVM,
    bidder: &Keypair,
    listing_pk: Pubkey,
    bid_pk: Pubkey,
    bidder_ata: Pubkey,
    mint: Pubkey,
    amount: u64,
) -> TransactionResult {
    let (mkt_pda, _) = marketplace_pda();
    let listing_acc = svm.get_account(&listing_pk).unwrap();
    let st = decode_listing_state(&listing_acc.data);
    let (auction_private_pk, _) = listing_auction_private_pda(st.listing_id);
    let escrow_vault =
        get_associated_token_address_with_program_id(&listing_pk, &mint, &spl_token_interface::ID);
    let accounts = marketplace::accounts::PlaceBid {
        marketplace: mkt_pda,
        listing: listing_pk,
        auction_private: auction_private_pk,
        bid: bid_pk,
        bidder_token_account: bidder_ata,
        escrow_vault: escrow_vault,
        mint: mint,
        bidder: bidder.pubkey(),
        token_program: spl_token_interface::ID,
        system_program: system_program::ID,
    }
    .to_account_metas(None);
    let data = marketplace::instruction::PlaceBid { amount: amount }.data();
    let ix = Instruction {
        program_id: program_id(),
        accounts,
        data,
    };
    send_tx(svm, bidder, &[ix], &[])
}

pub fn resolve_listing_ix(
    svm: &mut LiteSVM,
    payer: &Keypair,
    listing_pk: Pubkey,
) -> TransactionResult {
    let st = decode_listing_state(&svm.get_account(&listing_pk).expect("listing account").data);
    let (auction_private_pk, _) = listing_auction_private_pda(st.listing_id);
    let accounts = marketplace::accounts::ResolveListing {
        listing: listing_pk,
        auction_private: auction_private_pk,
    }
    .to_account_metas(None);
    let data = marketplace::instruction::ResolveListing {}.data();
    let ix = Instruction {
        program_id: program_id(),
        accounts,
        data,
    };
    send_tx(svm, payer, &[ix], &[])
}

pub fn claim_ix(
    svm: &mut LiteSVM,
    provider: &Keypair,
    listing_pk: Pubkey,
    mint: Pubkey,
) -> TransactionResult {
    let (mkt_pda, _) = marketplace_pda();
    let escrow_vault =
        get_associated_token_address_with_program_id(&listing_pk, &mint, &spl_token_interface::ID);
    ensure_associated_token_account(svm, provider, &provider.pubkey(), &mint);
    let provider_ata = get_associated_token_address_with_program_id(
        &provider.pubkey(),
        &mint,
        &spl_token_interface::ID,
    );
    let st = decode_listing_state(&svm.get_account(&listing_pk).expect("listing account").data);
    let (auction_private_pk, _) = listing_auction_private_pda(st.listing_id);
    let accounts = marketplace::accounts::Claim {
        marketplace: mkt_pda,
        listing: listing_pk,
        auction_private: auction_private_pk,
        mint: mint,
        escrow_vault: escrow_vault,
        provider_token_account: provider_ata,
        provider: provider.pubkey(),
        token_program: spl_token_interface::ID,
    }
    .to_account_metas(None);
    let data = marketplace::instruction::Claim {}.data();
    let ix = Instruction {
        program_id: program_id(),
        accounts,
        data,
    };
    send_tx(svm, provider, &[ix], &[])
}

pub fn leave_feedback_ix(
    svm: &mut LiteSVM,
    bidder: &Keypair,
    listing_pk: Pubkey,
    bid_pk: Pubkey,
    score: u8,
) -> TransactionResult {
    let listing_acc = svm.get_account(&listing_pk).unwrap();
    let listing = decode_listing_state(&listing_acc.data);
    let (auction_private_pk, _) = listing_auction_private_pda(listing.listing_id);
    let (profile_pda, _) = provider_pda(&listing.provider);
    let accounts = marketplace::accounts::LeaveFeedback {
        listing: listing_pk,
        auction_private: auction_private_pk,
        profile: profile_pda,
        bid: bid_pk,
        bidder: bidder.pubkey(),
    }
    .to_account_metas(None);
    let data = marketplace::instruction::LeaveFeedback { score: score }.data();
    let ix = Instruction {
        program_id: program_id(),
        accounts,
        data,
    };
    send_tx(svm, bidder, &[ix], &[])
}

pub fn init_bid_ix(
    svm: &mut LiteSVM,
    bidder: &Keypair,
    nonce: u64,
    ephemeral_data_len: u32,
) -> TransactionResult {
    let (bid_pk, _) = bid_pda(&bidder.pubkey(), nonce);
    let (perm_pk, _) = permission_pda(&bid_pk);
    let accounts = marketplace::accounts::InitBid {
        bid: bid_pk,
        bid_permission: perm_pk,
        permission_program: permission_program_id(),
        bidder: bidder.pubkey(),
        system_program: system_program::ID,
    }
    .to_account_metas(None);
    let data = marketplace::instruction::InitBid {
        nonce: nonce,
        ephemeral_data_len: ephemeral_data_len,
    }
    .data();
    let ix = Instruction {
        program_id: program_id(),
        accounts,
        data,
    };
    send_tx(svm, bidder, &[ix], &[])
}

pub fn decode_marketplace(data: &[u8]) -> marketplace::state::MarketplaceConfig {
    marketplace::state::MarketplaceConfig::try_deserialize(&mut &data[..]).unwrap()
}

pub fn decode_listing_state(data: &[u8]) -> marketplace::state::ListingState {
    marketplace::state::ListingState::try_deserialize(&mut &data[..]).unwrap()
}

pub fn decode_listing_auction_private(data: &[u8]) -> marketplace::state::ListingAuctionPrivate {
    marketplace::state::ListingAuctionPrivate::try_deserialize(&mut &data[..]).unwrap()
}

pub fn decode_bid(data: &[u8]) -> marketplace::state::SealedBid {
    marketplace::state::SealedBid::try_deserialize(&mut &data[..]).unwrap()
}

pub fn decode_profile(data: &[u8]) -> marketplace::state::ProviderProfile {
    marketplace::state::ProviderProfile::try_deserialize(&mut &data[..]).unwrap()
}
