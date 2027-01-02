//! Locate the highest map surface under a GPS point, independent of game Z.
use crate::{geometry, SharedApp};
use serde::Deserialize;
use std::{
    collections::VecDeque,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
};

#[derive(Deserialize)]
struct Manifest<'a> {
    #[serde(borrow)]
    base: Vec<Tile<'a>>,
    #[serde(borrow)]
    bld: Vec<Tile<'a>>,
}

#[derive(Deserialize)]
struct Tile<'a> {
    file: &'a str,
    min: [f64; 3],
    max: [f64; 3],
    bytes: usize,
}

// The first probe is authoritative. The four diagonals are only used in gaps.
const PROBES: [(f64, f64); 5] = [
    (0., 0.),
    (-0.05, -0.05),
    (-0.05, 0.05),
    (0.05, -0.05),
    (0.05, 0.05),
];

fn word(bytes: &[u8]) -> usize {
    u32::from_le_bytes(bytes[..4].try_into().unwrap()) as usize
}

fn vertex(bytes: &[u8]) -> [f64; 3] {
    [0, 4, 8].map(|i| f32::from_le_bytes(bytes[i..i + 4].try_into().unwrap()) as f64)
}

fn scan(mesh: &[u8], x: f64, y: f64, top: &mut [f64; 5]) -> Result<(), &'static str> {
    if mesh.len() < 16 || !mesh.starts_with(b"GM3D") {
        return Err("Invalid map mesh");
    }
    let (n, indices) = (word(&mesh[4..]), word(&mesh[8..]));
    if n == 0 || indices % 3 != 0 || 16 + n * 24 + indices * 4 != mesh.len() {
        return Err("Invalid map mesh size");
    }
    // Positions occupy 12 bytes per vertex. Skip the two colour layers and normals.
    let points = mesh[16..16 + n * 12].as_chunks::<12>().0;
    for face in mesh[16 + n * 24..].chunks_exact(12) {
        let [a, b, c] = [0, 4, 8].map(|i| word(&face[i..]));
        if a.max(b).max(c) >= n {
            return Err("Invalid map mesh index");
        }
        let [ax, ah, az] = vertex(&points[a]);
        let [bx, bh, bz] = vertex(&points[b]);
        let [cx, ch, cz] = vertex(&points[c]);
        // Reject whole triangles before evaluating the five barycentric probes.
        // Allow for the tolerance on both barycentric coordinates at an edge.
        let lo = ax.min(bx).min(cx);
        let hi = ax.max(bx).max(cx);
        let pad = 0.05 + (hi - lo) * 2e-7;
        if x < lo - pad || x > hi + pad {
            continue;
        }
        let (u, v, s, t) = (bx - ax, bz - az, cx - ax, cz - az);
        let det = u * t - v * s;
        if det.abs() < 1e-8 {
            continue;
        }
        for (i, (ox, oy)) in PROBES.iter().enumerate() {
            // A roof directly above the point always wins over neighbouring samples.
            if i > 0 && top[0].is_finite() {
                break;
            }
            let dx = x + ox - ax;
            let dz = -(y + oy) - az;
            let k = (dx * t - dz * s) / det;
            let l = (dz * u - dx * v) / det;
            if k >= -1e-7 && l >= -1e-7 && k + l <= 1.0000001 {
                let h = ah * (1. - k - l) + bh * k + ch * l;
                if !h.is_finite() {
                    return Err("Invalid map height");
                }
                top[i] = top[i].max(h);
            }
        }
    }
    Ok(())
}

fn finish(top: [f64; 5]) -> Option<f64> {
    let mut h = top[0];
    if !h.is_finite() {
        let valid = top[1..].iter().filter(|z| z.is_finite());
        let count = valid.clone().count();
        if count == 0 {
            return None;
        }
        h = valid.sum::<f64>() / count as f64;
    }
    // Match Math.round, including negative half-millimetres.
    let mm = h * 1000.;
    Some((mm.floor() + if mm - mm.floor() >= 0.5 { 1. } else { 0. }) / 1000.)
}

fn surface_at(dir: &Path, x: f64, y: f64) -> Result<Option<f64>, &'static str> {
    if !x.is_finite() || !y.is_finite() {
        return Err("Invalid position");
    }
    // Filenames and bounds come only from the manifest shipped with this build.
    let manifest: Manifest = serde_json::from_slice(include_bytes!("../../data/manifest.json"))
        .map_err(|_| "Invalid map manifest")?;
    let mut top = [f64::NEG_INFINITY; 5];
    // Reuse the terrain and building chunks across nearby edits. The largest
    // two decoded chunks in the manifest together occupy less than 19 MiB.
    static CACHE: Mutex<VecDeque<(PathBuf, Vec<u8>)>> = Mutex::new(VecDeque::new());
    let mut cache = CACHE.lock().map_err(|_| "Map cache unavailable")?;
    for tile in manifest.base.iter().chain(&manifest.bld) {
        if x < tile.min[0] - 0.06
            || x > tile.max[0] + 0.06
            || -y < tile.min[2] - 0.06
            || -y > tile.max[2] + 0.06
        {
            continue;
        }
        let path = dir.join(tile.file);
        if let Some((_, bytes)) = cache.iter().find(|(p, _)| *p == path) {
            scan(bytes, x, y, &mut top)?;
        } else {
            if cache.len() == 2 {
                cache.pop_front();
            }
            let bytes = geometry::read(&path).map_err(|_| "Unable to load map mesh")?;
            if bytes.len() != tile.bytes {
                return Err("Map mesh does not match manifest");
            }
            scan(&bytes, x, y, &mut top)?;
            cache.push_back((path, bytes));
        }
    }
    Ok(finish(top))
}

#[tauri::command]
pub async fn surface_height(
    state: tauri::State<'_, Arc<SharedApp>>,
    x: f64,
    y: f64,
) -> Result<Option<f64>, String> {
    let dir = state.data_dir.clone();
    tauri::async_runtime::spawn_blocking(move || surface_at(&dir, x, y))
        .await
        .map_err(|_| "Terrain worker stopped")?
        .map_err(str::to_owned)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn triangle(x: f32, y: f32, h: f32) -> Vec<u8> {
        let mut bytes = b"GM3D".to_vec();
        for v in [3u32, 3, 0] {
            bytes.extend(v.to_le_bytes());
        }
        for p in [[x, h, -y], [x + 0.02, h, -y], [x, h, -y - 0.02]] {
            for v in p {
                bytes.extend(v.to_le_bytes());
            }
        }
        bytes.resize(16 + 24 * 3, 0);
        for v in [0u32, 1, 2] {
            bytes.extend(v.to_le_bytes());
        }
        bytes
    }

    #[test]
    fn gaps_roofs_and_zero_height() {
        let mut top = [f64::NEG_INFINITY; 5];
        assert_eq!(finish(top), None);
        for (x, y, h) in [(-0.05, -0.05, 1.), (0.05, 0.05, 3.), (0.05, 0.05, 7.)] {
            scan(&triangle(x, y, h), 0., 0., &mut top).unwrap();
        }
        assert_eq!(finish(top), Some(4.));
        for h in [-1.0625, 0., 12., 7.] {
            scan(&triangle(0., 0., h), 0., 0., &mut top).unwrap();
            assert_eq!(
                finish(top),
                Some(if h < 0. {
                    -1.062
                } else if h == 0. {
                    0.
                } else {
                    12.
                })
            );
        }
    }

    #[test]
    fn invalid_data_does_not_produce_a_height() {
        let mut top = [f64::NEG_INFINITY; 5];
        let mut b = triangle(0., 0., 1.);
        assert!(scan(&b[..b.len() - 1], 0., 0., &mut top).is_err());
        *b.last_mut().unwrap() = 255;
        assert!(scan(&b, 0., 0., &mut top).is_err());
        assert!(surface_at(Path::new("."), f64::NAN, 0.).is_err());
        assert_eq!(surface_at(Path::new("."), 1e6, 0.), Ok(None));
    }

    #[test]
    fn real_terrain_matches_reviewed_locations() {
        for root in ["VM_RAW", "VM_PACKED"].iter().filter_map(std::env::var_os) {
            let dir = Path::new(&root);
            assert_eq!(surface_at(dir, -4763.9, 5973.4), Ok(Some(251.163)));
            for row in include_str!("../../docs/marker-review-2.2.18.tsv")
                .lines()
                .skip(1)
            {
                let cells: Vec<_> = row.split('\t').collect();
                let number = |i: usize| cells[i].parse::<f64>().unwrap();
                assert_eq!(
                    surface_at(dir, number(6), number(7)),
                    Ok(Some(number(8))),
                    "{}",
                    cells[1]
                );
            }
        }
    }
}
