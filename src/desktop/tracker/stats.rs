//! The VISE module publishes plain JSON. An old module can still supply
//! location stats without the optional, periodically renewed checklist.
use serde_json::Value;
use std::{
    collections::BTreeMap,
    fs::File,
    io::Read,
    path::Path,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

const MAX_BYTES: u64 = 1_000_000;
// The script renews goals_rev every 12 seconds after two matching sweeps.
const MAX_AGE: Duration = Duration::from_secs(40);
type Goals = BTreeMap<usize, u64>;

pub(super) fn game_session(start: Option<SystemTime>) -> Option<u64> {
    start?
        .duration_since(UNIX_EPOCH)
        .ok()?
        .as_millis()
        .try_into()
        .ok()
}

pub(super) struct Stats {
    pub done: Vec<String>,
    pub checked: Option<Vec<String>>,
    pub goals: Option<Goals>,
    pub valuables: Option<Vec<[String; 3]>>,
    pub collectibles: Option<Vec<String>>,
}

// VISE publishes a single [revision, positives] pair after two matching
// sweeps. Missing or malformed data cannot attest to any collected item.
fn collectibles(json: &Value) -> Option<(u64, Vec<String>)> {
    let raw = json.get("collectibles_json")?.as_str()?;
    if raw.len() > 32_768 {
        return None;
    }
    let (revision, ids): (u64, Vec<String>) = serde_json::from_str(raw).ok()?;
    if revision == 0 || ids.len() > 1800 {
        return None;
    }
    let mut seen = std::collections::HashSet::with_capacity(ids.len());
    for id in &ids {
        if id.len() != 8
            || !id
                .bytes()
                .all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase())
            || id == "00000000"
            || id == "ffffffff"
            || !seen.insert(id)
        {
            return None;
        }
    }
    Some((revision, ids))
}

// Each tuple was observed twice in the running game. Reject the whole
// optional field if the file is malformed. The UI owns the operation table.
fn valuables(json: &Value) -> Option<Vec<[String; 3]>> {
    let raw = json.get("valuables_json")?.as_str()?;
    if raw.len() > 8192 {
        return None;
    }
    let rows: Vec<[String; 3]> = serde_json::from_str(raw).ok()?;
    if rows.is_empty() || rows.len() > 42 * 4 {
        return None;
    }
    let mut seen = std::collections::BTreeSet::new();
    for row in &rows {
        if !row.iter().all(|x| {
            x.len() == 8
                && x.bytes()
                    .all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase())
                && x != "00000000"
                && x != "ffffffff"
        }) || !matches!(
            row[1].as_str(),
            "1a4b1e08" | "28c1baf5" | "76fb5767" | "8544f3fa"
        ) || !seen.insert((&row[0], &row[1]))
        {
            return None;
        }
    }
    Some(rows)
}

fn goals(json: &Value) -> Option<Goals> {
    // Index in journal.js. Zero means this row has no direct VISE counter.
    const CAPS: [u64; 35] = [
        1, 102, 39, 22, 7, 34, 50, 100_000, 100_000, 250_000, 8, 200_000, 0, 0, 0, 0, 0, 15, 0, 0,
        0, 30, 10, 42, 4, 5, 2, 0, 42, 300, 70, 15, 200, 50, 100,
    ];
    let data: Value = serde_json::from_str(json.get("goals_json")?.as_str()?).ok()?;
    let fields = data.as_object()?;
    let mut result = Goals::new();
    for (index, cap) in CAPS.iter().enumerate() {
        if let Some(n) = fields.get(&index.to_string()).and_then(Value::as_u64) {
            if n > 0 && n <= *cap {
                result.insert(index, n);
            }
        }
    }
    (!result.is_empty()).then_some(result)
}

#[derive(Default)]
pub(super) struct StatsFeed {
    session: Option<SystemTime>,
    revision: Option<u64>,
    collectible_revision: Option<u64>,
    confirmed: Option<(SystemTime, Goals)>,
}

impl StatsFeed {
    pub fn read(
        &mut self,
        path: &Path,
        start: Option<SystemTime>,
        active: bool,
        baseline: bool,
    ) -> Option<Stats> {
        if !active || baseline || self.session != start {
            *self = Self::default();
        }
        if !active {
            return None;
        }
        let start = start?;
        let file = File::open(path).ok()?;
        let meta = file.metadata().ok()?;
        let modified = meta.modified().ok()?;
        if modified < start || meta.len() > MAX_BYTES {
            return None;
        }
        let mut bytes = Vec::new();
        file.take(MAX_BYTES + 1).read_to_end(&mut bytes).ok()?;
        if bytes.len() as u64 != meta.len() {
            return None;
        }
        self.decode(&bytes, start, modified, SystemTime::now())
    }

    fn decode(
        &mut self,
        bytes: &[u8],
        start: SystemTime,
        modified: SystemTime,
        now: SystemTime,
    ) -> Option<Stats> {
        if modified < start || modified > now {
            return None;
        }
        let json: Value = serde_json::from_slice(bytes).ok()?;
        let done = serde_json::from_str::<Vec<String>>(json.get("done_json")?.as_str()?).ok()?;
        let checked = json
            .get("verified_json")
            .and_then(Value::as_str)
            .and_then(|s| serde_json::from_str::<(Vec<String>, Vec<String>)>(s).ok())
            .filter(|(ids, _)| *ids == done)
            .map(|(_, keys)| keys);

        // A timestamp alone cannot distinguish an old stored checklist from
        // another field written after a load. Observe a new heartbeat first.
        let rev = json
            .get("goals_rev")
            .and_then(Value::as_str)
            .and_then(|s| s.parse::<u64>().ok())
            .filter(|n| *n > 0);
        let fresh = now.duration_since(modified).ok()? <= MAX_AGE;
        // The collectible sweep has its own heartbeat, independent of goals
        // and inventory. A restart, cleared field or pause needs a new pair.
        let sweep = collectibles(&json);
        let previous = self.collectible_revision;
        self.collectible_revision = sweep.as_ref().map(|(revision, _)| *revision);
        let collectibles = sweep.and_then(|(revision, ids)| {
            (fresh && self.session == Some(start) && previous.is_some_and(|old| revision > old))
                .then_some(ids)
        });
        let current = if fresh && checked.is_some() && rev.is_some() {
            goals(&json)
        } else {
            None
        };
        let advanced = self.session == Some(start)
            && matches!((self.revision, rev), (Some(a), Some(b)) if b > a);
        // Never replay a persisted slot snapshot on startup or after a load.
        let valuables = if advanced && fresh && checked.is_some() {
            valuables(&json)
        } else {
            None
        };
        if advanced {
            self.confirmed = current.map(|values| (modified, values));
        } else if self.session != Some(start)
            || self.revision != rev
            || self.confirmed.as_ref().is_some_and(|(at, values)| {
                current.as_ref() != Some(values)
                    || !matches!(now.duration_since(*at), Ok(age) if age <= MAX_AGE)
            })
        {
            self.confirmed = None;
        }
        self.session = Some(start);
        self.revision = rev;
        let goals = self.confirmed.as_ref().map(|(_, values)| values.clone());
        Some(Stats {
            done,
            checked,
            goals,
            valuables,
            collectibles,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn time(s: u64) -> SystemTime {
        UNIX_EPOCH + Duration::from_secs(s)
    }

    fn sample(rev: u64) -> Value {
        json!({
            "done_json": "[\"a8151ff9\"]",
            "verified_json": "[[\"a8151ff9\"],[\"a8151ff9\",\"c0020001\"]]",
            "goals_json": "{\"0\":1,\"1\":22,\"29\":250,\"34\":100}",
            "goals_rev": rev.to_string()
        })
    }

    fn poll(feed: &mut StatsFeed, data: &Value, at: u64) -> Stats {
        feed.decode(&data.to_string().into_bytes(), time(1), time(at), time(at))
            .unwrap()
    }

    #[test]
    fn current_heartbeat_and_validated_keys_only() {
        let mut feed = StatsFeed::default();
        assert!(poll(&mut feed, &sample(3), 4).goals.is_none());
        assert!(poll(&mut feed, &sample(3), 5).goals.is_none());
        let full = poll(&mut feed, &sample(4), 16);
        assert_eq!(full.done, ["a8151ff9"]);
        assert_eq!(full.checked.unwrap(), ["a8151ff9", "c0020001"]);
        assert_eq!(json!(full.goals), json!({"0":1,"1":22,"29":250,"34":100}));
        assert_eq!(poll(&mut feed, &sample(4), 17).goals, full.goals);
        let mut partial = sample(5);
        partial["goals_json"] = json!(
            r#"{"0":100,"2":39,"7":0,"10":-5,"13":1,"19":2,"24":4.5,"27":1,"29":"1","34":true,"35":2,"02":1}"#
        );
        assert_eq!(json!(poll(&mut feed, &partial, 18).goals), json!({"2":39}));
        partial["goals_json"] = json!("{}");
        assert!(poll(&mut feed, &partial, 19).goals.is_none());
    }

    #[test]
    fn missing_or_unverified_never_supplies_goals() {
        let mut feed = StatsFeed::default();
        let old = poll(&mut feed, &json!({"done_json":"[]"}), 10);
        assert!(old.done.is_empty() && old.checked.is_none() && old.goals.is_none());
        poll(&mut feed, &sample(1), 11);
        let mut bad = sample(2);
        bad["verified_json"] = json!("[[],[]]");
        let mismatch = poll(&mut feed, &bad, 12);
        assert!(mismatch.checked.is_none() && mismatch.goals.is_none());
        for (n, field) in ["goals_rev", "verified_json", "goals_json"]
            .iter()
            .enumerate()
        {
            let mut data = sample(n as u64 + 3);
            data[*field] = Value::Null;
            assert!(poll(&mut feed, &data, 15 + n as u64).goals.is_none());
        }
        assert!(feed.decode(b"{", time(1), time(2), time(3)).is_none());
        assert!(feed
            .read(Path::new(""), Some(time(1)), true, false)
            .is_none());
        assert!(feed.read(Path::new(""), None, true, false).is_none());
    }

    #[test]
    fn stale_and_replayed_snapshots_are_not_fresh() {
        let mut feed = StatsFeed::default();
        let bytes = sample(2).to_string();
        assert!(feed
            .decode(bytes.as_bytes(), time(10), time(9), time(11))
            .is_none());
        assert!(feed
            .decode(bytes.as_bytes(), time(1), time(12), time(11))
            .is_none());
        poll(&mut feed, &sample(1), 2);
        assert!(feed
            .decode(bytes.as_bytes(), time(1), time(5), time(46))
            .unwrap()
            .goals
            .is_none());
        assert!(poll(&mut feed, &sample(3), 47).goals.is_some());
        // An unrelated write may refresh the file timestamp, but not the sweep.
        assert!(poll(&mut feed, &sample(3), 88).goals.is_none());
        assert!(poll(&mut feed, &sample(4), 89).goals.is_some());
        assert!(poll(&mut feed, &sample(1), 90).goals.is_none());
        assert!(poll(&mut feed, &sample(2), 91).goals.is_some());
        assert!(feed
            .read(Path::new(""), Some(time(1)), false, false)
            .is_none());
        assert!(poll(&mut feed, &sample(3), 92).goals.is_none());
        assert!(poll(&mut feed, &sample(4), 93).goals.is_some());
        assert!(feed
            .read(Path::new(""), Some(time(1)), true, true)
            .is_none());
        assert!(poll(&mut feed, &sample(5), 94).goals.is_none());
    }

    #[test]
    fn gang_evidence_needs_a_fresh_verified_sweep() {
        let mut feed = StatsFeed::default();
        let mut data = sample(4);
        let row = ["56e1500e", "28c1baf5", "c8134591"];
        data["valuables_json"] = json!(json!([row]).to_string());
        data["goals_json"] = json!(r#"{"1":102}"#);
        assert!(poll(&mut feed, &data, 4).valuables.is_none());
        data["goals_rev"] = json!("5");
        let fresh = poll(&mut feed, &data, 5);
        assert_eq!(fresh.valuables.unwrap(), [row.map(str::to_owned)]);
        assert_eq!(fresh.goals.unwrap().get(&1), Some(&102));
        assert!(poll(&mut feed, &data, 6).valuables.is_none());
        data["goals_rev"] = json!("6");
        data["verified_json"] = json!("[]");
        assert!(poll(&mut feed, &data, 7).valuables.is_none());
        for rows in [
            json!([row, row]),
            json!([["12345678", "11111111", "88888888"]]),
            json!([["x", "1a4b1e08", "88888888"]]),
            json!([true]),
            json!([]),
        ] {
            data["valuables_json"] = json!(rows.to_string());
            assert!(valuables(&data).is_none());
        }
    }

    #[test]
    fn collectible_heartbeat_is_independent_of_goals_and_only_fires_once() {
        let mut feed = StatsFeed::default();
        let mut data = sample(1);
        assert!(poll(&mut feed, &data, 2).collectibles.is_none());
        data["collectibles_json"] = json!(r#"[7,["6ba59690"]]"#);
        assert!(poll(&mut feed, &data, 3).collectibles.is_none());
        data["goals_rev"] = json!("2");
        let other = poll(&mut feed, &data, 4);
        assert!(other.collectibles.is_none() && other.goals.is_some());
        data["goals_rev"] = Value::Null;
        data["verified_json"] = json!("[]");
        data["collectibles_json"] = json!(r#"[8,["6ba59690","a37bf492"]]"#);
        let hit = poll(&mut feed, &data, 5);
        assert_eq!(hit.collectibles.unwrap(), ["6ba59690", "a37bf492"]);
        assert_eq!(hit.done, ["a8151ff9"]);
        assert!(hit.checked.is_none() && hit.goals.is_none());
        assert!(poll(&mut feed, &data, 6).collectibles.is_none());
        data["collectibles_json"] = json!(r#"[8,["a37bf492"]]"#);
        assert!(poll(&mut feed, &data, 7).collectibles.is_none());
    }

    #[test]
    fn collectible_restarts_pauses_and_stale_snapshots_need_new_evidence() {
        let mut feed = StatsFeed::default();
        let sample = |rev| {
            let sweep = json!([rev, ["6ba59690"]]);
            json!({"done_json":"[]","collectibles_json":sweep.to_string()})
        };
        assert!(poll(&mut feed, &sample(5), 2).collectibles.is_none());
        assert!(poll(&mut feed, &sample(1), 3).collectibles.is_none());
        let old = sample(2).to_string();
        assert!(feed
            .decode(old.as_bytes(), time(1), time(4), time(45))
            .unwrap()
            .collectibles
            .is_none());
        assert!(poll(&mut feed, &sample(2), 46).collectibles.is_none());
        let fresh = sample(3).to_string();
        assert!(feed
            .decode(fresh.as_bytes(), time(1), time(47), time(87))
            .unwrap()
            .collectibles
            .is_some());
        let restarted = sample(4).to_string();
        assert!(feed
            .decode(restarted.as_bytes(), time(88), time(89), time(89))
            .unwrap()
            .collectibles
            .is_none());
        assert!(poll(&mut feed, &sample(5), 90).collectibles.is_none());
        for (active, baseline) in [(false, false), (true, true)] {
            assert!(feed
                .read(Path::new(""), Some(time(1)), active, baseline)
                .is_none());
            assert!(poll(&mut feed, &sample(6), 91).collectibles.is_none());
            assert!(poll(&mut feed, &sample(7), 92).collectibles.is_some());
        }
        let cleared = json!({"done_json":"[]", "collectibles_json":"[]"});
        assert!(poll(&mut feed, &cleared, 93).collectibles.is_none());
        assert!(poll(&mut feed, &sample(8), 94).collectibles.is_none());
    }

    #[test]
    fn invalid_collectible_sweeps_are_rejected_as_a_unit() {
        let mut data = sample(1);
        for raw in [
            "[]",
            "[0,[]]",
            r#"["1",[]]"#,
            r#"[1,["6ba59690","6ba59690"]]"#,
            r#"[1,["6ba59690","abcdefg1"]]"#,
            r#"[1,["6BA59690"]]"#,
            r#"[1,["00000000"]]"#,
            r#"[1,["ffffffff"]]"#,
            r#"[1,["1234567"]]"#,
            r#"[1,[12345678]]"#,
            r#"[1,[],[]]"#,
        ] {
            data["collectibles_json"] = json!(raw);
            assert!(collectibles(&data).is_none(), "{raw}");
        }
        let ids = (1..=1801).map(|i| format!("{i:08x}")).collect::<Vec<_>>();
        data["collectibles_json"] = json!(json!([1, &ids[..1800]]).to_string());
        assert_eq!(collectibles(&data).unwrap().1.len(), 1800);
        data["collectibles_json"] = json!(json!([2, ids]).to_string());
        assert!(collectibles(&data).is_none());
        let mut feed = StatsFeed::default();
        assert_eq!(poll(&mut feed, &data, 2).done, ["a8151ff9"]);
    }

    #[test]
    fn session_timestamp_is_in_milliseconds() {
        assert_eq!(game_session(None), None);
        assert_eq!(
            game_session(Some(UNIX_EPOCH - Duration::from_secs(1))),
            None
        );
        assert_eq!(
            game_session(Some(time(17) + Duration::from_millis(345))),
            Some(17345)
        );
    }
}
