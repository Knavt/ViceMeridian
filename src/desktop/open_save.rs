//! Read-only story slots and user-selected plain exports. WebView callers
//! receive opaque ids. An id is only compared against the native allowlist.
use serde::{Deserialize, Serialize};
use std::{
    collections::hash_map::{DefaultHasher, RandomState},
    fs::{self, File, Metadata, OpenOptions},
    hash::{BuildHasher, Hash, Hasher},
    io::Read,
    path::{Component, Path, PathBuf},
    sync::Mutex,
    time::UNIX_EPOCH,
};

const LIMIT: u64 = 64 * 1024 * 1024;
const SMALL: u64 = 64 * 1024;
static PICKED: Mutex<()> = Mutex::new(());
pub mod roots;

// A detected runner adds a local search location for this session only.
// Keep this lock independent of the slower scan of all configured sources.
static ACTIVE_INSTALL: Mutex<Option<PathBuf>> = Mutex::new(None);
pub(crate) fn set_active_install(dir: &Path) {
    let install = local(dir).then(|| dir.to_owned());
    *ACTIVE_INSTALL.lock().unwrap_or_else(|e| e.into_inner()) = install;
}

#[derive(Serialize, Clone, Debug)]
pub struct SaveSource {
    pub id: String,
    pub label: String,
    pub format: &'static str,
    pub stamp: String,
    pub modified: u64,
    pub folder: Option<String>,
}
struct Located {
    info: SaveSource,
    path: PathBuf,
    file_stamp: String,
}
#[derive(Serialize, Deserialize, Clone)]
struct Choice {
    id: String,
    path: PathBuf,
}

fn plain(m: &Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if m.file_attributes() & 0x400 != 0 {
            return false;
        } // FILE_ATTRIBUTE_REPARSE_POINT
    }
    !m.file_type().is_symlink()
}
pub(crate) fn local(path: &Path) -> bool {
    if !path.is_absolute() {
        return false;
    }
    #[cfg(windows)]
    {
        use std::path::Prefix;
        let Some(Component::Prefix(p)) = path.components().next() else {
            return false;
        };
        let drive = match p.kind() {
            Prefix::Disk(letter) | Prefix::VerbatimDisk(letter) => letter,
            _ => return false,
        };
        // A drive letter may be a mapped network share.
        let root = [drive as u16, 58, 92, 0];
        // SAFETY: root is a NUL-terminated UTF-16 drive root.
        if unsafe { windows_sys::Win32::Storage::FileSystem::GetDriveTypeW(root.as_ptr()) } == 4 {
            return false;
        }
    }
    path.components().all(|c| match c {
        Component::ParentDir | Component::CurDir => false,
        Component::Normal(name) => !name.to_string_lossy().contains(':'),
        _ => true,
    })
}
fn safe_dir(path: &Path) -> bool {
    if !local(path) {
        return false;
    }
    // Reject a junction before probing any of its children.
    let mut dir = PathBuf::new();
    for part in path.components() {
        dir.push(part);
        if !matches!(part, Component::Prefix(_))
            && !fs::symlink_metadata(&dir).is_ok_and(|m| m.is_dir() && plain(&m))
        {
            return false;
        }
    }
    true
}
fn open(path: &Path) -> Option<(File, Metadata)> {
    if !local(path) || !safe_dir(path.parent()?) {
        return None;
    }
    let m = fs::symlink_metadata(path).ok()?;
    if !m.is_file() || !plain(&m) {
        return None;
    }
    let mut options = OpenOptions::new();
    options.read(true);
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        // Do not follow a replaced link or read a file still being written.
        options.custom_flags(0x00200000).share_mode(1);
    }
    let f = options.open(path).ok()?;
    let m = f.metadata().ok()?;
    (m.is_file() && plain(&m)).then_some((f, m))
}
fn stamp(m: &Metadata) -> Option<String> {
    let modified = m
        .modified()
        .ok()?
        .duration_since(UNIX_EPOCH)
        .ok()?
        .as_nanos();
    let created = m
        .created()
        .ok()
        .and_then(|v| v.duration_since(UNIX_EPOCH).ok())
        .map_or(0, |v| v.as_nanos());
    Some(format!("{}-{modified}-{created}", m.len()))
}
// No buffering here: an ASAV is classified using exactly four bytes.
fn head(f: &mut File, len: u64) -> Option<(Vec<u8>, &'static str)> {
    let mut bytes = vec![0; len.min(4) as usize];
    f.read_exact(&mut bytes).ok()?;
    if bytes == b"ASAV" {
        return Some((bytes, "asav"));
    }
    if bytes == b"JSAV" {
        return Some((bytes, "jsav"));
    }
    let prefix = |b: &[u8]| {
        b.strip_prefix(&[239, 187, 191])
            .unwrap_or(b)
            .iter()
            .copied()
            .find(|c| !matches!(*c, b' ' | b'\r' | b'\n' | b'\t'))
    };
    while prefix(&bytes).is_none() && (bytes.len() as u64) < len.min(256) {
        let mut c = [0];
        f.read_exact(&mut c).ok()?;
        bytes.push(c[0]);
    }
    let kind = if prefix(&bytes) == Some(b'{') {
        "json"
    } else {
        "unknown"
    };
    Some((bytes, kind))
}
fn small(path: &Path) -> Option<(Vec<u8>, String)> {
    let (mut f, m) = open(path)?;
    if m.len() > SMALL {
        return None;
    }
    let (mut bytes, format) = head(&mut f, m.len())?;
    if format == "asav" {
        return None;
    }
    f.take(SMALL).read_to_end(&mut bytes).ok()?;
    if bytes.len() as u64 != m.len() {
        return None;
    }
    Some((bytes, stamp(&m)?))
}
fn inspect(id: String, label: String, path: PathBuf, version: String) -> Option<Located> {
    let (mut f, m) = open(&path)?;
    let (_, format) = head(&mut f, m.len())?;
    let file_stamp = stamp(&m)?;
    let info = SaveSource {
        id,
        folder: None,
        label,
        format,
        stamp: format!("{version}:{file_stamp}"),
        modified: m
            .modified()
            .ok()?
            .duration_since(UNIX_EPOCH)
            .ok()?
            .as_millis() as u64,
    };
    Some(Located {
        info,
        path,
        file_stamp,
    })
}
// Public slot fixture: https://github.com/Matotoru/LootGoblinTracker/blob/v1.7.0/server/test/save_watcher.test.js#L12-L31
fn data_blob(mut raw: &[u8], slot: &str) -> Option<usize> {
    let mut fields = Vec::new();
    while !raw.is_empty() {
        if fields.len() >= 34 {
            return None;
        }
        let n = u32::from_le_bytes(raw.get(..4)?.try_into().ok()?) as usize;
        raw = &raw[4..];
        fields.push(std::str::from_utf8(raw.get(..n)?).ok()?);
        raw = &raw[n..];
    }
    if fields.first().copied() != Some(slot) {
        return None;
    }
    let mut indices = fields
        .get(2..)?
        .iter()
        .enumerate()
        .filter(|(_, s)| **s == "Save Game Data");
    let pos = indices.next()?.0;
    indices.next().is_none().then_some(pos)
}
fn slot_name(name: &str) -> Option<&str> {
    let slot = if let Some((slot, suffix)) = name.split_once('~') {
        if suffix.len() != 16 || !suffix.bytes().all(|b| b.is_ascii_hexdigit()) {
            return None;
        }
        slot
    } else {
        name
    };
    let n = slot.strip_prefix("SARC")?;
    (n.len() == 4 && n.bytes().all(|b| b.is_ascii_digit()) && n.parse::<u8>().ok()? <= 15)
        .then_some(slot)
}
fn automatic(folder: &Path, root: &roots::Root, filter: Option<&str>) -> Option<Located> {
    let slot = slot_name(folder.file_name()?.to_str()?)?;
    let id = root.id(folder);
    if filter.is_some_and(|k| k != id) || !safe_dir(folder) {
        return None;
    }
    let latest = fs::read_dir(folder)
        .ok()?
        .flatten()
        .filter_map(|e| {
            let name = e.file_name();
            let digits = name.to_str()?.strip_prefix('v')?;
            let n = digits.parse::<u64>().ok()?;
            if n == 0 || digits != n.to_string() || !safe_dir(&e.path()) {
                return None;
            }
            let m = fs::symlink_metadata(e.path().join("manifest")).ok()?;
            (m.is_file() && plain(&m)).then_some((n, e.path()))
        })
        .max_by_key(|(n, _)| *n);
    let key = roots::folder_id(&root.path);
    let short = format!("{} · {}", &key[key.len() - 6..], &id[id.len() - 6..]);
    let Some((n, v)) = latest else {
        // Older XGameSave containers use an encoded blob name, no versions.
        if folder.file_name()?.to_str()? != slot {
            return None;
        }
        let label = format!("{} · {slot} · legacy · {short}", root.name);
        return inspect(
            id,
            label,
            folder.join("Save%20Game%20Data"),
            "legacy".into(),
        );
    };
    let (manifest, tag) = small(&v.join("manifest"))?;
    let blob = data_blob(&manifest, slot)?;
    let label = format!("{} · {slot} · v{n} · {short}", root.name);
    inspect(
        id,
        label,
        v.join(blob.to_string()),
        format!("v{n}-{blob}-{tag}"),
    )
}
fn uuid(name: &str) -> bool {
    name.len() == 36
        && name.bytes().enumerate().all(|(i, b)| {
            if matches!(i, 8 | 13 | 18 | 23) {
                b == b'-'
            } else {
                b.is_ascii_hexdigit()
            }
        })
}
fn scan(root: &roots::Root, filter: Option<&str>) -> Vec<Located> {
    let mut out = Vec::new();
    if !safe_dir(&root.path) {
        return out;
    }
    let Ok(entries) = fs::read_dir(&root.path) else {
        return out;
    };
    for entry in entries.flatten() {
        let name = entry.file_name();
        let Some(name) = name.to_str() else { continue };
        let path = entry.path();
        if name.len() != 16 || !name.bytes().all(|c| c.is_ascii_hexdigit()) || !safe_dir(&path) {
            continue;
        }
        let Ok(profiles) = fs::read_dir(path) else {
            continue;
        };
        for profile in profiles.flatten() {
            if !profile
                .file_name()
                .to_str()
                .is_some_and(|s| uuid(s) || s == "default")
                || !safe_dir(&profile.path())
            {
                continue;
            }
            if let Ok(children) = fs::read_dir(profile.path()) {
                out.extend(
                    children
                        .flatten()
                        .filter_map(|e| automatic(&e.path(), root, filter)),
                );
            }
        }
    }
    for source in &mut out {
        source.info.folder = Some(roots::folder_id(&root.path));
    }
    out.sort_by(|a, b| a.info.label.cmp(&b.info.label));
    out
}
fn registry() -> PathBuf {
    super::resolve_app_data_dir().join("open-saves.json")
}
fn permitted(path: &Path) -> bool {
    local(path)
        && path
            .extension()
            .and_then(|s| s.to_str())
            .is_some_and(|s| s.eq_ignore_ascii_case("json") || s.eq_ignore_ascii_case("jsav"))
}
fn choices() -> Vec<Choice> {
    small(&registry())
        .and_then(|(raw, _)| serde_json::from_slice::<Vec<Choice>>(&raw).ok())
        .unwrap_or_default()
        .into_iter()
        .take(12)
        .filter(|c| {
            c.id.strip_prefix("file-")
                .is_some_and(|s| s.len() == 32 && s.bytes().all(|b| b.is_ascii_hexdigit()))
                && permitted(&c.path)
        })
        .collect()
}
fn manual(choice: &Choice) -> Option<Located> {
    let name = choice.path.file_name()?.to_string_lossy();
    inspect(
        choice.id.clone(),
        format!("{name} · {}", &choice.id[choice.id.len() - 6..]),
        choice.path.clone(),
        "file".into(),
    )
}
fn locate(filter: Option<&str>) -> Vec<Located> {
    let mut out = Vec::new();
    if filter.is_none_or(|k| k.starts_with("vodka-") || k.starts_with("slot-")) {
        for root in roots::discover(filter.is_none()) {
            out.extend(scan(&root, filter));
        }
    }
    if filter.is_none_or(|k| k.starts_with("file-")) {
        out.extend(
            choices()
                .iter()
                .filter(|c| filter.is_none_or(|k| k == c.id))
                .filter_map(manual),
        );
    }
    out.sort_by(|a, b| {
        b.info
            .modified
            .cmp(&a.info.modified)
            .then(a.info.label.cmp(&b.info.label))
    });
    out
}
#[tauri::command]
pub async fn save_sources() -> Result<Vec<SaveSource>, String> {
    tauri::async_runtime::spawn_blocking(|| locate(None).into_iter().map(|s| s.info).collect())
        .await
        .map_err(|_| "worker".to_string())
}
#[tauri::command]
pub async fn watched_save(id: String) -> Result<SaveSource, String> {
    tauri::async_runtime::spawn_blocking(move || lookup(&id).map(|s| s.info))
        .await
        .map_err(|_| "worker".to_string())?
}
#[tauri::command]
pub fn choose_open_save() -> Result<Option<SaveSource>, String> {
    let Some(path) = rfd::FileDialog::new()
        .add_filter("JSON / JSAV", &["json", "jsav"])
        .pick_file()
    else {
        return Ok(None);
    };
    if !permitted(&path) {
        return Err("unsupported".into());
    }
    let _lock = PICKED.lock().map_err(|_| "busy")?;
    let mut list = choices();
    let choice = if let Some(pos) = list.iter().position(|c| c.path == path) {
        list.remove(pos)
    } else {
        let random = || RandomState::new().hash_one(&path);
        Choice {
            id: format!("file-{:016x}{:016x}", random(), random()),
            path,
        }
    };
    let info = manual(&choice).ok_or("unavailable")?.info;
    if !matches!(info.format, "json" | "jsav") {
        return Err(info.format.into());
    }
    list.insert(0, choice);
    list.truncate(12);
    let bytes = serde_json::to_vec(&list).map_err(|_| "settings")?;
    let file = registry();
    if bytes.len() as u64 > SMALL || !file.parent().is_some_and(safe_dir) {
        return Err("settings".into());
    }
    super::vault::replace(&file, &bytes).map_err(|_| "settings")?;
    Ok(Some(info))
}
fn read_checked(source: &Located, expected: &str) -> Result<Vec<u8>, String> {
    if source.info.stamp != expected {
        return Err("changed".into());
    }
    if !matches!(source.info.format, "json" | "jsav") {
        return Err("unsupported".into());
    }
    let (mut f, m) = open(&source.path).ok_or("unavailable")?;
    if stamp(&m).as_ref() != Some(&source.file_stamp) {
        return Err("changed".into());
    }
    if m.len() > LIMIT {
        return Err("too_large".into());
    }
    let (mut bytes, format) = head(&mut f, m.len()).ok_or("changed")?;
    if format != source.info.format {
        return Err("changed".into());
    }
    let rest = m.len() - bytes.len() as u64;
    (&mut f)
        .take(rest)
        .read_to_end(&mut bytes)
        .map_err(|_| "changed")?;
    if bytes.len() as u64 != m.len()
        || f.metadata().ok().and_then(|v| stamp(&v)).as_ref() != Some(&source.file_stamp)
    {
        return Err("changed".into());
    }
    Ok(bytes)
}
fn lookup(id: &str) -> Result<Located, String> {
    let mut sources = locate(Some(id));
    if sources.len() != 1 {
        return Err("unavailable".into());
    }
    Ok(sources.remove(0))
}
#[tauri::command]
pub async fn read_open_save(id: String, stamp: String) -> Result<tauri::ipc::Response, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let before = lookup(&id)?;
        let bytes = read_checked(&before, &stamp)?;
        let after = lookup(&id)?;
        if before.path != after.path
            || after.info.stamp != stamp
            || before.info.format != after.info.format
        {
            return Err("changed".to_string());
        }
        Ok(tauri::ipc::Response::new(bytes))
    })
    .await
    .map_err(|_| "worker".to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    fn manifest(fields: &[&str]) -> Vec<u8> {
        let mut bytes = Vec::new();
        for field in fields {
            bytes.extend_from_slice(&(field.len() as u32).to_le_bytes());
            bytes.extend_from_slice(field.as_bytes());
        }
        bytes
    }
    pub(super) fn put(folder: &Path, version: &str, slot: &str, data: &[u8]) {
        let dir = folder.join(version);
        fs::create_dir_all(&dir).unwrap();
        fs::write(
            dir.join("manifest"),
            manifest(&[slot, "Тест", "Save Game Header", "Save Game Data"]),
        )
        .unwrap();
        fs::write(dir.join("0"), b"header").unwrap();
        fs::write(dir.join("1"), data).unwrap();
    }
    #[test]
    fn slot_and_manifest_names() {
        assert_eq!(slot_name("SARC0015~aabbccddeeff0000"), Some("SARC0015"));
        for s in [
            "SARC0016",
            "Settings",
            "SARC0015~bad",
            "SARC0000.old",
            "SARC0000~0011223344556677.gone",
        ] {
            assert_eq!(slot_name(s), None);
        }
        let bytes = manifest(&["SARC0000", "Story", "Save Game Data", "Save Game Header"]);
        assert_eq!(data_blob(&bytes, "SARC0000"), Some(0));
        assert_eq!(data_blob(&bytes, "SARC0001"), None);
        assert_eq!(data_blob(&bytes[..bytes.len() - 1], "SARC0000"), None);
        assert_eq!(
            data_blob(
                &manifest(&["SARC0000", "Story", "Save Game Data", "Save Game Data"]),
                "SARC0000"
            ),
            None
        );
        assert_eq!(data_blob(&[255; 4], "SARC0000"), None);
    }
    #[test]
    fn committed_versions_and_bound_files_only() {
        let tmp = std::env::temp_dir();
        let root = tmp.join(format!(
            "vm-slot-test-{:016x}",
            RandomState::new().hash_one(std::process::id())
        ));
        fs::create_dir(&root).unwrap();
        let account = root.join("1234567890123456/00112233-4455-6677-8899-aabbccddeeff");
        let manual = account.join("SARC0000~0102030405060708");
        let auto = account.join("SARC0015~0102030405060708");
        let doc = b"\xef\xbb\xbf \n{\"CodeSaveBlocks\":[]}";
        put(&manual, "v9", "SARC0000", b"JSAV");
        put(&manual, "v10", "SARC0000", doc);
        put(&manual, "v11.new", "SARC0000", b"JSAV");
        put(&manual, "v12.gone", "SARC0000", b"JSAV");
        fs::create_dir(manual.join("v13")).unwrap();
        put(&auto, "v25", "SARC0015", b"ASAV");
        put(&root.join("extra/SARC0000"), "v1", "SARC0000", doc);
        put(&account.join("SARC0002"), "v1", "SARC0001", doc);
        let origin = roots::Root::new(root.clone());
        let sources = scan(&origin, None);
        assert_eq!(sources.len(), 2);
        let s = &sources[0];
        assert!(s.info.label.contains("v10"));
        assert_eq!(s.info.format, "json");
        assert_eq!(read_checked(s, &s.info.stamp).unwrap(), doc);
        assert!(read_checked(s, "old stamp").is_err());
        assert_eq!(sources[1].info.format, "asav");
        assert!(read_checked(&sources[1], &sources[1].info.stamp).is_err());
        assert!(scan(&origin, Some("../other.json")).is_empty());
        put(&manual, "v14", "SARC0000", b"JSAV");
        let updated = scan(&origin, Some(&s.info.id));
        assert_eq!(updated.len(), 1);
        assert_eq!(updated[0].info.format, "jsav");
        assert_ne!(updated[0].info.stamp, s.info.stamp);
        fs::write(&s.path, b"{}").unwrap();
        assert!(read_checked(s, &s.info.stamp).is_err());
        let mut f = File::open(&sources[1].path).unwrap();
        assert_eq!(head(&mut f, 1024).unwrap().0, b"ASAV");
        assert!(permitted(&root.join("story.JSON")));
        assert!(!permitted(&root.join("../foo.json")));
        assert!(!permitted(&root.join("other.txt")));
        assert_eq!(root.parent(), Some(tmp.as_path()));
        assert!(root
            .file_name()
            .unwrap()
            .to_string_lossy()
            .starts_with("vm-slot-test-"));
        fs::remove_dir_all(root).unwrap();
    }
}
