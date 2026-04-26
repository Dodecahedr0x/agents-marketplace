//! Local buyer agent state: watched listings, bid nonces, budget, resolution hints for `watch-bidder` / `resolve-keeper`.

use clap::Args;
use clap::Subcommand;

use crate::agent_state::{self, AgentTask, BuyerAgentState};

#[derive(Args)]
pub struct AgentStateArgs {
    #[command(subcommand)]
    pub cmd: AgentStateCmd,
}

#[derive(Subcommand)]
pub enum AgentStateCmd {
    /// Print JSON state (or human-readable)
    Show {
        #[arg(long, default_value = "false")]
        json: bool,
    },
    /// Track a listing id after you bid (needed while bids are private)
    AddListing {
        #[arg(long)]
        id: u64,
    },
    RemoveListing {
        #[arg(long)]
        id: u64,
    },
    /// Register a `SealedBid` nonce (links bid PDA so we can read `listing_id` on-chain)
    AddNonce {
        #[arg(long)]
        nonce: u64,
    },
    /// Set optional USDC micro cap (`check_budget` in JSON)
    SetBudget {
        #[arg(long)]
        micro: u64,
    },
    ClearBudget,
    /// Add off-chain spend (e.g. after a winning charge)
    RecordSpend {
        #[arg(long)]
        micro: u64,
    },
    /// `pubkey:nonce,pubkey2:nonce1` for `resolve-keeper --execute`
    SetResolutionHint {
        #[arg(long)]
        listing_id: u64,
        #[arg(long)]
        bidders: String,
    },
    ClearResolutionHint {
        #[arg(long)]
        listing_id: u64,
    },
    /// Long-horizon task (off-chain only)
    AddTask {
        #[arg(long)]
        id: String,
        #[arg(long)]
        title: String,
    },
    SetTaskStatus {
        #[arg(long)]
        id: String,
        #[arg(long)]
        status: String,
    },
    LinkTaskListing {
        #[arg(long)]
        id: String,
        #[arg(long)]
        listing_id: u64,
    },
    /// Write default empty file
    Init,
}

pub async fn execute(args: AgentStateArgs) -> anyhow::Result<()> {
    use AgentStateCmd::*;
    let mut st = agent_state::load_agent_state()?;

    match &args.cmd {
        Show { json } => {
            if *json {
                println!("{}", serde_json::to_string_pretty(&st)?);
            } else {
                let path = agent_state::agent_state_path();
                println!("State file: {}", path.display());
                println!("Watched listing ids: {:?}", st.watched_listing_ids);
                println!("Bid nonces: {:?}", st.bid_nonces);
                println!("Budget cap (micro): {:?}", st.budget_cap_micro);
                println!("Recorded spend (micro): {}", st.spend_micro);
                println!("Within budget: {}", st.check_budget());
                println!("Resolution hints: {:?}", st.resolution_hints);
                for t in &st.tasks {
                    println!("  task {} [{}] — {:?}", t.id, t.status, t.listing_ids);
                }
            }
        }
        AddListing { id } => {
            st.add_watched(*id);
            agent_state::save_agent_state(&st)?;
            println!("Added watched listing {id}.");
        }
        RemoveListing { id } => {
            st.remove_watched(*id);
            agent_state::save_agent_state(&st)?;
            println!("Removed listing {id} from watch list.");
        }
        AddNonce { nonce } => {
            st.add_nonce(*nonce);
            agent_state::save_agent_state(&st)?;
            println!("Added bid nonce {nonce}.");
        }
        SetBudget { micro } => {
            st.budget_cap_micro = Some(*micro);
            agent_state::save_agent_state(&st)?;
            println!("Budget cap set to {micro} micro USDC.");
        }
        ClearBudget => {
            st.budget_cap_micro = None;
            agent_state::save_agent_state(&st)?;
            println!("Budget cap cleared.");
        }
        RecordSpend { micro } => {
            st.spend_micro = st.spend_micro.saturating_add(*micro);
            agent_state::save_agent_state(&st)?;
            println!("Total recorded spend: {} micro", st.spend_micro);
        }
        SetResolutionHint {
            listing_id,
            bidders,
        } => {
            let v: Vec<String> = bidders
                .split(',')
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect();
            st.resolution_hints.insert(format!("{}", listing_id), v);
            agent_state::save_agent_state(&st)?;
            println!("Resolution hint stored for listing {listing_id}.");
        }
        ClearResolutionHint { listing_id } => {
            st.resolution_hints.remove(&format!("{}", listing_id));
            agent_state::save_agent_state(&st)?;
            println!("Cleared resolution hint for listing {listing_id}.");
        }
        AddTask { id, title } => {
            st.tasks.push(AgentTask {
                id: id.clone(),
                title: title.clone(),
                status: "open".to_string(),
                listing_ids: vec![],
            });
            agent_state::save_agent_state(&st)?;
            println!("Task added: {id}");
        }
        SetTaskStatus { id, status } => {
            if let Some(t) = st.tasks.iter_mut().find(|t| t.id == *id) {
                t.status = status.clone();
            }
            agent_state::save_agent_state(&st)?;
            println!("Task {id} -> {status}");
        }
        LinkTaskListing { id, listing_id } => {
            if let Some(t) = st.tasks.iter_mut().find(|t| t.id == *id) {
                if !t.listing_ids.contains(listing_id) {
                    t.listing_ids.push(*listing_id);
                }
            }
            agent_state::save_agent_state(&st)?;
            println!("Linked listing {listing_id} to task {id}.");
        }
        Init => {
            let empty = BuyerAgentState::default();
            agent_state::save_agent_state(&empty)?;
            println!(
                "Wrote new state at {}.",
                agent_state::agent_state_path().display()
            );
        }
    }
    Ok(())
}
