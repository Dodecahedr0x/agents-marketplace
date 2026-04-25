//! Optional devnet + TEE end-to-end: public RPC (profile, listing, start, init-bid), harness
//! (`create_auction_permission`, `delegate_*`), then CLI `place-bid` / `resolve-auction` on the TEE RPC.
//!
//! **Requires:** `TEE_INTEGRATION=1`, `MARKETPLACE_PROVIDER_KEYPAIR`, `MARKETPLACE_BIDDER_KEYPAIR`
//! (paths to JSON keypairs), both funded with SOL; bidder with enough devnet **USDC** for `min_bid`
//! and marketplace program deployed as in `Anchor.toml`.
//!
//! **Run (ignored by default):**
//! `cargo test --manifest-path cli/Cargo.toml --test tee_devnet_e2e -- --ignored --nocapture`
//!
//! Use `TEE_E2E_SKIP_CREATE_PROFILE=1` if the provider already has a profile (skips `create-profile`).

use agents_marketplace_cli::integration_harness;
use assert_cmd::Command;
use solana_sdk::signature::Keypair;
use solana_sdk::signer::Signer;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Output;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

fn integration_enabled() -> bool {
    std::env::var("TEE_INTEGRATION").as_deref() == Ok("1")
}

fn rpc_url() -> String {
    std::env::var("SOLANA_RPC_URL").unwrap_or_else(|_| "https://api.devnet.solana.com".to_string())
}

fn tee_url() -> String {
    std::env::var("TEE_RPC_URL")
        .unwrap_or_else(|_| "https://devnet-tee.magicblock.app".to_string())
}

fn read_keypair(path: &Path) -> Keypair {
    let data = fs::read_to_string(path)
        .unwrap_or_else(|e| panic!("read keypair {}: {e}", path.display()));
    let bytes: Vec<u8> = serde_json::from_str(&data)
        .unwrap_or_else(|e| panic!("parse keypair json {}: {e}", path.display()));
    Keypair::try_from(bytes.as_slice()).expect("keypair bytes")
}

fn write_config(agents_toml: &Path, rpc: &str, keypair: &Path, tee: &str) {
    if let Some(p) = agents_toml.parent() {
        fs::create_dir_all(p).expect("config dir");
    }
    let mut f = fs::File::create(agents_toml).expect("config.toml");
    let kp = keypair.to_string_lossy();
    write!(
        f,
        r#"rpc_url = "{rpc}"
keypair_path = "{kp}"
tee_rpc_url = "{tee}"
"#
    )
    .expect("write config");
}

fn run_cli(config_home: &Path, args: &[&str]) -> Output {
    Command::cargo_bin("agents-marketplace-cli")
        .expect("cli binary")
        .args(args)
        .env("XDG_CONFIG_HOME", config_home)
        .output()
        .expect("spawn cli")
}

fn parse_listing_id(stdout: &[u8]) -> u64 {
    let s = String::from_utf8_lossy(stdout);
    let re = regex::Regex::new(r"Listing ID:\s*(\d+)").expect("regex");
    let c = re
        .captures(s.as_ref())
        .expect("output must contain 'Listing ID: N'");
    c[1]
        .parse()
        .expect("listing id u64")
}

#[serial_test::serial]
#[ignore = "set TEE_INTEGRATION=1 and provider/bidder keypair paths; see module doc"]
#[test]
fn devnet_tee_full_auction_cli() {
    if !integration_enabled() {
        eprintln!("skip: TEE_INTEGRATION!=1");
        return;
    }
    let provider_path = std::env::var("MARKETPLACE_PROVIDER_KEYPAIR")
        .expect("MARKETPLACE_PROVIDER_KEYPAIR");
    let bidder_path =
        std::env::var("MARKETPLACE_BIDDER_KEYPAIR").expect("MARKETPLACE_BIDDER_KEYPAIR");
    let provider_path = PathBuf::from(provider_path);
    let bidder_path = PathBuf::from(bidder_path);
    let _provider = read_keypair(&provider_path);
    let bidder = read_keypair(&bidder_path);
    let bidder_pk = bidder.pubkey();

    let rpc = rpc_url();
    let tee = tee_url();
    let public = integration_harness::rpc_client_public(&rpc);

    let root = tempfile::tempdir().expect("tmp");
    let config_home = root.path();
    let agents_dir = config_home.join("agents-marketplace");
    let toml = agents_dir.join("config.toml");
    let skip_profile = std::env::var("TEE_E2E_SKIP_CREATE_PROFILE").as_deref() == Ok("1");

    write_config(&toml, &rpc, &provider_path, &tee);
    if !skip_profile {
        let o = run_cli(config_home, &["create-profile"]);
        if !o.status.success() {
            eprintln!(
                "create-profile stderr: {}",
                String::from_utf8_lossy(&o.stderr)
            );
        }
    }

    let t = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("time")
        .as_secs();
    let title = format!("e2e-cli-{t}");
    let o = run_cli(
        config_home,
        &[
            "list-service",
            "--title",
            &title,
            "--description",
            "integration test",
            "--category",
            "test",
            "--min-bid",
            "1.0",
            "--auction-duration",
            "10",
            "--delivery-timeframe",
            "3600",
        ],
    );
    assert!(
        o.status.success(),
        "list-service failed: stderr={}",
        String::from_utf8_lossy(&o.stderr)
    );
    let listing_id = parse_listing_id(&o.stdout);

    let o = run_cli(
        config_home,
        &["start-auction", "--listing-id", &listing_id.to_string()],
    );
    assert!(
        o.status.success(),
        "start-auction: {}",
        String::from_utf8_lossy(&o.stderr)
    );

    let nonce: u64 = t;
    write_config(&toml, &rpc, &bidder_path, &tee);
    let o = run_cli(
        config_home,
        &["init-bid", "--nonce", &nonce.to_string()],
    );
    assert!(
        o.status.success(),
        "init-bid: {}",
        String::from_utf8_lossy(&o.stderr)
    );

    let p = read_keypair(&provider_path);
    integration_harness::create_auction_permission(&public, &p, listing_id).expect("create_auction_permission");
    integration_harness::delegate_listing(&public, &p, listing_id).expect("delegate_listing");
    integration_harness::delegate_bid(&public, &bidder, nonce).expect("delegate_bid");

    let o = run_cli(
        config_home,
        &[
            "place-bid",
            "--listing-id",
            &listing_id.to_string(),
            "--amount",
            "1.0",
            "--nonce",
            &nonce.to_string(),
            "--bidder-need",
            "e2e",
        ],
    );
    assert!(
        o.status.success(),
        "place-bid: {}",
        String::from_utf8_lossy(&o.stderr)
    );

    std::thread::sleep(Duration::from_secs(12));

    write_config(&toml, &rpc, &provider_path, &tee);
    let pair = format!("{bidder_pk}:{nonce}");
    let o = run_cli(
        config_home,
        &[
            "resolve-auction",
            "--listing-id",
            &listing_id.to_string(),
            "--bidders",
            &pair,
        ],
    );
    assert!(
        o.status.success(),
        "resolve-auction: {}",
        String::from_utf8_lossy(&o.stderr)
    );
    let s = String::from_utf8_lossy(&o.stdout);
    assert!(s.contains("Signature:"), "expected Signature in output, got: {s}");
}
