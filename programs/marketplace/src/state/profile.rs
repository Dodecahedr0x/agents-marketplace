use anchor_lang::prelude::*;

use crate::constants;

#[account]
#[derive(InitSpace)]
pub struct ProviderProfile {
    pub provider: Pubkey,
    pub total_score: u64,
    pub rating_count: u32,
    pub services_completed: u32,
    pub bump: u8,
}

impl ProviderProfile {
    pub const SEED: &'static [u8] = constants::PROVIDER_SEED;
}
