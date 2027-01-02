//! Desktop route planning. Original stop indices stay stable through quest
//! ordering and road snapping so that GPS and saved progress refer to the same pin.
use serde_json::{json, Value};
use std::sync::OnceLock;

#[path = "routing/order.rs"]
mod order;
#[path = "routing/roads.rs"]
mod roads;

use roads::{Roads, Search};

type RouteResult<T> = Result<T, String>;

fn check(cancelled: &impl Fn() -> bool) -> RouteResult<()> {
    if cancelled() {
        Err("Route cancelled".into())
    } else {
        Ok(())
    }
}

#[derive(Clone, Copy, Debug)]
struct Point {
    x: f64,
    y: f64,
}

impl Point {
    fn from_pin(pin: &Value) -> RouteResult<Self> {
        let coordinate = |key: &str| {
            pin.get(key)
                .and_then(Value::as_f64)
                .filter(|v| v.is_finite() && v.abs() <= 1e9)
                .ok_or_else(|| "Missing coordinates".to_owned())
        };
        Ok(Self {
            x: coordinate("x")?,
            y: coordinate("y")?,
        })
    }

    fn distance(self, other: Self) -> f64 {
        // The same scaling as Math.hypot in the web planner matters when
        // two road paths or two stops are tied to the last bit.
        let dx = (self.x - other.x).abs();
        let dy = (self.y - other.y).abs();
        let max = dx.max(dy);
        if max == 0.0 {
            return 0.0;
        }
        let ratio = dx.min(dy) / max;
        (1.0 + ratio * ratio).sqrt() * max
    }
}

/// A catalogue update can supply a different street network. Build the
/// immutable street index once per catalogue, separate from per-route state.
pub(crate) struct Network(Roads);

impl Network {
    pub(crate) fn new(segs: Vec<[i32; 6]>) -> RouteResult<Self> {
        Roads::new(segs).map(Self)
    }

    pub(crate) fn plan(
        &self,
        start: Option<Value>,
        stops: Vec<Value>,
        ordered: bool,
        cancelled: impl Fn() -> bool + Sync,
    ) -> RouteResult<Value> {
        solve(start, &stops, ordered, &self.0, &cancelled)
    }
}

pub fn plan_cancellable(
    start: Option<Value>,
    stops: Vec<Value>,
    ordered: bool,
    cancelled: impl Fn() -> bool + Sync,
) -> RouteResult<Value> {
    check(&cancelled)?;
    static NETWORK: OnceLock<RouteResult<Roads>> = OnceLock::new();
    let roads = NETWORK
        .get_or_init(Roads::load)
        .as_ref()
        .map_err(Clone::clone)?;
    solve(start, &stops, ordered, roads, &cancelled)
}

fn solve(
    start: Option<Value>,
    stops: &[Value],
    ordered: bool,
    roads: &Roads,
    cancelled: &(impl Fn() -> bool + Sync),
) -> RouteResult<Value> {
    check(cancelled)?;
    // The entire catalogue, including user pins, can be selected at once.
    if stops.is_empty() {
        return Err("Missing coordinates".into());
    }
    if stops.len() > 32768 {
        return Err("Too many stops".into());
    }
    let pinned = start.is_none();
    let indices = order::initial(stops);
    let mut pins = Vec::with_capacity(stops.len() + 1);
    pins.extend(start.iter());
    pins.extend(indices.iter().map(|&index| &stops[index]));
    let points = pins
        .iter()
        .map(|p| Point::from_pin(p))
        .collect::<RouteResult<Vec<_>>>()?;
    let n = points.len() - 1;
    let mut legs = Vec::with_capacity(stops.len());
    if pinned {
        legs.push(json!({"index": indices[0], "origin": true, "meters": 0, "path": []}));
    }
    if n == 0 {
        return Ok(json!({"legs":legs, "total":0, "exact":true, "network":false}));
    }
    let chain: Vec<usize> = (1..=n)
        .filter(|&i| order::step(pins[i]).is_some())
        .collect();
    let fixed = chain.len() == n;
    let graph = roads.project(&points, cancelled)?;
    let mut search = Search::new(&graph);
    // On larger tours only the stop order uses straight-line distances.
    // Every individual leg still follows the road network where possible.
    let network = n <= 120 && !graph.empty();
    let proposed = if n == 1 || ordered {
        (1..=n).collect()
    } else if fixed {
        chain
    } else {
        let matrix = costs(&graph, &points, &mut search, network, cancelled)?;
        let cost = |a: usize, b: usize| {
            if matrix.is_empty() {
                points[a].distance(points[b])
            } else {
                matrix[a * points.len() + b]
            }
        };
        order::optimize(n, cost, &chain, cancelled)?
    };
    let order = order::prerequisites(&proposed, |i| pins[i]);
    let exact = (fixed || (!ordered && n <= 14)) && order == proposed;
    let mut from = 0;
    let mut total = 0.0;
    for i in order {
        check(cancelled)?;
        let mut meters = points[from].distance(points[i]);
        let mut path = Vec::new();
        if graph.has_access(from) && graph.has_access(i) {
            search.run(&graph, from, Some(i), cancelled)?;
            if let Some((last, distance)) = search.arrival(&graph, i) {
                meters = distance;
                path = search.path(&graph, last);
            }
        }
        total += meters;
        let index = indices[if pinned { i } else { i - 1 }];
        legs.push(json!({"index":index, "meters":meters, "path":path}));
        from = i;
    }
    // Move the leg vectors, including long polylines, without cloning them.
    let mut result = json!({"total":total,"exact":exact,"network":network});
    result["legs"] = Value::Array(legs);
    Ok(result)
}

// Different departure points are independent searches. Limit the total
// (including the calling worker) to three threads so a game can run alongside.
fn costs(
    graph: &roads::Graph,
    points: &[Point],
    search: &mut Search,
    network: bool,
    cancelled: &(impl Fn() -> bool + Sync),
) -> RouteResult<Vec<f64>> {
    let stride = points.len();
    let n = stride - 1;
    if n > 600 {
        return Ok(Vec::new());
    }
    let mut matrix = vec![0.0; stride * stride];
    let fill = |work: &mut Search, start: usize, rows: &mut [f64]| -> RouteResult<()> {
        for (offset, row) in rows.chunks_exact_mut(stride).enumerate() {
            check(cancelled)?;
            let i = start + offset;
            let by_road = network && graph.has_access(i);
            if by_road {
                work.run(graph, i, None, cancelled)?;
            }
            for j in i + 1..=n {
                row[j] = if by_road {
                    work.arrival(graph, j).map(|(_, d)| d)
                } else {
                    None
                }
                .unwrap_or_else(|| points[i].distance(points[j]));
            }
        }
        Ok(())
    };
    let workers = if network && n >= 10 {
        std::thread::available_parallelism().map_or(1, |cores| (cores.get() / 2).clamp(1, 3))
    } else {
        1
    };
    let rows = &mut matrix[..n * stride];
    if workers == 1 {
        fill(search, 0, rows)?;
    } else {
        let batch = n.div_ceil(workers);
        std::thread::scope(|scope| -> RouteResult<()> {
            let (first, other) = rows.split_at_mut(batch * stride);
            let mut handles = Vec::new();
            for (k, chunk) in other.chunks_mut(batch * stride).enumerate() {
                let task = std::thread::Builder::new()
                    .spawn_scoped(scope, move || {
                        fill(&mut Search::new(graph), (k + 1) * batch, chunk)
                    })
                    .map_err(|e| e.to_string())?;
                handles.push(task);
            }
            fill(search, 0, first)?;
            for task in handles {
                task.join()
                    .map_err(|_| "Route search failed".to_owned())??;
            }
            Ok(())
        })?;
    }
    for i in 0..n {
        for j in i + 1..=n {
            matrix[j * stride + i] = matrix[i * stride + j];
        }
    }
    Ok(matrix)
}

#[cfg(test)]
#[path = "routing/tests.rs"]
mod tests;
