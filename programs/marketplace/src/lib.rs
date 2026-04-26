use anchor_lang::prelude::*;

pub mod constants;
pub mod errors;
pub mod events;
pub mod instructions;
pub mod state;

use instructions::*;

use crate::state::BidDetails;

declare_id!("mktPTwEAGZTU4Saaz73gQr88XAdrMkDQebJA7xYMv4y");

#[program]
pub mod marketplace {
    use super::*;

    pub fn initialize_marketplace(ctx: Context<InitializeMarketplace>, fee_bps: u16) -> Result<()> {
        instructions::initialize_marketplace(ctx, fee_bps)
    }

    pub fn create_provider_profile(ctx: Context<CreateProviderProfile>) -> Result<()> {
        instructions::create_profile(ctx)
    }

    pub fn create_listing(ctx: Context<CreateListing>, args: CreateListingArgs) -> Result<()> {
        instructions::create_listing(ctx, args)
    }

    pub fn start_auction(ctx: Context<StartAuction>) -> Result<()> {
        instructions::start_auction(ctx)
    }

    pub fn init_bid(ctx: Context<InitBid>, nonce: u64, ephemeral_data_len: u32) -> Result<()> {
        instructions::init_bid(ctx, nonce, ephemeral_data_len)
    }

    pub fn place_bid(ctx: Context<PlaceBid>, amount: u64) -> Result<()> {
        instructions::place_bid(ctx, amount)
    }

    pub fn set_details(
        ctx: Context<SetDetails>,
        is_provider: bool,
        offset: u64,
        new_data: String,
    ) -> Result<()> {
        instructions::set_details(ctx, is_provider, offset, new_data)
    }

    pub fn resolve_listing(ctx: Context<ResolveListing>) -> Result<()> {
        instructions::resolve_listing(ctx)
    }

    pub fn leave_feedback(ctx: Context<LeaveFeedback>, score: u8) -> Result<()> {
        instructions::leave_feedback(ctx, score)
    }

    pub fn cancel_listing(ctx: Context<CancelListing>) -> Result<()> {
        instructions::cancel_listing(ctx)
    }

    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        instructions::claim(ctx)
    }

    pub fn delegate(ctx: Context<Delegate>, seeds: Vec<Vec<u8>>) -> Result<()> {
        instructions::delegate(ctx, seeds)
    }

    pub fn delegate_escrow(ctx: Context<DelegateEscrow>) -> Result<()> {
        instructions::delegate_escrow(ctx)
    }

    // Dummy instruction used to add BidDetails to the IDL
    pub fn dummy(_ctx: Context<Dummy>) -> Result<()> {
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Dummy<'info> {
    pub details: Account<'info, BidDetails>,
}
