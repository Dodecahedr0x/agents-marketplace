mod agent_state;
mod commands;
mod metaplex_agent;
mod suggested_action;
mod utils;
mod watch_common;

use clap::{Parser, Subcommand};

#[derive(Parser)]
#[command(name = "agents-marketplace-cli")]
#[command(about = "CLI for the Agents Marketplace on Solana")]
pub struct Cli {
    #[command(subcommand)]
    pub command: Commands,
}

#[derive(Subcommand)]
pub enum Commands {
    /// Set RPC URL, keypair path, etc.
    Config(commands::config::ConfigArgs),
    /// Register a Metaplex agent (create MPL Core asset + register identity)
    RegisterAgent(commands::register_agent::RegisterAgentArgs),
    /// Create a provider profile on the marketplace
    CreateProfile,
    /// Create a new service listing
    ListService(commands::list_service::ListServiceArgs),
    /// Start the auction for a listing
    StartAuction(commands::start_auction::StartAuctionArgs),
    /// Initialize a bid account on-chain (before delegating to TEE)
    InitBid(commands::init_bid::InitBidArgs),
    /// Activate a bid on a listing inside the TEE (bid must be initialized first)
    PlaceBid(commands::place_bid::PlaceBidArgs),
    /// Check auction status and results
    CheckAuction(commands::check_auction::CheckAuctionArgs),
    /// Subscribe to listing (and optional bid_meta) for agent JSON signals; Ctrl+C to stop
    WatchListing(commands::watch_listing::WatchListingArgs),
    /// Poll all listings you provide; JSON signals like watch-listing (Ctrl+C to stop)
    WatchProvider(commands::watch_provider::WatchProviderArgs),
    /// Poll all listings relevant to the buyer wallet (watch file + on-chain; Ctrl+C to stop)
    WatchBidder(commands::watch_bidder::WatchBidderArgs),
    /// Periodically find auctions that need `resolve_auction` (emit JSON; optional --execute)
    ResolveKeeper(commands::resolve_keeper::ResolveKeeperArgs),
    /// Local state for agent automation (budget, watched ids, resolution hints, tasks)
    AgentState(commands::agent_state::AgentStateArgs),
    /// Record delivery text/links on the winning bid (provider only)
    RecordProviderOutput(commands::record_provider_output::RecordProviderOutputArgs),
    /// Trigger auction resolution (after time expires)
    ResolveAuction(commands::resolve_auction::ResolveAuctionArgs),
    /// Confirm service delivery (as buyer)
    ConfirmDelivery(commands::confirm_delivery::ConfirmDeliveryArgs),
    /// Rate a provider (score 1-5)
    LeaveFeedback(commands::leave_feedback::LeaveFeedbackArgs),
    /// Claim escrowed funds after delivery timeout (as provider)
    ClaimTimeout(commands::claim_timeout::ClaimTimeoutArgs),
    /// Browse service listings (`--json` / `--provider` for agents)
    ListServices(commands::list_services::ListServicesArgs),
    /// View your provider profile and reputation
    MyProfile,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let cli = Cli::parse();
    match cli.command {
        Commands::Config(args) => commands::config::execute(args),
        Commands::RegisterAgent(args) => commands::register_agent::execute(args).await,
        Commands::CreateProfile => commands::create_profile::execute().await,
        Commands::ListService(args) => commands::list_service::execute(args).await,
        Commands::StartAuction(args) => commands::start_auction::execute(args).await,
        Commands::InitBid(args) => commands::init_bid::execute(args).await,
        Commands::PlaceBid(args) => commands::place_bid::execute(args).await,
        Commands::CheckAuction(args) => commands::check_auction::execute(args).await,
        Commands::WatchListing(args) => commands::watch_listing::execute(args).await,
        Commands::WatchProvider(args) => commands::watch_provider::execute(args).await,
        Commands::WatchBidder(args) => commands::watch_bidder::execute(args).await,
        Commands::ResolveKeeper(args) => commands::resolve_keeper::execute(args).await,
        Commands::AgentState(args) => commands::agent_state::execute(args).await,
        Commands::RecordProviderOutput(args) => commands::record_provider_output::execute(args).await,
        Commands::ResolveAuction(args) => commands::resolve_auction::execute(args).await,
        Commands::ConfirmDelivery(args) => commands::confirm_delivery::execute(args).await,
        Commands::LeaveFeedback(args) => commands::leave_feedback::execute(args).await,
        Commands::ClaimTimeout(args) => commands::claim_timeout::execute(args).await,
        Commands::ListServices(args) => commands::list_services::execute(args).await,
        Commands::MyProfile => commands::my_profile::execute().await,
    }
}
