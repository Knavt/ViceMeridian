//! Match the running game to its own VISE installation. The executable selected
//! for launching may just be a menu. Never launch a program found by discovery.
use crate::{load_config, AppConfig, LiveState, SharedApp};
use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    time::{Duration, SystemTime},
};
use windows_sys::Win32::{
    Foundation::{CloseHandle, FILETIME, HANDLE, INVALID_HANDLE_VALUE},
    System::{
        Diagnostics::ToolHelp::{
            CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
            TH32CS_SNAPPROCESS,
        },
        Threading::{
            GetProcessTimes, OpenProcess, QueryFullProcessImageNameW,
            PROCESS_QUERY_LIMITED_INFORMATION,
        },
    },
};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Runner {
    pub pid: u32,
    pub exe: PathBuf,
    pub dir: PathBuf,
    pub started: SystemTime,
}
impl Runner {
    pub fn name(&self) -> String {
        self.exe
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned()
    }
}

#[derive(Default, Clone)]
pub struct Source {
    pub dir: PathBuf,
    pub runner: Option<Runner>,
    pub revision: u64,
}
impl Source {
    pub fn initial(app: &Path) -> Self {
        let cfg = load_config(app);
        let runner = if crate::preview() {
            None
        } else {
            running(&cfg).into_iter().next()
        };
        let dir = runner
            .as_ref()
            .map(|r| r.dir.clone())
            .unwrap_or_else(|| preferred(&cfg));
        crate::open_save::set_active_install(&dir);
        Self {
            dir,
            runner,
            revision: 0,
        }
    }

    // Caller holds the source lock. GPS and action consumers take it first too.
    pub fn select(&mut self, shared: &SharedApp, dir: PathBuf, runner: Option<Runner>) -> bool {
        if self.dir == dir && self.runner == runner {
            return false;
        }
        self.dir = dir;
        self.runner = runner;
        self.revision = self.revision.wrapping_add(1);
        *shared.live_state.lock().unwrap() = LiveState::default();
        shared.actions.lock().unwrap().clear();
        crate::open_save::set_active_install(&self.dir);
        true
    }
}

fn same(a: &Path, b: &Path) -> bool {
    a == b
        || a.to_string_lossy()
            .eq_ignore_ascii_case(&b.to_string_lossy())
}

fn bridge(dir: &Path) -> bool {
    dir.is_absolute()
        && (dir.join("vise_core.dll").is_file()
            || (dir.join("vise.ini").is_file()
                && (dir.join("scripts/leonida_tracker.luau").is_file()
                    || dir.join("vise.log").is_file()
                    || crate::detect_vise_loader(dir))))
}

// Classic, bin/runner, Native and nested builds may share a parent VISE.
// Never infer an installation from a generic scripts or data directory.
pub fn near(dir: &Path) -> Option<PathBuf> {
    dir.ancestors()
        .take(3)
        .find(|p| p.parent().is_some() && bridge(p))
        .map(Path::to_owned)
}
pub fn for_exe(exe: &Path) -> Option<PathBuf> {
    let dir = exe.parent()?;
    near(dir).or_else(|| {
        ["bin", "runner", "native", "game"]
            .into_iter()
            .map(|n| dir.join(n))
            .find(|p| bridge(p))
    })
}

fn preferred(cfg: &AppConfig) -> PathBuf {
    let saved = Path::new(cfg.vise_dir.trim());
    if let Some(dir) = near(saved) {
        return dir;
    }
    if let Some(dir) = for_exe(Path::new(cfg.game_exe.trim())) {
        return dir;
    }
    if saved.is_absolute() && saved.is_dir() {
        return saved.to_owned();
    }
    // A bounded first-run fallback when the game is closed. Deeply nested
    // installs are picked up from the actual process as soon as it starts.
    let mut found = Vec::new();
    for disk in crate::open_save::roots::drives() {
        for base in ["", "Games", "Games/GTA", "Games/GTA VI"] {
            let Ok(entries) = fs::read_dir(disk.join(base)) else {
                continue;
            };
            for item in entries.flatten().take(256) {
                if item.file_type().is_ok_and(|t| t.is_dir()) && bridge(&item.path()) {
                    let updated = fs::metadata(item.path().join("vise.log"))
                        .and_then(|m| m.modified())
                        .ok();
                    found.push((updated, item.path()));
                }
            }
        }
    }
    found
        .into_iter()
        .max()
        .map(|(_, dir)| dir)
        .unwrap_or_default()
}

fn candidate(
    cfg: &AppConfig,
    exe: PathBuf,
    pid: u32,
    started: SystemTime,
    nearby: Option<PathBuf>,
) -> Option<Runner> {
    let name = exe.file_name()?.to_str()?.to_ascii_lowercase();
    let explicit = same(&exe, Path::new(cfg.game_exe.trim()));
    let legacy = matches!(name.as_str(), "vodka.exe" | "larp.exe" | "tequila.exe");
    let parent = exe.parent()?;
    let dir = match nearby {
        Some(d) => d,
        None if explicit => {
            near(Path::new(cfg.vise_dir.trim())).unwrap_or_else(|| parent.to_owned())
        }
        None if legacy => parent.to_owned(),
        None => return None,
    };
    // Front ends and maintenance tools may stay open throughout the session.
    if matches!(
        name.as_str(),
        "tequila-launcher.exe"
            | "uninstall.exe"
            | "updater.exe"
            | "crashpad_handler.exe"
            | "msedgewebview2.exe"
    ) {
        return None;
    }
    Some(Runner {
        pid,
        exe,
        dir,
        started,
    })
}

fn rank(cfg: &AppConfig, r: &Runner, now: SystemTime) -> (bool, bool, bool, bool, SystemTime) {
    // A launcher can stay open after its game exits. Its old log still
    // postdates that process, but a live VISE session must take priority.
    let age = |name: &str| {
        let t = fs::metadata(r.dir.join(name)).ok()?.modified().ok()?;
        (t >= r.started).then_some(())?;
        now.duration_since(t).ok()
    };
    let log_age = age("vise.log");
    let recent = log_age.is_some_and(|d| d <= Duration::from_secs(5))
        || age("scripts/.data/leonida_stats.json").is_some_and(|d| d <= Duration::from_secs(40));
    let selected = same(&r.dir, Path::new(cfg.vise_dir.trim()))
        || same(&r.exe, Path::new(cfg.game_exe.trim()));
    let menu = r.name().to_ascii_lowercase().ends_with("launcher.exe");
    (recent, log_age.is_some(), !menu, selected, r.started)
}

pub fn running(cfg: &AppConfig) -> Vec<Runner> {
    let mut result = Vec::new();
    let mut dirs = HashMap::<PathBuf, Option<PathBuf>>::new();
    let mut local = HashMap::new();
    let windows = std::env::var_os("SystemRoot").map(PathBuf::from);
    // Query path and creation time only. The existing game image check runs
    // separately and only for candidates, never for the whole process list.
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snap == INVALID_HANDLE_VALUE || snap.is_null() {
            return result;
        }
        let mut entry: PROCESSENTRY32W = std::mem::zeroed();
        entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
        let mut ok = Process32FirstW(snap, &mut entry);
        while ok != 0 {
            let pid = entry.th32ProcessID;
            ok = Process32NextW(snap, &mut entry);
            if pid == 0 || pid == std::process::id() {
                continue;
            }
            let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if handle.is_null() {
                continue;
            }
            let info = query_process_path(handle).zip(process_start_time(handle));
            CloseHandle(handle);
            let Some((exe, started)) = info else { continue };
            let Some(parent) = exe.parent() else { continue };
            if windows.as_ref().is_some_and(|w| exe.starts_with(w)) {
                continue;
            }
            let drive = exe.components().next().map(|c| c.as_os_str().to_owned());
            if !*local
                .entry(drive)
                .or_insert_with(|| crate::open_save::local(&exe))
            {
                continue;
            }
            let nearby = dirs
                .entry(parent.to_owned())
                .or_insert_with(|| near(parent))
                .clone();
            if let Some(runner) = candidate(cfg, exe, pid, started, nearby) {
                result.push(runner);
            }
        }
        CloseHandle(snap);
    }
    let now = SystemTime::now();
    result.sort_by_cached_key(|p| std::cmp::Reverse(rank(cfg, p, now)));
    result
}

/// Windows FILETIME (100 ns ticks since 1601 UTC) to `SystemTime`.
fn filetime_to_system_time(ft: FILETIME) -> Option<SystemTime> {
    const WINDOWS_TO_UNIX_100NS: u64 = 116_444_736_000_000_000;
    let ticks = ((ft.dwHighDateTime as u64) << 32) | ft.dwLowDateTime as u64;
    let unix_ticks = ticks.checked_sub(WINDOWS_TO_UNIX_100NS)?;
    let nanos = unix_ticks.checked_mul(100)?;
    SystemTime::UNIX_EPOCH.checked_add(Duration::from_nanos(nanos))
}

pub fn process_start_time(handle: HANDLE) -> Option<SystemTime> {
    let (mut creation, mut exit, mut kernel, mut user) = (
        FILETIME::default(),
        FILETIME::default(),
        FILETIME::default(),
        FILETIME::default(),
    );
    let ok = unsafe { GetProcessTimes(handle, &mut creation, &mut exit, &mut kernel, &mut user) };
    if ok == 0 {
        None
    } else {
        filetime_to_system_time(creation)
    }
}

pub fn query_process_path(handle: HANDLE) -> Option<PathBuf> {
    let mut buf = [0u16; 1024];
    let mut len = buf.len() as u32;
    let ok = unsafe { QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut len) };
    if ok != 0 && len > 0 {
        Some(PathBuf::from(String::from_utf16_lossy(
            &buf[..len as usize],
        )))
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::windows::process::CommandExt;
    use std::process::{Command, Stdio};
    use std::time::Instant;

    fn fixture(name: &str) -> PathBuf {
        let path =
            std::env::temp_dir().join(format!("vm-launcher-{}-{}", std::process::id(), name));
        fs::create_dir(&path).unwrap();
        path
    }
    #[test]
    fn selects_active_root_and_preserves_the_manual_setting() {
        let tmp = fixture("priority");
        let old = tmp.join("previous");
        let new = tmp.join("any name");
        for dir in [&old, &new] {
            fs::create_dir_all(dir.join("native")).unwrap();
            fs::write(dir.join("vise_core.dll"), []).unwrap();
        }
        let cfg = AppConfig {
            vise_dir: old.display().to_string(),
            game_exe: String::new(),
        };
        let start = SystemTime::now() - Duration::from_secs(5);
        fs::write(new.join("vise.log"), "LEONIDA_POS 10 20 30 0\n").unwrap();
        let make =
            |exe: PathBuf| candidate(&cfg, exe.clone(), 10, start, near(exe.parent().unwrap()));
        let a = make(old.join("vodka.exe")).unwrap();
        let b = make(new.join("native/tequila.exe")).unwrap();
        assert_eq!(b.dir, new);
        let now = SystemTime::now();
        assert!(rank(&cfg, &b, now) > rank(&cfg, &a, now));
        assert_eq!(
            for_exe(&new.join("native/tequila-native.exe")),
            Some(new.clone())
        );
        assert!(make(new.join("tequila-launcher.exe")).is_none());
        assert_eq!(preferred(&cfg), old);
        assert_eq!(make(new.join("launcher.exe")).unwrap().dir, new);
        fs::remove_dir_all(tmp).unwrap();
    }
    #[test]
    fn stale_selected_log_cannot_hide_an_active_vise_session() {
        let tmp = fixture("stale");
        let old = tmp.join("previous");
        let new = tmp.join("active");
        let now = SystemTime::now();
        let start = now - Duration::from_secs(300);
        let cfg = AppConfig {
            vise_dir: old.display().to_string(),
            game_exe: String::new(),
        };
        for dir in [&old, &new] {
            fs::create_dir_all(dir.join("scripts/.data")).unwrap();
            fs::File::create(dir.join("vise.log"))
                .unwrap()
                .set_modified(now - Duration::from_secs(120))
                .unwrap();
        }
        let make = |dir: &Path| {
            candidate(&cfg, dir.join("game.exe"), 10, start, Some(dir.into())).unwrap()
        };
        let a = make(&old);
        let b = make(&new);
        assert!(rank(&cfg, &a, now) > rank(&cfg, &b, now));
        let stats = fs::File::create(new.join("scripts/.data/leonida_stats.json")).unwrap();
        stats.set_modified(now - Duration::from_secs(6)).unwrap();
        assert!(rank(&cfg, &b, now) > rank(&cfg, &a, now));
        stats.set_modified(now - Duration::from_secs(41)).unwrap();
        assert!(rank(&cfg, &a, now) > rank(&cfg, &b, now));
        drop(stats);
        fs::File::create(new.join("vise.log"))
            .unwrap()
            .set_modified(now - Duration::from_secs(1))
            .unwrap();
        assert!(rank(&cfg, &b, now) > rank(&cfg, &a, now));
        fs::remove_dir_all(tmp).unwrap();
    }
    #[test]
    fn explicit_runner_requires_its_full_path_and_scripts_alone_do_not_match() {
        let tmp = fixture("paths");
        fs::create_dir_all(tmp.join("scripts")).unwrap();
        fs::create_dir_all(tmp.join("other")).unwrap();
        let exe = tmp.join("custom.exe");
        let cfg = AppConfig {
            vise_dir: String::new(),
            game_exe: exe.display().to_string(),
        };
        let start = SystemTime::now();
        assert!(near(&tmp).is_none());
        assert!(candidate(&cfg, tmp.join("other/custom.exe"), 2, start, None).is_none());
        assert_eq!(candidate(&cfg, exe, 3, start, None).unwrap().dir, tmp);
        fs::remove_dir_all(tmp).unwrap();
    }

    #[test]
    fn fixture_process() {
        if std::env::var_os("VM_LAUNCHER_CHILD").is_some() {
            let mut line = String::new();
            std::io::stdin().read_line(&mut line).unwrap();
        }
    }

    #[test]
    fn discovers_real_renamed_windows_process_then_notices_exit() {
        let tmp = fixture("windows");
        let dir = tmp.join("\u{0418}\u{0433}\u{0440}\u{0430} 01");
        let bin = dir.join("native");
        fs::create_dir_all(&bin).unwrap();
        fs::write(dir.join("vise_core.dll"), []).unwrap();
        let cfg = AppConfig {
            vise_dir: tmp.join("old").display().to_string(),
            game_exe: String::new(),
        };
        let exe = bin.join("custom-runtime.exe");
        fs::copy(std::env::current_exe().unwrap(), &exe).unwrap();
        let mut child = Command::new(&exe)
            .args(["--exact", "launcher::tests::fixture_process"])
            .env("VM_LAUNCHER_CHILD", "1")
            .creation_flags(0x08000000)
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .spawn()
            .unwrap();
        let pid = child.id();
        let tick = Instant::now();
        let detected = running(&cfg).into_iter().find(|r| r.pid == pid);
        println!("Windows process discovery took {:?}", tick.elapsed());
        drop(child.stdin.take());
        assert!(child.wait().unwrap().success());
        let found = detected.unwrap();
        assert!(same(&found.exe, &exe));
        assert!(same(&found.dir, &dir));
        assert!(!running(&cfg).iter().any(|r| r.pid == pid));
        fs::remove_dir_all(tmp).unwrap();
    }
}
