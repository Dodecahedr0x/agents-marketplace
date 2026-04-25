//! Raw Metaplex MPL Core + Agent Identity instructions (Kinobi-compatible layout).
use solana_sdk::instruction::{AccountMeta, Instruction};
use solana_sdk::pubkey::Pubkey;
use solana_sdk::signature::Keypair;
use solana_sdk::signer::Signer;
use std::str::FromStr;

/// MPL Core (`mpl-core` kinobi program id).
pub const MPL_CORE_PROGRAM_ID: &str = "CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d";
/// Agent identity registry (`registerIdentityV1`).
pub const MPL_AGENT_IDENTITY_PROGRAM_ID: &str = "1DREGFgysWYxLnRnKQnwrxnJQeSMk2HmGaC6whw2B2p";

fn mpl_core_program_id() -> Pubkey {
    Pubkey::from_str(MPL_CORE_PROGRAM_ID).unwrap()
}

pub fn mpl_agent_identity_program_id() -> Pubkey {
    Pubkey::from_str(MPL_AGENT_IDENTITY_PROGRAM_ID).unwrap()
}

/// Kinobi variable `string` seed + asset pubkey (matches `@metaplex-foundation/mpl-agent-registry` PDAs).
pub fn find_agent_identity_pda(asset: &Pubkey) -> (Pubkey, u8) {
    let prog = mpl_agent_identity_program_id();
    let label = b"agent_identity";
    let mut seed0 = Vec::with_capacity(4 + label.len());
    seed0.extend_from_slice(&(label.len() as u32).to_le_bytes());
    seed0.extend_from_slice(label);
    Pubkey::find_program_address(&[&seed0, asset.as_ref()], &prog)
}

fn write_u32_le(buf: &mut Vec<u8>, v: u32) {
    buf.extend_from_slice(&v.to_le_bytes());
}

fn write_string(buf: &mut Vec<u8>, s: &str) {
    write_u32_le(buf, s.len() as u32);
    buf.extend_from_slice(s.as_bytes());
}

/// `CreateV2` instruction data: discriminator 20, `AccountState`, strings, `Some([])` × 2.
pub fn mpl_core_create_v2_data(name: &str, uri: &str) -> Vec<u8> {
    let mut v = Vec::new();
    v.push(20u8);
    v.push(0u8); // DataState::AccountState
    write_string(&mut v, name);
    write_string(&mut v, uri);
    v.push(1); // Option::Some for plugins
    write_u32_le(&mut v, 0);
    v.push(1); // Option::Some for external_plugin_adapters
    write_u32_le(&mut v, 0);
    v
}

/// `registerIdentityV1` data: u8 disc + 7 padding + URI string.
pub fn register_identity_v1_data(agent_registration_uri: &str) -> Vec<u8> {
    let mut v = Vec::new();
    v.push(0u8);
    v.extend_from_slice(&[0u8; 7]);
    write_string(&mut v, agent_registration_uri);
    v
}

/// Optional kinobi accounts use the program id as placeholder (`programId` strategy).
fn mpl_core_placeholder() -> Pubkey {
    mpl_core_program_id()
}

/// Create a new MPL Core asset (`createV2`).
pub fn mpl_core_create_v2_ix(
    asset: &Keypair,
    payer: &Pubkey,
    name: &str,
    uri: &str,
) -> Instruction {
    let program_id = mpl_core_program_id();
    let ph = mpl_core_placeholder();
    let sys = solana_sdk::system_program::id();
    Instruction {
        program_id,
        accounts: vec![
            AccountMeta::new(asset.pubkey(), true),
            AccountMeta::new(ph, false),
            AccountMeta::new_readonly(*payer, false),
            AccountMeta::new(*payer, true),
            AccountMeta::new_readonly(*payer, false),
            AccountMeta::new_readonly(*payer, false),
            AccountMeta::new_readonly(sys, false),
            AccountMeta::new_readonly(ph, false),
        ],
        data: mpl_core_create_v2_data(name, uri),
    }
}

pub fn register_identity_v1_ix(
    agent_identity: Pubkey,
    asset: Pubkey,
    payer: Pubkey,
    agent_registration_uri: &str,
) -> Instruction {
    let program_id = mpl_agent_identity_program_id();
    let mpl_core = mpl_core_program_id();
    let ph = mpl_core_placeholder();
    let sys = solana_sdk::system_program::id();
    Instruction {
        program_id,
        accounts: vec![
            AccountMeta::new(agent_identity, false),
            AccountMeta::new(asset, false),
            AccountMeta::new(ph, false),
            AccountMeta::new(payer, true),
            AccountMeta::new_readonly(payer, false),
            AccountMeta::new_readonly(mpl_core, false),
            AccountMeta::new_readonly(sys, false),
        ],
        data: register_identity_v1_data(agent_registration_uri),
    }
}

/// On-chain asset `name` field: keep CLI `description` visible when space allows.
pub fn asset_display_name(name: &str, description: &str) -> String {
    const MAX: usize = 128;
    if description.trim().is_empty() {
        return truncate_str(name, MAX);
    }
    let combined = format!("{name} — {description}");
    truncate_str(&combined, MAX)
}

fn truncate_str(s: &str, max: usize) -> String {
    if s.len() <= max {
        return s.to_string();
    }
    if max <= 3 {
        return s.chars().take(max).collect();
    }
    let mut t: String = s.chars().take(max - 3).collect();
    t.push_str("...");
    t
}

