mod live;
mod actions;
mod stats;
pub use actions::{Action, Actions};
use super::SharedApp;
use std::{
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc,
    },
    thread,
    time::Duration,
};
use tauri::{Emitter, State};

static GENERATION: AtomicU64 = AtomicU64::new(0);

// Manual preview only. VISE log entries have no save slot.
#[tauri::command]
pub fn vise_history(state: State<'_, Arc<SharedApp>>) -> Result<Vec<Action>, String> {
    let path = state.vise_dir.lock().map_err(|_| "busy")?.join("vise.log");
    actions::history(&path).map_err(|_| "missing".into())
}

#[tauri::command]
pub fn start_collections(app: tauri::AppHandle, state: State<'_, Arc<SharedApp>>) {
    let generation = GENERATION.fetch_add(1, Ordering::Relaxed) + 1;
    let shared = state.inner().clone();
    thread::spawn(move || {
        let mut reader = live::LiveTracker::new();
        let mut stats_feed = stats::StatsFeed::default();
        let mut prev = None;
        let mut last_counts = None;
        shared.actions.lock().unwrap().clear();
        while GENERATION.load(Ordering::Relaxed) == generation {
            reader.poll();
            let mut events = vec![];
            let active = reader.player.is_some();
            for p in reader.pending_pickups.drain(..) {
                let cats: Vec<_> = [
                    "magazine",
                    "doubloon",
                    "card",
                    "package",
                    "loot",
                    "flamingo",
                    "watch",
                    "bookswap",
                    "waink",
                    "mural",
                    "streetart",
                    "hoop",
                ]
                .into_iter()
                .filter(|c| live::ram_category_matches(p.meta_38, p.meta_30, c, false))
                .collect();
                events.push((p.hash, p.x, p.y, cats));
            }
            let file = shared
                .vise_dir
                .lock()
                .unwrap()
                .join("scripts/.data/leonida_stats.json");
            let valid = active && reader.snapshot_read;
            let stable = valid && !reader.snapshot_baseline && last_counts.as_ref() == Some(&reader.live_found_counts);
            last_counts = valid.then(|| reader.live_found_counts.clone());
            let stats = stats_feed.read(&file, reader.session_started_at, active, reader.snapshot_baseline);
            let actions = shared.actions.lock().unwrap().take(active && !reader.snapshot_baseline);
            let packet = serde_json::json!({
                "playing":active, "denied":reader.access_denied, "found":reader.live_found_counts,
                "actions":actions,
                "gameRunning":reader.game_running, "gameSession":stats::game_session(reader.session_started_at),
                "events":events,"done":stats.as_ref().map(|s| &s.done), "checked":stats.as_ref().and_then(|s| s.checked.as_ref()),
                "goals":stats.as_ref().and_then(|s| s.goals.as_ref()),
                "valuables":stats.as_ref().and_then(|s| s.valuables.as_ref()),
                "ramValid":valid,"ramStable":stable,"baseline":reader.snapshot_baseline
            });
            if prev.as_ref() != Some(&packet) && app.emit("leonida-collections", &packet).is_ok() {
                prev = Some(packet);
            }
            thread::sleep(Duration::from_millis(if active { 1510 } else { 2500 }));
        }
    });
}
