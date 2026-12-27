// Read public metadata without requiring an installed or authenticated GitHub CLI.
// Retain the existing CLI fallback for private builds.
use std::os::windows::process::CommandExt;
use std::{
    fs,
    io::{Read, Write},
    path::PathBuf,
    time::{Duration, Instant},
};
const MAX: u64 = 512 * 1024;
fn file() -> PathBuf {
    super::resolve_app_data_dir().join("markers-v1.json")
}

#[tauri::command]
pub fn marker_state() -> Option<String> {
    let path = file();
    if !path.exists() {
        return None;
    }
    Some(
        fs::File::open(path)
            .and_then(|f| {
                let mut text = String::new();
                f.take(2 * MAX + 1024).read_to_string(&mut text)?;
                Ok(text)
            })
            .unwrap_or_else(|_| String::from("invalid")),
    )
}

#[tauri::command]
pub fn save_marker_state(json: String) -> Result<(), String> {
    let path = file();
    if json.len() as u64 > 2 * MAX + 512 {
        return Err("size".into());
    }
    let parsed: serde_json::Value = serde_json::from_str(&json).map_err(|_| "json")?;
    if !parsed["active"].is_object() || !parsed["previous"].is_object() {
        return Err("format".into());
    }
    let tmp = path.with_extension(format!("{}.tmp", std::process::id()));
    let mut f = fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&tmp)
        .map_err(|_| "busy")?;
    let result = f.write_all(json.as_bytes()).and_then(|_| f.sync_all());
    drop(f);
    if result.and_then(|_| fs::rename(&tmp, path)).is_err() {
        let _ = fs::remove_file(tmp);
        return Err("write".into());
    }
    Ok(())
}

#[tauri::command]
pub async fn fetch_markers() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(|| download("catalog-v2", MAX))
        .await
        .map_err(|_| "worker")?
}
fn component_path(kind: &str) -> Result<&'static str, String> {
    match kind {
        "app" => Ok(super::catalog_db::RELEASE_MANIFEST),
        "translations" => Ok("/Knavt/ViceMeridian/main/updates/translations.json"),
        "photos" => Ok("/Knavt/ViceMeridian/main/updates/photos.json"),
        _ => Err("component".into()),
    }
}

#[tauri::command]
pub async fn fetch_component(kind: String) -> Result<String, String> {
    let path = component_path(&kind)?;
    tauri::async_runtime::spawn_blocking(move || {
        let limit = if kind == "app" { 8192 } else { 5 * 1024 * 1024 };
        match super::catalog_db::public_download(path, limit) {
            Ok(bytes) => String::from_utf8(bytes).map_err(|_| "encoding".into()),
            Err("network") => download(&kind, limit as u64),
            Err(err) => Err(err.into()),
        }
    })
    .await
    .map_err(|_| "worker")?
}

#[test]
fn stable_updates_only_read_known_public_files() {
    assert_eq!(
        component_path("app").unwrap(),
        "/Knavt/ViceMeridian/releases/latest/download/app.json"
    );
    for kind in ["photos", "translations"] {
        assert_eq!(
            component_path(kind).unwrap(),
            format!("/Knavt/ViceMeridian/main/updates/{kind}.json")
        );
    }
    for invalid in ["", "../app", "App", "app.json", "photos?ref=other", "beta"] {
        assert!(component_path(invalid).is_err());
    }
}

fn download(id: &str, limit: u64) -> Result<String, String> {
    use std::process::{Command, Stdio};
    let exe =
        PathBuf::from(std::env::var_os("ProgramFiles").ok_or("cli")?).join(r"GitHub CLI\gh.exe");
    const REPO: &str = "Knavt/ViceMeridian";
    let mut command = Command::new(exe);
    if id == "app" {
        // Read the manifest of the last published release, never a pending build.
        command.args([
            "release",
            "download",
            "--repo",
            REPO,
            "--pattern",
            "app.json",
            "--output",
            "-",
        ]);
    } else {
        command.args([
            "api",
            "--hostname",
            "github.com",
            "-H",
            "Accept: application/vnd.github.raw+json",
            &format!("repos/{REPO}/contents/updates/{id}.json?ref=main"),
        ]);
    }
    let mut child = command
        .env("GH_PROMPT_DISABLED", "1")
        .env("GH_NO_UPDATE_NOTIFIER", "1")
        .creation_flags(0x08000000)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "cli")?;
    let output = child.stdout.take().ok_or("pipe")?;
    let reader = std::thread::spawn(move || {
        let mut s = String::new();
        output.take(limit + 1).read_to_string(&mut s).map(|_| s)
    });
    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(status)) if status.success() => break,
            Ok(Some(_)) => return Err("github".into()),
            Ok(None) if start.elapsed() < Duration::from_secs(16) => {
                std::thread::sleep(Duration::from_millis(50))
            }
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("timeout".into());
            }
        }
    }
    let text = reader.join().map_err(|_| "pipe")?.map_err(|_| "read")?;
    if text.len() as u64 > limit {
        return Err("size".into());
    }
    Ok(text)
}
