use anchor_lang::prelude::*;

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum ListingStatus {
    Active,
    AuctionOpen,
    AuctionResolving,
    AwaitingDelivery,
    Completed,
    Cancelled,
}

#[account]
#[derive(InitSpace)]
pub struct ServiceListing {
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
    /// SealedBid account pubkey for the winning bid (set in `resolve_auction`).
    pub winning_bid: Option<Pubkey>,
    pub winning_price: u64,
    pub second_highest_bid: u64,
    pub bid_count: u16,
    pub bump: u8,
}

impl ServiceListing {
    pub const SEED: &'static [u8] = b"listing";
}
