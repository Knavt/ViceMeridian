//! Only new VISE log records enter this queue. The desktop tracker consumes
//! them alongside the next snapshot so pause, profile and rollback guards apply.
use serde::Serialize;
use std::{
    collections::HashSet,
    fs::File,
    io::{self, Read, Seek, SeekFrom},
    path::Path,
    time::{Duration, Instant},
};

#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Action {
    Loot {
        model: String,
        x: f64,
        y: f64,
        z: f64,
        fresh: bool,
    },
    Randy {
        model: String,
    },
}

fn parse(line: &str) -> Option<Action> {
    let mut parts = line.split_once("VM_ACTION ")?.1.split_whitespace();
    let kind = parts.next()?;
    let model = parts.next()?;
    let action = match kind {
        "LOOT" if matches!(model, "30c4edff75b22870" | "1beed6bac0323ac3") => {
            let x: f64 = parts.next()?.parse().ok()?;
            let y: f64 = parts.next()?.parse().ok()?;
            let z: f64 = parts.next()?.parse().ok()?;
            if ![x, y, z].iter().all(|v| v.is_finite()) || (x == 0. && y == 0.) {
                return None;
            }
            let fresh = match parts.next()? {
                "opened" => true,
                "seen" => false,
                _ => return None,
            };
            Action::Loot {
                model: model.into(),
                x,
                y,
                z,
                fresh,
            }
        }
        "RANDY" if model.len() <= 24 && model.bytes().all(|b| b.is_ascii_alphanumeric()) => {
            Action::Randy {
                model: model.into(),
            }
        }
        _ => return None,
    };
    parts.next().is_none().then_some(action)
}

// Only the explicit preview reads old records. It neither drains nor fills
// the live queue, and old observations never receive live pickup semantics.
const MAX_HISTORY_BYTES: u64 = 16 * 1024 * 1024;
const MAX_HISTORY_ACTIONS: usize = 4096;

pub(super) fn history(path: &Path) -> io::Result<Vec<Action>> {
    if !path.symlink_metadata()?.is_file() {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let mut file = File::open(path)?;
    let meta = file.metadata()?;
    if !meta.is_file() {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let start = meta.len().saturating_sub(MAX_HISTORY_BYTES);
    file.seek(SeekFrom::Start(start))?;
    let mut bytes = vec![0; (meta.len() - start) as usize];
    // A truncated or rotated file will fail this read rather than silently
    // combine parts of different logs. Do not follow new writes.
    file.read_exact(&mut bytes)?;
    Ok(completed(&bytes, start != 0, MAX_HISTORY_ACTIONS))
}

fn completed(bytes: &[u8], partial_first: bool, limit: usize) -> Vec<Action> {
    let mut lines = bytes.split(|b| *b == b'\n');
    lines.next_back(); // fragment after the final LF, or empty at a clean EOF
    if partial_first {
        lines.next();
    }
    let mut seen = HashSet::new();
    let mut result = Vec::new();
    for bytes in lines.rev() {
        if result.len() == limit {
            break;
        }
        if bytes.len() > 1024 {
            continue;
        }
        let Ok(line) = std::str::from_utf8(bytes) else {
            continue;
        };
        let Some((prefix, _)) = line.split_once("VM_ACTION ") else {
            continue;
        };
        if prefix.ends_with(|c: char| c.is_alphanumeric() || c == '_') {
            continue;
        }
        let Some(mut action) = parse(line) else {
            continue;
        };
        let key = match &mut action {
            Action::Loot {
                model,
                x,
                y,
                z,
                fresh,
            } => {
                *fresh = false;
                let pos = [*x, *y, *z];
                if pos.iter().any(|n| n.abs() > 32768.) {
                    continue;
                }
                (
                    model.clone(),
                    pos.map(|n| if n == 0. { 0 } else { n.to_bits() }),
                )
            }
            Action::Randy { model } => {
                // The module can only emit these model names. Do not expose
                // arbitrary log text through this command.
                if !matches!(
                    model.as_str(),
                    "tempesta"
                        | "vitello"
                        | "paragon"
                        | "infernus2"
                        | "coquette4"
                        | "zorrusso"
                        | "banshee"
                        | "furia"
                        | "gauntlet4"
                        | "dubsta"
                        | "italirsx"
                        | "growler"
                        | "thrax"
                        | "mambagt"
                        | "windsor2"
                        | "jubilee"
                        | "toros"
                        | "jugular"
                        | "baller8"
                ) {
                    continue;
                }
                (model.clone(), [0; 3])
            }
        };
        if seen.insert(key) {
            result.push(action);
        }
    }
    result.reverse();
    result
}

#[derive(Default)]
pub struct Actions(Vec<(Instant, Action)>);

impl Actions {
    pub fn clear(&mut self) {
        self.0.clear();
    }
    pub fn read(&mut self, line: &str) {
        if self.0.len() < 16 {
            if let Some(action) = parse(line) {
                self.0.push((Instant::now(), action));
            }
        }
    }
    pub fn take(&mut self, playing: bool) -> Vec<Action> {
        self.0
            .drain(..)
            .filter(|(at, _)| playing && at.elapsed() < Duration::from_secs(4))
            .map(|(_, action)| action)
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn live_actions_are_typed_and_consumed_once() {
        let mut actions = Actions::default();
        for invalid in [
            "VM_ACTION LOOT 30c4edff75b22870 NaN 1 0 opened",
            "VM_ACTION LOOT 30c4edff75b22870 0 0 0 seen",
            "VM_ACTION LOOT 30c4edff75b22870 1 2 0 partial",
            "VM_ACTION LOOT 0000000075b22870 1 2 0 opened",
            "VM_ACTION RANDY banshee junk",
            "VM_ACTION RANDY bad-id",
        ] {
            assert!(parse(invalid).is_none());
        }
        actions.read("[INFO] VM_ACTION LOOT 30c4edff75b22870 -8.2 1 3 opened");
        actions.read("VM_ACTION LOOT 1beed6bac0323ac3 -8.2 1 3 seen");
        actions.read("[INFO] VM_ACTION RANDY banshee");
        let data = serde_json::to_value(actions.take(true)).unwrap();
        assert_eq!(data[0]["kind"], "loot");
        assert_eq!(data[0]["fresh"], true);
        assert_eq!(data[1]["fresh"], false);
        assert_eq!(data[2]["model"], "banshee");
        assert!(actions.take(true).is_empty());
        actions.read("VM_ACTION RANDY paragon");
        assert!(actions.take(false).is_empty());
        assert!(actions.take(true).is_empty());
    }

    #[test]
    fn preview_skips_partial_lines_and_non_actions() {
        let raw = concat!(
            "VM_ACTION RANDY banshee\n", // tail begins inside a previous line
            "[INFO] VM_ACTION LOOT 30c4edff75b22870 1 2 3 opened\r\n",
            "[INFO] NOT_VM_ACTION RANDY paragon\n",
            "[INFO] VM_ACTION RANDY unknown\n",
            "[INFO] VM_ACTION LOOT 30c4edff75b22870 0 0 0 opened\n",
            "[INFO] VM_ACTION LOOT 1beed6bac0323ac3 -5 6 7 seen\n",
            "[INFO] VM_ACTION RANDY furia" // missing newline
        );
        let out = serde_json::to_value(completed(raw.as_bytes(), true, 20)).unwrap();
        assert_eq!(out.as_array().unwrap().len(), 2);
        assert_eq!(out[0]["model"], "30c4edff75b22870");
        assert_eq!(out[0]["fresh"], false);
        assert_eq!(out[1]["model"], "1beed6bac0323ac3");
        assert_eq!(out[1]["x"], -5.);
        assert!(completed(b"VM_ACTION RANDY banshee", false, 20).is_empty());
        assert!(completed(b"", false, 20).is_empty());
        assert_eq!(completed(b"VM_ACTION RANDY banshee\n", false, 20).len(), 1);
    }

    #[test]
    fn preview_keeps_latest_unique_locations_and_deliveries() {
        let raw = concat!(
            "VM_ACTION RANDY paragon\n",
            "VM_ACTION RANDY tempesta\n",
            "VM_ACTION LOOT 30c4edff75b22870 8.00 3 -0.00 opened\n",
            "VM_ACTION LOOT 1beed6bac0323ac3 8 3 0 seen\n",
            "VM_ACTION LOOT 30c4edff75b22870 8 3 0 seen\n",
            "VM_ACTION RANDY tempesta\n"
        );
        let out = serde_json::to_value(completed(raw.as_bytes(), false, 3)).unwrap();
        assert_eq!(out.as_array().unwrap().len(), 3);
        assert_eq!(out[0]["model"], "1beed6bac0323ac3");
        assert_eq!(out[1]["model"], "30c4edff75b22870");
        assert_eq!(out[2]["model"], "tempesta");
        assert_eq!(completed(raw.as_bytes(), false, 10).len(), 4);
        assert!(completed(raw.as_bytes(), false, 0).is_empty());
    }
}
