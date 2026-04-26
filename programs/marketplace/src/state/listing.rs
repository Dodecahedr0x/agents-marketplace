use anchor_lang::prelude::*;

use crate::constants;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum ListingStatus {
    Active,
    AuctionOpen,
    AuctionResolving,
    AwaitingDelivery,
    Completed,
    Cancelled,
}

/// Public listing and auction data (searchable, timings, `bid_count`, copy).
/// Escrow ATA authority is this PDA. Not permissioned.
#[account]
#[derive(InitSpace)]
pub struct ListingState {
    pub listing_id: u64,
    pub mint: Pubkey,
    pub provider: Pubkey,
    #[max_len(64)]
    pub title: String,
    #[max_len(512)]
    pub description: String,
    #[max_len(32)]
    pub category: String,
    pub min_bid: u64,
    pub auction_duration: i64,
    pub delivery_timeframe: i64,
    pub auction_start: i64,
    pub status: ListingStatus,
    pub bid_count: u16,
    pub bump: u8,
}

impl ListingState {
    pub const SEED: &'static [u8] = constants::LISTING_SEED;
}

/// Sealed Vickrey outcome: winning `SealedBid` PDA and price fields.
/// MagicBlock permission is created for this PDA in `create_listing`.
#[account]
#[derive(InitSpace)]
pub struct ListingAuctionPrivate {
    pub listing_id: u64,
    /// SealedBid PDA of the current winning bid.
    pub winning_bid: Option<Pubkey>,
    pub winning_price: u64,
    pub second_highest_bid: u64,
    pub bump: u8,
}

impl ListingAuctionPrivate {
    pub const SEED: &'static [u8] = constants::LISTING_AUCTION_PRIVATE_SEED;
}
