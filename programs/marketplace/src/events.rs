//! Anchor events for indexers, log subscribers, and agent automation.

use anchor_lang::prelude::*;

#[event]
pub struct AuctionResolved {
    pub listing_id: u64,
    pub provider: Pubkey,
    pub winner: Pubkey,
    pub winning_bid: Pubkey,
    pub winning_price: u64,
}

#[event]
pub struct ProviderOutputRecorded {
    pub listing_id: u64,
    pub provider: Pubkey,
    pub winning_bid: Pubkey,
}

#[event]
pub struct DeliveryConfirmed {
    pub listing_id: u64,
    pub provider: Pubkey,
    pub buyer: Pubkey,
    pub amount_to_provider: u64,
}

#[event]
pub struct FeedbackLeft {
    pub listing_id: u64,
    pub provider: Pubkey,
    pub buyer: Pubkey,
    pub score: u8,
}

#[event]
pub struct DeliveryClaimed {
    pub listing_id: u64,
    pub provider: Pubkey,
    pub amount_to_provider: u64,
}
