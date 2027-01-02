//! One atomic data-only snapshot shared by the desktop and paired LAN clients.
//! No account credentials, local paths or profile fields enter the request.
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    ffi::c_void,
    fs::{self, File, OpenOptions},
    io::{self, Read, Write},
    path::Path,
    ptr::{null, null_mut},
    sync::Mutex,
    time::{Duration, Instant},
};
use windows_sys::Win32::Networking::WinHttp::*;

const EMBEDDED: &str = include_str!("../../updates/map-db.json");
pub(super) const RELEASE_MANIFEST: &str = "/Knavt/ViceMeridian/releases/latest/download/app.json";
const MANIFEST_LIMIT: usize = 4096;
const BLOB_LIMIT: usize = 8 * 1024 * 1024;
const JSON_LIMIT: usize = 32 * 1024 * 1024;
const CACHE: &str = "map-db-v1.bin";
static CHECK: Mutex<()> = Mutex::new(());
type ResultDb<T> = Result<T, &'static str>;

#[derive(Deserialize, Serialize, Debug, Clone)]
#[serde(deny_unknown_fields)]
struct Manifest {
    schema: u32,
    revision: u32,
    compat: String,
    digest: String,
    sha256: String,
    bytes: usize,
    points: usize,
    categories: usize,
}

impl Manifest {
    fn parse(raw: &[u8]) -> ResultDb<Self> {
        if raw.len() > MANIFEST_LIMIT {
            return Err("size");
        }
        let info: Self = serde_json::from_slice(raw).map_err(|_| "invalid")?;
        if info.schema != 1 {
            return Err("incompatible");
        }
        if info.revision == 0
            || !(1..=BLOB_LIMIT).contains(&info.bytes)
            || !(1..=100_000).contains(&info.points)
            || !(1..=1024).contains(&info.categories)
            || [&info.compat, &info.digest, &info.sha256]
                .iter()
                .any(|s| s.len() != 64 || !s.bytes().all(|c| c.is_ascii_hexdigit()))
        {
            return Err("invalid");
        }
        Ok(info)
    }

    fn status(&self) -> Value {
        json!({"revision": self.revision, "points": self.points, "digest": self.digest})
    }

    fn newer_than(&self, local: &Self) -> ResultDb<bool> {
        // The public CDN can still be serving the previous release.
        if self.revision < local.revision {
            return Ok(false);
        }
        if self.compat != local.compat {
            return Err("incompatible");
        }
        if self.revision == local.revision && self.digest != local.digest {
            return Err("invalid");
        }
        Ok(self.revision > local.revision)
    }

    fn decode(&self, blob: &[u8]) -> ResultDb<Vec<u8>> {
        if blob.len() != self.bytes
            || !Sha256::digest(blob)
                .iter()
                .map(|b| format!("{b:02x}"))
                .collect::<String>()
                .eq_ignore_ascii_case(&self.sha256)
        {
            return Err("invalid");
        }
        let mut bytes = Vec::new();
        brotli_decompressor::Decompressor::new(blob, 32 * 1024)
            .take(JSON_LIMIT as u64 + 1)
            .read_to_end(&mut bytes)
            .map_err(|_| "invalid")?;
        if bytes.len() > JSON_LIMIT {
            return Err("size");
        }
        let db: Value = serde_json::from_slice(&bytes).map_err(|_| "invalid")?;
        let c = &db["catalog"];
        if db["schema"] != 1
            || db["digest"] != self.digest
            || db["compat"] != self.compat
            || db["revision"] != self.revision
            || db["points"] != self.points
            || db["categories"] != self.categories
            || [
                "layer",
                "tracker",
                "revision",
                "patch",
                "titles",
                "itemLabels",
                "words",
            ]
            .iter()
            .any(|k| !c[*k].is_object())
            || !c["words"]["names"].is_object()
            || !c["words"]["labels"].is_object()
            || !c["words"]["areas"].is_array()
            || !c["words"]["roads"].is_array()
            || !db["labels_es"].is_array()
            || !db["streets"]["segs"].is_array()
            || !db["county_borders"].is_object()
            || !db["i18n_en"].is_object()
            || !db["descriptions"]["descriptions"].is_array()
            || !db["descriptions"]["textIndex"].is_object()
            || !c["titles"]["pool"].is_array()
            || ["known", "lookup", "safes", "weapons", "inventory"]
                .iter()
                .any(|k| !c["tracker"][*k].is_object())
            || !c["revision"]["items"].is_array()
            || !c["patch"]["moves"].is_array()
            || !c["patch"]["add"].is_array()
            || !c["revision"]["positions"].is_object()
        {
            return Err("invalid");
        }
        for layer in [&db["pois"], &c["layer"]] {
            let items = layer["items"].as_array().ok_or("invalid")?;
            if !layer["categories"].is_array()
                || items.is_empty()
                || items.len() > 100_000
                || items.iter().any(|p| {
                    p["id"].as_str().is_none_or(str::is_empty)
                        || !p["c"].is_string()
                        || !p["x"].is_number()
                        || !p["y"].is_number()
                })
            {
                return Err("invalid");
            }
        }
        Ok(bytes)
    }
}

// A checksum also covers local metadata, so a corrupt revision cannot block
// future updates. The payload itself is pinned to the remote manifest hash.
fn cached(path: &Path, base: &Manifest) -> Option<(Manifest, Vec<u8>)> {
    let mut file = File::open(path).ok()?;
    let mut checksum = [0u8; 32];
    file.read_exact(&mut checksum).ok()?;
    let mut bytes = Vec::new();
    let limit = MANIFEST_LIMIT + BLOB_LIMIT + 1;
    file.take(limit as u64 + 1).read_to_end(&mut bytes).ok()?;
    if bytes.len() > limit || Sha256::digest(&bytes)[..] != checksum {
        return None;
    }
    let end = bytes.iter().position(|c| *c == b'\n')?;
    let meta = Manifest::parse(&bytes[..end]).ok()?;
    if !meta.newer_than(base).ok()? {
        return None;
    }
    let data = meta.decode(&bytes[end + 1..]).ok()?;
    Some((meta, data))
}

fn store(path: &Path, meta: &Manifest, blob: &[u8]) -> io::Result<()> {
    let mut bytes = serde_json::to_vec(meta)?;
    bytes.push(b'\n');
    bytes.extend_from_slice(blob);
    let tmp = path.with_extension(format!("{}.tmp", std::process::id()));
    let mut file = OpenOptions::new().write(true).create_new(true).open(&tmp)?;
    let written = file
        .write_all(&Sha256::digest(&bytes))
        .and_then(|_| file.write_all(&bytes))
        .and_then(|_| file.sync_all());
    drop(file);
    let result = written.and_then(|_| fs::rename(&tmp, path));
    if result.is_err() {
        let _ = fs::remove_file(tmp);
    }
    result
}

pub(super) fn current() -> Option<Vec<u8>> {
    if super::preview() {
        return None;
    }
    let base = Manifest::parse(EMBEDDED.as_bytes()).ok()?;
    cached(&super::resolve_app_data_dir().join(CACHE), &base).map(|(_, data)| data)
}

fn check() -> ResultDb<Value> {
    let base = Manifest::parse(EMBEDDED.as_bytes())?;
    if super::preview() {
        return Ok(base.status());
    }
    let _guard = CHECK.try_lock().map_err(|_| "busy")?;
    let path = super::resolve_app_data_dir().join(CACHE);
    let local = cached(&path, &base).map(|(meta, _)| meta).unwrap_or(base);
    let remote = Manifest::parse(&download(false, MANIFEST_LIMIT)?)?;
    if !remote.newer_than(&local)? {
        return Ok(local.status());
    }
    let blob = download(true, remote.bytes)?;
    remote.decode(&blob)?;
    store(&path, &remote, &blob).map_err(|_| "write")?;
    Ok(remote.status())
}

#[tauri::command]
pub async fn check_database() -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(check)
        .await
        .map_err(|_| "worker".to_string())?
        .map_err(str::to_string)
}

struct Handle(*mut c_void);
impl Handle {
    fn new(ptr: *mut c_void) -> ResultDb<Self> {
        if ptr.is_null() {
            Err("network")
        } else {
            Ok(Self(ptr))
        }
    }
}
impl Drop for Handle {
    fn drop(&mut self) {
        unsafe {
            WinHttpCloseHandle(self.0);
        }
    }
}
fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain([0]).collect()
}

fn download(blob: bool, limit: usize) -> ResultDb<Vec<u8>> {
    let path = if blob {
        "/Knavt/ViceMeridian/main/updates/map-db.br"
    } else {
        "/Knavt/ViceMeridian/main/updates/map-db.json"
    };
    public_download(path, limit)
}

// Only release assets need GitHub's HTTPS redirects. Raw data rejects redirects.
pub(super) fn public_download(path: &'static str, limit: usize) -> ResultDb<Vec<u8>> {
    download_https(path, limit, path == RELEASE_MANIFEST, 45)
}

pub(super) fn release_download(tag: &str, name: &str, limit: usize) -> ResultDb<Vec<u8>> {
    let path = format!("/Knavt/ViceMeridian/releases/download/v{tag}/{name}");
    download_https(&path, limit, true, if name == "ViceMeridian.exe" { 300 } else { 45 })
}

fn download_https(path: &str, limit: usize, release: bool, timeout: u64) -> ResultDb<Vec<u8>> {
    let host = if release {
        "github.com"
    } else {
        "raw.githubusercontent.com"
    };
    let started = Instant::now();
    unsafe {
        let session = Handle::new(WinHttpOpen(
            wide(concat!("ViceMeridian/", env!("CARGO_PKG_VERSION"))).as_ptr(),
            WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
            null(),
            null(),
            0,
        ))?;
        if WinHttpSetTimeouts(session.0, 5000, 10000, 10000, 15000) == 0 {
            return Err("network");
        }
        let conn = Handle::new(WinHttpConnect(session.0, wide(host).as_ptr(), 443, 0))?;
        let req = Handle::new(WinHttpOpenRequest(
            conn.0,
            wide("GET").as_ptr(),
            wide(path).as_ptr(),
            null(),
            null(),
            null(),
            WINHTTP_FLAG_SECURE,
        ))?;
        let mut disable = WINHTTP_DISABLE_COOKIES | WINHTTP_DISABLE_AUTHENTICATION;
        if release {
            let policy = WINHTTP_OPTION_REDIRECT_POLICY_DISALLOW_HTTPS_TO_HTTP;
            if WinHttpSetOption(
                req.0,
                WINHTTP_OPTION_REDIRECT_POLICY,
                (&policy as *const u32).cast(),
                4,
            ) == 0
            {
                return Err("network");
            }
        } else {
            disable |= WINHTTP_DISABLE_REDIRECTS;
        }
        let hdr = wide("Cache-Control: no-cache\r\nAccept-Encoding: identity\r\n");
        if WinHttpSetOption(
            req.0,
            WINHTTP_OPTION_DISABLE_FEATURE,
            (&disable as *const u32).cast(),
            4,
        ) == 0
            || WinHttpSendRequest(req.0, hdr.as_ptr(), (hdr.len() - 1) as u32, null(), 0, 0, 0) == 0
            || WinHttpReceiveResponse(req.0, null_mut()) == 0
        {
            return Err("network");
        }
        let (mut status, mut len) = (0u32, 4u32);
        if WinHttpQueryHeaders(
            req.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            null(),
            (&mut status as *mut u32).cast(),
            &mut len,
            null_mut(),
        ) == 0
            || status != 200
        {
            return Err("network");
        }
        let mut bytes = Vec::new();
        let mut buf = [0u8; 16384];
        loop {
            let mut count = 0u32;
            if started.elapsed() > Duration::from_secs(timeout)
                || WinHttpReadData(req.0, buf.as_mut_ptr().cast(), buf.len() as u32, &mut count)
                    == 0
            {
                return Err("network");
            }
            if count == 0 {
                return Ok(bytes);
            }
            if bytes.len() + count as usize > limit {
                return Err("size");
            }
            bytes.extend_from_slice(&buf[..count as usize]);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const BLOB: &[u8] = include_bytes!("../../updates/map-db.br");
    #[test]
    #[ignore = "Read-only online test of the published database"]
    fn published_snapshot() {
        let base = Manifest::parse(EMBEDDED.as_bytes()).unwrap();
        let remote = Manifest::parse(&download(false, MANIFEST_LIMIT).unwrap()).unwrap();
        assert!(remote.revision >= base.revision);
        assert_eq!(remote.compat, base.compat);
        if remote.revision == base.revision {
            assert_eq!(remote.sha256, base.sha256);
        }
        let bytes = download(true, remote.bytes).unwrap();
        remote.decode(&bytes).unwrap();
    }

    #[test]
    fn snapshot_integrity_and_compatibility() {
        let base = Manifest::parse(EMBEDDED.as_bytes()).unwrap();
        assert!(base.decode(BLOB).is_ok());
        assert!(base.decode(&BLOB[..BLOB.len() - 1]).is_err());
        let mut other = base.clone();
        other.revision += 1;
        assert_eq!(other.newer_than(&base), Ok(true));
        assert_eq!(base.newer_than(&other), Ok(false));
        other.compat = if base.compat == "0".repeat(64) {
            "1".repeat(64)
        } else {
            "0".repeat(64)
        };
        assert_eq!(other.newer_than(&base), Err("incompatible"));
        assert!(Manifest::parse(b"{}").is_err());
    }
    #[test]
    fn atomic_roundtrip_and_corruption() {
        let next = Manifest::parse(EMBEDDED.as_bytes()).unwrap();
        let mut base = next.clone();
        base.revision -= 1;
        let dir = std::env::temp_dir().join(format!(
            "vm-catalog-{}-{}",
            std::process::id(),
            super::super::now_ms()
        ));
        fs::create_dir(&dir).unwrap();
        let path = dir.join(CACHE);
        store(&path, &next, BLOB).unwrap();
        assert!(cached(&path, &next).is_none());
        assert!(base.decode(BLOB).is_err());
        store(&path, &next, BLOB).unwrap();
        let (meta, data) = cached(&path, &base).unwrap();
        assert_eq!(meta.revision, next.revision);
        assert_eq!(data, next.decode(BLOB).unwrap());
        let mut damaged = fs::read(&path).unwrap();
        damaged[56] ^= 1;
        fs::write(&path, damaged).unwrap();
        assert!(cached(&path, &base).is_none());
        fs::remove_file(path).unwrap();
        fs::remove_dir(dir).unwrap();
    }
}
