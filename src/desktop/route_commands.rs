//! The map owns the active itinerary. Rust plans only the latest request and
//! never writes progress, sends GPS commands or changes the selected profile.
use crate::{catalog_db, routing};
use serde::Deserialize;
use serde_json::Value;
use std::sync::{
    atomic::{AtomicU64, Ordering},
    Mutex,
};

// There is one Windows map. Paired phones run independent browser workers.
// Cancel can arrive before its job starts, or after its replacement has started.
#[derive(Default)]
struct Requests(AtomicU64);

impl Requests {
    fn begin(&self, ticket: u64) -> bool {
        ticket >= self.0.fetch_max(ticket, Ordering::Relaxed)
    }
    fn cancel(&self, ticket: u64) {
        self.0
            .fetch_max(ticket.saturating_add(1), Ordering::Relaxed);
    }
    fn superseded(&self, ticket: u64) -> bool {
        self.0.load(Ordering::Relaxed) != ticket
    }
}

static REQUESTS: Requests = Requests(AtomicU64::new(0));
// Serialize workspaces, not the UI. A burst of filter edits should never
// allocate one shortest-path matrix for every intermediate selection.
static PLANNER: Mutex<Option<(String, routing::Network)>> = Mutex::new(None);

#[derive(Deserialize)]
struct Snapshot {
    digest: String,
    streets: Streets,
}
#[derive(Deserialize)]
struct Streets {
    segs: Vec<[i32; 6]>,
}

fn read_roads(bytes: &[u8], expected: &str) -> Result<routing::Network, String> {
    let snapshot: Snapshot =
        serde_json::from_slice(bytes).map_err(|_| "Unsupported street data")?;
    if snapshot.digest != expected || snapshot.streets.segs.is_empty() {
        return Err("Street snapshot changed".into());
    }
    routing::Network::new(snapshot.streets.segs)
}

#[tauri::command]
pub fn cancel_route(ticket: u64) {
    REQUESTS.cancel(ticket);
}

#[tauri::command]
pub async fn plan_route(
    ticket: u64,
    start: Option<Value>,
    stops: Vec<Value>,
    ordered: bool,
    snapshot: Option<String>,
) -> Result<Value, String> {
    if !REQUESTS.begin(ticket) {
        return Err("Route cancelled".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let cancelled = || REQUESTS.superseded(ticket);
        let mut cache = PLANNER.lock().map_err(|_| "Planner unavailable")?;
        if cancelled() {
            return Err("Route cancelled".into());
        }
        match snapshot {
            None => routing::plan_cancellable(start, stops, ordered, cancelled),
            Some(digest) => {
                // Never mix the bundled graph with a newer data-only update.
                // On a cache mismatch the UI still has the exact session data.
                if cache.as_ref().map(|item| &item.0) != Some(&digest) {
                    let bytes = catalog_db::current().ok_or("No cached streets")?;
                    let network = read_roads(&bytes, &digest)?;
                    *cache = Some((digest, network));
                }
                let (_, network) = cache.as_ref().ok_or("Missing graph")?;
                network.plan(start, stops, ordered, cancelled)
            }
        }
    })
    .await
    .map_err(|_| "Route worker failed".to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cancellation_is_order_independent() {
        let requests = Requests::default();
        assert!(requests.begin(12));
        assert!(requests.begin(13));
        requests.cancel(12);
        assert!(requests.superseded(12));
        assert!(!requests.superseded(13));
        requests.cancel(14);
        assert!(requests.superseded(13));
        assert!(!requests.begin(14));
        assert!(requests.begin(15));
        assert!(!requests.begin(13));
        assert!(!requests.superseded(15));
    }

    #[test]
    fn use_only_the_open_sessions_road_data() {
        let data = br#"{"digest":"new","streets":{"segs":[[0,0,20,0,1,0],[20,0,20,10,1,0]]}}"#;
        assert!(read_roads(data, "old").is_err());
        assert!(read_roads(b"{}", "new").is_err());
        let graph = read_roads(data, "new").unwrap();
        let pins = serde_json::json!([{"x":0,"y":0},{"x":20,"y":10}]);
        let result = graph
            .plan(None, pins.as_array().unwrap().clone(), false, || false)
            .unwrap();
        assert_eq!(result["total"].as_f64(), Some(30.0));
    }
}
