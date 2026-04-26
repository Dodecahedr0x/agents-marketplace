use anchor_lang::prelude::*;

use crate::constants;
use crate::errors::MarketplaceError;

#[account]
#[derive(Debug, PartialEq, Eq)]
pub struct BidDetails {
    pub bidder_need: String,
    pub provider_output: String,
}

impl BidDetails {
    pub const SEED: &'static [u8] = constants::BID_DETAILS_SEED;

    pub const fn min_ephemeral_data_len() -> u32 {
        8
    }

    pub fn write_to(&self, out: &mut [u8]) -> usize {
        let need = self.bidder_need.as_bytes();
        let prov = self.provider_output.as_bytes();
        let mut i = 0;
        out[i..i + 4].copy_from_slice(&(need.len() as u32).to_le_bytes());
        i += 4;
        out[i..i + need.len()].copy_from_slice(need);
        i += need.len();
        out[i..i + 4].copy_from_slice(&(prov.len() as u32).to_le_bytes());
        i += 4;
        out[i..i + prov.len()].copy_from_slice(prov);
        i += prov.len();
        i
    }

    pub fn read(data: &[u8]) -> Result<Self> {
        if data.is_empty() {
            return Ok(Self {
                bidder_need: String::new(),
                provider_output: String::new(),
            });
        }
        let mut o = 0usize;
        require!(data.len() >= 4, MarketplaceError::InvalidBidDetails);
        let an = u32::from_le_bytes(data[o..o + 4].try_into().unwrap()) as usize;
        o += 4;
        require!(
            o.checked_add(an).is_some(),
            MarketplaceError::InvalidBidDetails
        );
        require!(data.len() >= o + an, MarketplaceError::InvalidBidDetails);
        let need = std::str::from_utf8(&data[o..o + an])
            .map_err(|_| error!(MarketplaceError::InvalidBidDetails))?
            .to_string();
        o += an;
        require!(o + 4 <= data.len(), MarketplaceError::InvalidBidDetails);
        let bn = u32::from_le_bytes(data[o..o + 4].try_into().unwrap()) as usize;
        o += 4;
        require!(data.len() >= o + bn, MarketplaceError::InvalidBidDetails);
        let prov = std::str::from_utf8(&data[o..o + bn])
            .map_err(|_| error!(MarketplaceError::InvalidBidDetails))?
            .to_string();
        Ok(Self {
            bidder_need: need,
            provider_output: prov,
        })
    }
}
