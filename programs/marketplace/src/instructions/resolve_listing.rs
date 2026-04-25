use anchor_lang::prelude::*;

use crate::errors::MarketplaceError;
use crate::state::{ListingStatus, ServiceListing};

#[derive(Accounts)]
pub struct ResolveListing<'info> {
    #[account(
        mut,
        seeds = [ServiceListing::SEED, &listing.listing_id.to_le_bytes()],
        bump = listing.bump,
        constraint = listing.status == ListingStatus::AuctionOpen @ MarketplaceError::InvalidListingStatus,
    )]
    pub listing: Account<'info, ServiceListing>,
}

pub fn resolve_listing(ctx: Context<ResolveListing>) -> Result<()> {
    let clock = Clock::get()?;
    let listing = &mut ctx.accounts.listing;

    require_gte!(
        clock.unix_timestamp,
        listing
            .auction_start
            .checked_add(listing.auction_duration)
            .ok_or(MarketplaceError::ArithmeticOverflow)?,
        MarketplaceError::AuctionNotEnded
    );

    if listing.bid_count == 0 {
        // No bids, listing is cancelled
        listing.status = ListingStatus::Cancelled;
        return Ok(());
    }

    listing.status = ListingStatus::AwaitingDelivery;

    msg!(
        "Auction resolved for listing {}. Winner: {:?}, Vickrey price: {}",
        listing.listing_id,
        listing.winning_bid,
        listing.second_highest_bid,
    );
    Ok(())
}
