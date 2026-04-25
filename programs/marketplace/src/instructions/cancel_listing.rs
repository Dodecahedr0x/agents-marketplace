use anchor_lang::prelude::*;

use crate::{
    errors::MarketplaceError,
    state::{ListingStatus, ServiceListing},
};

#[derive(Accounts)]
pub struct CancelListing<'info> {
    #[account(
        mut,
        seeds = [ServiceListing::SEED, &listing.listing_id.to_le_bytes()],
        bump = listing.bump,
        has_one = provider,
        constraint = listing.status == ListingStatus::Active @ MarketplaceError::InvalidListingStatus,
    )]
    pub listing: Account<'info, ServiceListing>,
    pub provider: Signer<'info>,
}

pub fn cancel_listing(ctx: Context<CancelListing>) -> Result<()> {
    let listing = &mut ctx.accounts.listing;
    listing.status = ListingStatus::Cancelled;

    msg!("Listing {} cancelled", listing.listing_id);
    Ok(())
}
