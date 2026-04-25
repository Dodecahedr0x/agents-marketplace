//! Local JSON state for buyer agents: watched listings, bid nonces, budget, and resolution hints.

use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;

use anyhow::Context;
use serde::{Deserialize, Serialize};

const STATE_VERSION: u32 = 1;

/// Long-running work item the agent links to one or more marketplace purchases (off-chain only).
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AgentTask {
    pub id: String,
    pub title: String,
    /// `open`, `in_progress`, `done`, `cancelled`
    pub status: String,
    #[serde(default)]
    pub listing_ids: Vec<u64>,
}

/// Persisted at [`agent_state_path`].
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct BuyerAgentState {
    pub version: u32,
    /// Listings the agent is monitoring as a bidder (e.g. after placing a bid).
    #[serde(default)]
    pub watched_listing_ids: Vec<u64>,
    /// `SealedBid` nonces in use; used to resolve PDAs and discover `listing_id` from chain.
    #[serde(default)]
    pub bid_nonces: Vec<u64>,
    /// Optional hard cap in USDC micro-units; checked by `check_budget`.
    #[serde(default)]
    pub budget_cap_micro: Option<u64>,
    /// Cumulative spend the agent or operator records (e.g. after confirmed wins). Off-chain.
    #[serde(default)]
    pub spend_micro: u64,
    #[serde(default)]
    pub tasks: Vec<AgentTask>,
    /// `listing_id` (string key) -> bidder strings `pubkey:nonce` for `resolve-keeper --execute`.
    #[serde(default)]
    pub resolution_hints: HashMap<String, Vec<String>>,
}

impl Default for BuyerAgentState {
    fn default() -> Self {
        Self {
            version: STATE_VERSION,
            watched_listing_ids: Vec::new(),
            bid_nonces: Vec::new(),
            budget_cap_micro: None,
            spend_micro: 0,
            tasks: Vec::new(),
            resolution_hints: HashMap::new(),
        }
    }
}

pub fn agent_state_path() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("agents-marketplace")
        .join("buyer_agent_state.json")
}

pub fn load_agent_state() -> anyhow::Result<BuyerAgentState> {
    let path = agent_state_path();
    if !path.exists() {
        return Ok(BuyerAgentState::default());
    }
    let s = fs::read_to_string(&path)
        .with_context(|| format!("read {}", path.display()))?;
    let st: BuyerAgentState =
        serde_json::from_str(&s).with_context(|| format!("parse {}", path.display()))?;
    Ok(st)
}

pub fn save_agent_state(st: &BuyerAgentState) -> anyhow::Result<()> {
    let path = agent_state_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let s = serde_json::to_string_pretty(st)?;
    fs::write(&path, s).with_context(|| format!("write {}", path.display()))?;
    Ok(())
}

impl BuyerAgentState {
    /// Merge watched ids from file + extra CLI ids; de-duplicate, sorted.
    pub fn merged_watched_listings(&self, extra: &[u64]) -> Vec<u64> {
        let s: std::collections::BTreeSet<u64> = self
            .watched_listing_ids
            .iter()
            .copied()
            .chain(extra.iter().copied())
            .collect();
        s.into_iter().collect()
    }

    pub fn add_watched(&mut self, id: u64) {
        if !self.watched_listing_ids.contains(&id) {
            self.watched_listing_ids.push(id);
        }
    }

    pub fn remove_watched(&mut self, id: u64) {
        self.watched_listing_ids.retain(|x| *x != id);
    }

    pub fn add_nonce(&mut self, n: u64) {
        if !self.bid_nonces.contains(&n) {
            self.bid_nonces.push(n);
        }
    }

    /// Returns `true` if under cap, or no cap. Adds nothing automatically.
    pub fn check_budget(&self) -> bool {
        match self.budget_cap_micro {
            None => true,
            Some(cap) => self.spend_micro <= cap,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_roundtrip() {
        let st = BuyerAgentState::default();
        let s = serde_json::to_string(&st).unwrap();
        let o: BuyerAgentState = serde_json::from_str(&s).unwrap();
        assert_eq!(o, st);
    }
}
