mod actions;
mod live;
mod stats;
use super::{launcher, load_config, SharedApp};
pub use actions::{Action, Actions};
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
    let path = state
        .source
        .lock()
        .map_err(|_| "busy")?
        .dir
        .join("vise.log");
    if !path.is_absolute() {
        return Err("missing".into());
    }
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
        let mut revision = shared.source.lock().unwrap().revision;
        let mut playing = false;
        shared.actions.lock().unwrap().clear();
        while GENERATION.load(Ordering::Relaxed) == generation {
            let before = shared.source.lock().unwrap().clone();
            if before.revision != revision {
                reader = live::LiveTracker::new();
            }
            // Once attached, follow the verified game through pauses without
            // enumerating processes again until exit or a manual change.
            let candidates = if reader.game_running || crate::preview() {
                Vec::new()
            } else {
                launcher::running(&load_config(&shared.app_data_dir))
            };
            reader.poll(&candidates);
            let mut source = shared.source.lock().unwrap();
            if source.revision != before.revision
                || GENERATION.load(Ordering::Relaxed) != generation
            {
                continue;
            }
            let runner = if reader.game_running {
                candidates
                    .iter()
                    .find(|r| r.pid == reader.pid())
                    .cloned()
                    .or(before.runner)
            } else {
                candidates.first().cloned()
            };
            let dir = runner.as_ref().map(|r| r.dir.clone()).unwrap_or(before.dir);
            source.select(&shared, dir, runner);
            if revision != source.revision {
                revision = source.revision;
                stats_feed = stats::StatsFeed::default();
                last_counts = None;
                playing = false;
                prev = None;
                let _ = app.emit("vm-launcher-changed", ());
            }
            let start = reader
                .session_started_at
                .or_else(|| source.runner.as_ref().map(|r| r.started));
            // With a different game image, a fresh GPS sample also allows
            // VISE stats. Never synthesize RAM records or replay the log.
            let gps = shared.live_state.lock().unwrap().clone();
            let current_fix =
                gps.has_pos && stats::game_session(start).is_some_and(|t| gps.updated_at >= t);
            let active = reader.player.is_some()
                || (!reader.game_running
                    && current_fix
                    && gps.live
                    && crate::now_ms().saturating_sub(gps.updated_at) <= 2500);
            let baseline = reader.snapshot_baseline || (active && !playing);
            playing = active;
            let mut events = vec![];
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
            let file = source.dir.join("scripts/.data/leonida_stats.json");
            let valid = reader.player.is_some() && reader.snapshot_read;
            let stable =
                valid && !baseline && last_counts.as_ref() == Some(&reader.live_found_counts);
            last_counts = valid.then(|| reader.live_found_counts.clone());
            let stats = stats_feed.read(&file, start, active, baseline);
            let actions = shared.actions.lock().unwrap().take(active && !baseline);
            let packet = serde_json::json!({
                "playing":active, "denied":reader.access_denied && !active, "found":reader.live_found_counts,
                "actions":actions,
                "gameRunning":reader.game_running || current_fix, "gameSession":stats::game_session(start),
                "events":events,"done":stats.as_ref().map(|s| &s.done), "checked":stats.as_ref().and_then(|s| s.checked.as_ref()),
                "goals":stats.as_ref().and_then(|s| s.goals.as_ref()),
                "valuables":stats.as_ref().and_then(|s| s.valuables.as_ref()),
                "collectibles":stats.as_ref().filter(|_| active && !valid && !baseline)
                    .and_then(|s| s.collectibles.as_ref()),
                "ramValid":valid,"ramStable":stable,"baseline":baseline
            });
            if prev.as_ref() != Some(&packet) && app.emit("leonida-collections", &packet).is_ok() {
                prev = Some(packet);
            }
            drop(source);
            thread::sleep(Duration::from_millis(if active { 1510 } else { 2500 }));
        }
    });
}
