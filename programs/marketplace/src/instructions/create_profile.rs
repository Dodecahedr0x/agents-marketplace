use anchor_lang::prelude::*;

use crate::state::ProviderProfile;

#[derive(Accounts)]
pub struct CreateProviderProfile<'info> {
    #[account(
        init,
        payer = payer,
        space = 8 + ProviderProfile::INIT_SPACE,
        seeds = [ProviderProfile::SEED, provider.key().as_ref()],
        bump,
    )]
    pub profile: Account<'info, ProviderProfile>,
    #[account(mut)]
    pub payer: Signer<'info>,
    /// CHECK: permissionless
    pub provider: AccountInfo<'info>,
    pub system_program: Program<'info, System>,
}

pub fn create_profile(ctx: Context<CreateProviderProfile>) -> Result<()> {
    let profile = &mut ctx.accounts.profile;
    profile.provider = ctx.accounts.provider.key();
    profile.total_score = 0;
    profile.rating_count = 0;
    profile.services_completed = 0;
    profile.bump = ctx.bumps.profile;

    msg!("Provider profile created for {}", profile.provider);
    Ok(())
}
