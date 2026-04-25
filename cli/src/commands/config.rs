use crate::utils;
use clap::Args;

#[derive(Args)]
pub struct ConfigArgs {
    /// Solana RPC URL
    #[arg(long)]
    pub rpc_url: Option<String>,
    /// Path to keypair file
    #[arg(long)]
    pub keypair: Option<String>,
    /// TEE RPC URL for Private Ephemeral Rollups
    #[arg(long)]
    pub tee_rpc_url: Option<String>,
    /// Show current config
    #[arg(long)]
    pub show: bool,
}

pub fn execute(args: ConfigArgs) -> anyhow::Result<()> {
    let mut config = utils::load_config()?;

    if args.show {
        println!("Current configuration:");
        println!("  RPC URL: {}", config.rpc_url);
        println!("  Keypair: {}", config.keypair_path);
        println!(
            "  TEE RPC: {}",
            config.tee_rpc_url.as_deref().unwrap_or("not set")
        );
        return Ok(());
    }

    let mut changed = false;

    if let Some(url) = args.rpc_url {
        config.rpc_url = url;
        changed = true;
    }
    if let Some(kp) = args.keypair {
        config.keypair_path = kp;
        changed = true;
    }
    if let Some(tee) = args.tee_rpc_url {
        config.tee_rpc_url = Some(tee);
        changed = true;
    }

    if changed {
        utils::save_config(&config)?;
        println!("Configuration saved to {}", utils::config_path().display());
    } else {
        println!("No changes made. Use --show to display current config.");
    }

    Ok(())
}
