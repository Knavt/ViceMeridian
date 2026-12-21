//! VMG1 preserves the original GM3D header, vertex and index bytes.
//! Unpack one bounded chunk per request; the renderer never sees compressed data.
use std::{
    fs,
    io::{self, Read},
    path::Path,
};

const MAX_BYTES: usize = 32 * 1024 * 1024;

fn unpack(blob: &[u8]) -> Option<Vec<u8>> {
    let v = u32::from_le_bytes(blob.get(4..8)?.try_into().ok()?) as usize;
    let n = u32::from_le_bytes(blob.get(8..12)?.try_into().ok()?) as usize;
    let size = v.checked_mul(24)?.checked_add(n.checked_mul(4)?)?;
    if v == 0 || n % 3 != 0 || size > MAX_BYTES - 16 || blob.len() <= 16 {
        return None;
    }
    let mut lanes = vec![0u8; size];
    let mut stream = brotli_decompressor::Decompressor::new(&blob[16..], 8192);
    stream.read_exact(&mut lanes).ok()?;
    if stream.read(&mut [0]).ok()? != 0 {
        return None;
    }
    let mut data = vec![0u8; size + 16];
    data[..4].copy_from_slice(b"GM3D");
    data[4..16].copy_from_slice(&blob[4..16]);
    let mut offset = 0;
    for (count, width, delta) in [
        (v, 3, true),
        (v, 1, false),
        (v, 1, false),
        (v, 1, false),
        (n, 1, true),
    ] {
        for lane in 0..width {
            let start = offset + lane * count * 4;
            let mut prev = 0u32;
            for i in 0..count {
                let b = start + i;
                let word = u32::from_le_bytes([
                    lanes[b],
                    lanes[b + count],
                    lanes[b + 2 * count],
                    lanes[b + 3 * count],
                ]);
                prev = if delta { prev.wrapping_add(word) } else { word };
                let dst = 16 + offset + (i * width + lane) * 4;
                data[dst..dst + 4].copy_from_slice(&prev.to_le_bytes());
            }
        }
        offset += count * width * 4;
    }
    Some(data)
}

pub fn read(path: &Path) -> io::Result<Vec<u8>> {
    let bytes = fs::read(path)?;
    if path.extension().and_then(|v| v.to_str()) == Some("bin") && bytes.starts_with(b"VMG1") {
        return unpack(&bytes)
            .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidData, "Invalid map mesh"));
    }
    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_bad_geometry() {
        for data in [
            &b"VMG1"[..],
            b"VMG1\xff\xff\xff\xff\0\0\0\0\0\0\0\0\0",
            b"VMG1\x01\0\0\0\x03\0\0\0\0\0\0\0\xff",
        ] {
            assert!(unpack(data).is_none());
        }
    }
    #[test]
    fn compare_original_chunks() {
        let (Some(raw), Some(packed)) = (std::env::var_os("VM_RAW"), std::env::var_os("VM_PACKED"))
        else {
            return;
        };
        let mut count = 0;
        for layer in ["base", "bld"] {
            for file in fs::read_dir(Path::new(&raw).join(layer)).unwrap() {
                let file = file.unwrap();
                if file.path().extension().and_then(|s| s.to_str()) != Some("bin") {
                    continue;
                }
                let decoded = read(&Path::new(&packed).join(layer).join(file.file_name())).unwrap();
                assert!(
                    decoded == fs::read(file.path()).unwrap(),
                    "{:?}",
                    file.path()
                );
                count += 1;
            }
        }
        assert_eq!(count, 191);
    }
}
