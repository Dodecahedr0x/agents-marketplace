use anchor_lang::prelude::*;

use crate::{
    errors::MarketplaceError,
    state::{ListingAuctionPrivate, ListingState, ListingStatus, ProviderProfile, SealedBid},
};

#[derive(Accounts)]
pub struct LeaveFeedback<'info> {
    #[account(
        seeds = [ListingState::SEED, &listing.listing_id.to_le_bytes()],
        bump = listing.bump,
        constraint = listing.status == ListingStatus::Completed @ MarketplaceError::InvalidListingStatus,
    )]
    pub listing: Account<'info, ListingState>,
    #[account(
        seeds = [ListingAuctionPrivate::SEED, &listing.listing_id.to_le_bytes()],
        bump = auction_private.bump,
        constraint = auction_private.listing_id == listing.listing_id,
        constraint = auction_private.winning_bid == Some(bid.key()) @ MarketplaceError::UnauthorizedWinner,
    )]
    pub auction_private: Account<'info, ListingAuctionPrivate>,
    #[account(
        mut,
        seeds = [ProviderProfile::SEED, listing.provider.as_ref()],
        bump = profile.bump,
    )]
    pub profile: Account<'info, ProviderProfile>,
    #[account(
        mut,
        has_one = bidder,
        constraint = bid.listing_id == Some(listing.listing_id) @ MarketplaceError::InvalidListingId,
    )]
    pub bid: Account<'info, SealedBid>,
    pub bidder: Signer<'info>,
}

pub fn leave_feedback(ctx: Context<LeaveFeedback>, score: u8) -> Result<()> {
    require!(
        (1..=5).contains(&score),
        MarketplaceError::InvalidFeedbackScore
    );

    let profile = &mut ctx.accounts.profile;
    profile.total_score = profile
        .total_score
        .checked_add(score as u64)
        .ok_or(MarketplaceError::ArithmeticOverflow)?;
    profile.rating_count = profile
        .rating_count
        .checked_add(1)
        .ok_or(MarketplaceError::ArithmeticOverflow)?;
    profile.services_completed = profile
        .services_completed
        .checked_add(1)
        .ok_or(MarketplaceError::ArithmeticOverflow)?;

    let bid = &mut ctx.accounts.bid;
    bid.listing_id = None;
    bid.amount = 0;
    bid.is_refunded = true;

    let listing_id = ctx.accounts.listing.listing_id;
    let provider = profile.provider;
    let buyer = ctx.accounts.bidder.key();

    msg!(
        "Feedback left for provider {}. Score: {}/5. Average: {:.1}",
        profile.provider,
        score,
        profile.total_score as f64 / profile.rating_count as f64
    );
    emit!(crate::events::FeedbackLeft {
        listing_id,
        provider,
        buyer,
        score,
    });
    Ok(())
}
