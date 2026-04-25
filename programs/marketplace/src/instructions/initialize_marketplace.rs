use anchor_lang::prelude::*;

use crate::{errors::MarketplaceError, state::MarketplaceConfig};

#[derive(Accounts)]
pub struct InitializeMarketplace<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + MarketplaceConfig::INIT_SPACE,
        seeds = [MarketplaceConfig::SEED],
        bump,
    )]
    pub marketplace: Account<'info, MarketplaceConfig>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn initialize_marketplace(ctx: Context<InitializeMarketplace>, fee_bps: u16) -> Result<()> {
    require!(fee_bps <= 10_000, MarketplaceError::InvalidFeeBps);

    let marketplace = &mut ctx.accounts.marketplace;
    marketplace.authority = ctx.accounts.authority.key();
    marketplace.fee_bps = fee_bps;
    marketplace.listing_count = 0;
    marketplace.bump = ctx.bumps.marketplace;

    msg!("Marketplace initialized with fee: {} bps", fee_bps);
    Ok(())
}
