use anchor_lang::prelude::*;

use crate::constants;

#[account]
#[derive(InitSpace)]
pub struct SealedBid {
    pub nonce: u64,
    pub bidder: Pubkey,
    pub listing_id: Option<u64>,
    pub amount: u64,
    pub is_refunded: bool,
    pub bump: u8,
    pub ephemeral_data_len: u32,
}

impl SealedBid {
    pub const SEED: &'static [u8] = constants::BID_SEED;
}
