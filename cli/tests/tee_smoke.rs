//! TEE JSON-RPC health check (opt-in, ignored by default to avoid flaking CI).

use solana_client::rpc_client::RpcClient;
use solana_sdk::commitment_config::CommitmentConfig;
use std::str::FromStr;

fn integration_enabled() -> bool {
    std::env::var("TEE_INTEGRATION").as_deref() == Ok("1")
}

fn tee_url() -> String {
    std::env::var("TEE_RPC_URL")
        .unwrap_or_else(|_| "https://devnet-tee.magicblock.app".to_string())
}

#[ignore = "set TEE_INTEGRATION=1 and run: cargo test --manifest-path cli/Cargo.toml tee_smoke -- --ignored"]
#[test]
fn tee_rpc_answers_version() {
    if !integration_enabled() {
        eprintln!("skip: TEE_INTEGRATION!=1");
        return;
    }
    let url = tee_url();
    let client = RpcClient::new_with_commitment(&url, CommitmentConfig::confirmed());
    let v = client
        .get_version()
        .expect("TEE JSON-RPC get_version; check TEE_RPC_URL and network");
    let s = format!("{v:?}");
    assert!(!s.is_empty());
}

/// Guard that program id in integration harness matches the on-chain program (compile-time + sanity).
#[test]
fn integration_harness_program_id_parses() {
    use agents_marketplace_cli::integration_harness;
    let _ = solana_sdk::pubkey::Pubkey::from_str(integration_harness::PROGRAM_ID)
        .expect("PROGRAM_ID must parse");
}
