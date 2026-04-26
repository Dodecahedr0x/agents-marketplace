use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

use crate::errors::MarketplaceError;
use crate::state::{ListingAuctionPrivate, ListingState, ListingStatus, MarketplaceConfig};

#[derive(Accounts)]
pub struct Claim<'info> {
    #[account(
        seeds = [MarketplaceConfig::SEED],
        bump = marketplace.bump,
    )]
    pub marketplace: Account<'info, MarketplaceConfig>,
    #[account(
        mut,
        seeds = [ListingState::SEED, &listing.listing_id.to_le_bytes()],
        bump = listing.bump,
        has_one = provider,
        has_one = mint,
        constraint = listing.status == ListingStatus::AwaitingDelivery @ MarketplaceError::InvalidListingStatus,
    )]
    pub listing: Account<'info, ListingState>,
    #[account(
        seeds = [ListingAuctionPrivate::SEED, &listing.listing_id.to_le_bytes()],
        bump = auction_private.bump,
        constraint = auction_private.listing_id == listing.listing_id,
    )]
    pub auction_private: Account<'info, ListingAuctionPrivate>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = listing,
        associated_token::token_program = token_program,
    )]
    pub escrow_vault: Account<'info, TokenAccount>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = provider,
        associated_token::token_program = token_program,
    )]
    pub provider_token_account: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    /// CHECK: Provider does not need to sign
    pub provider: AccountInfo<'info>,
    pub token_program: Program<'info, Token>,
}

pub fn claim(ctx: Context<Claim>) -> Result<()> {
    let listing = &ctx.accounts.listing;
    let clock = Clock::get()?;

    let delivery_deadline = listing
        .auction_start
        .checked_add(listing.auction_duration)
        .ok_or(MarketplaceError::ArithmeticOverflow)?
        .checked_add(listing.delivery_timeframe)
        .ok_or(MarketplaceError::ArithmeticOverflow)?;

    require_gt!(
        clock.unix_timestamp,
        delivery_deadline,
        MarketplaceError::DeliveryTimeframeNotExpired
    );

    let winning_price = ctx.accounts.auction_private.winning_price;
    let fee_bps = ctx.accounts.marketplace.fee_bps as u64;
    let fee = winning_price
        .checked_mul(fee_bps)
        .and_then(|v| v.checked_div(10_000))
        .ok_or(MarketplaceError::ArithmeticOverflow)?;
    let provider_amount = winning_price
        .checked_sub(fee)
        .ok_or(MarketplaceError::ArithmeticOverflow)?;

    let signer_seeds: &[&[u8]] = &[
        ListingState::SEED,
        &listing.listing_id.to_le_bytes(),
        &[listing.bump],
    ];
    token::transfer(
        CpiContext::new_with_signer(
            ctx.accounts.token_program.to_account_info(),
            Transfer {
                from: ctx.accounts.escrow_vault.to_account_info(),
                to: ctx.accounts.provider_token_account.to_account_info(),
                authority: ctx.accounts.listing.to_account_info(),
            },
            &[signer_seeds],
        ),
        provider_amount,
    )?;

    let listing_id = ctx.accounts.listing.listing_id;
    let provider_pk = ctx.accounts.listing.provider;
    let listing = &mut ctx.accounts.listing;
    listing.status = ListingStatus::Completed;

    msg!(
        "Claim for listing {}. Provider received {} USDC",
        listing_id,
        provider_amount
    );
    emit!(crate::events::DeliveryClaimed {
        listing_id,
        provider: provider_pk,
        amount_to_provider: provider_amount,
    });
    Ok(())
}
