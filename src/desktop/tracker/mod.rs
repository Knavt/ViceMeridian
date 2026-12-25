mod live;
mod actions;
pub use actions::Actions;
use super::SharedApp;
use std::{
    fs,
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc,
    },
    thread,
    time::Duration,
};
use tauri::{Emitter, State};

static GENERATION: AtomicU64 = AtomicU64::new(0);

#[tauri::command]
pub fn start_collections(app: tauri::AppHandle, state: State<'_, Arc<SharedApp>>) {
    let generation = GENERATION.fetch_add(1, Ordering::Relaxed) + 1;
    let shared = state.inner().clone();
    thread::spawn(move || {
        let mut reader = live::LiveTracker::new();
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
            let stats = reader.session_started_at.and_then(|start| {
                if !active || fs::metadata(&file).ok()?.modified().ok()? < start {
                    return None;
                }
                let json: serde_json::Value =
                    serde_json::from_slice(&fs::read(&file).ok()?).ok()?;
                let done = serde_json::from_str::<Vec<String>>(json.get("done_json")?.as_str()?).ok()?;
                let checked = json.get("verified_json").and_then(|v| v.as_str())
                    .and_then(|s| serde_json::from_str::<(Vec<String>, Vec<String>)>(s).ok())
                    .filter(|(ids, _)| *ids == done).map(|(_, keys)| keys);
                Some((done, checked))
            });
            let actions = shared.actions.lock().unwrap().take(active && !reader.snapshot_baseline);
            let packet = serde_json::json!({
                "playing":active, "denied":reader.access_denied, "found":reader.live_found_counts,
                "actions":actions,
                "events":events,"done":stats.as_ref().map(|s| &s.0), "checked":stats.as_ref().and_then(|s| s.1.as_ref()),
                "ramValid":valid,"ramStable":stable,"baseline":reader.snapshot_baseline
            });
            if prev.as_ref() != Some(&packet) && app.emit("leonida-collections", &packet).is_ok() {
                prev = Some(packet);
            }
            thread::sleep(Duration::from_millis(if active { 1510 } else { 2500 }));
        }
    });
}
