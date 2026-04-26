use anchor_lang::AccountDeserialize;
use anyhow::{Context, Result};
use solana_client::rpc_client::RpcClient;
use solana_sdk::commitment_config::CommitmentConfig;
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signature::Keypair;
use std::fs;
use std::path::PathBuf;
use std::str::FromStr;

/// Must match `declare_id!` in `programs/marketplace` and `[programs.devnet]` in `Anchor.toml`.
pub const PROGRAM_ID: &str = "mktPTwEAGZTU4Saaz73gQr88XAdrMkDQebJA7xYMv4y";

#[derive(serde::Serialize, serde::Deserialize, Debug, Clone)]
pub struct CliConfig {
    pub rpc_url: String,
    pub keypair_path: String,
    pub tee_rpc_url: Option<String>,
}

impl Default for CliConfig {
    fn default() -> Self {
        Self {
            rpc_url: "https://api.devnet.solana.com".to_string(),
            keypair_path: shellexpand("~/.config/solana/id.json"),
            tee_rpc_url: Some("https://devnet-tee.magicblock.app".to_string()),
        }
    }
}

fn shellexpand(path: &str) -> String {
    if path.starts_with("~/") {
        if let Some(home) = dirs::home_dir() {
            return home.join(&path[2..]).to_string_lossy().to_string();
        }
    }
    path.to_string()
}

pub fn config_path() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("agents-marketplace")
        .join("config.toml")
}

pub fn load_config() -> Result<CliConfig> {
    let path = config_path();
    if path.exists() {
        let content = fs::read_to_string(&path)
            .with_context(|| format!("Failed to read config at {}", path.display()))?;
        toml::from_str(&content).context("Failed to parse config")
    } else {
        Ok(CliConfig::default())
    }
}

pub fn save_config(config: &CliConfig) -> Result<()> {
    let path = config_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let content = toml::to_string_pretty(config)?;
    fs::write(&path, content)?;
    Ok(())
}

pub fn load_keypair(config: &CliConfig) -> Result<Keypair> {
    let expanded = shellexpand(&config.keypair_path);
    let data = fs::read_to_string(&expanded)
        .with_context(|| format!("Failed to read keypair from {}", expanded))?;
    let bytes: Vec<u8> = serde_json::from_str(&data).context("Failed to parse keypair JSON")?;
    Keypair::try_from(bytes.as_slice()).context("Invalid keypair bytes")
}

pub fn get_rpc_client(config: &CliConfig) -> RpcClient {
    RpcClient::new_with_commitment(&config.rpc_url, CommitmentConfig::confirmed())
}

/// Base URL for MagicBlock TEE/rollup JSON-RPC. Used for instructions that
/// execute on the Private Ephemeral Rollup (e.g. `set_details` with bid details PDA).
pub fn tee_rpc_url_for_config(config: &CliConfig) -> &str {
    config
        .tee_rpc_url
        .as_deref()
        .unwrap_or("https://devnet-tee.magicblock.app")
}

pub fn get_tee_rpc_client(config: &CliConfig) -> RpcClient {
    RpcClient::new_with_commitment(
        tee_rpc_url_for_config(config),
        CommitmentConfig::confirmed(),
    )
}

pub fn program_id() -> Pubkey {
    Pubkey::from_str(PROGRAM_ID).unwrap()
}

/// When the listing auction ends: `auction_start + auction_duration`.
pub fn listing_auction_end(l: &marketplace::state::ListingState) -> i64 {
    l.auction_start.saturating_add(l.auction_duration)
}

/// `SealedBid.bidder` for the account at `winning_bid` PDA, if the account exists.
pub fn fetch_winning_bidder(
    client: &RpcClient,
    winning_bid: &Pubkey,
) -> anyhow::Result<solana_sdk::pubkey::Pubkey> {
    let data = client.get_account_data(winning_bid)?;
    let bid: marketplace::state::SealedBid = AccountDeserialize::try_deserialize(&mut &data[..])?;
    Ok(bid.bidder)
}
