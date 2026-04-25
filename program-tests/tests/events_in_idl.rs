//! Ensures the built IDL lists Anchor lifecycle events (used by indexers and agents).

use std::path::PathBuf;

use serde_json::Value;

fn idl_path() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../target/idl/marketplace.json")
}

#[test]
fn marketplace_idl_includes_lifecycle_events() {
    let raw = std::fs::read_to_string(idl_path()).unwrap_or_else(|e| {
        panic!(
            "read {}: {} (run `anchor build` first)",
            idl_path().display(),
            e
        )
    });
    let v: Value = serde_json::from_str(&raw).expect("idl json");
    let events = v
        .get("events")
        .and_then(|e| e.as_array())
        .expect("idl.events array");
    let names: Vec<&str> = events
        .iter()
        .map(|e| e.get("name").and_then(|n| n.as_str()).expect("event.name"))
        .collect();

    for expected in [
        "AuctionResolved",
        "ProviderOutputRecorded",
        "DeliveryConfirmed",
        "FeedbackLeft",
        "DeliveryClaimed",
    ] {
        assert!(
            names.contains(&expected),
            "IDL missing event {expected}; have {names:?}"
        );
    }
}
