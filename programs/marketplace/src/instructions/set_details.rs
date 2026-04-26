use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::anchor::ephemeral_accounts;

use crate::errors::MarketplaceError;
use crate::state::{BidDetails, ListingState, ListingStatus, MarketplaceConfig, SealedBid};

#[ephemeral_accounts]
#[derive(Accounts)]
pub struct SetDetails<'info> {
    #[account(
        seeds = [MarketplaceConfig::SEED],
        bump = marketplace.bump,
    )]
    pub marketplace: Account<'info, MarketplaceConfig>,
    #[account(
        seeds = [ListingState::SEED, &listing.listing_id.to_le_bytes()],
        bump = listing.bump,
        constraint = (listing.status == ListingStatus::AuctionOpen && signer.key() == bid.bidder)
            || (listing.status == ListingStatus::AwaitingDelivery && signer.key() == listing.provider && bid.listing_id == Some(listing.listing_id))
            @ MarketplaceError::InvalidListingStatus,
    )]
    pub listing: Account<'info, ListingState>,
    #[account(
        mut,
        sponsor,
        seeds = [SealedBid::SEED, bid.bidder.as_ref(), &bid.nonce.to_le_bytes()],
        bump = bid.bump,
        constraint = bid.listing_id == Some(listing.listing_id) @ MarketplaceError::InvalidListingStatus,
    )]
    pub bid: Account<'info, SealedBid>,
    #[account(
        constraint = signer.key() == bid.bidder || signer.key() == listing.provider @ MarketplaceError::UnauthorizedProvider,
    )]
    pub signer: Signer<'info>,
    /// CHECK: Bid details PDA for this bid
    #[account(
        eph,
        mut,
        seeds = [BidDetails::SEED, bid.key().as_ref()],
        bump,
    )]
    pub bid_details: AccountInfo<'info>,
    pub system_program: Program<'info, System>,
}

pub fn set_details(
    ctx: Context<SetDetails>,
    is_provider: bool,
    offset: u64,
    new_data: String,
) -> Result<()> {
    let listing = &ctx.accounts.listing;

    let new_data = {
        let data = ctx.accounts.bid_details.try_borrow_data()?;
        let mut bid_details = if data.len() > 8 {
            BidDetails::try_from_slice(&data[8..])?
        } else {
            BidDetails {
                bidder_need: String::new(),
                provider_output: String::new(),
            }
        };
        if is_provider {
            bid_details
                .provider_output
                .insert_str(offset as usize, &new_data);
        } else {
            bid_details
                .bidder_need
                .insert_str(offset as usize, &new_data);
        }
        bid_details
    };
    let new_data_len =
        (8 + 4 + new_data.bidder_need.len() + 4 + new_data.provider_output.len()) as u32;

    ctx.accounts
        .init_if_needed_ephemeral_bid_details(new_data_len)?;
    if (ctx.accounts.bid_details.data_len() as u32) < new_data_len {
        ctx.accounts.resize_ephemeral_bid_details(new_data_len)?;
    }

    {
        let mut data = ctx.accounts.bid_details.try_borrow_mut_data()?;
        data[..8].copy_from_slice(&BidDetails::DISCRIMINATOR);
        data[8..].copy_from_slice(&new_data.try_to_vec()?);
    }

    msg!(
        "Bid details set for listing {} (bid details PDA: {})",
        listing.listing_id,
        ctx.accounts.bid_details.key()
    );
    Ok(())
}
