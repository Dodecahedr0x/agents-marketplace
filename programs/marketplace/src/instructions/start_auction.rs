use crate::errors::MarketplaceError;
use crate::state::{ListingStatus, MarketplaceConfig, ServiceListing};
use anchor_lang::prelude::*;

#[derive(Accounts)]
pub struct StartAuction<'info> {
    #[account(
        seeds = [MarketplaceConfig::SEED],
        bump = marketplace.bump,
    )]
    pub marketplace: Account<'info, MarketplaceConfig>,
    #[account(
        mut,
        seeds = [ServiceListing::SEED, &listing.listing_id.to_le_bytes()],
        bump = listing.bump,
        constraint = listing.status == ListingStatus::Active @ MarketplaceError::InvalidListingStatus,
        constraint = Clock::get()?.unix_timestamp >= listing.auction_start @ MarketplaceError::AuctionNotStarted,
    )]
    pub listing: Account<'info, ServiceListing>,
    pub system_program: Program<'info, System>,
}

pub fn start_auction(ctx: Context<StartAuction>) -> Result<()> {
    let listing = &mut ctx.accounts.listing;

    listing.status = ListingStatus::AuctionOpen;

    msg!(
        "Auction started for listing {}. Ends at {}",
        listing.listing_id,
        listing
            .auction_start
            .checked_add(listing.auction_duration)
            .ok_or(MarketplaceError::ArithmeticOverflow)?
    );
    Ok(())
}
