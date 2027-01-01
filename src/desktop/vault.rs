use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};
static IO: Mutex<()> = Mutex::new(());
static LAST: Mutex<u128> = Mutex::new(0);
fn now() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis()
}
fn root() -> PathBuf {
    super::resolve_app_data_dir()
}
pub fn replace(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let tmp = path.with_extension(format!("{}-{}.tmp", std::process::id(), now()));
    let mut f = fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&tmp)
        .map_err(|e| e.to_string())?;
    let res = f.write_all(bytes).and_then(|_| f.sync_all());
    drop(f);
    res.and_then(|_| fs::rename(&tmp, path)).map_err(|e| {
        let _ = fs::remove_file(tmp);
        e.to_string()
    })
}
fn list(dir: &Path) -> Vec<String> {
    let mut files = vec![];
    if let Ok(entries) = fs::read_dir(dir.join("backups")) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.ends_with("-profile.json")
                && name
                    .trim_end_matches("-profile.json")
                    .parse::<u128>()
                    .is_ok()
                && entry.file_type().is_ok_and(|f| f.is_file())
            {
                files.push(name)
            }
        }
    }
    files.sort_unstable_by(|a, b| b.cmp(a));
    files
}
fn validate(bytes: &[u8]) -> Result<(), String> {
    let obj: serde_json::Value = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
    if !obj.is_object() || !obj["found"].is_array() {
        return Err("Invalid profile".into());
    }
    Ok(())
}
fn backup(dir: &Path, force: bool) -> Result<(), String> {
    let mut last = LAST.lock().unwrap();
    let p = dir.join("progreso.json");
    if !p.is_file() || (!force && now().saturating_sub(*last) < 900000) {
        return Ok(());
    }
    let b = dir.join("backups");
    fs::create_dir_all(&b).map_err(|e| e.to_string())?;
    let bytes = fs::read(p).map_err(|e| e.to_string())?;
    // Some first-run launchers create an empty JSON object before the first save.
    let mut legacy: serde_json::Value =
        serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
    let bytes = if legacy.is_object() && legacy.get("found").is_none() {
        legacy["found"] = serde_json::json!([]);
        serde_json::to_vec(&legacy).map_err(|e| e.to_string())?
    } else {
        bytes
    };
    validate(&bytes)?;
    let stamp = now().max(*last + 1);
    replace(&b.join(format!("{}-profile.json", stamp)), &bytes)?;
    *last = stamp;
    for name in list(dir).into_iter().skip(16) {
        let _ = fs::remove_file(b.join(name));
    }
    Ok(())
}
pub fn save(dir: &Path, json: &str) -> Result<(), String> {
    let _guard = IO.lock().unwrap();
    validate(json.as_bytes())?;
    backup(dir, false)?;
    replace(&dir.join("progreso.json"), json.as_bytes())
}
#[tauri::command]
pub fn checkpoint() -> Result<(), String> {
    let _guard = IO.lock().unwrap();
    backup(&root(), true)
}
#[tauri::command]
pub fn checkpoints() -> Vec<String> {
    list(&root())
}
#[tauri::command]
pub fn restore_checkpoint(name: String) -> Result<(), String> {
    let _guard = IO.lock().unwrap();
    let dir = root();
    if !list(&dir).contains(&name) {
        return Err("Backup unavailable".into());
    }
    let bytes = fs::read(dir.join("backups").join(name)).map_err(|e| e.to_string())?;
    validate(&bytes)?;
    backup(&dir, true)?;
    replace(&dir.join("progreso.json"), &bytes)
}
fn component(kind: &str) -> Result<PathBuf, String> {
    match kind {
        "translations" | "photos" => Ok(root().join(format!("vm-{}.json", kind))),
        _ => Err("Unknown component".into()),
    }
}
#[tauri::command]
pub fn read_component(kind: String) -> Result<Option<String>, String> {
    let file = component(&kind)?;
    if !file.exists() {
        return Ok(None);
    }
    if file.metadata().map_err(|e| e.to_string())?.len() > 12582912 {
        return Err("Size".into());
    }
    fs::read_to_string(file)
        .map(Some)
        .map_err(|e| e.to_string())
}
#[tauri::command]
pub fn write_component(kind: String, json: String) -> Result<(), String> {
    let file = component(&kind)?;
    if json.len() > 12582912 {
        return Err("Size".into());
    }
    let data: serde_json::Value = serde_json::from_str(&json).map_err(|e| e.to_string())?;
    if data["active"]["kind"] != kind || data["previous"]["kind"] != kind {
        return Err("Invalid package".into());
    }
    let _guard = IO.lock().unwrap();
    replace(&file, json.as_bytes())
}
#[tauri::command]
pub async fn export_settings(json: String) -> Result<bool, String> {
    if json.len() > 1500000 {
        return Err("Size".into());
    }
    let data:serde_json::Value=serde_json::from_str(&json).map_err(|_|"Invalid JSON")?;
    let name=if data["type"]=="ViceMeridian.filters" {"ViceMeridian-filters.json"}
        else if data["kind"]=="location-checks" {"ViceMeridian-checks.json"}
        else {return Err("Unknown export".into())};
    let Some(file) = rfd::AsyncFileDialog::new()
        .set_file_name(name)
        .add_filter("JSON", &["json"])
        .save_file()
        .await
    else {
        return Ok(false);
    };
    if file.path().extension().and_then(|e| e.to_str()) != Some("json") {
        return Err("Use .json".into());
    }
    replace(file.path(), json.as_bytes())?;
    Ok(true)
}
pub const SCRIPTS: [(&str, &str); 3] = [
    (
        "leonida_tracker.luau",
        include_str!("../../mod/leonida_tracker.luau"),
    ),
    (
        "leonida_stats.luau",
        include_str!("../../mod/leonida_stats.luau"),
    ),
    (
        "vicemeridian_safes.luau",
        include_str!("../../mod/vicemeridian_safes.luau"),
    ),
];
pub fn current(scripts: &Path, index: usize) -> bool {
    let (name, expected) = SCRIPTS[index];
    fs::read_to_string(scripts.join(name))
        .is_ok_and(|s| s.replace("\r\n", "\n") == expected.replace("\r\n", "\n"))
}
pub fn install(dir: &Path) -> Result<(), String> {
    let _guard = IO.lock().unwrap();
    if !super::detect_vise_loader(dir) {
        return Err("VISE loader not found".into());
    }
    let scripts = dir.join("scripts");
    fs::create_dir_all(&scripts).map_err(|e| e.to_string())?;
    let backup = dir.join("ViceMeridian-backups").join(now().to_string());
    let mut changes = vec![];
    for (i, (name, contents)) in SCRIPTS.iter().enumerate() {
        if !current(&scripts, i) {
            changes.push((scripts.join(name), Some(*contents)))
        }
    }
    if !super::check_watch_enabled(dir) {
        changes.push((dir.join("vise.ini"), None))
    }
    if changes.is_empty() {
        return Ok(());
    }
    fs::create_dir_all(&backup).map_err(|e| e.to_string())?;
    for (p, _) in &changes {
        if p.exists() {
            fs::copy(p, backup.join(p.file_name().unwrap())).map_err(|e| e.to_string())?;
        }
    }
    for (i, (p, data)) in changes.iter().enumerate() {
        let result = if let Some(source) = data {
            replace(p, source.as_bytes())
        } else {
            super::ensure_watch_enabled(dir)
        };
        if let Err(e) = result {
            for (p, _) in &changes[..=i] {
                let old = backup.join(p.file_name().unwrap());
                if old.exists() {
                    let _ = fs::copy(old, p);
                } else {
                    let _ = fs::remove_file(p);
                }
            }
            return Err(format!("{} · {}", e, backup.display()));
        }
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn restore_and_update() {
        let dir = std::env::temp_dir().join(format!("vm-vault-{}", now()));
        fs::create_dir(&dir).unwrap();
        let first = r#"{"found":["one"],"notes":{"a":"stay"}}"#;
        fs::write(dir.join("progreso.json"), "{}").unwrap();
        save(&dir, first).unwrap();
        backup(&dir, true).unwrap();
        save(&dir, r#"{"found":[]}"#).unwrap();
        assert_eq!(
            fs::read_to_string(dir.join("backups").join(&list(&dir)[0])).unwrap(),
            first
        );
        assert!(save(&dir, "{}").is_err());
        assert!(install(&dir).is_err());
        fs::write(dir.join("vise_core.dll"), "fixture").unwrap();
        fs::create_dir(dir.join("scripts")).unwrap();
        fs::write(dir.join("scripts/leonida_stats.luau"), "old").unwrap();
        fs::write(
            dir.join("vise.ini"),
            "[vise]\ncustom = yes\nenable_luau_watch = false\n",
        )
        .unwrap();
        install(&dir).unwrap();
        assert!((0..SCRIPTS.len()).all(|i| current(&dir.join("scripts"), i)));
        assert!(fs::read_to_string(dir.join("vise.ini"))
            .unwrap()
            .contains("custom = yes"));
        let b = fs::read_dir(dir.join("ViceMeridian-backups"))
            .unwrap()
            .next()
            .unwrap()
            .unwrap()
            .path();
        assert_eq!(
            fs::read_to_string(b.join("leonida_stats.luau")).unwrap(),
            "old"
        );
        assert_eq!(dir.parent().unwrap(), std::env::temp_dir());
        fs::remove_dir_all(dir).unwrap();
    }
}
