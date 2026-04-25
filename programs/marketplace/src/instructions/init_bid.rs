use anchor_lang::prelude::*;
use anchor_lang::system_program;
use ephemeral_rollups_sdk::access_control::instructions::CreatePermissionCpiBuilder;
use ephemeral_rollups_sdk::access_control::structs::Member;
use ephemeral_rollups_sdk::access_control::structs::MembersArgs;
use ephemeral_rollups_sdk::consts::PERMISSION_PROGRAM_ID;
use ephemeral_rollups_sdk::ephemeral_accounts::rent;

use crate::errors::MarketplaceError;
use crate::state::{BidDetails, SealedBid};

#[derive(Accounts)]
#[instruction(nonce: u64, ephemeral_data_len: u32)]
pub struct InitBid<'info> {
    #[account(
        init,
        payer = bidder,
        space = 8 + SealedBid::INIT_SPACE,
        seeds = [SealedBid::SEED, bidder.key().as_ref(), &nonce.to_le_bytes()],
        bump,
    )]
    pub bid: Account<'info, SealedBid>,
    /// CHECK: Permission PDA for this bid, derived by the Permission Program.
    #[account(mut)]
    pub bid_permission: UncheckedAccount<'info>,
    /// CHECK: Permission program
    #[account(address = PERMISSION_PROGRAM_ID)]
    pub permission_program: UncheckedAccount<'info>,
    #[account(mut)]
    pub bidder: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn init_bid(ctx: Context<InitBid>, nonce: u64, ephemeral_data_len: u32) -> Result<()> {
    require!(
        ephemeral_data_len >= BidDetails::min_ephemeral_data_len(),
        MarketplaceError::EphemeralDataLenOutOfRange
    );

    let rent_lamports = rent(ephemeral_data_len);

    let bid = &mut ctx.accounts.bid;
    bid.nonce = nonce;
    bid.bidder = ctx.accounts.bidder.key();
    bid.listing_id = None;
    bid.amount = 0;
    bid.is_refunded = false;
    bid.bump = ctx.bumps.bid;
    bid.ephemeral_data_len = ephemeral_data_len;

    let nonce_bytes = nonce.to_le_bytes();
    let bid_seeds: &[&[u8]] = &[
        SealedBid::SEED,
        ctx.accounts.bidder.key.as_ref(),
        &nonce_bytes,
        &[bid.bump],
    ];

    CreatePermissionCpiBuilder::new(&ctx.accounts.permission_program)
        .permissioned_account(&bid.to_account_info())
        .permission(&ctx.accounts.bid_permission)
        .payer(&ctx.accounts.bidder)
        .system_program(&ctx.accounts.system_program)
        .args(MembersArgs {
            members: Some(vec![Member {
                flags: 0,
                pubkey: bid.bidder,
            }]),
        })
        .invoke_signed(&[bid_seeds])?;

    system_program::transfer(
        CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.bidder.to_account_info(),
                to: bid.to_account_info(),
            },
        ),
        rent_lamports,
    )?;

    msg!(
        "Bid account created for {} (nonce={}, ephemeral_data_len={}, prefunded_lamports={})",
        bid.bidder,
        nonce,
        ephemeral_data_len,
        rent_lamports
    );
    Ok(())
}
