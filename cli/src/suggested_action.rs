//! Derives a single "what should I do next?" label for automating agents.

use marketplace::state::{ListingStatus, ServiceListing};

pub const RESOLVE_DUE: &str = "resolve_due";
pub const AWAIT_RESOLUTION: &str = "await_resolution";
pub const AWAIT_ACTIVE_AUCTION: &str = "await_active_auction";
pub const AWAITING_DELIVERY: &str = "awaiting_delivery";
pub const ACT_AS_PROVIDER: &str = "act_as_provider";
pub const REVIEW_AND_CONFIRM: &str = "review_and_confirm";
pub const LEAVE_FEEDBACK: &str = "leave_feedback";
pub const CLAIM_TIMEOUT: &str = "claim_timeout";
pub const NONE: &str = "none";

/// Who the suggested action is for (used by `watch-listing` `--role` filter).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ActionAudience {
    All,
    Provider,
    Bidder,
}

/// Audience for a suggested action string.
pub fn action_audience(_listing: &ServiceListing, action: &str) -> ActionAudience {
    match action {
        ACT_AS_PROVIDER | CLAIM_TIMEOUT => ActionAudience::Provider,
        REVIEW_AND_CONFIRM | LEAVE_FEEDBACK => ActionAudience::Bidder,
        AWAITING_DELIVERY => ActionAudience::All,
        _ => ActionAudience::All,
    }
}

/// `self_key` should be the configured wallet; pass `None` for unscoped (conservative `none` / `awaiting_delivery`).
pub fn suggested_action(
    listing: &ServiceListing,
    now: i64,
    self_key: Option<&solana_sdk::pubkey::Pubkey>,
) -> &'static str {
    match listing.status {
        ListingStatus::Active | ListingStatus::AuctionResolving => NONE,
        ListingStatus::Cancelled => NONE,
        ListingStatus::AuctionOpen => {
            if now >= listing.auction_end {
                return RESOLVE_DUE;
            }
            if listing.bid_count > 0 {
                AWAIT_RESOLUTION
            } else {
                AWAIT_ACTIVE_AUCTION
            }
        }
        ListingStatus::AwaitingDelivery => {
            let deadline = listing
                .auction_end
                .saturating_add(listing.delivery_timeframe);
            if now > deadline {
                return match self_key {
                    Some(pk) if *pk == listing.provider => CLAIM_TIMEOUT,
                    _ => {
                        if self_key.is_none() {
                            CLAIM_TIMEOUT
                        } else {
                            NONE
                        }
                    }
                };
            }
            match self_key {
                None => AWAITING_DELIVERY,
                Some(pk) => {
                    if Some(*pk) == listing.winner {
                        REVIEW_AND_CONFIRM
                    } else if *pk == listing.provider {
                        ACT_AS_PROVIDER
                    } else {
                        NONE
                    }
                }
            }
        }
        ListingStatus::Completed => match self_key {
            Some(pk) if Some(*pk) == listing.winner => LEAVE_FEEDBACK,
            _ => NONE,
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use solana_sdk::pubkey::Pubkey;

    fn sample_listing(status: ListingStatus, auction_end: i64, bid_count: u16) -> ServiceListing {
        let p = Pubkey::new_unique();
        ServiceListing {
            listing_id: 0,
            provider: p,
            title: String::new(),
            description: String::new(),
            category: String::new(),
            min_bid: 1_000_000,
            auction_duration: 3600,
            delivery_timeframe: 7 * 24 * 3600,
            auction_start: 0,
            auction_end,
            status,
            winner: None,
            winning_bid: None,
            winning_price: 0,
            bid_count,
            bump: 255,
        }
    }

    #[test]
    fn auction_open_time_rules() {
        let l = sample_listing(ListingStatus::AuctionOpen, 100, 1);
        assert_eq!(suggested_action(&l, 100, None), RESOLVE_DUE);
        assert_eq!(suggested_action(&l, 99, None), AWAIT_RESOLUTION);
    }

    #[test]
    fn awaiting_delivery_role_split() {
        let p = Pubkey::new_unique();
        let b = Pubkey::new_unique();
        let l = ServiceListing {
            winner: Some(b),
            winning_bid: None,
            status: ListingStatus::AwaitingDelivery,
            auction_end: 0,
            delivery_timeframe: 10_000,
            ..sample_listing(ListingStatus::AwaitingDelivery, 0, 1)
        };
        // provider field must be p
        let mut l = l;
        l.provider = p;
        assert_eq!(suggested_action(&l, 100, Some(&b)), REVIEW_AND_CONFIRM);
        assert_eq!(suggested_action(&l, 100, Some(&p)), ACT_AS_PROVIDER);
    }
}
