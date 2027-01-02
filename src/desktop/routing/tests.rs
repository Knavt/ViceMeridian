use super::*;
use std::{
    path::Path,
    process::Command,
    sync::atomic::{AtomicUsize, Ordering},
};

fn close(a: &Value, b: &Value, name: &str) {
    let (a, b) = (a.as_f64().unwrap(), b.as_f64().unwrap());
    assert!((a - b).abs() <= 1e-6, "{name}: {a} != {b}");
}

#[test]
fn matches_browser_routes() {
    let script = Path::new(file!())
        .parent()
        .unwrap()
        .join("../routing-parity.cjs");
    let output = Command::new("node")
        .arg(script)
        .output()
        .expect("run Node.js reference planner");
    assert!(
        output.status.success(),
        "{}",
        String::from_utf8_lossy(&output.stderr)
    );
    let mut count = 0;
    for line in output
        .stdout
        .split(|c| *c == b'\n')
        .filter(|line| !line.is_empty())
    {
        count += 1;
        let mut case: Value = serde_json::from_slice(line).unwrap();
        let start = (!case["start"].is_null()).then(|| case["start"].take());
        let stops = serde_json::from_value(case["stops"].take()).unwrap();
        let ordered = case["ordered"].as_bool().unwrap();
        let actual = if let Some(streets) = case.get_mut("streets") {
            Network::new(serde_json::from_value(streets.take()).unwrap())
                .unwrap()
                .plan(start, stops, ordered, || false)
        } else {
            plan_cancellable(start, stops, ordered, || false)
        }
        .unwrap();
        let expected = &case["result"];
        let name = case["name"].as_str().unwrap();
        assert_eq!(actual["network"], expected["network"], "{name}");
        assert_eq!(actual["exact"], expected["exact"], "{name}");
        close(&actual["total"], &expected["total"], name);
        let a = actual["legs"].as_array().unwrap();
        let b = expected["legs"].as_array().unwrap();
        assert_eq!(a.len(), b.len(), "{name}");
        for (i, (leg, reference)) in a.iter().zip(b).enumerate() {
            assert_eq!(leg["index"], reference["index"], "{name} leg {i}");
            assert_eq!(leg["origin"], reference["origin"], "{name} leg {i}");
            close(&leg["meters"], &reference["meters"], name);
            let from = leg["path"].as_array().unwrap();
            let to = reference["path"].as_array().unwrap();
            assert_eq!(from.len(), to.len(), "{name} leg {i}");
            for (x, y) in from.iter().zip(to) {
                close(x, y, name);
            }
        }
    }
    assert!(count >= 20);
}

#[test]
fn invalid_pins_and_cancellation() {
    let network = Network::new(vec![]).unwrap();
    for bad in [vec![], vec![json!({"x":2})], vec![json!({"x":null,"y":0})]] {
        assert!(network.plan(None, bad, false, || false).is_err());
    }
    let calls = AtomicUsize::new(0);
    let stops = (0..12_200).map(|x| json!({"x":x,"y":x})).collect();
    let err = network
        .plan(None, stops, false, || {
            calls.fetch_add(1, Ordering::Relaxed) > 400
        })
        .unwrap_err();
    assert_eq!(err, "Route cancelled");
    assert_eq!(
        network
            .plan(None, vec![json!({"x":1,"y":2})], false, || false)
            .unwrap()["total"],
        0
    );
}
