use super::{check, RouteResult, Value};
use std::collections::HashMap;

// Portal identifiers mirror portal.mjs. The two alternative clue sets start
// at the tower (0), continue through stations 1..12 and end at Reactor 2.
pub(super) fn step(pin: &Value) -> Option<u8> {
    if pin.get("c").and_then(Value::as_str) == Some("portal") {
        if let Some(n) = pin.get("step").and_then(Value::as_f64) {
            if n.fract() == 0.0 && (1.0..=12.0).contains(&n) {
                return Some(n as u8);
            }
        }
    }
    let id = pin.get("id")?.as_str()?;
    let suffix = |prefix: &str, max| {
        let value = id.strip_prefix(prefix)?;
        if value.len() != 2 || !value.bytes().all(|x| x.is_ascii_digit()) {
            return None;
        }
        value.parse::<u8>().ok().filter(|n| (1..=max).contains(n))
    };
    match id {
        "og6_easter-egg-081" => Some(0),
        "og6_easter-egg-082" => Some(1),
        "og6_easter-egg-083" => Some(3),
        "og6_easter-egg-085" => Some(13),
        _ => suffix("portal_", 12).or_else(|| suffix("og6_vice-city-portal-0", 14).map(|n| n - 1)),
    }
}

pub(super) fn initial(stops: &[Value]) -> Vec<usize> {
    let mut indices: Vec<_> = (0..stops.len()).collect();
    let mut quests: Vec<_> = stops
        .iter()
        .enumerate()
        .filter_map(|(i, p)| Some((step(p)?, i)))
        .collect();
    let slots: Vec<_> = quests.iter().map(|p| p.1).collect();
    quests.sort_unstable(); // secondary key is the input position
    for (slot, (_, index)) in slots.into_iter().zip(quests) {
        indices[slot] = index;
    }
    prerequisites(&indices, |i| &stops[i])
}

// DFS with an explicit stack to tolerate cyclic dependencies and very long
// user routes. Only place prerequisites which are themselves selected.
pub(super) fn prerequisites<'a>(order: &[usize], pin: impl Fn(usize) -> &'a Value) -> Vec<usize> {
    if !order.iter().any(|&i| {
        pin(i)
            .get("requires")
            .and_then(Value::as_array)
            .is_some_and(|r| !r.is_empty())
    }) {
        return order.to_vec();
    }
    let mut positions = HashMap::new();
    for (pos, &i) in order.iter().enumerate() {
        if let Some(id) = pin(i).get("id").and_then(Value::as_str) {
            positions.insert(id, pos);
        }
    }
    let mut seen = vec![false; order.len()];
    let mut result = Vec::with_capacity(order.len());
    let mut stack = Vec::new();
    for i in 0..order.len() {
        stack.push((i, false));
        while let Some((pos, close)) = stack.pop() {
            if close {
                result.push(order[pos]);
                continue;
            }
            if seen[pos] {
                continue;
            }
            seen[pos] = true;
            stack.push((pos, true));
            if let Some(list) = pin(order[pos]).get("requires").and_then(Value::as_array) {
                for id in list.iter().rev().filter_map(Value::as_str) {
                    if let Some(&j) = positions.get(id) {
                        stack.push((j, false));
                    }
                }
            }
        }
    }
    result
}

type Cost<'a> = &'a dyn Fn(usize, usize) -> f64;

// Shortest open path by subset DP with vertex 0 fixed as the origin.
fn held_karp(
    n: usize,
    cost: Cost<'_>,
    previous: &[usize],
    cancelled: &impl Fn() -> bool,
) -> RouteResult<Vec<usize>> {
    let full = (1usize << n) - 1;
    let mut dist = vec![f64::INFINITY; (full + 1) * n];
    let mut prev = vec![0u8; dist.len()];
    for j in 0..n {
        if previous[j + 1] == 0 {
            dist[(1 << j) * n + j] = cost(0, j + 1);
        }
    }
    for mask in 1..full {
        if mask & 511 == 0 {
            check(cancelled)?;
        }
        let mut visited = mask;
        while visited != 0 {
            let j = visited.trailing_zeros() as usize;
            visited &= visited - 1;
            let current = dist[mask * n + j];
            if current.is_infinite() {
                continue;
            }
            let mut remaining = full ^ mask;
            while remaining != 0 {
                let k = remaining.trailing_zeros() as usize;
                remaining &= remaining - 1;
                let required = previous[k + 1];
                if required != 0 && mask & (1 << (required - 1)) == 0 {
                    continue;
                }
                let x = (mask | (1 << k)) * n + k;
                let candidate = current + cost(j + 1, k + 1);
                if candidate < dist[x] {
                    dist[x] = candidate;
                    prev[x] = j as u8;
                }
            }
        }
    }
    let mut end = 0;
    for j in 1..n {
        if dist[full * n + j] < dist[full * n + end] {
            end = j;
        }
    }
    let mut mask = full;
    let mut path = Vec::with_capacity(n);
    while mask != 0 {
        path.push(end + 1);
        let last = end;
        end = prev[mask * n + last] as usize;
        mask ^= 1 << last;
    }
    path.reverse();
    Ok(path)
}

pub(super) fn optimize(
    n: usize,
    cost: impl Fn(usize, usize) -> f64,
    chain: &[usize],
    cancelled: &impl Fn() -> bool,
) -> RouteResult<Vec<usize>> {
    let mut previous = vec![0; n + 1];
    for pair in chain.windows(2) {
        previous[pair[1]] = pair[0];
    }
    if n <= 14 {
        return held_karp(n, &cost, &previous, cancelled);
    }
    let mut locked = vec![false; n + 1];
    for &i in chain {
        locked[i] = true;
    }

    // Keep the remaining indices sorted to match the JS tie break.
    let mut left: Vec<_> = (1..=n).collect();
    let mut visited = vec![false; n + 1];
    visited[0] = true;
    let mut path = Vec::with_capacity(n + 1);
    path.push(0);
    while !left.is_empty() {
        check(cancelled)?;
        let last = path[path.len() - 1];
        let (mut best, mut at) = (f64::INFINITY, 0);
        for (pos, &i) in left.iter().enumerate() {
            if !visited[previous[i]] {
                continue;
            }
            let d = cost(last, i);
            if d < best {
                best = d;
                at = pos;
            }
        }
        let i = left.remove(at);
        visited[i] = true;
        path.push(i);
    }
    for _ in 0..if n > 600 { 4 } else { 14 } {
        let mut changed = false;
        for i in 1..n {
            check(cancelled)?;
            let a = path[i - 1];
            let mut b = path[i];
            let mut ab = cost(a, b);
            let mut stations = locked[b] as usize;
            for j in i + 1..=n {
                let c = path[j];
                stations += locked[c] as usize;
                if stations > 1 {
                    break;
                }
                let (be, ce) = if j < n {
                    let e = path[j + 1];
                    (cost(b, e), cost(c, e))
                } else {
                    (0.0, 0.0)
                };
                let ac = cost(a, c);
                if ac + be + 0.001 < ab + ce {
                    path[i..=j].reverse();
                    changed = true;
                    b = c;
                    ab = ac;
                }
            }
        }
        if !changed && (n > 600 || !relocate(&mut path, &cost, &locked, cancelled)?) {
            break;
        }
    }
    path.remove(0);
    Ok(path)
}

// A stop misplaced between two otherwise optimal stretches can survive
// every reversal. Move the single best such stop, never a quest station.
fn relocate(
    path: &mut Vec<usize>,
    cost: Cost<'_>,
    locked: &[bool],
    cancelled: &impl Fn() -> bool,
) -> RouteResult<bool> {
    let (mut from, mut after, mut best) = (0, 0, 0.001);
    let link = |a, b: usize| path.get(b).map_or(0.0, |&to| cost(a, to));
    for i in 1..path.len() {
        check(cancelled)?;
        let (a, b) = (path[i - 1], path[i]);
        if locked[b] {
            continue;
        }
        let saved = cost(a, b) + link(b, i + 1) - link(a, i + 1);
        for j in 0..path.len() {
            if j == i || j == i - 1 {
                continue;
            }
            let u = path[j];
            let gain = saved + link(u, j + 1) - cost(u, b) - link(b, j + 1);
            if gain > best {
                best = gain;
                from = i;
                after = j;
            }
        }
    }
    if from == 0 {
        return Ok(false);
    }
    let stop = path.remove(from);
    path.insert(if after < from { after + 1 } else { after }, stop);
    Ok(true)
}
