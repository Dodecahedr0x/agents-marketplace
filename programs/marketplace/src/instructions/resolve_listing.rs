use anchor_lang::prelude::*;

use crate::errors::MarketplaceError;
use crate::state::{ListingAuctionPrivate, ListingState, ListingStatus};

#[derive(Accounts)]
pub struct ResolveListing<'info> {
    #[account(
        mut,
        seeds = [ListingState::SEED, &listing.listing_id.to_le_bytes()],
        bump = listing.bump,
        constraint = listing.status == ListingStatus::AuctionOpen @ MarketplaceError::InvalidListingStatus,
    )]
    pub listing: Account<'info, ListingState>,
    #[account(
        seeds = [ListingAuctionPrivate::SEED, &listing.listing_id.to_le_bytes()],
        bump = auction_private.bump,
        constraint = auction_private.listing_id == listing.listing_id,
    )]
    pub auction_private: Account<'info, ListingAuctionPrivate>,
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
    let ap = &ctx.accounts.auction_private;

    msg!(
        "Auction resolved for listing {}. Winner: {:?}, Vickrey price: {}",
        listing.listing_id,
        ap.winning_bid,
        ap.second_highest_bid,
    );
    Ok(())
}
