//! Only new VISE log records enter this queue. The desktop tracker consumes
//! them alongside the next snapshot so pause, profile and rollback guards apply.
use serde::Serialize;
use std::time::{Duration, Instant};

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
}
