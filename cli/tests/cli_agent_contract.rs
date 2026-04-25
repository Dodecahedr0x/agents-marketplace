//! Fast subprocess checks: help, error codes, and stable output for automation.

use assert_cmd::Command;
use std::fs;

/// Temp config dir: points XDG_CONFIG_HOME so we never read the user real config.
fn run_with_isolated_config(args: &[&str]) -> assert_cmd::assert::Assert {
    let dir = tempfile::tempdir().expect("tempdir");
    let config_home = dir.path();
    let agents = config_home.join("agents-marketplace");
    fs::create_dir_all(&agents).expect("mkdir");
    let cfg = r#"rpc_url = "https://api.devnet.solana.com"
keypair_path = "/nonexistent/dummy.json"
tee_rpc_url = "https://devnet-tee.magicblock.app"
"#;
    fs::write(agents.join("config.toml"), cfg).expect("write config");
    Command::cargo_bin("agents-marketplace-cli")
        .expect("binary built; run: cargo test --manifest-path cli/Cargo.toml")
        .args(args)
        .env("XDG_CONFIG_HOME", config_home)
        .assert()
}

#[test]
fn help_lists_core_commands() {
    let assert = run_with_isolated_config(&["--help"]);
    assert
        .success()
        .stdout(predicates::str::is_match("place-bid").unwrap())
        .stdout(predicates::str::is_match("resolve-auction").unwrap());
}

#[test]
fn place_bid_requires_args() {
    let assert = run_with_isolated_config(&["place-bid"]);
    assert.failure();
}

#[test]
fn resolve_auction_requires_args() {
    let assert = run_with_isolated_config(&["resolve-auction"]);
    assert.failure();
}

#[test]
fn config_show_succeeds_with_stub_paths() {
    // Does not need a real keypair; only shows config
    let assert = run_with_isolated_config(&["config", "--show"]);
    assert
        .success()
        .stdout(predicates::str::contains("devnet-tee.magicblock.app"));
}
