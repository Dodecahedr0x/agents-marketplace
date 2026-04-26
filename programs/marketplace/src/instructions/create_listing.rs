use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{Mint, Token, TokenAccount};
use ephemeral_rollups_sdk::access_control::instructions::CreatePermissionCpiBuilder;
use ephemeral_rollups_sdk::access_control::structs::{Member, MembersArgs};
use ephemeral_rollups_sdk::consts::PERMISSION_PROGRAM_ID;

use crate::errors::MarketplaceError;
use crate::state::{ListingAuctionPrivate, ListingState, ListingStatus, MarketplaceConfig};

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug)]
pub struct CreateListingArgs {
    pub title: String,
    pub description: String,
    pub category: String,
    pub min_bid: u64,
    pub start_time: i64,
    pub auction_duration: i64,
    pub delivery_timeframe: i64,
}

#[derive(Accounts)]
pub struct CreateListing<'info> {
    #[account(
        mut,
        seeds = [MarketplaceConfig::SEED],
        bump = marketplace.bump,
    )]
    pub marketplace: Account<'info, MarketplaceConfig>,
    #[account(
        init,
        payer = provider,
        space = 8 + ListingState::INIT_SPACE,
        seeds = [ListingState::SEED, &marketplace.listing_count.to_le_bytes()],
        bump,
    )]
    pub listing: Account<'info, ListingState>,
    #[account(
        init,
        payer = provider,
        space = 8 + ListingAuctionPrivate::INIT_SPACE,
        seeds = [ListingAuctionPrivate::SEED, &marketplace.listing_count.to_le_bytes()],
        bump,
    )]
    pub listing_auction_private: Account<'info, ListingAuctionPrivate>,
    #[account(
        init,
        payer = provider,
        associated_token::mint = mint,
        associated_token::authority = listing,
        associated_token::token_program = token_program,
    )]
    pub escrow_vault: Account<'info, TokenAccount>,
    #[account(mut)]
    pub provider: Signer<'info>,
    pub mint: Account<'info, Mint>,
    /// CHECK: Permission PDA for `listing_auction_private`, derived by the Permission Program.
    #[account(mut)]
    pub private_permission: UncheckedAccount<'info>,
    /// CHECK: Permission program
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[allow(clippy::too_many_arguments)]
pub fn create_listing(ctx: Context<CreateListing>, args: CreateListingArgs) -> Result<()> {
    require!(args.title.len() <= 64, MarketplaceError::TitleTooLong);
    require!(
        args.description.len() <= 512,
        MarketplaceError::DescriptionTooLong
    );
    require!(args.category.len() <= 32, MarketplaceError::CategoryTooLong);
    require!(args.min_bid > 0, MarketplaceError::MinBidZero);
    require!(
        args.auction_duration > 0,
        MarketplaceError::InvalidAuctionDuration
    );
    require!(
        args.delivery_timeframe > 0,
        MarketplaceError::InvalidDeliveryTimeframe
    );

    let marketplace = &mut ctx.accounts.marketplace;
    let listing_id = marketplace.listing_count;

    let listing = &mut ctx.accounts.listing;
    listing.listing_id = listing_id;
    listing.mint = ctx.accounts.mint.key();
    listing.provider = ctx.accounts.provider.key();
    listing.title = args.title;
    listing.description = args.description;
    listing.category = args.category;
    listing.min_bid = args.min_bid;
    listing.auction_duration = args.auction_duration;
    listing.delivery_timeframe = args.delivery_timeframe;
    listing.auction_start = args.start_time;
    listing.status = ListingStatus::Active;
    listing.bid_count = 0;
    listing.bump = ctx.bumps.listing;

    {
        let p = &mut ctx.accounts.listing_auction_private;
        p.listing_id = listing_id;
        p.winning_bid = None;
        p.winning_price = 0;
        p.second_highest_bid = 0;
        p.bump = ctx.bumps.listing_auction_private;
    }

    marketplace.listing_count = listing_id
        .checked_add(1)
        .ok_or(MarketplaceError::ArithmeticOverflow)?;

    let private_bump = ctx.accounts.listing_auction_private.bump;
    let provider_pk = ctx.accounts.listing.provider;
    let private_seeds: &[&[u8]] = &[
        ListingAuctionPrivate::SEED,
        &listing_id.to_le_bytes(),
        &[private_bump],
    ];
    CreatePermissionCpiBuilder::new(&ctx.accounts.permission_program)
        .permissioned_account(&ctx.accounts.listing_auction_private.to_account_info())
        .permission(&ctx.accounts.private_permission)
        .payer(&ctx.accounts.provider)
        .system_program(&ctx.accounts.system_program)
        .args(MembersArgs {
            members: Some(vec![Member {
                flags: 0,
                pubkey: provider_pk,
            }]),
        })
        .invoke_signed(&[private_seeds])?;

    msg!(
        "Listing {} created: {}",
        listing_id,
        ctx.accounts.listing.title
    );
    Ok(())
}
