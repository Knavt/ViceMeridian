use super::{check, Point, RouteResult};
use serde::Deserialize;
use std::collections::HashMap;

const NONE: usize = usize::MAX;
const RADIUS: f64 = 350.0;
const WALK_SLACK: f64 = 20.0;
type Segment = [i32; 6];
type Key = (u64, u64);

#[derive(Clone, Copy)]
struct Span {
    a: usize,
    b: usize,
    weight: f64,
    street: i32,
}

pub(super) struct Roads {
    points: Vec<Point>,
    lookup: HashMap<Key, usize>,
    spans: Vec<Span>,
    cells: HashMap<(i32, i32), Vec<usize>>,
}

struct Projection {
    index: usize,
    fraction: f64,
    point: Point,
    squared: f64,
}

fn key(p: Point) -> Key {
    let bits = |v: f64| if v == 0.0 { 0 } else { v.to_bits() };
    (bits(p.x), bits(p.y))
}

fn cell(v: f64) -> i32 {
    (v / RADIUS).floor() as i32
}

// Keep a single audited list, shared with the phone/JS implementation.
// Only join matching streets when the original endpoint is still a dead end.
fn restore_links(segs: &mut Vec<Segment>) -> RouteResult<()> {
    let mut ends: HashMap<_, Vec<usize>> = HashMap::new();
    for (i, &[x, y, u, v, _, _]) in segs.iter().enumerate() {
        ends.entry((x, y)).or_default().push(i);
        ends.entry((u, v)).or_default().push(i);
    }
    let mut parsed = 0;
    for line in include_str!("../road-links.mjs").lines() {
        let line = line.trim_start();
        if !line.starts_with('[') {
            continue;
        }
        let coords = line
            .split("//")
            .next()
            .unwrap()
            .trim_end()
            .trim_end_matches(',');
        let [x, y, u, v] = serde_json::from_str::<[i32; 4]>(coords)
            .map_err(|_| "Invalid audited road link".to_owned())?;
        parsed += 1;
        let (Some(from), Some(to)) = (ends.get(&(x, y)), ends.get(&(u, v))) else {
            continue;
        };
        if from.len() != 1 || to.contains(&from[0]) {
            continue;
        }
        let [_, _, _, _, street, kind] = segs[from[0]];
        if to
            .iter()
            .any(|&i| segs[i][4] == street && segs[i][5] == kind)
        {
            segs.push([x, y, u, v, street, kind]);
        }
    }
    if parsed == 0 {
        return Err("Missing audited road links".into());
    }
    Ok(())
}

impl Roads {
    pub(super) fn load() -> RouteResult<Self> {
        #[derive(Deserialize)]
        struct Streets {
            segs: Vec<Segment>,
        }
        let streets: Streets = serde_json::from_slice(include_bytes!("../../../data/streets.json"))
            .map_err(|e| format!("Invalid streets: {e}"))?;
        Self::new(streets.segs)
    }

    pub(super) fn new(mut segs: Vec<Segment>) -> RouteResult<Self> {
        if segs.len() > 250_000 {
            return Err("Too many road segments".into());
        }
        restore_links(&mut segs)?;
        let mut points = Vec::with_capacity(segs.len());
        let mut lookup = HashMap::with_capacity(segs.len());
        let mut spans = Vec::with_capacity(segs.len());
        let mut cells: HashMap<_, Vec<usize>> = HashMap::new();
        let mut covered = 0;
        for [x, y, u, v, street, _] in segs {
            let mut vertex = |x: i32, y: i32| {
                let p = Point {
                    x: x.into(),
                    y: y.into(),
                };
                *lookup.entry(key(p)).or_insert_with(|| {
                    let id = points.len();
                    points.push(p);
                    id
                })
            };
            let a = vertex(x, y);
            let b = vertex(u, v);
            let p = points[a];
            let q = points[b];
            let x0 = cell(p.x.min(q.x));
            let x1 = cell(p.x.max(q.x));
            let y0 = cell(p.y.min(q.y));
            let y1 = cell(p.y.max(q.y));
            covered += i64::from(x1 - x0 + 1) * i64::from(y1 - y0 + 1);
            if covered > 1_000_000 {
                return Err("Invalid road network bounds".into());
            }
            for i in x0..=x1 {
                for j in y0..=y1 {
                    cells.entry((i, j)).or_default().push(spans.len());
                }
            }
            spans.push(Span {
                a,
                b,
                weight: p.distance(q),
                street,
            });
        }
        Ok(Self {
            points,
            lookup,
            spans,
            cells,
        })
    }

    // A 3x3 grid query covers the 350 m circle. Preserve original segment
    // order for ties, even if a segment intersects more than one cell.
    fn nearby(&self, p: Point, ids: &mut Vec<usize>, options: &mut Vec<Projection>) {
        ids.clear();
        options.clear();
        let (x, y) = (cell(p.x), cell(p.y));
        for i in x - 1..=x + 1 {
            for j in y - 1..=y + 1 {
                if let Some(group) = self.cells.get(&(i, j)) {
                    ids.extend_from_slice(group);
                }
            }
        }
        ids.sort_unstable();
        ids.dedup();
        let mut limit = RADIUS * RADIUS;
        let mut nearest = f64::INFINITY;
        for &index in ids.iter() {
            let s = self.spans[index];
            let (u, v) = (self.points[s.a], self.points[s.b]);
            let (dx, dy) = (v.x - u.x, v.y - u.y);
            let (a, b) = (p.x - u.x, p.y - u.y);
            let t = ((a * dx + b * dy) / (dx * dx + dy * dy).max(1.0)).clamp(0.0, 1.0);
            let (wx, wy) = (a - t * dx, b - t * dy);
            let d = wx * wx + wy * wy;
            if d > limit {
                continue;
            }
            if d < nearest {
                nearest = d;
                let radius = d.sqrt() + WALK_SLACK;
                limit = limit.min(radius * radius);
            }
            options.push(Projection {
                index,
                fraction: t,
                point: Point {
                    x: u.x + t * dx,
                    y: u.y + t * dy,
                },
                squared: d,
            });
        }
        options.retain(|r| r.squared <= limit);
        options
            .sort_unstable_by(|a, b| a.squared.total_cmp(&b.squared).then(a.index.cmp(&b.index)));
        if nearest < 1.0 {
            options.truncate(1);
        }
    }

    pub(super) fn project(
        &self,
        pins: &[Point],
        cancelled: &impl Fn() -> bool,
    ) -> RouteResult<Graph> {
        let mut points = self.points.clone();
        let mut added = HashMap::new();
        let mut links = Vec::with_capacity(pins.len());
        let mut cuts = Vec::new();
        let mut ids = Vec::new();
        let mut options = Vec::new();
        let mut streets = Vec::new();
        for (i, &pin) in pins.iter().enumerate() {
            if i % 32 == 0 {
                check(cancelled)?;
            }
            self.nearby(pin, &mut ids, &mut options);
            let mut access = Vec::new();
            streets.clear();
            for r in &options {
                let s = self.spans[r.index];
                if streets.contains(&s.street) {
                    continue;
                }
                streets.push(s.street);
                let k = key(r.point);
                let id = if let Some(&id) = self.lookup.get(&k) {
                    id
                } else {
                    *added.entry(k).or_insert_with(|| {
                        let id = points.len();
                        points.push(r.point);
                        id
                    })
                };
                if id != s.a && id != s.b {
                    cuts.push((r.index, r.fraction, id));
                }
                access.push((id, r.squared.sqrt()));
            }
            links.push(access);
        }
        cuts.sort_by(|a, b| a.0.cmp(&b.0).then(a.1.total_cmp(&b.1)));
        let mut spans = Vec::with_capacity(self.spans.len() + cuts.len());
        let mut next = 0;
        for (index, s) in self.spans.iter().enumerate() {
            let mut a = s.a;
            while next < cuts.len() && cuts[next].0 == index {
                let b = cuts[next].2;
                if a != b {
                    spans.push((a, b, points[a].distance(points[b])));
                    a = b;
                }
                next += 1;
            }
            if a != s.b {
                let d = if a == s.a {
                    s.weight
                } else {
                    points[a].distance(points[s.b])
                };
                spans.push((a, s.b, d));
            }
        }
        // Compact undirected adjacency. Access walks belong to the current
        // departure/arrival only, never connect separate streets via a pin.
        let mut offsets = vec![0; points.len() + 1];
        for &(a, b, _) in &spans {
            offsets[a + 1] += 1;
            offsets[b + 1] += 1;
        }
        for i in 1..offsets.len() {
            offsets[i] += offsets[i - 1];
        }
        let mut cursor = offsets.clone();
        let mut edges = vec![(0, 0.0); spans.len() * 2];
        for (a, b, d) in spans {
            edges[cursor[a]] = (b, d);
            cursor[a] += 1;
            edges[cursor[b]] = (a, d);
            cursor[b] += 1;
        }
        Ok(Graph {
            points,
            links,
            offsets,
            edges,
        })
    }
}

pub(super) struct Graph {
    points: Vec<Point>,
    links: Vec<Vec<(usize, f64)>>,
    offsets: Vec<usize>,
    edges: Vec<(usize, f64)>,
}

impl Graph {
    pub(super) fn has_access(&self, i: usize) -> bool {
        !self.links[i].is_empty()
    }
    pub(super) fn empty(&self) -> bool {
        self.points.is_empty()
    }
}

// Indexed min-heap, one entry per vertex. Equal distances retain the same
// heap and edge order as the JS worker, including at restored road gaps.
pub(super) struct Search {
    heap: Vec<usize>,
    place: Vec<usize>,
    dist: Vec<f64>,
    prev: Vec<usize>,
    finish: Vec<f64>,
    touched: Vec<usize>,
}

impl Search {
    pub(super) fn new(graph: &Graph) -> Self {
        let n = graph.points.len();
        Self {
            heap: Vec::with_capacity(n),
            place: vec![NONE; n],
            dist: vec![f64::INFINITY; n],
            prev: vec![NONE; n],
            finish: vec![f64::INFINITY; n],
            touched: Vec::with_capacity(n),
        }
    }

    fn decrease(&mut self, id: usize, dist: f64, prev: usize) {
        let mut i = self.place[id];
        if i == NONE {
            i = self.heap.len();
            self.heap.push(id);
            self.touched.push(id);
        }
        self.dist[id] = dist;
        self.prev[id] = prev;
        while i != 0 {
            let parent = (i - 1) >> 1;
            let other = self.heap[parent];
            if self.dist[other] <= dist {
                break;
            }
            self.heap[i] = other;
            self.place[other] = i;
            i = parent;
        }
        self.place[id] = i;
        self.heap[i] = id;
    }

    fn pop_min(&mut self) {
        self.place[self.heap[0]] = NONE;
        let last = self.heap.pop().unwrap();
        let size = self.heap.len();
        if size == 0 {
            return;
        }
        let mut i = 0;
        while i * 2 + 1 < size {
            let mut j = i * 2 + 1;
            if j + 1 < size && self.dist[self.heap[j + 1]] < self.dist[self.heap[j]] {
                j += 1;
            }
            let other = self.heap[j];
            if self.dist[last] <= self.dist[other] {
                break;
            }
            self.heap[i] = other;
            self.place[other] = i;
            i = j;
        }
        self.heap[i] = last;
        self.place[last] = i;
    }

    pub(super) fn run(
        &mut self,
        g: &Graph,
        from: usize,
        to: Option<usize>,
        cancelled: &impl Fn() -> bool,
    ) -> RouteResult<()> {
        self.heap.clear();
        if self.touched.len() > self.dist.len() / 4 {
            self.dist.fill(f64::INFINITY);
            self.place.fill(NONE);
            self.touched.clear();
        } else {
            for id in self.touched.drain(..) {
                self.dist[id] = f64::INFINITY;
                self.place[id] = NONE;
            }
        }
        for &(id, walk) in &g.links[from] {
            if walk < self.dist[id] {
                self.decrease(id, walk, NONE);
            }
        }
        if let Some(end) = to {
            for &(id, walk) in &g.links[end] {
                self.finish[id] = walk;
            }
        }
        let mut limit = f64::INFINITY;
        let mut count = 0;
        while let Some(&u) = self.heap.first() {
            count += 1;
            if count & 2047 == 0 {
                check(cancelled)?;
            }
            let du = self.dist[u];
            if to.is_some() {
                if du >= limit {
                    break;
                }
                limit = limit.min(du + self.finish[u]);
            }
            self.pop_min();
            for &(v, w) in &g.edges[g.offsets[u]..g.offsets[u + 1]] {
                let d = du + w;
                if d < self.dist[v] {
                    self.decrease(v, d, u);
                }
            }
        }
        if let Some(end) = to {
            for &(id, _) in &g.links[end] {
                self.finish[id] = f64::INFINITY;
            }
        }
        Ok(())
    }

    pub(super) fn arrival(&self, g: &Graph, stop: usize) -> Option<(usize, f64)> {
        let (mut last, mut best) = (NONE, f64::INFINITY);
        for &(id, walk) in &g.links[stop] {
            let d = self.dist[id] + walk;
            if d < best {
                last = id;
                best = d;
            }
        }
        (last != NONE).then_some((last, best))
    }

    pub(super) fn path(&self, g: &Graph, mut u: usize) -> Vec<f64> {
        let mut result = Vec::new();
        while u != NONE {
            let p = g.points[u];
            result.push(p.y);
            result.push(p.x);
            u = self.prev[u];
        }
        result.reverse();
        result
    }
}
