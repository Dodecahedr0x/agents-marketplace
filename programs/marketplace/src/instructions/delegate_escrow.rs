use anchor_lang::prelude::{instruction::Instruction, program::invoke, *};
use anchor_spl::token::{Mint, Token, TokenAccount};
use ephemeral_rollups_sdk::consts::DELEGATION_PROGRAM_ID;

use crate::state::ServiceListing;

const ESPL_ID: Pubkey = pubkey!("SPLxh1LVZzEkX99H6rqYizhytLWPZVV296zyYDPagv2");

#[derive(Accounts)]
pub struct DelegateEscrow<'info> {
    #[account(
        seeds = [ServiceListing::SEED, &listing.listing_id.to_le_bytes()],
        bump = listing.bump,
        has_one = mint,
    )]
    pub listing: Account<'info, ServiceListing>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = listing,
        associated_token::token_program = token_program,
    )]
    pub escrow: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    /// CHECK: Checked by ESPL
    #[account(mut)]
    pub ephemeral_ata: AccountInfo<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    /// CHECK: Checked by ESPL
    #[account(mut)]
    pub delegation_buffer: AccountInfo<'info>,
    /// CHECK: Checked by ESPL
    #[account(mut)]
    pub delegation_record: AccountInfo<'info>,
    /// CHECK: Checked by ESPL
    #[account(mut)]
    pub delegation_metadata: AccountInfo<'info>,
    /// CHECK: Checked by ESPL
    #[account(address = ESPL_ID)]
    pub espl_program: AccountInfo<'info>,
    /// CHECK: Checked by ESPL
    #[account(address = DELEGATION_PROGRAM_ID)]
    pub delegation_program: AccountInfo<'info>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    /// CHECK: Checked by this program
    #[account(address = crate::ID)]
    pub this_program: AccountInfo<'info>,
    /// CHECK: Checked by ESPL
    pub validator: AccountInfo<'info>,
}

pub fn delegate_escrow(ctx: Context<DelegateEscrow>) -> Result<()> {
    let ix = Instruction {
        program_id: ctx.accounts.espl_program.key(),
        accounts: vec![
            AccountMeta::new(ctx.accounts.ephemeral_ata.key(), false),
            AccountMeta::new(ctx.accounts.payer.key(), true),
            AccountMeta::new_readonly(ctx.accounts.listing.key(), false),
            AccountMeta::new_readonly(ctx.accounts.mint.key(), false),
            AccountMeta::new_readonly(ctx.accounts.system_program.key(), false),
        ],
        data: vec![0],
    };
    invoke(
        &ix,
        &[
            ctx.accounts.ephemeral_ata.to_account_info(),
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.listing.to_account_info(),
            ctx.accounts.mint.to_account_info(),
            ctx.accounts.system_program.to_account_info(),
        ],
    )?;

    let ix = Instruction {
        program_id: ctx.accounts.espl_program.key(),
        accounts: vec![
            AccountMeta::new(ctx.accounts.payer.key(), true),
            AccountMeta::new(ctx.accounts.ephemeral_ata.key(), false),
            AccountMeta::new_readonly(ctx.accounts.espl_program.key(), false),
            AccountMeta::new(ctx.accounts.delegation_buffer.key(), false),
            AccountMeta::new(ctx.accounts.delegation_record.key(), false),
            AccountMeta::new(ctx.accounts.delegation_metadata.key(), false),
            AccountMeta::new_readonly(ctx.accounts.delegation_program.key(), false),
            AccountMeta::new_readonly(ctx.accounts.system_program.key(), false),
        ],
        data: [vec![4], ctx.accounts.validator.key().to_bytes().to_vec()].concat(),
    };
    invoke(
        &ix,
        &[
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.ephemeral_ata.to_account_info(),
            ctx.accounts.espl_program.to_account_info(),
            ctx.accounts.delegation_buffer.to_account_info(),
            ctx.accounts.delegation_record.to_account_info(),
            ctx.accounts.delegation_metadata.to_account_info(),
            ctx.accounts.delegation_program.to_account_info(),
            ctx.accounts.system_program.to_account_info(),
        ],
    )?;

    msg!("Escrow delegated");
    Ok(())
}
