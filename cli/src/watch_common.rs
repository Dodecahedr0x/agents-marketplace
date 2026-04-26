//! Shared JSON-line helpers and role filtering for `watch-listing` / `watch-provider` / `watch-bidder`.

use std::time::{SystemTime, UNIX_EPOCH};

use marketplace::state::ListingAuctionPrivate;
use marketplace::state::ListingState;
use serde::Serialize;
use solana_client::rpc_client::RpcClient;
use solana_sdk::pubkey::Pubkey;

use crate::suggested_action::{action_audience, suggested_action, ActionAudience};
use crate::utils;
use anchor_lang::AccountDeserialize;

/// Permissioned PDA: `["listing-sec", listing_id LE]`.
pub fn fetch_auction_private(
    rpc: &RpcClient,
    program_id: &Pubkey,
    listing_id: u64,
) -> Option<ListingAuctionPrivate> {
    let (pda, _) =
        Pubkey::find_program_address(&[b"listing-sec", &listing_id.to_le_bytes()], program_id);
    let data = rpc.get_account_data(&pda).ok()?;
    ListingAuctionPrivate::try_deserialize(&mut &data[..]).ok()
}

/// Resolve `SealedBid.bidder` for the winning `SealedBid` PDA when the account is on RPC.
pub fn winning_bidder_for(rpc: &RpcClient, winning_bid: Option<Pubkey>) -> Option<Pubkey> {
    winning_bid.and_then(|wb| utils::fetch_winning_bidder(rpc, &wb).ok())
}

#[derive(Clone, Copy, Debug, clap::ValueEnum, Serialize)]
#[clap(rename_all = "kebab-case")]
pub enum WatchRoleFilter {
    Provider,
    Bidder,
}

pub fn http_to_ws(rpc: &str) -> String {
    if rpc.starts_with("https://") {
        return rpc.replacen("https://", "wss://", 1);
    }
    if rpc.starts_with("http://") {
        return rpc.replacen("http://", "ws://", 1);
    }
    rpc.to_string()
}

pub fn now_ts() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

pub fn json_line<T: Serialize>(v: &T) {
    if let Ok(s) = serde_json::to_string(v) {
        println!("{s}");
    }
}

pub fn should_emit(role: Option<WatchRoleFilter>, audience: ActionAudience) -> bool {
    match (role, audience) {
        (None, _) => true,
        (_, ActionAudience::All) => true,
        (Some(WatchRoleFilter::Provider), ActionAudience::Provider) => true,
        (Some(WatchRoleFilter::Bidder), ActionAudience::Bidder) => true,
        (Some(_), _) => false,
    }
}

/// Emit a watch line with role filtering. Pass `SealedBid.bidder` for
/// `listing.winning_bid` when available (e.g. from [`crate::utils::fetch_winning_bidder`]).
pub fn maybe_emit_line(
    role: Option<WatchRoleFilter>,
    listing: &ListingState,
    now: i64,
    self_key: Option<Pubkey>,
    winning_bidder: Option<Pubkey>,
    kind: &str,
    extra: serde_json::Value,
) {
    let a = suggested_action(listing, now, self_key.as_ref(), winning_bidder);
    let aud = action_audience(listing, a);
    if !should_emit(role, aud) {
        return;
    }
    let for_audience = match aud {
        ActionAudience::All => "all",
        ActionAudience::Provider => "provider",
        ActionAudience::Bidder => "bidder",
    };
    let v = serde_json::json!({
        "kind": kind,
        "listing_id": listing.listing_id,
        "status": format!("{:?}", listing.status),
        "suggested_action": a,
        "suggested_for": for_audience,
        "now": now,
        "extra": extra,
    });
    json_line(&v);
}
