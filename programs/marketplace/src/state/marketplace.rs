use anchor_lang::prelude::*;

use crate::constants;

#[account]
#[derive(InitSpace)]
pub struct MarketplaceConfig {
    pub authority: Pubkey,
    pub fee_bps: u16,
    pub listing_count: u64,
    pub bump: u8,
}

impl MarketplaceConfig {
    pub const SEED: &'static [u8] = constants::MARKETPLACE_SEED;
}
