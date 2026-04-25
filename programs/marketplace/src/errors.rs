use anchor_lang::prelude::*;

#[error_code]
pub enum MarketplaceError {
    #[msg("Title exceeds maximum length of 64 characters")]
    TitleTooLong,
    #[msg("Description exceeds maximum length of 256 characters")]
    DescriptionTooLong,
    #[msg("Category exceeds maximum length of 32 characters")]
    CategoryTooLong,
    #[msg("Minimum bid must be greater than zero")]
    MinBidZero,
    #[msg("Auction duration must be positive")]
    InvalidAuctionDuration,
    #[msg("Delivery timeframe must be positive")]
    InvalidDeliveryTimeframe,
    #[msg("Invalid listing ID")]
    InvalidListingId,
    #[msg("Listing is not in the expected status")]
    InvalidListingStatus,
    #[msg("Auction has not ended yet")]
    AuctionNotEnded,
    #[msg("Auction has already ended")]
    AuctionAlreadyEnded,
    #[msg("Bid amount is below the minimum")]
    BidBelowMinimum,
    #[msg("Only the provider can perform this action")]
    UnauthorizedProvider,
    #[msg("Only the auction winner can perform this action")]
    UnauthorizedWinner,
    #[msg("Delivery timeframe has not expired yet")]
    DeliveryTimeframeNotExpired,
    #[msg("Delivery timeframe has expired")]
    DeliveryTimeframeExpired,
    #[msg("Feedback score must be between 1 and 5")]
    InvalidFeedbackScore,
    #[msg("Fee basis points cannot exceed 10000")]
    InvalidFeeBps,
    #[msg("No bids were placed in this auction")]
    NoBids,
    #[msg("Bid has already been refunded")]
    AlreadyRefunded,
    #[msg("Arithmetic overflow")]
    ArithmeticOverflow,
    #[msg("Bidder need text exceeds the maximum length")]
    BidderNeedTooLong,
    #[msg("Provider output text exceeds the maximum length")]
    ProviderOutputTooLong,
    #[msg("Bid details account has invalid or truncated data")]
    InvalidBidDetails,
    #[msg("Ephemeral data length is out of the allowed range for bid details")]
    EphemeralDataLenOutOfRange,
    #[msg("Unknown PDA")]
    UnknownPDA,
    #[msg("Auction has not started yet")]
    AuctionNotStarted,
}
