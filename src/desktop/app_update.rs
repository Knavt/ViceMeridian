//! The webview can request a build number, never a URL, file path or command.
//! Keep the verified image in memory until the UI has flushed the profile.
use super::catalog_db::{public_download, release_download, RELEASE_MANIFEST};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::{
    env, fs,
    io::{Read, Write},
    os::windows::fs::OpenOptionsExt,
    path::Path,
    process::{self, Command},
    sync::Mutex,
};
use windows_sys::Win32::{
    Foundation::{CloseHandle, WAIT_TIMEOUT},
    Storage::FileSystem::{FILE_SHARE_DELETE, FILE_SHARE_READ},
    System::Threading::{OpenProcess, WaitForSingleObject, PROCESS_SYNCHRONIZE},
};

const EXE: &str = "ViceMeridian.exe";
const CURRENT: &[u8] = include_bytes!("../../updates/app.json");
const MAX_EXE: usize = 64 * 1024 * 1024;
type UpdateResult<T> = Result<T, &'static str>;

#[derive(Deserialize)]
struct Release {
    schema: u32,
    kind: String,
    release: String,
    version: u32,
}

fn stable(s: &str) -> UpdateResult<[u16; 3]> {
    let mut parts = s.split('.');
    let mut result = [0; 3];
    for n in &mut result {
        let part = parts.next().ok_or("verify")?;
        if part.len() > 4 || !part.bytes().all(|c| c.is_ascii_digit()) {
            return Err("verify");
        }
        *n = part.parse().map_err(|_| "verify")?;
    }
    if parts.next().is_some() {
        return Err("verify");
    }
    Ok(result)
}

fn candidate(installed: &[u8], manifest: &[u8], requested: u32) -> UpdateResult<Release> {
    let local: Release = serde_json::from_slice(installed).map_err(|_| "verify")?;
    let next: Release = serde_json::from_slice(manifest).map_err(|_| "verify")?;
    if next.schema != 1 || next.kind != "app" {
        return Err("verify");
    }
    if next.version != requested
        || next.version <= local.version
        || stable(&next.release)? <= stable(&local.release)?
    {
        return Err("stale");
    }
    Ok(next)
}

fn checksum<'a>(sums: &'a str, file: &str) -> UpdateResult<&'a str> {
    let mut matches = sums
        .lines()
        .filter_map(|line| line.split_once("  "))
        .filter_map(|(hash, name)| (name == file).then_some(hash));
    let hash = matches.next().ok_or("verify")?;
    if matches.next().is_some() || hash.len() != 64 || !hash.bytes().all(|c| c.is_ascii_hexdigit())
    {
        return Err("verify");
    }
    Ok(hash)
}

fn sha256(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

fn verify(bytes: &[u8], expected: &str) -> UpdateResult<()> {
    if sha256(bytes).eq_ignore_ascii_case(expected) {
        Ok(())
    } else {
        Err("verify")
    }
}

struct Image {
    version: u32,
    bytes: Vec<u8>,
    hash: String,
}
static READY: Mutex<Option<Image>> = Mutex::new(None);

fn download(installed: &[u8], requested: u32) -> UpdateResult<Image> {
    // Check latest again, then pin both assets to the exact stable tag shown.
    let raw = public_download(RELEASE_MANIFEST, 8192)?;
    let next = candidate(installed, &raw, requested)?;
    let sums = release_download(&next.release, "SHA256SUMS.txt", 8192)?;
    let sums = std::str::from_utf8(&sums).map_err(|_| "verify")?;
    verify(&raw, checksum(sums, "app.json")?)?;
    let hash = checksum(sums, EXE)?.to_owned();
    let bytes = release_download(&next.release, EXE, MAX_EXE)?;
    verify(&bytes, &hash)?;
    if !bytes.starts_with(b"MZ") {
        return Err("verify");
    }
    Ok(Image {
        version: requested,
        bytes,
        hash,
    })
}

#[tauri::command]
pub async fn prepare_app_update(version: u32) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut ready = READY.try_lock().map_err(|_| "busy")?;
        *ready = None;
        *ready = Some(download(CURRENT, version)?);
        Ok::<_, &'static str>(())
    })
    .await
    .map_err(|_| "worker")?
    .map_err(str::to_string)
}

// On Windows a running image can be renamed on the same volume. Keep it as
// the backup, and restore the original name if replacement or launch fails.
fn replace(
    exe: &Path,
    image: Image,
    launch: impl FnOnce(&Path) -> std::io::Result<()>,
) -> UpdateResult<()> {
    if !exe
        .file_name()
        .and_then(|n| n.to_str())
        .is_some_and(|n| n.eq_ignore_ascii_case(EXE))
    {
        return Err("write");
    }
    let backup = if exe.with_file_name("vm-installed.flag").is_file() {
        exe.with_file_name("previous.exe")
    } else {
        exe.with_extension("previous.exe")
    };
    let nonce = getrandom::u64().map_err(|_| "write")?;
    let temp = exe.with_extension(format!("update-{nonce:016x}.tmp"));
    let mut file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&temp)
        .map_err(|_| "write")?;
    let result = (|| {
        file.write_all(&image.bytes)
            .and_then(|_| file.sync_all())
            .map_err(|_| "write")?;
        drop(file);
        // Deny writes while validating the file on disk and starting the process.
        let mut locked = fs::OpenOptions::new()
            .read(true)
            .share_mode(FILE_SHARE_READ | FILE_SHARE_DELETE)
            .open(&temp)
            .map_err(|_| "write")?;
        let mut written = image.bytes;
        written.clear();
        (&mut locked)
            .take(MAX_EXE as u64 + 1)
            .read_to_end(&mut written)
            .map_err(|_| "write")?;
        verify(&written, &image.hash)?;
        fs::rename(exe, &backup).map_err(|_| "write")?;
        if fs::rename(&temp, exe).and_then(|_| launch(exe)).is_err() {
            fs::rename(&backup, exe).map_err(|_| "write")?;
            return Err("launch");
        }
        Ok(())
    })();
    if result.is_err() {
        let _ = fs::remove_file(temp);
    }
    result
}

fn launch_next(exe: &Path) -> std::io::Result<()> {
    let mut next = Command::new(exe);
    next.arg("--after-update").arg(process::id().to_string());
    if super::wifi_requested() {
        next.arg("--wifi");
    }
    next.spawn().map(|_| ())
}

#[tauri::command]
pub async fn install_app_update(app: tauri::AppHandle, version: u32) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut ready = READY.try_lock().map_err(|_| "busy")?;
        let image = ready
            .take()
            .filter(|i| i.version == version)
            .ok_or("stale")?;
        let exe = env::current_exe().map_err(|_| "write")?;
        replace(&exe, image, launch_next)
    })
    .await
    .map_err(|_| "worker")??;
    app.exit(0);
    Ok(())
}

// Let the old WebView, Wi-Fi host and hotkeys shut down before touching the profile.
pub fn wait_for_previous_instance() {
    let mut args = env::args_os().skip(1);
    if args.next().as_deref() != Some(std::ffi::OsStr::new("--after-update")) {
        return;
    }
    let Some(pid) = args
        .next()
        .and_then(|arg| arg.to_str()?.parse::<u32>().ok())
    else {
        return;
    };
    unsafe {
        let parent = OpenProcess(PROCESS_SYNCHRONIZE, 0, pid);
        if !parent.is_null() {
            let result = WaitForSingleObject(parent, 30_000);
            CloseHandle(parent);
            if result == WAIT_TIMEOUT {
                process::exit(1);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const OLD: &[u8] = br#"{"kind":"app","schema":1,"release":"2.2.18","version":22023}"#;

    #[test]
    fn only_the_requested_newer_stable_release() {
        let local: Release = serde_json::from_slice(CURRENT).unwrap();
        assert!(candidate(OLD, CURRENT, local.version).is_ok());
        assert!(candidate(OLD, CURRENT, local.version + 1).is_err());
        assert!(candidate(CURRENT, CURRENT, local.version).is_err());
        assert!(candidate(CURRENT, OLD, 22023).is_err());
        for bad in [
            "3.0.0-beta.1",
            "3/../../a",
            "3.0.0/evil",
            "3.0.1.2",
            "3..1",
            "3.0.+1",
            "4.0.0?",
        ] {
            assert!(stable(bad).is_err());
        }
    }

    #[test]
    fn only_exact_unique_checksums() {
        let hash = sha256(b"example").to_uppercase();
        let row = format!("{hash}  {EXE}\r\n");
        verify(b"example", checksum(&row, EXE).unwrap()).unwrap();
        assert!(verify(b"truncated", &hash).is_err());
        assert!(checksum(&row.repeat(2), EXE).is_err());
        assert!(checksum(&row, "app.json").is_err());
        assert!(checksum(&row.replace(EXE, "ViceMeridian.exe.bak"), EXE).is_err());
        assert!(checksum("bad  ViceMeridian.exe", EXE).is_err());
    }

    fn image(bytes: Vec<u8>) -> Image {
        Image {
            version: 30000,
            hash: sha256(&bytes),
            bytes,
        }
    }

    fn scratch() -> std::path::PathBuf {
        let path = env::temp_dir().join(format!("ViceMeridian тест {}", getrandom::u64().unwrap()));
        fs::create_dir(&path).unwrap();
        path
    }

    #[test]
    fn fails_closed_and_restores_on_launch_error() {
        let dir = scratch();
        let exe = dir.join(EXE);
        fs::write(&exe, b"old").unwrap();
        let mut bad = image(vec![42]);
        bad.bytes.clear();
        assert_eq!(replace(&exe, bad, |_| panic!()), Err("verify"));
        assert_eq!(fs::read(&exe).unwrap(), b"old");
        assert_eq!(
            replace(&exe, image(vec![42]), |_| Err(
                std::io::ErrorKind::PermissionDenied.into()
            )),
            Err("launch")
        );
        assert_eq!(fs::read(&exe).unwrap(), b"old");
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 1);
        fs::write(dir.join("vm-installed.flag"), []).unwrap();
        replace(&exe, image(vec![42]), |_| Ok(())).unwrap();
        assert_eq!(fs::read(dir.join("previous.exe")).unwrap(), b"old");
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn replace_running_windows_exe() {
        let current = env::current_exe().unwrap();
        if current.file_name().unwrap() == EXE {
            assert_eq!(
                current.parent().unwrap(),
                Path::new(&env::var_os("VM_TEST_UPDATER_DIR").unwrap())
            );
            let mut bytes = fs::read(&current).unwrap();
            bytes.push(0);
            replace(&current, image(bytes), |exe| {
                let output = Command::new(exe).arg("--list").output()?;
                assert!(output.status.success());
                Ok(())
            })
            .unwrap();
            return;
        }
        let dir = scratch();
        let exe = dir.join(EXE);
        let size = fs::copy(&current, &exe).unwrap();
        fs::write(dir.join("portable.flag"), []).unwrap();
        fs::write(dir.join("ViceMeridian.previous.exe"), b"older").unwrap();
        let result = Command::new(&exe)
            .env("VM_TEST_UPDATER_DIR", &dir)
            .args([
                "--exact",
                "app_update::tests::replace_running_windows_exe",
                "--nocapture",
            ])
            .status()
            .unwrap();
        assert!(result.success());
        assert_eq!(fs::metadata(&exe).unwrap().len(), size + 1);
        assert_eq!(
            fs::read(dir.join("ViceMeridian.previous.exe")).unwrap(),
            fs::read(current).unwrap()
        );
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    #[ignore = "Network check of the real release, never writes or executes it"]
    fn verify_published_image() {
        let remote: Release =
            serde_json::from_slice(&public_download(RELEASE_MANIFEST, 8192).unwrap()).unwrap();
        let image = download(OLD, remote.version).unwrap();
        println!(
            "Verified {} ({} bytes) {}",
            remote.release,
            image.bytes.len(),
            image.hash
        );
    }
}
