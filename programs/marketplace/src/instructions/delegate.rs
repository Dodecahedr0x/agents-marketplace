use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::{anchor::delegate, cpi::DelegateConfig};

use crate::errors::MarketplaceError;

#[delegate]
#[derive(Accounts)]
pub struct Delegate<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    /// CHECK: Delegated account
    #[account(mut, del)]
    pub pda: AccountInfo<'info>,
    pub validator: Option<AccountInfo<'info>>,
}

pub fn delegate(ctx: Context<Delegate>, seeds: Vec<Vec<u8>>) -> Result<()> {
    let seeds_refs: Vec<&[u8]> = seeds.iter().map(|s| s.as_slice()).collect();
    let validator = ctx.accounts.validator.as_ref().map(|v| v.key());

    let (pda, _) = Pubkey::find_program_address(&seeds_refs, &crate::ID);
    require!(ctx.accounts.pda.key() == pda, MarketplaceError::UnknownPDA);

    ctx.accounts.delegate_pda(
        &ctx.accounts.payer,
        &seeds_refs,
        DelegateConfig {
            validator,
            ..Default::default()
        },
    )?;

    msg!("Account delegated to TEE");
    Ok(())
}
