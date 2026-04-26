use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

use crate::errors::MarketplaceError;
use crate::state::{
    ListingAuctionPrivate, ListingState, ListingStatus, MarketplaceConfig, SealedBid,
};

#[derive(Accounts)]
pub struct PlaceBid<'info> {
    #[account(
        seeds = [MarketplaceConfig::SEED],
        bump = marketplace.bump,
    )]
    pub marketplace: Account<'info, MarketplaceConfig>,
    #[account(
        mut,
        seeds = [ListingState::SEED, &listing.listing_id.to_le_bytes()],
        bump = listing.bump,
        has_one = mint,
        constraint = listing.status == ListingStatus::AuctionOpen @ MarketplaceError::InvalidListingStatus,
    )]
    pub listing: Account<'info, ListingState>,
    #[account(
        mut,
        seeds = [ListingAuctionPrivate::SEED, &listing.listing_id.to_le_bytes()],
        bump = auction_private.bump,
        constraint = auction_private.listing_id == listing.listing_id,
    )]
    pub auction_private: Account<'info, ListingAuctionPrivate>,
    #[account(
        mut,
        seeds = [SealedBid::SEED, bidder.key().as_ref(), &bid.nonce.to_le_bytes()],
        bump = bid.bump,
        has_one = bidder,
        constraint = bid.listing_id == None @ MarketplaceError::InvalidListingStatus,
    )]
    pub bid: Account<'info, SealedBid>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = bidder,
        associated_token::token_program = token_program,
    )]
    pub bidder_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = listing,
        associated_token::token_program = token_program,
    )]
    pub escrow_vault: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    pub bidder: Signer<'info>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

pub fn place_bid(ctx: Context<PlaceBid>, amount: u64) -> Result<()> {
    let listing = &ctx.accounts.listing;
    let clock = Clock::get()?;

    require_gt!(
        listing
            .auction_start
            .checked_add(listing.auction_duration)
            .ok_or(MarketplaceError::ArithmeticOverflow)?,
        clock.unix_timestamp,
        MarketplaceError::AuctionNotEnded
    );
    require_gte!(amount, listing.min_bid, MarketplaceError::BidBelowMinimum);

    let bid_key = ctx.accounts.bid.key();
    let bid = &mut ctx.accounts.bid;
    bid.listing_id = Some(listing.listing_id);
    bid.amount = amount;
    bid.is_refunded = false;

    token::transfer(
        CpiContext::new(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.bidder_token_account.to_account_info(),
                to: ctx.accounts.escrow_vault.to_account_info(),
                authority: ctx.accounts.bidder.to_account_info(),
            },
        ),
        amount,
    )?;

    let listing = &mut ctx.accounts.listing;
    listing.bid_count = listing
        .bid_count
        .checked_add(1)
        .ok_or(MarketplaceError::ArithmeticOverflow)?;

    let p = &mut ctx.accounts.auction_private;
    if amount > p.winning_price {
        p.second_highest_bid = p.winning_price;
        p.winning_price = amount;
        p.winning_bid = Some(bid_key);
    } else if amount > p.second_highest_bid {
        p.second_highest_bid = amount;
    }

    msg!(
        "Bid activated on listing {} for {} USDC",
        listing.listing_id,
        amount,
    );
    Ok(())
}
