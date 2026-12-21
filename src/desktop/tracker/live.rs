//! Read-only collection telemetry adapted from GTAVIMap Native 0.6.10. See LICENSE.
#![allow(dead_code)]
const WORLD_LEFT: f64 = -15872.;
const WORLD_TOP: f64 = 13312.;
const WORLD_SIZE: f64 = 24576.;
fn game_to_uv(x: f64, y: f64) -> (f64, f64) {
    ((x - WORLD_LEFT) / WORLD_SIZE, (WORLD_TOP - y) / WORLD_SIZE)
}
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::ptr;
use std::time::{Duration, Instant, SystemTime};
use windows_sys::Win32::Foundation::{
    CloseHandle, GetLastError, ERROR_ACCESS_DENIED, FILETIME, HANDLE, INVALID_HANDLE_VALUE,
    STILL_ACTIVE,
};
use windows_sys::Win32::System::Diagnostics::Debug::ReadProcessMemory;
use windows_sys::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
};
use windows_sys::Win32::System::Memory::{
    VirtualQueryEx, MEMORY_BASIC_INFORMATION, MEM_COMMIT, PAGE_EXECUTE_READ,
    PAGE_EXECUTE_READWRITE, PAGE_EXECUTE_WRITECOPY, PAGE_GUARD, PAGE_NOACCESS, PAGE_READONLY,
    PAGE_READWRITE, PAGE_WRITECOPY,
};
use windows_sys::Win32::System::Threading::{
    GetExitCodeProcess, GetProcessTimes, OpenProcess, QueryFullProcessImageNameW,
    PROCESS_QUERY_INFORMATION, PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_VM_READ,
};

/// Supported runner executables (VODKA and upstream LarpCity).
const TARGET_EXES: &[&str] = &["vodka.exe", "larp.exe"];
/// GTA VI Xbox Series build 1.0.2.1 BLAKE3 prefix & PE header fingerprints.
const BUILD_1_0_2_1_PREFIX: &str = "b99f876b74d4a77f";
const BUILD_1_0_2_1_COFF_TIMESTAMP: u32 = 0x6AF7_83D4;
const BUILD_1_0_2_1_PE_IMAGE_SIZE: u32 = 184_995_840; // 0x0B06_D000
const LOCAL_PLAYER_RVA: usize = 0x0ab5_6e38;
/// CCollectableManager* singleton RVA for build 1.0.2.1 (from COLLECTABLE::_COLLECTABLE_GET_NUM_FOUND).
const COLLECTABLE_MGR_RVA: usize = 0x09dc_62b8;
/// Final rendered camera frame in `.data` for build 1.0.2.1 (`0x14A02CF40`).
/// `CAMERA::GET_FINAL_RENDERED_CAM_ROT` (impl `0x03CE1A50` -> `0x0520BD90`)
/// reads this basis; its first row is `[cos yaw, sin yaw, 0]` in RAGE radians.
const FINAL_RENDERED_CAM_BASIS_RVA: usize = 0x0A02_CF40;
const ENTITY_TYPE_PED: u8 = 3;
const SAVE_TITLE_SUBDIR: &str = r"saves\0009000000000001\00000000-0000-0000-0000-00007952987a";

#[derive(Debug, Clone, PartialEq)]
pub struct LivePlayer {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    /// Unit forward vector in game-world XY plane (fwd_x = East, fwd_y = North).
    pub fwd_x: f64,
    pub fwd_y: f64,
    pub u: f64,
    pub v: f64,
}

/// Cheap read-only sample for the present loop: player world position and the
/// direct camera forward vector when the rendered camera matrix is readable.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct MotionSample {
    pub x: f64,
    pub y: f64,
    pub cam_fwd: Option<(f64, f64)>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct SaveInfo {
    pub mission: String,
    pub slot: String,
    pub chapter_hint: Option<u8>,
    pub completion_pct: f32,
    pub path: PathBuf,
    pub modified: SystemTime,
}

#[derive(Debug, Clone, PartialEq)]
pub struct LiveRoute {
    pub waypoint: (f64, f64),
    pub length_m: f64,
    pub points_uv: Vec<(f64, f64)>,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct LivePickup {
    pub hash: u32,
    pub meta_30: u32,
    pub meta_38: u32,
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct LiveWishlistCar {
    pub model: String,
    pub name: String,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub dist_m: i32,
    pub dir: String,
}

#[derive(Debug, Default, Clone, PartialEq)]
pub struct LiveWishlistState {
    pub unlocked: bool,
    pub completed: bool,
    pub delivered_models: HashSet<String>,
    pub cars: Vec<LiveWishlistCar>,
}

pub struct LiveTracker {
    proc_handle: HANDLE,
    pid: u32,
    exe_name: String,
    /// Optional exact runner process name override (for GTA VI forks).
    watch_exe: Option<String>,
    game_base: usize,
    title_id: String,
    larp_root: Option<PathBuf>,
    last_proc_scan: Option<Instant>,
    last_save_scan: Option<Instant>,
    last_collectible_scan: Option<Instant>,
    mod_file: Option<PathBuf>,
    mod_file_mtime: Option<SystemTime>,
    /// Lower bound for mod writes from the current game session (game process
    /// start time, or attach time if the process timestamp is unavailable).
    pub session_started_at: Option<SystemTime>,
    /// Unit camera forward (East, North), read from the rendered camera matrix
    /// every poll when available; falls back to the mod's `cam_yaw`.
    pub cam_fwd: Option<(f64, f64)>,
    /// True once `cam_fwd` came from the 60 Hz game-memory camera matrix.
    pub cam_fwd_direct: bool,
    /// Waypoint the mod last reported: outer `None` = no report yet (old mod
    /// or mod absent), `Some(None)` = game has no destination,
    /// `Some(Some((x, y)))` = active destination in game-world metres.
    pub mod_waypoint: Option<Option<(f64, f64)>>,
    /// Ids the `gtavimap_sync.luau` VISE mod reports as done (robberies, stunts, gang ops, owned unique weapons).
    pub mod_done: HashSet<u32>,
    pub mod_done_dirty: bool,
    /// Randy's Wish List live status and currently loaded cars reported by `gtavimap_sync.luau`.
    pub mod_wishlist: Option<LiveWishlistState>,
    route_file: PathBuf,
    route_file_mtime: Option<SystemTime>,
    last_route_scan: Option<Instant>,
    route_cfg_file: PathBuf,
    waypoint_cmd_file: PathBuf,
    /// Active fastest road route exported by `gtavimap_route.asi` for the live game session.
    pub route: Option<LiveRoute>,
    vtable_kind: HashMap<u64, u8>,
    pub snapshot_read: bool,
    pub snapshot_baseline: bool,
    collectibles_seeded: bool,
    pub player: Option<LivePlayer>,
    pub save: Option<SaveInfo>,
    pub live_found_counts: HashMap<u32, u32>,
    pub pending_pickups: Vec<LivePickup>,
    pub live_found_dirty: bool,
    pub game_running: bool,
    pub access_denied: bool,
}

impl Drop for LiveTracker {
    fn drop(&mut self) {
        self.detach();
    }
}

impl LiveTracker {
    pub fn with_watch_exe(watch_exe: Option<String>) -> Self {
        let mut tracker = Self::new();
        tracker.set_watch_exe(watch_exe);
        tracker
    }

    /// Override the runner process name to watch (None keeps vodka.exe / larp.exe).
    pub fn set_watch_exe(&mut self, watch_exe: Option<String>) {
        self.watch_exe = normalize_watch_exe(watch_exe.as_deref());
    }

    pub fn new() -> Self {
        let default_root = None;
        Self {
            proc_handle: ptr::null_mut(),
            pid: 0,
            exe_name: String::new(),
            watch_exe: None,
            game_base: 0,
            title_id: "7952987A".into(),
            larp_root: default_root,
            // None = due immediately on startup without subtracting from boot-time Instant.
            last_proc_scan: None,
            last_save_scan: None,
            last_collectible_scan: None,
            vtable_kind: HashMap::new(),
            snapshot_read: false,
            snapshot_baseline: false,
            collectibles_seeded: false,
            player: None,
            save: None,
            live_found_counts: HashMap::new(),
            pending_pickups: Vec::new(),
            live_found_dirty: false,
            game_running: false,
            mod_file: None,
            mod_file_mtime: None,
            session_started_at: None,
            cam_fwd: None,
            cam_fwd_direct: false,
            mod_waypoint: None,
            mod_done: HashSet::new(),
            mod_done_dirty: false,
            mod_wishlist: None,
            route_file: std::env::temp_dir().join("gtavimap_route_path.txt"),
            route_file_mtime: None,
            last_route_scan: None,
            route_cfg_file: std::env::temp_dir().join("gtavimap_route_cfg.txt"),
            waypoint_cmd_file: std::env::temp_dir().join("gtavimap_waypoint_cmd.txt"),
            route: None,
            access_denied: false,
        }
    }

    fn detach(&mut self) {
        if !self.proc_handle.is_null() && self.proc_handle != INVALID_HANDLE_VALUE {
            unsafe {
                CloseHandle(self.proc_handle);
            }
        }
        self.proc_handle = ptr::null_mut();
        self.pid = 0;
        self.exe_name.clear();
        self.game_base = 0;
        self.vtable_kind.clear();
        self.collectibles_seeded = false;
        self.player = None;
        self.live_found_counts.clear();
        self.pending_pickups.clear();
        self.live_found_dirty = false;
        self.game_running = false;
        self.access_denied = false;
        self.session_started_at = None;
        self.cam_fwd = None;
        self.cam_fwd_direct = false;
        self.mod_waypoint = None;
        self.mod_done.clear();
        self.mod_wishlist = None;
        self.mod_file_mtime = None;
        self.route = None;
        self.route_file_mtime = None;
        self.last_route_scan = None;
    }

    /// Poll live player position (every call) and latest save header (every 3s).
    /// Returns `true` if any visible live/save state changed and the UI should repaint.
    pub fn poll(&mut self) -> bool {
        self.snapshot_read = false;
        self.snapshot_baseline = false;
        let mut changed = false;
        let now = Instant::now();

        // 1. Live larp.exe telemetry
        if self.proc_handle.is_null() {
            if self
                .last_proc_scan
                .map_or(true, |t| now.duration_since(t) >= Duration::from_secs(2))
            {
                self.last_proc_scan = Some(now);
                let prev_denied = self.access_denied;
                if self.try_attach() || self.access_denied != prev_denied {
                    changed = true;
                }
            }
        }

        if !self.proc_handle.is_null() {
            match self.read_live_player() {
                ReadStatus::Ok(p) => {
                    let moved = match &self.player {
                        Some(prev) => {
                            // Small thresholds: at 60 Hz a walking player moves ~3 cm per tick.
                            (prev.x - p.x).abs() > 0.01
                                || (prev.y - p.y).abs() > 0.01
                                || (prev.fwd_x - p.fwd_x).abs() > 0.002
                                || (prev.fwd_y - p.fwd_y).abs() > 0.002
                        }
                        None => true,
                    };
                    let (px, py) = (p.x, p.y);
                    if moved {
                        self.player = Some(p);
                        changed = true;
                    }
                    if self.last_collectible_scan.map_or(true, |t| {
                        now.duration_since(t) >= Duration::from_millis(1500)
                    }) {
                        self.last_collectible_scan = Some(now);
                        if let Some(snapshot) = self.read_live_collectibles() {
                            self.snapshot_read = true;
                            self.snapshot_baseline = !self.collectibles_seeded;
                            let new_metas: Vec<(u32, u64)> = snapshot
                                .iter()
                                .filter(|(&k, &(c, _))| {
                                    c > self.live_found_counts.get(&k).copied().unwrap_or(0)
                                })
                                .map(|(&k, &(_, meta_ptr))| (k, meta_ptr))
                                .collect();
                            let counts: HashMap<u32, u32> =
                                snapshot.into_iter().map(|(k, (c, _))| (k, c)).collect();
                            let pickups = apply_collectible_snapshot(
                                &mut self.collectibles_seeded,
                                &mut self.live_found_counts,
                                &mut self.live_found_dirty,
                                counts,
                            );
                            for key in pickups {
                                let meta_ptr = new_metas
                                    .iter()
                                    .find(|&&(k, _)| k == key)
                                    .map(|&(_, mp)| mp)
                                    .unwrap_or(0);
                                let (meta_30, meta_38) = self.read_meta_cats(meta_ptr);
                                self.pending_pickups.push(LivePickup {
                                    hash: key,
                                    meta_30,
                                    meta_38,
                                    x: px,
                                    y: py,
                                });
                            }
                        }
                    }
                }
                ReadStatus::NotInPlay => {
                    // Loading screen or save reload: re-seed baseline on return so loading a save
                    // never triggers mass false 30 m proximity pickups at spawn.
                    self.collectibles_seeded = false;
                    if self.player.take().is_some() {
                        changed = true;
                    }
                }
                ReadStatus::ProcessGone => {
                    self.detach();
                    changed = true;
                }
            }
        }
        changed
    }
    fn try_attach(&mut self) -> bool {
        let Some((pid, exe_name)) = find_game_process(self.watch_exe.as_deref()) else {
            self.access_denied = false;
            return false;
        };
        let handle = unsafe {
            let h = OpenProcess(PROCESS_VM_READ | PROCESS_QUERY_INFORMATION, 0, pid);
            if h.is_null() || h == INVALID_HANDLE_VALUE {
                OpenProcess(PROCESS_VM_READ | PROCESS_QUERY_LIMITED_INFORMATION, 0, pid)
            } else {
                h
            }
        };
        if handle.is_null() || handle == INVALID_HANDLE_VALUE {
            self.access_denied = unsafe { GetLastError() } == ERROR_ACCESS_DENIED;
            return false;
        }
        self.access_denied = false;
        let exe_path = query_process_path(handle);
        let root = exe_path
            .as_deref()
            .and_then(resolve_root_from_exe)
            .or_else(|| self.larp_root.clone());

        // 1. Try LarpCity's logs/play.log first, but verify the logged base against live memory
        //    so a stale log from an earlier run never pins a dead address.
        let from_log = root.as_deref().and_then(|r| {
            let log_path = r.join("logs").join("play.log");
            let log_txt = read_prefix_utf8(&log_path, 8192).ok()?;
            let parsed = parse_play_log(&log_txt)?;
            verify_game_base(handle, parsed.mapped_base).then_some(parsed)
        });

        // 2. Fallback (required for VODKA and stale/missing logs):
        //    scan the target process's virtual memory for the mapped GTA VI 1.0.2.1 PE image.
        let (mapped_base, title_id) = if let Some(parsed) = from_log {
            (parsed.mapped_base, parsed.title_id)
        } else if let Some(base) = find_game_base_in_memory(handle) {
            (base, "7952987A".to_string())
        } else {
            unsafe { CloseHandle(handle) };
            return false;
        };

        self.proc_handle = handle;
        self.pid = pid;
        self.exe_name = exe_name;
        self.game_base = mapped_base;
        self.title_id = title_id;
        if let Some(r) = root {
            self.larp_root = Some(r);
        }
        self.game_running = true;
        self.session_started_at = Some(process_start_time(handle).unwrap_or_else(SystemTime::now));
        true
    }

    fn read_mem(&self, addr: usize, buf: &mut [u8]) -> bool {
        let mut read_n: usize = 0;
        let ok = unsafe {
            ReadProcessMemory(
                self.proc_handle,
                addr as *const _,
                buf.as_mut_ptr().cast(),
                buf.len(),
                &mut read_n,
            )
        };
        ok != 0 && read_n == buf.len()
    }

    fn read_u64(&self, addr: usize) -> Option<u64> {
        let mut b = [0u8; 8];
        self.read_mem(addr, &mut b).then(|| u64::from_le_bytes(b))
    }

    fn read_live_player(&self) -> ReadStatus {
        let Some(addr) = self.game_base.checked_add(LOCAL_PLAYER_RVA) else {
            return ReadStatus::ProcessGone;
        };
        let Some(player_ptr) = self.read_u64(addr) else {
            // Confirm whether the process actually exited or game_base wasn't mapped yet.
            return if process_is_alive(self.proc_handle) {
                ReadStatus::NotInPlay
            } else {
                ReadStatus::ProcessGone
            };
        };
        if !ptr_ok(player_ptr) {
            return ReadStatus::NotInPlay;
        }
        let mut head = [0u8; 0x100];
        if !self.read_mem(player_ptr as usize, &mut head) {
            return ReadStatus::NotInPlay;
        }
        if head[0x30] != ENTITY_TYPE_PED {
            return ReadStatus::NotInPlay;
        }

        // Confirmed live on GTA VI build 1.0.2.1: CPed Mat34V sits directly at +0x40..+0x80
        // (and the next ped in the pool starts at +0x100, so never scan past 0x100).
        if let Some(p) = parse_mat34v(&head[0x40..0x80]) {
            return ReadStatus::Ok(p);
        }

        ReadStatus::NotInPlay
    }

    /// Walk `CCollectableManager`'s live `atMap` hash table in `larp.exe` RAM (read-only).
    /// Returns `hash -> (found_count, metadata_ptr)` for every collectible currently marked found.
    fn read_live_collectibles(&mut self) -> Option<HashMap<u32, (u32, u64)>> {
        let mgr_addr = self.game_base.checked_add(COLLECTABLE_MGR_RVA)?;
        let mgr_ptr = self.read_u64(mgr_addr)?;
        if !ptr_ok(mgr_ptr) {
            return None;
        }
        let mut mgr_hdr = [0u8; 0x58];
        if !self.read_mem(mgr_ptr as usize, &mut mgr_hdr) {
            return None;
        }
        let buckets_ptr = u64::from_le_bytes(mgr_hdr[0x48..0x50].try_into().ok()?);
        let bucket_count = u32::from_le_bytes(mgr_hdr[0x50..0x54].try_into().ok()?) as usize;
        if !ptr_ok(buckets_ptr) || bucket_count == 0 || bucket_count > 65536 {
            return None;
        }
        let mut btable = vec![0u8; bucket_count * 8];
        if !self.read_mem(buckets_ptr as usize, &mut btable) {
            return None;
        }

        let mut found = HashMap::new();
        let mut node_buf = [0u8; 24];
        let mut obj_buf = [0u8; 0x30];
        let mut total_nodes = 0u32;
        for chunk in btable.chunks_exact(8) {
            let mut node = u64::from_le_bytes(chunk.try_into().unwrap());
            let mut guard = 0u32;
            while ptr_ok(node) && guard < 64 {
                total_nodes += 1;
                if total_nodes > 8192 {
                    return None;
                }
                if !self.read_mem(node as usize, &mut node_buf) {
                    // Partial snapshot: the caller must keep its old baseline,
                    // or missing entries look like un-collect then re-collect.
                    return None;
                }
                let key = u32::from_le_bytes(node_buf[0..4].try_into().unwrap());
                let val = u64::from_le_bytes(node_buf[8..16].try_into().unwrap());
                let next = u64::from_le_bytes(node_buf[16..24].try_into().unwrap());
                if ptr_ok(val) {
                    if !self.read_mem(val as usize, &mut obj_buf) {
                        return None;
                    }
                    let vt = u64::from_le_bytes(obj_buf[0..8].try_into().unwrap());
                    let kind = self.classify_collectable_vtable(vt)?;
                    let cnt = collectable_found_count(kind, &obj_buf);
                    if cnt > 0 {
                        let meta_ptr = u64::from_le_bytes(obj_buf[8..16].try_into().unwrap());
                        found.insert(key, (cnt, meta_ptr));
                    }
                } else if val != 0 {
                    return None;
                }
                node = next;
                guard += 1;
            }
            if node != 0 {
                // Chain too long or a garbage non-null pointer: snapshot would be partial.
                return None;
            }
        }
        if total_nodes == 0 { return None }
        Some(found)
    }

    fn read_meta_cats(&self, meta_ptr: u64) -> (u32, u32) {
        if !ptr_ok(meta_ptr) {
            return (0, 0);
        }
        let mut buf = [0u8; 12];
        if !self.read_mem((meta_ptr as usize).wrapping_add(0x30), &mut buf) {
            return (0, 0);
        }
        (
            u32::from_le_bytes(buf[0..4].try_into().unwrap()),
            u32::from_le_bytes(buf[8..12].try_into().unwrap()),
        )
    }

    fn classify_collectable_vtable(&mut self, vt: u64) -> Option<u8> {
        if let Some(&k) = self.vtable_kind.get(&vt) {
            return Some(k);
        }
        if !ptr_ok(vt) {
            return None;
        }
        let fn_ptr = self.read_u64((vt as usize).wrapping_add(0x20))?;
        if !ptr_ok(fn_ptr) {
            return None;
        }
        let mut stub = [0u8; 4];
        if !self.read_mem(fn_ptr as usize, &mut stub) {
            return None;
        }
        let kind = classify_get_num_found_stub(&stub);
        if self.vtable_kind.len() < 1024 {
            self.vtable_kind.insert(vt, kind);
        }
        Some(kind)
    }
}

/// Apply a live RAM collectible snapshot, returning only individual pickup keys
/// that incremented during normal play. Initial loads, empty snapshots, and large
/// bulk jumps (> 8 items in 1.5 s, e.g. save load) re-seed without proximity spam.
fn apply_collectible_snapshot(
    seeded: &mut bool,
    prev: &mut HashMap<u32, u32>,
    dirty: &mut bool,
    next: HashMap<u32, u32>,
) -> Vec<u32> {
    if !*seeded {
        *seeded = true;
        *prev = next;
        *dirty = true;
        return Vec::new();
    }
    let increased: Vec<u32> = next
        .iter()
        .filter(|(&k, &c)| c > prev.get(&k).copied().unwrap_or(0))
        .map(|(&k, _)| k)
        .collect();
    let changed = next != *prev;
    if changed {
        *prev = next;
        *dirty = true;
    }
    if increased.len() > 8 {
        Vec::new()
    } else {
        increased
    }
}
/// Inspect the first 4 bytes of `CCollectable::GetNumFound` (`vtable + 0x20`):
/// - `0F B6 41 20`: `movzx eax, byte ptr [rcx+0x20]; and eax, 1; ret` (Unique collectables)
/// - `8B 41 28 ..`: `mov eax, [rcx+0x28]; ret` (Infinite/counted collectables)
fn classify_get_num_found_stub(stub: &[u8; 4]) -> u8 {
    if stub == &[0x0F, 0xB6, 0x41, 0x20] {
        1
    } else if stub[0] == 0x8B && stub[1] == 0x41 && stub[2] == 0x28 {
        2
    } else {
        0
    }
}

fn collectable_found_count(kind: u8, obj: &[u8; 0x30]) -> u32 {
    match kind {
        1 => u32::from((obj[0x20] & 1) != 0),
        2 => u32::from_le_bytes(obj[0x28..0x2C].try_into().unwrap()),
        _ => 0,
    }
}

/// Match GTA VI `CCollectableMetadata` category hashes (`+0x38`, `+0x30`) to Open GTA 6 Map
/// category keys so live proximity matching never marks a neighboring wrong-category pin.
pub fn ram_category_matches(
    meta_38: u32,
    meta_30: u32,
    cat_key: &str,
    cat_collectible: bool,
) -> bool {
    match (meta_38, meta_30) {
        (0x4CB8_F167, _) | (_, 0xF00D_FD81) => cat_key == "magazine",
        (0x68DF_C7F8, 0x2F6D_591B) => cat_key == "doubloon",
        (0x68DF_C7F8, _) => matches!(cat_key, "card" | "package" | "loot"),
        (0x04AF_1D65, _) => cat_key == "flamingo",
        (0xFFD7_38EE, _) => cat_key == "watch",
        (_, 0x8C65_C9C9) => cat_key == "bookswap",
        (0xAA50_CECE, _) => matches!(cat_key, "waink" | "mural" | "streetart" | "magazine"),
        (_, 0xAEDA_7008) => cat_key == "hoop", // basketball hoops (verified live: 100 items)
        _ => cat_collectible,
    }
}

enum ReadStatus {
    Ok(LivePlayer),
    NotInPlay,
    ProcessGone,
}

#[inline]
fn ptr_ok(at: u64) -> bool {
    at >= 0x1_0000 && (at >> 47) == 0 && (at & 3) == 0
}

/// Windows FILETIME (100 ns ticks since 1601 UTC) to `SystemTime`.
fn filetime_to_system_time(ft: FILETIME) -> Option<SystemTime> {
    const WINDOWS_TO_UNIX_100NS: u64 = 116_444_736_000_000_000;
    let ticks = ((ft.dwHighDateTime as u64) << 32) | ft.dwLowDateTime as u64;
    let unix_ticks = ticks.checked_sub(WINDOWS_TO_UNIX_100NS)?;
    let nanos = unix_ticks.checked_mul(100)?;
    SystemTime::UNIX_EPOCH.checked_add(Duration::from_nanos(nanos))
}

fn process_start_time(handle: HANDLE) -> Option<SystemTime> {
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

fn read_f32_le(b: &[u8], off: usize) -> f32 {
    f32::from_le_bytes(b[off..off + 4].try_into().unwrap())
}

/// Validate a 64-byte RAGE 9 CPed Mat34V (`right, forward, up, sector-relative pos`).
/// `+0x30..+0x3B` hold `(local_x, local_y, world_z)`, and `+0x3C..+0x3F` pack two signed
/// `i16` 32m sector indices `(sector_x, sector_y)`:
/// `world_x = sector_x * 32.0 + local_x`, `world_y = sector_y * 32.0 + local_y`.
fn parse_mat34v(b: &[u8]) -> Option<LivePlayer> {
    if b.len() < 64 {
        return None;
    }
    let rx = read_f32_le(b, 0);
    let ry = read_f32_le(b, 4);
    let rz = read_f32_le(b, 8);
    let fx = read_f32_le(b, 16);
    let fy = read_f32_le(b, 20);
    let fz = read_f32_le(b, 24);
    let ux = read_f32_le(b, 32);
    let uy = read_f32_le(b, 36);
    let uz = read_f32_le(b, 40);
    let lx = read_f32_le(b, 48) as f64;
    let ly = read_f32_le(b, 52) as f64;
    let pz = read_f32_le(b, 56) as f64;
    let sector_x = i16::from_le_bytes([b[60], b[61]]) as f64;
    let sector_y = i16::from_le_bytes([b[62], b[63]]) as f64;
    let px = sector_x * 32.0 + lx;
    let py = sector_y * 32.0 + ly;

    let vals = [rx, ry, rz, fx, fy, fz, ux, uy, uz];
    if !vals.iter().all(|v| v.is_finite()) || !px.is_finite() || !py.is_finite() || !pz.is_finite()
    {
        return None;
    }
    // Check orthonormal 3x3 basis (unit columns, mutually orthogonal).
    let r_len2 = rx * rx + ry * ry + rz * rz;
    let f_len2 = fx * fx + fy * fy + fz * fz;
    let u_len2 = ux * ux + uy * uy + uz * uz;
    if !(0.85..=1.15).contains(&r_len2)
        || !(0.85..=1.15).contains(&f_len2)
        || !(0.85..=1.15).contains(&u_len2)
    {
        return None;
    }
    let dot_rf = (rx * fx + ry * fy + rz * fz).abs();
    let dot_fu = (fx * ux + fy * uy + fz * uz).abs();
    let dot_ru = (rx * ux + ry * uy + rz * uz).abs();
    if dot_rf > 0.08 || dot_fu > 0.08 || dot_ru > 0.08 {
        return None;
    }
    // World bounds check (Leonida) + exclude uninitialized (0,0,0) matrices.
    if px < WORLD_LEFT
        || px > WORLD_LEFT + WORLD_SIZE
        || py > WORLD_TOP
        || py < WORLD_TOP - WORLD_SIZE
    {
        return None;
    }
    if !(-500.0..=5000.0).contains(&pz) || (px == 0.0 && py == 0.0 && pz == 0.0) {
        return None;
    }

    let (u, v) = game_to_uv(px, py);
    let flen = (fx as f64).hypot(fy as f64);
    let (fwd_x, fwd_y) = if flen > 0.05 {
        (fx as f64 / flen, fy as f64 / flen)
    } else {
        (0.0, 1.0)
    };
    Some(LivePlayer {
        x: px,
        y: py,
        z: pz,
        fwd_x,
        fwd_y,
        u,
        v,
    })
}

#[derive(Debug, PartialEq)]
struct PlayLogInfo {
    mapped_base: usize,
    title_id: String,
}

fn parse_play_log(text: &str) -> Option<PlayLogInfo> {
    let mut build_ok = false;
    let mut mapped_base = None;
    let mut title_id = "7952987A".to_string();

    for line in text.lines() {
        let t = line.trim();
        if t.starts_with("build ") && t.to_ascii_lowercase().contains(BUILD_1_0_2_1_PREFIX) {
            build_ok = true;
        } else if let Some(rest) = t.strip_prefix("mapped at") {
            if let Some(hex_start) = rest.find("0x") {
                let hex = &rest[hex_start + 2..];
                let hex_end = hex
                    .find(|c: char| !c.is_ascii_hexdigit())
                    .unwrap_or(hex.len());
                if let Ok(addr) = usize::from_str_radix(&hex[..hex_end], 16) {
                    if addr >= 0x1_0000 {
                        mapped_base = Some(addr);
                    }
                }
            }
        } else if let Some(rest) = t.strip_prefix("title ") {
            if let Some(tok) = rest
                .trim()
                .split(|c: char| c == ',' || c.is_whitespace())
                .next()
            {
                if tok.len() == 8 && tok.chars().all(|c| c.is_ascii_hexdigit()) {
                    title_id = tok.to_string();
                }
            }
        }
    }

    if build_ok {
        mapped_base.map(|mapped_base| PlayLogInfo {
            mapped_base,
            title_id,
        })
    } else {
        None
    }
}

fn read_prefix_utf8(path: &Path, max_bytes: usize) -> Result<String, std::io::Error> {
    use std::io::Read;
    let mut f = fs::File::open(path)?;
    let mut buf = vec![0u8; max_bytes];
    let n = f.read(&mut buf)?;
    buf.truncate(n);
    Ok(String::from_utf8_lossy(&buf).into_owned())
}

fn process_is_alive(handle: HANDLE) -> bool {
    let mut code: u32 = 0;
    unsafe { GetExitCodeProcess(handle, &mut code) != 0 && code == STILL_ACTIVE as u32 }
}

fn verify_game_base(handle: HANDLE, base: usize) -> bool {
    if !ptr_ok(base as u64) {
        return false;
    }
    let Some(probe_addr) = base.checked_add(LOCAL_PLAYER_RVA) else {
        return false;
    };
    let mut header = [0u8; 0x1000];
    let mut read_n: usize = 0;
    let ok = unsafe {
        ReadProcessMemory(
            handle,
            base as *const _,
            header.as_mut_ptr().cast(),
            header.len(),
            &mut read_n,
        )
    };
    if ok == 0 || read_n < 0x200 || !is_gta_vi_1_0_2_1_pe_header(&header[..read_n]) {
        return false;
    }
    let mut probe = [0u8; 8];
    let mut probe_n: usize = 0;
    let rva_ok = unsafe {
        ReadProcessMemory(
            handle,
            probe_addr as *const _,
            probe.as_mut_ptr().cast(),
            probe.len(),
            &mut probe_n,
        )
    };
    rva_ok != 0 && probe_n == 8
}

fn normalize_watch_exe(input: Option<&str>) -> Option<String> {
    let text = input?.trim();
    if text.is_empty() {
        return None;
    }
    let base = Path::new(text).file_name()?.to_string_lossy();
    let base = base.trim();
    if base.is_empty() {
        return None;
    }
    if base.to_ascii_lowercase().ends_with(".exe") {
        Some(base.to_string())
    } else {
        Some(format!("{base}.exe"))
    }
}

fn matched_process_exe(name: &str, custom_exe: Option<&str>) -> Option<(usize, String)> {
    if let Some(custom) = custom_exe {
        return name
            .eq_ignore_ascii_case(custom)
            .then(|| (0, custom.to_string()));
    }
    TARGET_EXES
        .iter()
        .enumerate()
        .find(|(_, &exe)| name.eq_ignore_ascii_case(exe))
        .map(|(prio, &exe)| (prio, exe.to_string()))
}

fn find_game_process(custom_exe: Option<&str>) -> Option<(u32, String)> {
    unsafe {
        let snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if snap == INVALID_HANDLE_VALUE || snap.is_null() {
            return None;
        }
        let mut entry: PROCESSENTRY32W = std::mem::zeroed();
        entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;
        let mut best: Option<(usize, u32, String)> = None;
        if Process32FirstW(snap, &mut entry) != 0 {
            loop {
                let len = entry
                    .szExeFile
                    .iter()
                    .position(|&c| c == 0)
                    .unwrap_or(entry.szExeFile.len());
                let name = String::from_utf16_lossy(&entry.szExeFile[..len]);
                if let Some((prio, exe)) = matched_process_exe(&name, custom_exe) {
                    if best.as_ref().map_or(true, |(bp, _, _)| prio < *bp) {
                        let done = custom_exe.is_some() || prio == 0;
                        best = Some((prio, entry.th32ProcessID, exe));
                        if done {
                            break;
                        }
                    }
                }
                if Process32NextW(snap, &mut entry) == 0 {
                    break;
                }
            }
        }
        CloseHandle(snap);
        best.map(|(_, pid, exe)| (pid, exe))
    }
}

fn resolve_root_from_exe(exe_path: &Path) -> Option<PathBuf> {
    let exe_dir = exe_path.parent()?;
    // VODKA layout: vodka.exe sits directly beside data/
    if exe_dir.join("data").exists() || exe_dir.join("logs").exists() {
        return Some(exe_dir.to_path_buf());
    }
    // LarpCity layout: bin/larp.exe sits one level below data/ and logs/
    if let Some(parent) = exe_dir.parent() {
        if parent.join("data").exists() || parent.join("logs").exists() {
            return Some(parent.to_path_buf());
        }
    }
    None
}

fn is_gta_vi_1_0_2_1_pe_header(buf: &[u8]) -> bool {
    if buf.len() < 0x100 || &buf[0..2] != b"MZ" {
        return false;
    }
    let e_lfanew = u32::from_le_bytes(buf[0x3C..0x40].try_into().unwrap()) as usize;
    if e_lfanew < 0x40 || e_lfanew + 0x54 > buf.len() {
        return false;
    }
    if &buf[e_lfanew..e_lfanew + 4] != b"PE\0\0" {
        return false;
    }
    let machine = u16::from_le_bytes(buf[e_lfanew + 4..e_lfanew + 6].try_into().unwrap());
    let coff_ts = u32::from_le_bytes(buf[e_lfanew + 8..e_lfanew + 12].try_into().unwrap());
    let opt_magic = u16::from_le_bytes(buf[e_lfanew + 24..e_lfanew + 26].try_into().unwrap());
    let size_of_image =
        u32::from_le_bytes(buf[e_lfanew + 0x50..e_lfanew + 0x54].try_into().unwrap());
    machine == 0x8664
        && opt_magic == 0x020B
        && coff_ts == BUILD_1_0_2_1_COFF_TIMESTAMP
        && size_of_image == BUILD_1_0_2_1_PE_IMAGE_SIZE
}

/// Scan the target process's virtual memory for the mapped GTA VI 1.0.2.1 PE image.
/// Read-only (VirtualQueryEx + ReadProcessMemory) and independent of launcher log files.
fn find_game_base_in_memory(handle: HANDLE) -> Option<usize> {
    let mut addr: usize = 0x1_0000;
    let mut mbi: MEMORY_BASIC_INFORMATION = unsafe { std::mem::zeroed() };
    let mbi_size = std::mem::size_of::<MEMORY_BASIC_INFORMATION>();

    while addr < 0x0000_7FFF_FFFF_0000 {
        let queried = unsafe { VirtualQueryEx(handle, addr as *const _, &mut mbi, mbi_size) };
        if queried == 0 || mbi.RegionSize == 0 {
            break;
        }
        let base = mbi.BaseAddress as usize;
        let next = match base.checked_add(mbi.RegionSize) {
            Some(n) if n > addr => n,
            _ => break,
        };
        addr = next;

        if mbi.State != MEM_COMMIT || mbi.RegionSize < 0x1000 {
            continue;
        }
        if mbi.BaseAddress != mbi.AllocationBase {
            continue;
        }
        let prot = mbi.Protect;
        if (prot & (PAGE_GUARD | PAGE_NOACCESS)) != 0 {
            continue;
        }
        let base_prot = prot & 0xFF;
        let readable = matches!(
            base_prot,
            PAGE_READONLY
                | PAGE_READWRITE
                | PAGE_WRITECOPY
                | PAGE_EXECUTE_READ
                | PAGE_EXECUTE_READWRITE
                | PAGE_EXECUTE_WRITECOPY
        );
        if !readable {
            continue;
        }

        if verify_game_base(handle, base) {
            return Some(base);
        }
    }
    None
}

fn query_process_path(handle: HANDLE) -> Option<PathBuf> {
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
