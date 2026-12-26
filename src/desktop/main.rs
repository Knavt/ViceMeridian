#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod tracker;
use base64::Engine;
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom};
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU16, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{Emitter, Manager, State};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

mod vault;
const LEONIDA_PHONE_LUAU: &str = include_str!("../../mod/leonida_phone.luau");
const LEONIDA_PHONE_ICON: &[u8] = include_bytes!("../../mod/leonida_map/icon.png");
// Imágenes que la app dibuja en la pantalla del teléfono: íconos de categorías y tarjetas.
const LEONIDA_PHONE_PICS: &[(&str, &[u8])] = &[
    ("cats.png", include_bytes!("../../mod/leonida_map/cats.png")),
    ("ui.png", include_bytes!("../../mod/leonida_map/ui.png")),
];
// Los puntos van en módulos de scripts/lib/ (VISE limita cada .luau a 256 KB).
// La lista de partes la escribe generar_app_telefono.js (cambia con la cantidad de datos).
const LEONIDA_PHONE_DATA: &[(&str, &[u8])] = &[
    ("leonida_phone_data_1.luau", include_bytes!(concat!(env!("OUT_DIR"), "/leonida_phone_data_1.luau.br"))),
    ("leonida_phone_data_2.luau", include_bytes!(concat!(env!("OUT_DIR"), "/leonida_phone_data_2.luau.br"))),
    ("leonida_phone_data_3.luau", include_bytes!(concat!(env!("OUT_DIR"), "/leonida_phone_data_3.luau.br"))),
    ("leonida_phone_data_4.luau", include_bytes!(concat!(env!("OUT_DIR"), "/leonida_phone_data_4.luau.br"))),
];

fn phone_table(packed: &[u8]) -> std::io::Result<Vec<u8>> {
    let mut text = Vec::new();
    brotli_decompressor::Decompressor::new(packed, 8192).read_to_end(&mut text)?;
    Ok(text)
}

#[test]
fn phone_tables_round_trip() {
    for (name, packed) in LEONIDA_PHONE_DATA {
        let file = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../mod/lib").join(name);
        assert_eq!(phone_table(packed).unwrap(), fs::read(file).unwrap());
    }
}

fn phone_script_up_to_date(scripts_dir: &Path) -> bool {
    let main_ok = fs::read_to_string(scripts_dir.join("leonida_phone.luau"))
        .map(|c| c == LEONIDA_PHONE_LUAU)
        .unwrap_or(false);
    main_ok
        && LEONIDA_PHONE_DATA.iter().all(|(name, body)| {
            fs::read(scripts_dir.join("lib").join(name))
                .and_then(|current| phone_table(body).map(|expected| current == expected))
                .unwrap_or(false)
        })
        && scripts_dir.join("leonida_map").join("fuente.ttf").is_file()
        && LEONIDA_PHONE_PICS.iter().all(|(name, bytes)| {
            fs::read(scripts_dir.join("leonida_map").join(name))
                .map(|c| c == *bytes)
                .unwrap_or(false)
        })
}

fn install_phone_files(scripts_dir: &Path) -> Result<(), String> {
    let icon_dir = scripts_dir.join("leonida_map");
    fs::create_dir_all(&icon_dir).map_err(|e| format!("No se pudo crear leonida_map: {e}"))?;
    fs::write(icon_dir.join("icon.png"), LEONIDA_PHONE_ICON)
        .map_err(|e| format!("No se pudo instalar el ícono del teléfono: {e}"))?;
    for (name, bytes) in LEONIDA_PHONE_PICS {
        fs::write(icon_dir.join(name), bytes)
            .map_err(|e| format!("No se pudo instalar {name}: {e}"))?;
    }
    // Letra del panel: se copia la Segoe UI del propio Windows del usuario (no se distribuye).
    let fonts_dir = std::env::var("WINDIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from(r"C:\Windows"))
        .join("Fonts");
    for (src, dst) in [("segoeui.ttf", "fuente.ttf"), ("segoeuib.ttf", "fuente_bold.ttf")] {
        let from = fonts_dir.join(src);
        if from.is_file() {
            let _ = fs::copy(&from, icon_dir.join(dst));
        }
    }
    let lib_dir = scripts_dir.join("lib");
    fs::create_dir_all(&lib_dir).map_err(|e| format!("No se pudo crear scripts/lib: {e}"))?;
    for (name, body) in LEONIDA_PHONE_DATA {
        phone_table(body).and_then(|bytes| fs::write(lib_dir.join(name), bytes))
            .map_err(|e| format!("No se pudo instalar {name}: {e}"))?;
    }
    fs::write(scripts_dir.join("leonida_phone.luau"), LEONIDA_PHONE_LUAU)
        .map_err(|e| format!("No se pudo instalar leonida_phone.luau: {e}"))?;
    Ok(())
}

fn lua_quote(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 2);
    out.push('"');
    for c in s.chars() {
        match c {
            '\\' => out.push_str("\\\\"),
            '"' => out.push_str("\\\""),
            '\r' | '\n' => out.push(' '),
            c if (c as u32) < 0x20 => out.push(' '),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

// Escribe leonida_phone_sync.luau (VISE lo recarga solo) con los encontrados y el idioma.
fn write_phone_sync(app_data_dir: &Path, scripts_dir: &Path) {
    if preview() {return;}
    if !scripts_dir.join("leonida_phone.luau").is_file() {
        return;
    }
    let raw = fs::read_to_string(app_data_dir.join("progreso.json")).unwrap_or_default();
    let v: serde_json::Value = serde_json::from_str(&raw).unwrap_or(serde_json::Value::Null);
    let found: Vec<String> = v
        .get("found")
        .and_then(|f| f.as_array())
        .map(|a| {
            a.iter()
                .filter_map(|x| x.as_str())
                .filter(|x| !x.contains(','))
                .map(|x| x.to_string())
                .collect()
        })
        .unwrap_or_default();
    let lang = match v.get("lang").and_then(|l| l.as_str()) {
        Some("en") => "en",
        _ => "es",
    };
    let seq = now_ms();
    let content = format!(
        r#"-- Auto-generado por ViceMeridian: encontrados e idioma para la app del teléfono (leonida_phone.luau).
local SYNC = {{ seq = "{seq}", lang = "{lang}", found = {found} }}
local sent = false
vise.events.on("leonida:sync_request", function()
    sent = false
end)
vise.on_tick(function()
    if not sent then
        sent = true
        vise.events.emit("leonida:sync", SYNC)
    end
end)
"#,
        found = lua_quote(&found.join(","))
    );
    let p = scripts_dir.join("leonida_phone_sync.luau");
    let tmp = scripts_dir.join("leonida_phone_sync.luau.tmp");
    if fs::write(&tmp, &content).and_then(|_| fs::rename(&tmp, &p)).is_err() {
        let _ = fs::remove_file(&tmp);
        let _ = fs::write(&p, &content);
    }
}

fn parse_found_line(line: &str) -> Option<(String, bool)> {
    let idx = line.find("LEONIDA_FOUND ")?;
    let mut parts = line[idx + 14..].split_whitespace();
    let flag = parts.next()?;
    let id = parts.next()?;
    if id.is_empty() || id.len() > 120 {
        return None;
    }
    Some((id.to_string(), flag == "1"))
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PhoneFoundEvent {
    id: String,
    found: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct WaypointCoord {
    x: f64,
    y: f64,
    z: f64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LiveState {
    has_pos: bool,
    live: bool,
    x: f64,
    y: f64,
    z: f64,
    heading: f64,
    heading_rad: f64,
    speed_kmh: f64,
    teleported: bool,
    waypoint: Option<WaypointCoord>,
    wp_ack_seq: Option<String>,
    wp_ack_mode: Option<String>,
    game_hour: Option<i32>,
    game_min: Option<i32>,
    updated_at: u64,
    log_found: bool,
    log_path: String,
}

impl Default for LiveState {
    fn default() -> Self {
        Self {
            has_pos: false,
            live: false,
            x: 0.0,
            y: 0.0,
            z: 0.0,
            heading: 0.0,
            heading_rad: 0.0,
            speed_kmh: 0.0,
            teleported: false,
            waypoint: None,
            wp_ack_seq: None,
            wp_ack_mode: None,
            game_hour: None,
            game_min: None,
            updated_at: 0,
            log_found: false,
            log_path: String::new(),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppConfig {
    vise_dir: String,
    #[serde(default)]
    game_exe: String,
}

fn load_config(app_data_dir: &Path) -> AppConfig {
    fs::read_to_string(app_data_dir.join("config.json"))
        .ok()
        .and_then(|raw| serde_json::from_str::<AppConfig>(&raw).ok())
        .unwrap_or(AppConfig { vise_dir: String::new(), game_exe: String::new() })
}

fn save_config(app_data_dir: &Path, cfg: &AppConfig) {
    if let Ok(s) = serde_json::to_string_pretty(cfg) {
        let _ = fs::write(app_data_dir.join("config.json"), s);
    }
}

// Busca un texto (sin distinguir mayúsculas) dentro de un archivo chico, p. ej. un .dll cargador.
fn file_contains_ci(p: &Path, needle: &str) -> bool {
    match fs::metadata(p) {
        Ok(m) if m.is_file() && m.len() < 64 * 1024 * 1024 => {}
        _ => return false,
    }
    let Ok(bytes) = fs::read(p) else { return false };
    let n = needle.to_ascii_lowercase().into_bytes();
    if n.is_empty() || bytes.len() < n.len() {
        return false;
    }
    bytes.windows(n.len()).any(|w| w.iter().zip(&n).all(|(a, b)| a.to_ascii_lowercase() == *b))
}

// VISE: vise_core.dll, o su cargador xinput1_4.dll.
fn detect_vise_loader(dir: &Path) -> bool {
    dir.join("vise_core.dll").is_file() || file_contains_ci(&dir.join("xinput1_4.dll"), "vise")
}

// ScriptHook VI: su cargador va en hid.dll (o xinput1_4.dll si hid.dll está ocupado). Convive con VISE.
fn detect_scripthook(dir: &Path) -> bool {
    dir.join("ScriptHookVI.dll").is_file()
        || dir.join("shvi").is_dir()
        || ["hid.dll", "xinput1_4.dll", "version.dll"]
            .iter()
            .any(|f| file_contains_ci(&dir.join(f), "scripthook"))
}

// El .exe para jugar: el que eligió el usuario, o vodka.exe / larp.exe de la carpeta del juego.
fn resolve_game_exe(app_data_dir: &Path, dir: &Path) -> Option<PathBuf> {
    let cfg = load_config(app_data_dir);
    if !cfg.game_exe.trim().is_empty() {
        let p = PathBuf::from(cfg.game_exe.trim());
        if p.is_file() {
            return Some(p);
        }
    }
    for base in [Some(dir), dir.parent()] {
        let Some(b) = base else { continue };
        for name in ["vodka.exe", "larp.exe"] {
            let p = b.join(name);
            if p.is_file() {
                return Some(p);
            }
        }
    }
    None
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ModStatus {
    vise_dir: String,
    vise_found: bool,
    scripts_dir_exists: bool,
    mod_installed: bool,
    mod_up_to_date: bool,
    gps_current: bool,
    stats_current: bool,
    watch_enabled: bool,
    live: bool,
    data_dir: String,
    message: Option<String>,
    vise_loader: bool,
    scripthook: bool,
    game_exe: String,
    phone_installed: bool,
    phone_up_to_date: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct WaypointResult {
    ok: bool,
    seq: Option<String>,
    mode: Option<String>,
    live: bool,
    error: Option<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
struct FloatGeom {
    x: i32,
    y: i32,
    w: u32,
    h: u32,
}

#[derive(Clone, Debug)]
struct NormalGeom {
    x: i32,
    y: i32,
    w: u32,
    h: u32,
    maximized: bool,
}

#[derive(Default)]
struct FloatState {
    active: bool,
    saved_normal: Option<NormalGeom>,
    saved_float: Option<FloatGeom>,
}

struct SharedApp {
    live_state: Mutex<LiveState>,
    actions: Mutex<tracker::Actions>,
    vise_dir: Mutex<PathBuf>,
    watcher_reset: Mutex<bool>,
    data_dir: PathBuf,
    app_data_dir: PathBuf,
    host_running: Arc<AtomicBool>,
    host_stop: Mutex<Option<Arc<AtomicBool>>>,
    host_port: AtomicU16,
    host_auto_start: Mutex<bool>,
    float_state: Mutex<FloatState>,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn system_time_ms(t: SystemTime) -> u64 {
    t.duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn resolve_app_data_dir() -> PathBuf {
    if preview() || std::env::current_exe().unwrap().with_file_name("portable.flag").exists() { return std::env::current_exe().unwrap().parent().unwrap().join("profile"); }
    let base = std::env::var_os("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));
    let dir = base.join("ViceMeridian");
    let _ = fs::create_dir_all(&dir);
    dir
}

fn resolve_data_dir() -> PathBuf {
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
        .unwrap_or_else(|| PathBuf::from("."));

    let candidates = [
        exe_dir.join("data"),
        exe_dir.join("salida").join("mapa_3d_oficial"),
        exe_dir.join("..").join("..").join("..").join("data"),
        exe_dir
            .join("..")
            .join("..")
            .join("..")
            .join("..")
            .join("Extraer mapa 3D")
            .join("salida")
            .join("mapa_3d_oficial"),
        PathBuf::from(r"..\..\Extraer mapa 3D\salida\mapa_3d_oficial"),
    ];
    for c in &candidates {
        if c.join("manifest.json").is_file() {
            return c.canonicalize().unwrap_or_else(|_| c.clone());
        }
    }
    exe_dir.join("data")
}

fn detect_default_vise_dir(app_data_dir: &Path) -> PathBuf {
    let cfg_path = app_data_dir.join("config.json");
    if let Ok(raw) = fs::read_to_string(&cfg_path) {
        if let Ok(cfg) = serde_json::from_str::<AppConfig>(&raw) {
            if !cfg.vise_dir.trim().is_empty() {
                return PathBuf::from(cfg.vise_dir);
            }
        }
    }

    let candidates = [
        r"E:\Vodka",
        r"C:\Games\GTA\vodka-win64",
        r"D:\Games\GTA\vodka-win64",
        r"E:\Games\GTA\vodka-win64",
        r"C:\Games\GTA VI\vodka-win64",
    ];
    for c in candidates {
        let p = PathBuf::from(c);
        if p.is_dir() {
            return p;
        }
    }
    PathBuf::from(r"C:\Games\GTA\vodka-win64")
}

fn save_vise_dir(app_data_dir: &Path, dir: &Path) {
    let mut cfg = load_config(app_data_dir);
    cfg.vise_dir = dir.to_string_lossy().to_string();
    save_config(app_data_dir, &cfg);
}

fn is_vise_folder(dir: &Path) -> bool {
    dir.is_dir()
        && (dir.join("vise_core.dll").is_file()
            || dir.join("vise.ini").is_file()
            || dir.join("vodka.exe").is_file()
            || dir.join("scripts").is_dir())
}

fn check_watch_enabled(dir: &Path) -> bool {
    let ini_path = dir.join("vise.ini");
    if let Ok(txt) = fs::read_to_string(ini_path) {
        for line in txt.lines() {
            let trimmed = line.trim();
            if trimmed.starts_with('#') || trimmed.starts_with(';') {
                continue;
            }
            if let Some((k, v)) = trimmed.split_once('=') {
                if k.trim().eq_ignore_ascii_case("enable_luau_watch") {
                    return v.trim().eq_ignore_ascii_case("true") || v.trim() == "1";
                }
            }
        }
    }
    false
}

fn ensure_watch_enabled(dir: &Path) -> Result<(), String> {
    let ini_path = dir.join("vise.ini");
    if !ini_path.is_file() {
        let content = "[vise]\ntick_hz = 60\nlog_level = info\nenable_luau_watch = true\n";
        fs::write(&ini_path, content).map_err(|e| format!("No se pudo crear vise.ini: {e}"))?;
        return Ok(());
    }
    if check_watch_enabled(dir) {
        return Ok(());
    }
    let orig = fs::read_to_string(&ini_path).map_err(|e| format!("Error leyendo vise.ini: {e}"))?;
    let bak = dir.join("vise.ini.bak-leonida");
    if !bak.exists() {
        let _ = fs::write(&bak, &orig);
    }
    let mut found = false;
    let mut lines: Vec<String> = orig
        .lines()
        .map(|l| {
            let trimmed = l.trim();
            if !trimmed.starts_with('#') && !trimmed.starts_with(';') {
                if let Some((k, _)) = trimmed.split_once('=') {
                    if k.trim().eq_ignore_ascii_case("enable_luau_watch") {
                        found = true;
                        return "enable_luau_watch = true".to_string();
                    }
                }
            }
            l.to_string()
        })
        .collect();
    if !found {
        lines.push("enable_luau_watch = true".to_string());
    }
    let out = lines.join("\r\n") + "\r\n";
    fs::write(&ini_path, out).map_err(|e| format!("Error actualizando vise.ini: {e}"))?;
    Ok(())
}

fn compute_mod_status(shared: &SharedApp, message: Option<String>) -> ModStatus {
    let dir = shared.vise_dir.lock().unwrap().clone();
    let live = shared.live_state.lock().unwrap().live;
    let vise_found = is_vise_folder(&dir);
    let scripts_dir = dir.join("scripts");
    let tracker_path = scripts_dir.join("leonida_tracker.luau");
    let mod_installed = tracker_path.is_file();
    let gps_current = vault::current(&scripts_dir,0);
    let stats_current = vault::current(&scripts_dir,1);
    let mod_up_to_date = gps_current && stats_current;
    let phone_installed = scripts_dir.join("leonida_phone.luau").is_file();
    let phone_up_to_date = phone_installed && phone_script_up_to_date(&scripts_dir);
    let watch_enabled = check_watch_enabled(&dir);

    ModStatus {
        vise_dir: dir.to_string_lossy().to_string(),
        vise_found,
        scripts_dir_exists: scripts_dir.is_dir(),
        mod_installed,
        mod_up_to_date, gps_current, stats_current,
        watch_enabled,
        live,
        data_dir: shared.data_dir.to_string_lossy().to_string(),
        message,
        vise_loader: detect_vise_loader(&dir),
        scripthook: detect_scripthook(&dir),
        game_exe: resolve_game_exe(&shared.app_data_dir, &dir)
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_default(),
        phone_installed,
        phone_up_to_date,
    }
}

fn build_waypoint_luau(seq: &str, clear: bool, x: f64, y: f64, z: f64, label: &str) -> String {
    let safe_label: String = label
        .chars()
        .map(|c| match c {
            '\r' | '\n' | '"' | '\\' => ' ',
            _ => c,
        })
        .take(80)
        .collect();

    if clear {
        return format!(
            r#"-- Auto-generated by Mapa de Leonida (one-shot waypoint clear; hot-reloaded by VISE)
local CMD_SEQ = "{seq}"

vise.on_tick(function()
    if vise.storage.get("leonida_wp_seq") == CMD_SEQ then
        return
    end
    local waited = 0
    while not vise.native.available() and waited < 15000 do
        vise.wait(150)
        waited += 150
    end
    if not vise.native.available() then
        return
    end
    local off = pcall(vise.native.call, "MAP::SET_WAYPOINT_OFF", "->")
    local cleared = pcall(vise.native.call, "MAP::CLEAR_GPS_PLAYER_WAYPOINT", "->")
    vise.storage.set("leonida_wp_seq", CMD_SEQ)
    if off or cleared then
        vise.log("LEONIDA_WP_OK " .. CMD_SEQ .. " CLEAR")
    else
        vise.log("LEONIDA_WP_ERR " .. CMD_SEQ)
    end
end)
"#
        );
    }

    let fx = format!("{:.2}", x);
    let fy = format!("{:.2}", y);
    let fz = format!("{:.2}", if z.is_finite() { z } else { 10.0 });
    let comment = if safe_label.trim().is_empty() {
        format!("{fx}, {fy}")
    } else {
        safe_label
    };
    format!(
        r#"-- Auto-generated by Mapa de Leonida (one-shot waypoint set; hot-reloaded by VISE)
-- Target: {comment}
local CMD_SEQ = "{seq}"
local TARGET_X = {fx}
local TARGET_Y = {fy}
local TARGET_Z = {fz}

vise.on_tick(function()
    if vise.storage.get("leonida_wp_seq") == CMD_SEQ then
        return
    end
    local waited = 0
    while not vise.native.available() and waited < 15000 do
        vise.wait(150)
        waited += 150
    end
    if not vise.native.available() then
        return
    end
    -- CRITICAL GTA VI 1.0.2.1 ABI: unpacked f32,f32,f32,i32 (never packed v3)
    local ok = pcall(
        vise.native.call,
        "HUD::_SET_NEW_WAYPOINT_AT_COORD",
        "f32,f32,f32,i32->",
        TARGET_X,
        TARGET_Y,
        TARGET_Z,
        0
    )
    vise.storage.set("leonida_wp_seq", CMD_SEQ)
    if ok then
        vise.log(string.format("LEONIDA_WP_OK %s SET %.2f %.2f %.2f", CMD_SEQ, TARGET_X, TARGET_Y, TARGET_Z))
    else
        vise.log("LEONIDA_WP_ERR " .. CMD_SEQ)
    end
end)
"#
    )
}

fn round2(v: f64) -> f64 {
    (v * 100.0).round() / 100.0
}
fn round1(v: f64) -> f64 {
    (v * 10.0).round() / 10.0
}

fn parse_pos_line(line: &str) -> Option<(f64, f64, f64, f64)> {
    let idx = line.find("LEONIDA_POS ")?;
    let mut parts = line[idx + 12..].split_whitespace();
    let x: f64 = parts.next()?.parse().ok()?;
    let y: f64 = parts.next()?.parse().ok()?;
    let z: f64 = parts.next()?.parse().ok()?;
    let h: f64 = parts.next().and_then(|s| s.parse().ok()).unwrap_or(0.0);
    if !x.is_finite() || !y.is_finite() || !z.is_finite() || (x == 0.0 && y == 0.0) {
        return None;
    }
    Some((x, y, z, if h.is_finite() { h } else { 0.0 }))
}

fn parse_wp_line(line: &str) -> Option<Option<WaypointCoord>> {
    let idx = line.find("LEONIDA_WP ")?;
    let rest = line[idx + 11..].trim();
    if rest == "OFF" {
        return Some(None);
    }
    let mut parts = rest.split_whitespace();
    let x: f64 = parts.next()?.parse().ok()?;
    let y: f64 = parts.next()?.parse().ok()?;
    let z: f64 = parts.next().and_then(|s| s.parse().ok()).unwrap_or(0.0);
    if !x.is_finite() || !y.is_finite() {
        return None;
    }
    Some(Some(WaypointCoord {
        x: round2(x),
        y: round2(y),
        z: if z.is_finite() { round2(z) } else { 0.0 },
    }))
}

fn parse_wp_ack_line(line: &str) -> Option<(String, String)> {
    if let Some((_, rest)) = line.split_once("LEONIDA_WP_ERR ") {
        return Some((rest.split_whitespace().next()?.to_string(), "ERR".to_string()));
    }
    let mut parts = line.split_once("LEONIDA_WP_OK ")?.1.split_whitespace();
    let seq = parts.next()?.to_string();
    let mode = parts.next()?.to_string();
    Some((seq, mode))
}

#[cfg(test)]
mod drive_tests {
    use super::*;
    #[test]
    fn gps_and_waypoints() {
        assert_eq!(parse_pos_line("[VISE] LEONIDA_POS 11 -16 0 1"), Some((11., -16., 0., 1.)));
        assert!(parse_pos_line("LEONIDA_POS NaN 12 4 2").is_none());
        assert_eq!(parse_wp_line("LEONIDA_WP -5 72 0").unwrap().unwrap().y, 72.);
        assert!(parse_wp_line("LEONIDA_WP OFF").unwrap().is_none());
        assert_eq!(parse_wp_ack_line("[vise] LEONIDA_WP_OK 18 SET 9 2 0"), Some(("18".into(), "SET".into())));
        assert_eq!(parse_wp_ack_line("LEONIDA_WP_ERR 19"), Some(("19".into(), "ERR".into())));
        assert_eq!(parse_wp_ack_line("LEONIDA_WP_OK 20 CLEAR"), Some(("20".into(), "CLEAR".into())));
        assert!(build_waypoint_luau("21", false, 9., 2., 0., "gps").contains("local TARGET_Z = 0.00"));
    }
    #[test]
    fn restart_during_pause() {
        let mut log = String::from("LEONIDA_WP 11 20 3\nLEONIDA_TIME 02 10\nleonida_tracker: bidirectional sync active\n");
        assert!(gps_backlog(log.as_bytes(), false).is_empty());
        log.push_str("LEONIDA_WP OFF\nLEONIDA_TIME 18 23\nVM_ACTION RANDY tempesta\n");
        log.push_str(&"LEONIDA_POS 1 2 3 0\n".repeat(5000));
        log.push_str("LEONIDA_POS 11 -16 0 1\nLEONIDA_TIME 21 1");
        let lines = gps_backlog(log.as_bytes(), false);
        assert_eq!(lines, ["LEONIDA_POS 11 -16 0 1", "LEONIDA_TIME 18 23", "LEONIDA_WP OFF"]);
        assert!(gps_backlog(b"LEONIDA_TIME 01 00\n", true).is_empty());
    }
}

fn parse_time_line(line: &str) -> Option<(i32, i32)> {
    let idx = line.find("LEONIDA_TIME ")?;
    let mut parts = line[idx + 13..].split_whitespace();
    let h: i32 = parts.next()?.parse().ok()?;
    let m: i32 = parts.next()?.parse().ok()?;
    if (0..=23).contains(&h) && (0..=59).contains(&m) {
        Some((h, m))
    } else {
        None
    }
}

// The clock and waypoint may not change for thousands of position reports.
// Recover the latest complete sample of each kind, never actions or old acks.
fn gps_backlog(bytes: &[u8], partial_first: bool) -> Vec<String> {
    let mut lines = bytes.split(|&c| c == b'\n');
    lines.next_back();
    if partial_first { lines.next(); }
    let mut samples = [false; 3];
    let mut found = Vec::new();
    for raw in lines.rev() {
        if raw.len() > 1024 { continue; }
        let Ok(line) = std::str::from_utf8(raw) else { continue };
        if line.contains("leonida_tracker: bidirectional sync active") { break; }
        let index = if !samples[0] && parse_pos_line(line).is_some() { 0 }
            else if !samples[1] && parse_time_line(line).is_some() { 1 }
            else if !samples[2] && parse_wp_line(line).is_some() { 2 }
            else { continue };
        samples[index] = true;
        found.push(line.to_owned());
        if found.len() == 3 { break; }
    }
    found
}

fn start_vise_watcher(app_handle: tauri::AppHandle, shared: Arc<SharedApp>) {
    std::thread::spawn(move || {
        let mut log_offset: Option<u64> = None;
        let mut partial_line = String::new();
        let mut speed_kmh: f64 = 0.0;
        let mut last_move: Option<(f64, f64, u64)> = None;

        loop {
            std::thread::sleep(Duration::from_millis(60));

            {
                let mut rst = shared.watcher_reset.lock().unwrap();
                if *rst {
                    *rst = false;
                    shared.actions.lock().unwrap().clear();
                    *shared.live_state.lock().unwrap() = LiveState::default();
                    let _ = app_handle.emit("leonida-live", LiveState::default());
                    log_offset = None;
                    partial_line.clear();
                    speed_kmh = 0.0;
                    last_move = None;
                }
            }

            let vise_log = shared.vise_dir.lock().unwrap().join("vise.log");
            let now = now_ms();
            // VISE can keep logging unrelated messages while GPS is paused.
            {
                let mut st = shared.live_state.lock().unwrap();
                if st.live && now.saturating_sub(st.updated_at) > 2500 {
                    st.live = false;
                    st.speed_kmh = 0.0;
                    speed_kmh = 0.0;
                    let snap = st.clone();
                    drop(st);
                    let _ = app_handle.emit("leonida-live", snap);
                }
            }

            let meta = match fs::metadata(&vise_log) {
                Ok(m) if m.is_file() => m,
                _ => {
                    let mut st = shared.live_state.lock().unwrap();
                    if st.log_found || st.live {
                        st.log_found = false;
                        st.live = false;
                        st.log_path = vise_log.to_string_lossy().to_string();
                        let snap = st.clone();
                        drop(st);
                        let _ = app_handle.emit("leonida-live", snap);
                    }
                    log_offset = None;
                    continue;
                }
            };

            let file_len = meta.len();
            let mtime_ms = meta.modified().map(system_time_ms).unwrap_or(now);

            let is_backlog = log_offset.is_none();
            let (lines_opt, is_fresh) = match log_offset {
                None => {
                    let start = file_len.saturating_sub(16 * 1024 * 1024);
                    let to_read = (file_len - start) as usize;
                    if to_read == 0 {
                        log_offset = Some(0);
                        (None, false)
                    } else if let Ok(mut f) = File::open(&vise_log) {
                        if f.seek(SeekFrom::Start(start)).is_ok() {
                            let mut buf = vec![0u8; to_read];
                            if f.read_exact(&mut buf).is_ok() {
                                log_offset = Some(file_len);
                                let lines = gps_backlog(&buf, start != 0);
                                // Reading a previous sample must never authorize automatic GPS.
                                (Some(lines), false)
                            } else {
                                (None, false)
                            }
                        } else {
                            (None, false)
                        }
                    } else {
                        (None, false)
                    }
                }
                Some(mut off) => {
                    if file_len < off {
                        off = 0;
                        *shared.live_state.lock().unwrap() = LiveState::default();
                        let _ = app_handle.emit("leonida-live", LiveState::default());
                        shared.actions.lock().unwrap().clear();
                        partial_line.clear();
                        last_move = None;
                        speed_kmh = 0.0;
                    }
                    if file_len == off {
                        log_offset = Some(off);
                        continue;
                    }

                    let to_read = (file_len - off).min(262_144) as usize;
                    let read_from = off;
                    log_offset = Some(off + to_read as u64);

                    if let Ok(mut f) = File::open(&vise_log) {
                        if f.seek(SeekFrom::Start(read_from)).is_ok() {
                            let mut buf = vec![0u8; to_read];
                            if let Ok(n) = f.read(&mut buf) {
                                partial_line.push_str(&String::from_utf8_lossy(&buf[..n]));
                                if let Some(last_nl) = partial_line.rfind('\n') {
                                    let chunk = partial_line[..last_nl].to_string();
                                    partial_line = partial_line[last_nl + 1..].to_string();
                                    let lines: Vec<String> = chunk.lines().map(|s| s.to_string()).collect();
                                    (Some(lines), true)
                                } else {
                                    (None, true)
                                }
                            } else {
                                (None, true)
                            }
                        } else {
                            (None, true)
                        }
                    } else {
                        (None, true)
                    }
                }
            };

            if let Some(lines) = lines_opt {
                let mut latest_pos: Option<(f64, f64, f64, f64)> = None;
                let mut dirty = false;
                if !is_backlog {
                    for line in &lines {
                        if line.contains("VM_ACTION ") && now.saturating_sub(mtime_ms) < 3000 {
                            shared.actions.lock().unwrap().read(line);
                        }
                        if let Some((id, found)) = parse_found_line(line) {
                            let _ = app_handle.emit("leonida-phone-found", PhoneFoundEvent { id, found });
                        }
                    }
                }

                let mut st = shared.live_state.lock().unwrap();
                st.log_found = true;
                st.log_path = vise_log.to_string_lossy().to_string();

                for line in &lines {
                    if let Some(p) = parse_pos_line(line) {
                        latest_pos = Some(p);
                    }
                    if let Some(wp) = parse_wp_line(line) {
                        st.waypoint = wp;
                        dirty = true;
                    }
                    if let Some((seq, mode)) = parse_wp_ack_line(line) {
                        st.wp_ack_seq = Some(seq);
                        st.wp_ack_mode = Some(mode);
                        dirty = true;
                    }
                    if let Some((h, m)) = parse_time_line(line) {
                        st.game_hour = Some(h);
                        st.game_min = Some(m);
                        dirty = true;
                    }
                }

                if let Some((x, y, z, h)) = latest_pos {
                    let ts = if is_fresh { now } else { mtime_ms };
                    let mut teleported = false;
                    if is_fresh {
                        if let Some((lx, ly, lt)) = last_move {
                            let dt = ((ts.saturating_sub(lt)) as f64 / 1000.0).max(0.03);
                            let dist = ((x - lx).powi(2) + (y - ly).powi(2)).sqrt();
                            if dist > 150.0 {
                                speed_kmh = 0.0;
                                teleported = true;
                            } else if dt < 2.0 {
                                let inst = (dist / dt) * 3.6;
                                speed_kmh = speed_kmh * 0.6 + inst.min(500.0) * 0.4;
                                if speed_kmh < 0.8 {
                                    speed_kmh = 0.0;
                                }
                            } else {
                                speed_kmh = 0.0;
                            }
                        }
                        last_move = Some((x, y, ts));
                    } else {
                        speed_kmh = 0.0;
                    }

                    let deg = ((360.0 - h.to_degrees()) % 360.0 + 360.0) % 360.0;
                    st.has_pos = true;
                    st.live = is_fresh;
                    st.x = round2(x);
                    st.y = round2(y);
                    st.z = round2(z);
                    st.heading = round1(deg);
                    st.heading_rad = (h * 10000.0).round() / 10000.0;
                    st.speed_kmh = round1(speed_kmh);
                    st.teleported = teleported;
                    st.updated_at = ts;
                    dirty = true;
                }

                if dirty {
                    let snap = st.clone();
                    drop(st);
                    let _ = app_handle.emit("leonida-live", snap);
                }
            }
        }
    });
}

#[tauri::command]
fn get_live_state(state: State<'_, Arc<SharedApp>>) -> LiveState {
    state.live_state.lock().unwrap().clone()
}

#[tauri::command]
fn set_waypoint(
    state: State<'_, Arc<SharedApp>>,
    x: Option<f64>,
    y: Option<f64>,
    z: Option<f64>,
    name: Option<String>,
    clear: Option<bool>,
    live_only: Option<bool>,
) -> WaypointResult {
    if preview() {return WaypointResult {ok:false,seq:None,mode:None,live:false,error:Some("Preview".into())};}
    let is_clear = clear.unwrap_or(false);
    let (live, updated_at) = {
        let gps = state.live_state.lock().unwrap();
        (gps.live, gps.updated_at)
    };
    if live_only == Some(true) && (!live || now_ms().saturating_sub(updated_at) > 2500) {
        return WaypointResult { ok:false, seq:None, mode:None, live:false, error:Some("GPS offline".into()) };
    }
    let scripts_dir = state.vise_dir.lock().unwrap().join("scripts");
    if !scripts_dir.is_dir() {
        return WaypointResult {
            ok: false,
            seq: None,
            mode: None,
            live,
            error: Some(format!(
                "No se encontró la carpeta scripts de VISE ({}). Instalá o configurá el mod desde el botón MOD.",
                scripts_dir.display()
            )),
        };
    }

    let (fx, fy, fz) = if is_clear {
        (0.0, 0.0, 10.0)
    } else {
        match (x, y) {
            (Some(vx), Some(vy)) if vx.is_finite() && vy.is_finite() => {
                (vx, vy, z.filter(|v| v.is_finite()).unwrap_or(10.0))
            }
            _ => {
                return WaypointResult {
                    ok: false,
                    seq: None,
                    mode: None,
                    live,
                    error: Some("Coordenadas inválidas".to_string()),
                }
            }
        }
    };

    let seq = now_ms().to_string();
    let content = build_waypoint_luau(&seq, is_clear, fx, fy, fz, name.as_deref().unwrap_or(""));
    let wp_file = scripts_dir.join("leonida_waypoint_cmd.luau");
    let tmp_file = scripts_dir.join("leonida_waypoint_cmd.luau.tmp");

    let write_res = fs::write(&tmp_file, &content)
        .and_then(|_| fs::rename(&tmp_file, &wp_file))
        .or_else(|_| {
            let _ = fs::remove_file(&tmp_file);
            fs::write(&wp_file, &content)
        });

    match write_res {
        Ok(()) => WaypointResult {
            ok: true,
            seq: Some(seq),
            mode: Some(if is_clear { "clear" } else { "set" }.to_string()),
            live,
            error: None,
        },
        Err(e) => WaypointResult {
            ok: false,
            seq: None,
            mode: None,
            live,
            error: Some(format!("No se pudo escribir leonida_waypoint_cmd.luau: {e}")),
        },
    }
}

#[tauri::command]
fn get_mod_status(state: State<'_, Arc<SharedApp>>) -> ModStatus {
    compute_mod_status(&state, None)
}

#[tauri::command]
fn pick_vise_folder(state: State<'_, Arc<SharedApp>>) -> ModStatus {
    let cur = state.vise_dir.lock().unwrap().clone();
    let mut dlg = rfd::FileDialog::new().set_title("Elegí la carpeta de VISE / GTA VI (ej. vodka-win64)");
    if cur.is_dir() {
        dlg = dlg.set_directory(&cur);
    }
    if let Some(chosen) = dlg.pick_folder() {
        *state.vise_dir.lock().unwrap() = chosen.clone();
        save_vise_dir(&state.app_data_dir, &chosen);
        *state.watcher_reset.lock().unwrap() = true;
        return compute_mod_status(&state, Some("Carpeta actualizada.".to_string()));
    }
    compute_mod_status(&state, None)
}

#[tauri::command]
fn pick_game_exe(state: State<'_, Arc<SharedApp>>) -> ModStatus {
    let dir = state.vise_dir.lock().unwrap().clone();
    let mut dlg = rfd::FileDialog::new()
        .set_title("Elegí el .exe de GTA VI o el launcher del port")
        .add_filter("Programa (.exe)", &["exe"]);
    if dir.is_dir() {
        dlg = dlg.set_directory(&dir);
    }
    if let Some(chosen) = dlg.pick_file() {
        let mut cfg = load_config(&state.app_data_dir);
        cfg.game_exe = chosen.to_string_lossy().to_string();
        save_config(&state.app_data_dir, &cfg);
        return compute_mod_status(&state, Some("Listo: ese .exe se abre con el botón Jugar.".to_string()));
    }
    compute_mod_status(&state, None)
}

#[tauri::command]
fn launch_game(state: State<'_, Arc<SharedApp>>) -> Result<String, String> {
    let dir = state.vise_dir.lock().unwrap().clone();
    let exe = resolve_game_exe(&state.app_data_dir, &dir)
        .ok_or_else(|| "No encontré el .exe del juego. Elegilo con «Elegir .exe».".to_string())?;
    let cwd = exe.parent().map(|p| p.to_path_buf()).unwrap_or(dir);
    std::process::Command::new(&exe)
        .current_dir(&cwd)
        .spawn()
        .map_err(|e| format!("No se pudo abrir {}: {e}", exe.display()))?;
    Ok(exe.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default())
}

#[tauri::command]
fn install_mod(state: State<'_, Arc<SharedApp>>) -> Result<ModStatus, String> {
    if preview(){return Err("Preview".into())}
    let dir = state.vise_dir.lock().unwrap().clone();
    vault::install(&dir)?;
    *state.watcher_reset.lock().unwrap() = true;
    Ok(compute_mod_status(&state, None))
}

#[tauri::command]
fn uninstall_mod(state: State<'_, Arc<SharedApp>>) -> Result<ModStatus, String> {
    let dir = state.vise_dir.lock().unwrap().clone();
    let scripts_dir = dir.join("scripts");
    if preview(){return Err("Preview".into())}
    for (i,(name,_)) in vault::SCRIPTS.iter().enumerate() {
        if scripts_dir.join(name).exists() && !vault::current(&scripts_dir,i) {
            return Err(format!("Custom script preserved · {name}"));
        }
    }
    for name in ["leonida_tracker.luau", "leonida_stats.luau", "leonida_waypoint_cmd.luau"] {
        let p = scripts_dir.join(name);
        if p.is_file() {
            fs::remove_file(&p).map_err(|e| format!("Error eliminando {name}: {e}"))?;
        }
    }
    *state.watcher_reset.lock().unwrap() = true;
    Ok(compute_mod_status(
        &state,
        Some("Mod de rastreo desinstalado de la carpeta scripts de VISE.".to_string()),
    ))
}

#[tauri::command]
fn install_phone_mod(state: State<'_, Arc<SharedApp>>) -> Result<ModStatus, String> {
    let dir = state.vise_dir.lock().unwrap().clone();
    if !dir.is_dir() {
        return Err(format!(
            "La carpeta no existe: {}. Elegí la carpeta correcta de VISE (vodka-win64).",
            dir.display()
        ));
    }
    let scripts_dir = dir.join("scripts");
    fs::create_dir_all(&scripts_dir)
        .map_err(|e| format!("No se pudo crear la carpeta scripts: {e}"))?;
    install_phone_files(&scripts_dir)?;
    write_phone_sync(&state.app_data_dir, &scripts_dir);
    ensure_watch_enabled(&dir)?;
    *state.watcher_reset.lock().unwrap() = true;
    Ok(compute_mod_status(
        &state,
        Some("App del teléfono instalada. En el juego abrí el teléfono y buscá el ícono ViceMeridian.".to_string()),
    ))
}

#[tauri::command]
fn uninstall_phone_mod(state: State<'_, Arc<SharedApp>>) -> Result<ModStatus, String> {
    let dir = state.vise_dir.lock().unwrap().clone();
    let scripts_dir = dir.join("scripts");
    for name in ["leonida_phone.luau", "leonida_phone_sync.luau"] {
        let p = scripts_dir.join(name);
        if p.is_file() {
            fs::remove_file(&p).map_err(|e| format!("Error eliminando {name}: {e}"))?;
        }
    }
    let icon_dir = scripts_dir.join("leonida_map");
    if icon_dir.is_dir() {
        for f in ["icon.png", "cats.png", "ui.png", "fuente.ttf", "fuente_bold.ttf"] {
            let _ = fs::remove_file(icon_dir.join(f));
        }
        let _ = fs::remove_dir(&icon_dir);
    }
    for (name, _) in LEONIDA_PHONE_DATA {
        let _ = fs::remove_file(scripts_dir.join("lib").join(name));
    }
    *state.watcher_reset.lock().unwrap() = true;
    Ok(compute_mod_status(
        &state,
        Some("App del teléfono desinstalada.".to_string()),
    ))
}

#[tauri::command]
fn load_progress(state: State<'_, Arc<SharedApp>>) -> Option<String> {
    let p = state.app_data_dir.join("progreso.json");
    fs::read_to_string(p).ok()
}

#[tauri::command]
fn save_progress(state: State<'_, Arc<SharedApp>>, json: String) -> Result<(), String> {
    let res = vault::save(&state.app_data_dir, &json);
    if res.is_ok() {
        let scripts_dir = state.vise_dir.lock().unwrap().join("scripts");
        write_phone_sync(&state.app_data_dir, &scripts_dir);
    }
    res
}

fn sanitize_photo_id(poi_id: &str) -> String {
    poi_id
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '_' || c == '-' {
                c
            } else {
                '_'
            }
        })
        .take(120)
        .collect()
}

#[tauri::command]
fn save_poi_photo(
    state: State<'_, Arc<SharedApp>>,
    poi_id: String,
    base64_jpeg: String,
) -> Result<(), String> {
    let safe = sanitize_photo_id(&poi_id);
    if safe.is_empty() {
        return Err("ID de POI inválido".to_string());
    }
    let dir = state.app_data_dir.join("photos");
    fs::create_dir_all(&dir).map_err(|e| format!("Error creando carpeta photos: {e}"))?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(base64_jpeg.trim())
        .map_err(|e| format!("Imagen base64 inválida: {e}"))?;
    fs::write(dir.join(format!("{safe}.jpg")), bytes)
        .map_err(|e| format!("Error guardando foto: {e}"))
}

#[tauri::command]
fn delete_poi_photo(state: State<'_, Arc<SharedApp>>, poi_id: String) -> Result<(), String> {
    let safe = sanitize_photo_id(&poi_id);
    let p = state.app_data_dir.join("photos").join(format!("{safe}.jpg"));
    if p.is_file() {
        fs::remove_file(p).map_err(|e| format!("Error borrando foto: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn list_poi_photos(state: State<'_, Arc<SharedApp>>) -> Vec<String> {
    let dir = state.app_data_dir.join("photos");
    let mut out = Vec::new();
    if let Ok(rd) = fs::read_dir(dir) {
        for entry in rd.flatten() {
            let p = entry.path();
            if p.extension().and_then(|s| s.to_str()).eq(&Some("jpg")) {
                if let Some(stem) = p.file_stem().and_then(|s| s.to_str()) {
                    out.push(stem.to_string());
                }
            }
        }
    }
    out
}

#[tauri::command]
fn set_always_on_top(window: tauri::WebviewWindow, on: bool) -> Result<bool, String> {
    window
        .set_always_on_top(on)
        .map_err(|e| format!("No se pudo cambiar Siempre arriba: {e}"))?;
    window.is_always_on_top().map_err(|e| e.to_string())
}

#[cfg(windows)]
#[tauri::command]
fn set_window_opacity(window: tauri::WebviewWindow, opacity: f64) -> Result<f64, String> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongW, SetLayeredWindowAttributes, SetWindowLongW, GWL_EXSTYLE, LWA_ALPHA,
        WS_EX_LAYERED,
    };
    let clamped = opacity.clamp(0.28, 1.0);
    let alpha = (clamped * 255.0).round() as u8;
    let hwnd = window
        .hwnd()
        .map_err(|e| format!("No se obtuvo HWND: {e}"))?
        .0 as windows_sys::Win32::Foundation::HWND;
    unsafe {
        let ex = GetWindowLongW(hwnd, GWL_EXSTYLE);
        if (ex & WS_EX_LAYERED as i32) == 0 {
            SetWindowLongW(hwnd, GWL_EXSTYLE, ex | WS_EX_LAYERED as i32);
        }
        SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA);
    }
    Ok(clamped)
}

#[cfg(not(windows))]
#[tauri::command]
fn set_window_opacity(_window: tauri::WebviewWindow, opacity: f64) -> Result<f64, String> {
    Ok(opacity.clamp(0.28, 1.0))
}

#[tauri::command]
fn toggle_floating_mode(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<SharedApp>>,
    enable: bool,
    opacity: Option<f64>,
) -> Result<bool, String> {
    let mut fs_guard = state.float_state.lock().map_err(|_| "Lock error".to_string())?;
    let geom_path = state.app_data_dir.join("float_geom.json");

    if enable {
        if !fs_guard.active {
            let maximized = window.is_maximized().unwrap_or(false);
            let pos = window.outer_position().unwrap_or(tauri::PhysicalPosition::new(80, 60));
            let size = window.inner_size().unwrap_or(tauri::PhysicalSize::new(1380, 840));
            fs_guard.saved_normal = Some(NormalGeom {
                x: pos.x,
                y: pos.y,
                w: size.width.max(800),
                h: size.height.max(540),
                maximized,
            });
        }
        let _ = window.unmaximize();
        let _ = window.set_decorations(false);
        let _ = window.set_resizable(true);
        let _ = window.set_min_size(Some(tauri::Size::Logical(tauri::LogicalSize::new(280.0, 220.0))));

        // Restore user's last custom floating size/position if saved, otherwise sleek 460x340 at top-right
        if fs_guard.saved_float.is_none() {
            if let Ok(raw) = fs::read_to_string(&geom_path) {
                if let Ok(g) = serde_json::from_str::<FloatGeom>(&raw) {
                    if g.w >= 260 && g.h >= 200 {
                        fs_guard.saved_float = Some(g);
                    }
                }
            }
        }

        if let Some(ref fg) = fs_guard.saved_float {
            let _ = window.set_size(tauri::Size::Physical(tauri::PhysicalSize::new(fg.w, fg.h)));
            let _ = window.set_position(tauri::Position::Physical(tauri::PhysicalPosition::new(fg.x, fg.y)));
        } else {
            let scale = window.scale_factor().unwrap_or(1.0);
            let w_phys = (460.0 * scale).round() as u32;
            let h_phys = (340.0 * scale).round() as u32;
            let margin = (24.0 * scale).round() as i32;
            let (tx, ty) = if let Ok(Some(mon)) = window.current_monitor() {
                let mp = mon.position();
                let ms = mon.size();
                (mp.x + ms.width as i32 - w_phys as i32 - margin, mp.y + margin)
            } else {
                (900, 32)
            };
            let _ = window.set_size(tauri::Size::Physical(tauri::PhysicalSize::new(w_phys, h_phys)));
            let _ = window.set_position(tauri::Position::Physical(tauri::PhysicalPosition::new(tx, ty)));
        }

        let _ = window.set_always_on_top(true);
        if let Some(op) = opacity {
            let _ = set_window_opacity(window.clone(), op);
        }
        fs_guard.active = true;
        Ok(true)
    } else {
        if fs_guard.active {
            if let (Ok(pos), Ok(size)) = (window.outer_position(), window.inner_size()) {
                if size.width >= 240 && size.height >= 180 {
                    let fg = FloatGeom {
                        x: pos.x,
                        y: pos.y,
                        w: size.width,
                        h: size.height,
                    };
                    if let Ok(j) = serde_json::to_string(&fg) {
                        let _ = fs::write(&geom_path, j);
                    }
                    fs_guard.saved_float = Some(fg);
                }
            }
        }
        let _ = window.set_always_on_top(false);
        let _ = window.set_decorations(false); // la barra de título está integrada en la interfaz
        let _ = set_window_opacity(window.clone(), 1.0);
        if let Some(ng) = fs_guard.saved_normal.clone() {
            let _ = window.set_size(tauri::Size::Physical(tauri::PhysicalSize::new(ng.w, ng.h)));
            let _ = window.set_position(tauri::Position::Physical(tauri::PhysicalPosition::new(ng.x, ng.y)));
            if ng.maximized {
                let _ = window.maximize();
            }
        }
        fs_guard.active = false;
        Ok(false)
    }
}

fn load_cloud_preload(data_dir: &Path) -> (Option<String>, Option<String>) {
    let p = data_dir.join("cloud_update.json");
    if let Ok(raw) = fs::read_to_string(p) {
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(&raw) {
            let u = v.get("url").and_then(|x| x.as_str()).map(|s| s.trim().trim_end_matches('/').to_string()).filter(|s| !s.is_empty());
            let k = v.get("key").and_then(|x| x.as_str()).map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
            return (u, k);
        }
    }
    (None, None)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LocalUpdateInfo {
    server_url: String,
    api_key: String,
    local_data_version: String,
    data_dir: String,
    exe_path: String,
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err("URL inválida".to_string());
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        std::process::Command::new("explorer.exe")
            .arg(&url)
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("No se pudo abrir el navegador: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn get_local_update_info(state: tauri::State<'_, Arc<SharedApp>>) -> LocalUpdateInfo {
    let (pre_url, pre_key) = load_cloud_preload(&state.data_dir);
    let srv = fs::read_to_string(state.app_data_dir.join("server_url.txt"))
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .or(pre_url)
        .unwrap_or_else(|| "https://github.com/Knavt/ViceMeridian/releases/latest/download".to_string());
    let key = fs::read_to_string(state.app_data_dir.join("server_key.txt"))
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .or(pre_key)
        .unwrap_or_default();
    let ver = fs::read_to_string(state.app_data_dir.join("data_version.txt"))
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .or_else(|| {
            fs::read_to_string(state.data_dir.join("data_version.txt"))
                .ok()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
        })
        .unwrap_or_else(|| "Local".to_string());
    let exe = std::env::current_exe()
        .ok()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_default();
    LocalUpdateInfo {
        server_url: srv,
        api_key: key,
        local_data_version: ver,
        data_dir: state.data_dir.to_string_lossy().to_string(),
        exe_path: exe,
    }
}

// ===== EMBEDDED PURE-RUST WI-FI HOST FOR MOBILE + 1-CLICK WINDOWS FIREWALL =====
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct HostConfig {
    port: u16,
    auto_start: bool,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct HostStatus {
    running: bool,
    port: u16,
    lan_ip: String,
    server_url: String,
    mobile_url: String,
    apk_url: String,
    auto_start: bool,
    firewall_open: bool,
    has_apk: bool,
    has_mobile_ui: bool,
    message: Option<String>,
}

fn load_host_config(app_data_dir: &Path) -> HostConfig {
    let p = app_data_dir.join("host_config.json");
    if let Ok(raw) = fs::read_to_string(p) {
        if let Ok(cfg) = serde_json::from_str::<HostConfig>(&raw) {
            if cfg.port >= 1024 {
                return cfg;
            }
        }
    }
    HostConfig {
        port: 8787,
        auto_start: false,
    }
}

fn save_host_config(app_data_dir: &Path, cfg: &HostConfig) {
    if let Ok(s) = serde_json::to_string_pretty(cfg) {
        let _ = fs::write(app_data_dir.join("host_config.json"), s);
    }
}

fn detect_lan_ip() -> String {
    if let Ok(sock) = std::net::UdpSocket::bind("0.0.0.0:0") {
        if sock.connect("8.8.8.8:80").is_ok() || sock.connect("1.1.1.1:80").is_ok() {
            if let Ok(addr) = sock.local_addr() {
                let ip = addr.ip().to_string();
                if !ip.starts_with("127.") && !ip.starts_with("169.254.") {
                    return ip;
                }
            }
        }
    }
    "127.0.0.1".to_string()
}

fn find_apk_path(shared: &SharedApp) -> Option<PathBuf> {
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
        .unwrap_or_else(|| PathBuf::from("."));
    let candidates = [
        exe_dir.join("ViceMeridian.apk"),
        shared.data_dir.join("ViceMeridian.apk"),
        exe_dir
            .join("..")
            .join("..")
            .join("Mapa Leonida Android")
            .join("release")
            .join("ViceMeridian.apk"),
        exe_dir
            .join("..")
            .join("..")
            .join("..")
            .join("..")
            .join("Mapa Leonida Android")
            .join("release")
            .join("ViceMeridian.apk"),
    ];
    for c in candidates {
        if c.is_file() {
            return Some(c);
        }
    }
    None
}

fn check_firewall_rule(port: u16) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let names = [
            format!("ViceMeridian ({port})"),
            format!("Leonida Local Server ({port})"),
        ];
        for rule_name in names {
            if let Ok(out) = std::process::Command::new("netsh")
                .args(["advfirewall", "firewall", "show", "rule", &format!("name={rule_name}")])
                .creation_flags(CREATE_NO_WINDOW)
                .output()
            {
                if out.status.success() {
                    let s = String::from_utf8_lossy(&out.stdout);
                    if s.contains(&rule_name) {
                        return true;
                    }
                }
            }
        }
        false
    }
    #[cfg(not(windows))]
    {
        let _ = port;
        true
    }
}

fn compute_host_status(shared: &SharedApp, message: Option<String>) -> HostStatus {
    let running = shared.host_running.load(Ordering::SeqCst);
    let port = shared.host_port.load(Ordering::SeqCst);
    let auto_start = *shared.host_auto_start.lock().unwrap();
    let lan_ip = detect_lan_ip();
    let server_url = format!("http://{lan_ip}:{port}");
    let mobile_url = format!("{server_url}/mobile");
    let apk_url = format!("{server_url}/download/android");
    let firewall_open = check_firewall_rule(port);
    let has_apk = find_apk_path(shared).is_some();
    let has_mobile_ui = shared.data_dir.join("mobile_ui.html").is_file();
    HostStatus {
        running,
        port,
        lan_ip,
        server_url,
        mobile_url,
        apk_url,
        auto_start,
        firewall_open,
        has_apk,
        has_mobile_ui,
        message,
    }
}

fn fnv1a_hex(bytes: &[u8]) -> String {
    let mut h: u64 = 0xcbf29ce484222325;
    for &b in bytes {
        h ^= b as u64;
        h = h.wrapping_mul(0x100000001b3);
    }
    format!("{h:016x}")
}

fn url_decode_basic(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn write_http_response(
    stream: &mut std::net::TcpStream,
    status: &str,
    content_type: &str,
    body: &[u8],
    extra_headers: &str,
) {
    use std::io::Write;
    let hdr = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nAccess-Control-Allow-Private-Network: true\r\nCache-Control: no-cache\r\nConnection: close\r\n{extra_headers}\r\n",
        body.len()
    );
    let _ = stream.write_all(hdr.as_bytes());
    if !body.is_empty() {
        let _ = stream.write_all(body);
    }
}

fn stream_file_http(
    stream: &mut std::net::TcpStream,
    path: &Path,
    mime: &str,
    download_name: Option<&str>,
) {
    use std::io::Write;
    let meta = match fs::metadata(path) {
        Ok(m) if m.is_file() => m,
        _ => {
            write_http_response(stream, "404 Not Found", "text/plain; charset=utf-8", b"Not found", "");
            return;
        }
    };
    let disp = download_name
        .map(|n| format!("Content-Disposition: attachment; filename=\"{n}\"\r\n"))
        .unwrap_or_default();
    let hdr = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: {mime}\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Private-Network: true\r\nCache-Control: no-cache\r\nConnection: close\r\n{disp}\r\n",
        meta.len()
    );
    if stream.write_all(hdr.as_bytes()).is_err() {
        return;
    }
    if let Ok(mut f) = File::open(path) {
        let mut buf = [0u8; 32768];
        while let Ok(n) = f.read(&mut buf) {
            if n == 0 {
                break;
            }
            if stream.write_all(&buf[..n]).is_err() {
                break;
            }
        }
    }
}

fn build_embedded_manifest(shared: &SharedApp, port: u16) -> serde_json::Value {
    let lan_ip = detect_lan_ip();
    let mut data_files = Vec::new();
    let mut combined = Vec::new();
    let mut pois_count = 0usize;

    for fn_name in ["manifest.json", "pois.json", "labels_es.json", "streets.json", "county_borders.json"] {
        let full = shared.data_dir.join(fn_name);
        if let Ok(bytes) = fs::read(&full) {
            let h = fnv1a_hex(&bytes);
            if fn_name == "pois.json" {
                if let Ok(v) = serde_json::from_slice::<serde_json::Value>(&bytes) {
                    pois_count = v.get("total").and_then(|x| x.as_u64()).unwrap_or(0) as usize;
                }
            }
            combined.extend_from_slice(fn_name.as_bytes());
            combined.extend_from_slice(h.as_bytes());
            data_files.push(serde_json::json!({
                "path": fn_name,
                "size": bytes.len(),
                "sha256": h
            }));
        }
    }
    for sub in ["icons", "refs"] {
        let dir = shared.data_dir.join(sub);
        if let Ok(rd) = fs::read_dir(&dir) {
            for ent in rd.flatten() {
                let p = ent.path();
                if !p.is_file() {
                    continue;
                }
                if let Ok(meta) = ent.metadata() {
                    let name = ent.file_name().to_string_lossy().to_string();
                    let rel = format!("{sub}/{name}");
                    let mtime = meta.modified().map(system_time_ms).unwrap_or(0);
                    let sig = fnv1a_hex(format!("{rel}|{}|{mtime}", meta.len()).as_bytes());
                    data_files.push(serde_json::json!({
                        "path": rel,
                        "size": meta.len(),
                        "sha256": sig
                    }));
                }
            }
        }
    }

    let ui_mobile = {
        let p = shared.data_dir.join("mobile_ui.html");
        if let Ok(bytes) = fs::read(&p) {
            let h = fnv1a_hex(&bytes);
            combined.extend_from_slice(h.as_bytes());
            serde_json::json!({
                "path": "index.html",
                "url": "/ui/mobile/index.html",
                "size": bytes.len(),
                "sha256": h
            })
        } else {
            serde_json::Value::Null
        }
    };

    let android_apk = if let Some(apk) = find_apk_path(shared) {
        if let Ok(meta) = fs::metadata(&apk) {
            let mtime = meta.modified().map(system_time_ms).unwrap_or(0);
            let sig = fnv1a_hex(format!("apk|{}|{mtime}", meta.len()).as_bytes());
            serde_json::json!({
                "name": "ViceMeridian.apk",
                "url": "/download/android",
                "size": meta.len(),
                "sha256": sig
            })
        } else {
            serde_json::Value::Null
        }
    } else {
        serde_json::Value::Null
    };

    let data_ver = fnv1a_hex(&combined);
    serde_json::json!({
        "app": "ViceMeridian",
        "version": "1.3.0",
        "embedded": true,
        "data_version": data_ver,
        "pois_count": pois_count,
        "server_url": format!("http://{lan_ip}:{port}"),
        "data_files_count": data_files.len(),
        "data_files": data_files,
        "ui_mobile": ui_mobile,
        "android_apk": android_apk,
        "desktop_exe": serde_json::Value::Null
    })
}

fn handle_lan_client(
    mut stream: std::net::TcpStream,
    shared: &Arc<SharedApp>,
    app: &tauri::AppHandle,
    port: u16,
) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(6)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(25)));

    let mut req_buf = Vec::with_capacity(4096);
    let mut tmp = [0u8; 4096];
    let mut header_end = None;
    while req_buf.len() < 256 * 1024 {
        match stream.read(&mut tmp) {
            Ok(0) => break,
            Ok(n) => {
                req_buf.extend_from_slice(&tmp[..n]);
                if let Some(pos) = req_buf.windows(4).position(|w| w == b"\r\n\r\n") {
                    header_end = Some(pos + 4);
                    break;
                }
            }
            Err(_) => break,
        }
    }
    let hdr_end = match header_end {
        Some(p) => p,
        None => return,
    };
    let hdr_str = String::from_utf8_lossy(&req_buf[..hdr_end]).into_owned();
    let mut lines = hdr_str.lines();
    let first = lines.next().unwrap_or("");
    let mut parts = first.split_whitespace();
    let method = parts.next().unwrap_or("GET");
    let raw_target = parts.next().unwrap_or("/");
    let path_only = raw_target.split('?').next().unwrap_or("/");

    if method.eq_ignore_ascii_case("OPTIONS") {
        write_http_response(&mut stream, "204 No Content", "text/plain", b"", "");
        return;
    }

    // Read remaining POST body if Content-Length specified
    let mut content_len = 0usize;
    for l in lines {
        if let Some((k, v)) = l.split_once(':') {
            if k.trim().eq_ignore_ascii_case("content-length") {
                content_len = v.trim().parse().unwrap_or(0).min(2 * 1024 * 1024);
            }
        }
    }
    let mut body = req_buf[hdr_end..].to_vec();
    while body.len() < content_len {
        match stream.read(&mut tmp) {
            Ok(0) => break,
            Ok(n) => body.extend_from_slice(&tmp[..n]),
            Err(_) => break,
        }
    }
    if body.len() > content_len && content_len > 0 {
        body.truncate(content_len);
    }

    if path_only == "/" || path_only == "/dashboard" {
        let lan_ip = detect_lan_ip();
        let live = shared.live_state.lock().unwrap().live;
        let data_ver = fs::read_to_string(shared.app_data_dir.join("data_version.txt"))
            .ok()
            .or_else(|| fs::read_to_string(shared.data_dir.join("data_version.txt")).ok())
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| "Local".to_string());
        let (found_cnt, notes_cnt) = fs::read_to_string(shared.app_data_dir.join("progreso.json"))
            .ok()
            .and_then(|raw| serde_json::from_str::<serde_json::Value>(&raw).ok())
            .map(|v| {
                let f = v.get("found").and_then(|x| x.as_array()).map(|a| a.len()).unwrap_or(0);
                let n = v.get("notes").and_then(|x| x.as_object()).map(|o| o.len()).unwrap_or(0);
                (f, n)
            })
            .unwrap_or((0, 0));
        let server_url = format!("http://{lan_ip}:{port}");
        let badge_cls = if live { "ok" } else { "warn" };
        let badge_txt = if live { "● EN VIVO" } else { "ESPERANDO JUEGO" };
        let html = format!(
            r#"<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ViceMeridian — Host Wi-Fi Local</title>
<link rel="icon" type="image/png" href="/data/icons/leonida_logo.png">
<style>
  :root{{--bg:#0a0817;--card:rgba(20,16,42,0.88);--border:rgba(255,255,255,0.12);--pink:#ff4d94;--teal:#49e2a8;--cyan:#5ce1ff;--txt:#f1f4ff;--muted:rgba(214,220,248,0.68)}}
  *{{box-sizing:border-box;margin:0;padding:0}}
  body{{font-family:'Segoe UI',system-ui,sans-serif;background:radial-gradient(600px 380px at 88% -8%,rgba(255,77,148,0.22),transparent 65%),radial-gradient(520px 360px at 10% 105%,rgba(73,226,168,0.16),transparent 65%),var(--bg);color:var(--txt);min-height:100vh;padding:28px 18px}}
  .wrap{{max-width:860px;margin:0 auto;display:flex;flex-direction:column;gap:18px}}
  header{{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px;padding:18px 22px;background:var(--card);border:1px solid var(--border);border-radius:16px;box-shadow:0 18px 46px rgba(0,0,0,0.45)}}
  .brand{{display:flex;align-items:center;gap:14px}}
  .brand img{{width:48px;height:48px;border-radius:12px;object-fit:cover;border:1px solid rgba(255,77,148,0.45);box-shadow:0 0 22px rgba(255,77,148,0.28)}}
  h1{{font-size:21px;font-weight:900;letter-spacing:0.04em;background:linear-gradient(90deg,#ff7ab5,#7bf0c8);-webkit-background-clip:text;-webkit-text-fill-color:transparent}}
  .sub{{font-size:12.5px;color:var(--muted);margin-top:4px}}
  .url-pill{{display:inline-flex;align-items:center;gap:9px;font-family:ui-monospace,Consolas,monospace;font-size:13.5px;font-weight:800;padding:9px 15px;border-radius:99px;cursor:pointer;background:rgba(73,226,168,0.13);border:1px solid rgba(73,226,168,0.48);color:#9ff7d6}}
  .dot{{width:8px;height:8px;border-radius:50%;background:var(--teal);box-shadow:0 0 10px var(--teal)}}
  .grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:16px}}
  .card{{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:18px 20px;display:flex;flex-direction:column;gap:11px;box-shadow:0 14px 36px rgba(0,0,0,0.35)}}
  .card-head{{display:flex;align-items:center;justify-content:space-between;gap:8px}}
  .card h2{{font-size:12.5px;font-weight:900;text-transform:uppercase;letter-spacing:0.1em;color:#ff98c4}}
  .kv{{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:13px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.06)}}
  .kv:last-of-type{{border-bottom:none}}
  .kv span:first-child{{color:var(--muted)}}
  .kv b{{font-family:ui-monospace,Consolas,monospace;color:#fff;font-size:12.5px}}
  .badge{{display:inline-flex;align-items:center;padding:3px 10px;border-radius:99px;font-size:11px;font-weight:800}}
  .badge.ok{{background:rgba(52,211,153,0.18);color:#6ee7b7;border:1px solid rgba(52,211,153,0.45)}}
  .badge.warn{{background:rgba(250,204,21,0.14);color:#fde68a;border:1px solid rgba(250,204,21,0.4)}}
  .actions{{display:flex;flex-wrap:wrap;gap:10px;margin-top:4px}}
  .btn{{flex:1;min-width:140px;display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:10px 14px;border-radius:9px;text-decoration:none;font-size:12.5px;font-weight:800;color:#fff;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.07)}}
  .btn.pri{{background:linear-gradient(90deg,rgba(255,77,148,0.68),rgba(73,226,168,0.48));border-color:rgba(255,120,178,0.65)}}
  .steps{{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}}
  .step{{background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:12px 14px;font-size:12.5px;line-height:1.5;color:rgba(226,232,255,0.84)}}
  code{{background:rgba(255,255,255,0.1);padding:1px 6px;border-radius:5px;font-family:ui-monospace,Consolas,monospace;font-size:11.5px;color:#9ff7d6}}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="brand">
      <img src="/data/icons/leonida_logo.png" alt="ViceMeridian">
      <div><h1>ViceMeridian</h1><div class="sub">Host Wi-Fi Integrado · Puente GPS en Vivo y Sincronización</div></div>
    </div>
    <button class="url-pill" id="copy-url"><span class="dot"></span><span id="url-txt">{server_url}</span></button>
  </header>
  <div class="grid">
    <div class="card">
      <div class="card-head"><h2>📡 Estado en Vivo · GTA VI</h2><span class="badge {badge_cls}" id="st-live">{badge_txt}</span></div>
      <div class="kv"><span>Posición (X, Y, Z)</span><b id="st-pos">—</b></div>
      <div class="kv"><span>Velocidad / Rumbo</span><b id="st-spd">—</b></div>
      <div class="kv"><span>Hora en Leonida</span><b id="st-time">—</b></div>
      <div class="kv"><span>Destino GPS activo</span><b id="st-wp">Sin destino</b></div>
      <div class="actions"><a class="btn pri" href="/mobile">📱 Abrir Mapa Móvil en Navegador</a></div>
    </div>
    <div class="card">
      <div class="card-head"><h2>🗺️ Datos del Mapa y Sync</h2><span class="badge ok">ACTIVO</span></div>
      <div class="kv"><span>Ubicaciones (POIs)</span><b>4.913</b></div>
      <div class="kv"><span>Versión de datos</span><b>{data_ver}</b></div>
      <div class="kv"><span>Progreso guardado</span><b>{found_cnt} encontrados · {notes_cnt} notas</b></div>
      <div class="kv"><span>Red Wi-Fi local</span><b>{lan_ip}:{port}</b></div>
      <div class="actions"><a class="btn" href="/api/manifest" target="_blank">📄 Ver /api/manifest</a></div>
    </div>
  </div>
  <div class="card">
    <div class="card-head"><h2>📶 Conectar tu teléfono en el mismo Wi-Fi</h2></div>
    <div class="steps">
      <div class="step"><b>1. Misma red Wi-Fi</b><br>Conectá tu celular al mismo Wi-Fi que esta PC (<code>{lan_ip}</code>).</div>
      <div class="step"><b>2. App Android</b><br>Tocá <b>🔄 PC → 🔎 Buscar PC en Wi-Fi</b> o pegá <code>{server_url}</code> para GPS en vivo y sync.</div>
      <div class="step"><b>3. Navegador móvil</b><br>También podés abrir directo <code>{server_url}/mobile</code> desde el navegador del celular.</div>
    </div>
  </div>
</div>
<script>
const cb=document.getElementById('copy-url'),ut=document.getElementById('url-txt'),ru=ut.textContent;
cb.onclick=()=>{{try{{navigator.clipboard.writeText(ru)}}catch{{}}ut.textContent='✓ Copiado';setTimeout(()=>ut.textContent=ru,1500)}};
async function poll(){{try{{const r=await fetch('/api/pos',{{cache:'no-store'}});if(!r.ok)return;const d=await r.json();const b=document.getElementById('st-live');b.className=d.live?'badge ok':'badge warn';b.textContent=d.live?'● EN VIVO':(d.hasPos?'ÚLTIMA POSICIÓN':'ESPERANDO JUEGO');document.getElementById('st-pos').textContent=d.hasPos?(Math.round(d.x)+', '+Math.round(d.y)+', '+Math.round(d.z)):'—';document.getElementById('st-spd').textContent=d.hasPos?(Math.round(d.speedKmh||0)+' km/h · '+Math.round(d.heading||0)+'°'):'—';if(typeof d.gameHour==='number'&&typeof d.gameMin==='number'){{const h=String(d.gameHour).padStart(2,'0'),m=String(d.gameMin).padStart(2,'0');document.getElementById('st-time').textContent=h+':'+m;}}document.getElementById('st-wp').textContent=d.waypoint?(Math.round(d.waypoint.x)+', '+Math.round(d.waypoint.y)):'Sin destino';}}catch{{}}}}
poll();setInterval(poll,1500);
</script>
</body></html>"#
        );
        write_http_response(&mut stream, "200 OK", "text/html; charset=utf-8", html.as_bytes(), "");
        return;
    }

    if path_only == "/api/ping" {
        let st = shared.live_state.lock().unwrap().clone();
        let lan_ip = detect_lan_ip();
        let j = serde_json::json!({
            "ok": true,
            "app": "ViceMeridian PC",
            "embedded": true,
            "server_url": format!("http://{lan_ip}:{port}"),
            "live": st.live,
            "hasPos": st.has_pos
        });
        write_http_response(&mut stream, "200 OK", "application/json; charset=utf-8", j.to_string().as_bytes(), "");
        return;
    }

    if path_only == "/api/pos" || path_only == "/api/live/once" {
        let st = shared.live_state.lock().unwrap().clone();
        let s = serde_json::to_string(&st).unwrap_or_else(|_| "{}".to_string());
        write_http_response(&mut stream, "200 OK", "application/json; charset=utf-8", s.as_bytes(), "");
        return;
    }

    if path_only == "/api/manifest" {
        let m = build_embedded_manifest(shared, port);
        write_http_response(&mut stream, "200 OK", "application/json; charset=utf-8", m.to_string().as_bytes(), "");
        return;
    }

    if path_only == "/api/waypoint" && method.eq_ignore_ascii_case("POST") {
        let v: serde_json::Value = serde_json::from_slice(&body).unwrap_or_else(|_| serde_json::json!({}));
        let clear = v.get("clear").and_then(|x| x.as_bool()).unwrap_or(false);
        let x = v.get("x").and_then(|x| x.as_f64()).unwrap_or(0.0);
        let y = v.get("y").and_then(|x| x.as_f64()).unwrap_or(0.0);
        let z = v.get("z").and_then(|x| x.as_f64()).unwrap_or(10.0);
        let label = v.get("name").and_then(|x| x.as_str()).unwrap_or("Destino");
        let dir = shared.vise_dir.lock().unwrap().clone();
        let scripts_dir = dir.join("scripts");
        let resp = if scripts_dir.is_dir() {
            let seq = format!("{}_{}", now_ms(), std::process::id());
            let content = build_waypoint_luau(&seq, clear, x, y, z, label);
            let cmd_path = scripts_dir.join("leonida_waypoint_cmd.luau");
            let tmp_path = scripts_dir.join("leonida_waypoint_cmd.luau.tmp");
            let w_res = fs::write(&tmp_path, &content)
                .and_then(|_| fs::rename(&tmp_path, &cmd_path))
                .or_else(|_| fs::write(&cmd_path, &content));
            match w_res {
                Ok(_) => serde_json::json!({ "ok": true, "seq": seq, "mode": if clear { "CLEAR" } else { "SET" } }),
                Err(e) => serde_json::json!({ "ok": false, "error": format!("Error escribiendo waypoint: {e}") }),
            }
        } else {
            serde_json::json!({ "ok": false, "error": "Carpeta VISE scripts no configurada en la PC" })
        };
        write_http_response(&mut stream, "200 OK", "application/json; charset=utf-8", resp.to_string().as_bytes(), "");
        return;
    }

    if path_only == "/api/progress" {
        // Only the active playthrough's three compatible fields cross the LAN boundary.
        let mobile = |src: &serde_json::Value| serde_json::json!({
            "found":src["found"], "markers":src["markers"], "notes":src["notes"]
        });
        let prog_path = shared.app_data_dir.join("progreso.json");
        let cur: serde_json::Value = fs::read_to_string(&prog_path)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_else(|| serde_json::json!({ "found": [], "notes": {}, "markers": [] }));
        if method.eq_ignore_ascii_case("GET") {
            write_http_response(&mut stream, "200 OK", "application/json; charset=utf-8", mobile(&cur).to_string().as_bytes(), "");
            return;
        }
        if method.eq_ignore_ascii_case("POST") {
            let inc: serde_json::Value = serde_json::from_slice(&body).unwrap_or_else(|_| serde_json::json!({}));
            let mut found_set: std::collections::BTreeSet<String> = std::collections::BTreeSet::new();
            for src in [&cur, &inc] {
                if let Some(arr) = src.get("found").and_then(|v| v.as_array()) {
                    for x in arr {
                        if let Some(s) = x.as_str() {
                            found_set.insert(s.to_string());
                        }
                    }
                }
            }
            let mut notes = serde_json::Map::new();
            for src in [&cur, &inc] {
                if let Some(obj) = src.get("notes").and_then(|v| v.as_object()) {
                    for (k, v) in obj {
                        notes.insert(k.clone(), v.clone());
                    }
                }
            }
            let mut markers_map: std::collections::BTreeMap<String, serde_json::Value> = std::collections::BTreeMap::new();
            let mut idx_m = 0usize;
            for src in [&cur, &inc] {
                if let Some(arr) = src.get("markers").and_then(|v| v.as_array()) {
                    for m in arr {
                        let k = m
                            .get("id")
                            .and_then(|v| v.as_str())
                            .map(|s| s.to_string())
                            .unwrap_or_else(|| {
                                idx_m += 1;
                                format!("m_{idx_m}_{}", m.get("name").and_then(|v| v.as_str()).unwrap_or(""))
                            });
                        markers_map.insert(k, m.clone());
                    }
                }
            }
            let mut merged = cur.clone();
            if let Some(obj) = merged.as_object_mut() {
                obj.insert("found".into(), serde_json::json!(found_set.into_iter().collect::<Vec<_>>()));
                obj.insert("notes".into(), serde_json::Value::Object(notes));
                obj.insert("markers".into(), serde_json::json!(markers_map.into_values().collect::<Vec<_>>()));
            }
            if vault::save(&shared.app_data_dir,&merged.to_string()).is_err(){write_http_response(&mut stream,"500 Error","text/plain",b"Save failed","");return;}
            let mut out = mobile(&merged);
            let _ = app.emit("leonida-progress-sync", out.clone());
            if let Some(obj) = out.as_object_mut() {
                obj.insert("ok".into(), serde_json::json!(true));
            }
            write_http_response(&mut stream, "200 OK", "application/json; charset=utf-8", out.to_string().as_bytes(), "");
            return;
        }
    }

    if path_only == "/mobile" || path_only == "/mobile/" || path_only == "/ui/mobile/index.html" {
        let p = shared.data_dir.join("mobile_ui.html");
        stream_file_http(&mut stream, &p, "text/html; charset=utf-8", None);
        return;
    }

    if path_only == "/download/android" {
        if let Some(apk) = find_apk_path(shared) {
            stream_file_http(
                &mut stream,
                &apk,
                "application/vnd.android.package-archive",
                Some("ViceMeridian.apk"),
            );
        } else {
            write_http_response(&mut stream, "404 Not Found", "text/plain; charset=utf-8", b"APK no encontrado junto al ejecutable", "");
        }
        return;
    }

    if let Some(rest) = path_only.strip_prefix("/vendor/").or_else(|| path_only.strip_prefix("/mobile/vendor/")) {
        let dec = url_decode_basic(rest);
        if let Some(full) = safe_join(&shared.data_dir.join("vendor"), &dec) {
            stream_file_http(&mut stream, &full, mime_for_path(&full), None);
            return;
        }
    }

    if let Some(rest) = path_only
        .strip_prefix("/data/")
        .or_else(|| path_only.strip_prefix("/salida/mapa_3d_oficial/"))
    {
        let dec = url_decode_basic(rest);
        if let Some(full) = safe_join(&shared.data_dir, &dec) {
            stream_file_http(&mut stream, &full, mime_for_path(&full), None);
            return;
        }
    }

    write_http_response(&mut stream, "404 Not Found", "text/plain; charset=utf-8", b"Not found", "");
}

fn spawn_lan_host(app: tauri::AppHandle, shared: Arc<SharedApp>, port: u16) -> Result<(), String> {
    if shared.host_running.load(Ordering::SeqCst) {
        return Ok(());
    }
    let listener = std::net::TcpListener::bind(("0.0.0.0", port))
        .map_err(|e| format!("No se pudo abrir el puerto {port} (¿ya está en uso por otro servidor?): {e}"))?;
    let _ = listener.set_nonblocking(true);

    let stop_flag = Arc::new(AtomicBool::new(false));
    *shared.host_stop.lock().unwrap() = Some(stop_flag.clone());
    shared.host_port.store(port, Ordering::SeqCst);
    shared.host_running.store(true, Ordering::SeqCst);

    let shared_bg = shared.clone();
    std::thread::spawn(move || {
        while !stop_flag.load(Ordering::SeqCst) {
            match listener.accept() {
                Ok((stream, _addr)) => {
                    let s2 = shared_bg.clone();
                    let a2 = app.clone();
                    std::thread::spawn(move || {
                        handle_lan_client(stream, &s2, &a2, port);
                    });
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(45));
                }
                Err(_) => {
                    std::thread::sleep(Duration::from_millis(120));
                }
            }
        }
        shared_bg.host_running.store(false, Ordering::SeqCst);
    });
    Ok(())
}

#[tauri::command]
fn get_host_status(state: tauri::State<'_, Arc<SharedApp>>) -> HostStatus {
    compute_host_status(&state, None)
}

#[tauri::command]
fn start_lan_host(
    app: tauri::AppHandle,
    state: tauri::State<'_, Arc<SharedApp>>,
    port: Option<u16>,
    auto_start: Option<bool>,
) -> Result<HostStatus, String> {
    let p = port.unwrap_or_else(|| state.host_port.load(Ordering::SeqCst));
    if p < 1024 {
        return Err("Elegí un puerto entre 1024 y 65535 (recomendado: 8787)".to_string());
    }
    if let Some(a) = auto_start {
        *state.host_auto_start.lock().unwrap() = a;
    }
    let cfg = HostConfig {
        port: p,
        auto_start: *state.host_auto_start.lock().unwrap(),
    };
    save_host_config(&state.app_data_dir, &cfg);

    // If running on a different port, stop first
    if state.host_running.load(Ordering::SeqCst) && state.host_port.load(Ordering::SeqCst) != p {
        if let Some(flag) = state.host_stop.lock().unwrap().take() {
            flag.store(true, Ordering::SeqCst);
        }
        std::thread::sleep(Duration::from_millis(120));
    }

    spawn_lan_host(app, state.inner().clone(), p)?;
    Ok(compute_host_status(
        &state,
        Some(format!("Servidor Wi-Fi activo en puerto {p}. ¡Listo para conectar el teléfono!")),
    ))
}

#[tauri::command]
fn stop_lan_host(state: tauri::State<'_, Arc<SharedApp>>) -> HostStatus {
    if let Some(flag) = state.host_stop.lock().unwrap().take() {
        flag.store(true, Ordering::SeqCst);
    }
    state.host_running.store(false, Ordering::SeqCst);
    compute_host_status(&state, Some("Servidor Wi-Fi detenido.".to_string()))
}

#[tauri::command]
fn set_host_auto_start(state: tauri::State<'_, Arc<SharedApp>>, auto_start: bool, port: Option<u16>) -> HostStatus {
    let p = port.unwrap_or_else(|| state.host_port.load(Ordering::SeqCst)).max(1024);
    state.host_port.store(p, Ordering::SeqCst);
    *state.host_auto_start.lock().unwrap() = auto_start;
    save_host_config(&state.app_data_dir, &HostConfig { port: p, auto_start });
    compute_host_status(&state, None)
}

#[tauri::command]
fn open_firewall_port(state: tauri::State<'_, Arc<SharedApp>>, port: Option<u16>) -> Result<HostStatus, String> {
    let p = port.unwrap_or_else(|| state.host_port.load(Ordering::SeqCst));
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let ps_cmd = format!(
            "Start-Process -FilePath 'cmd.exe' -Verb RunAs -Wait -ArgumentList '/c netsh advfirewall firewall delete rule name=\"ViceMeridian ({p})\" >nul 2>&1 & netsh advfirewall firewall add rule name=\"ViceMeridian ({p})\" dir=in action=allow protocol=TCP localport={p}'"
        );
        let status = std::process::Command::new("powershell.exe")
            .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &ps_cmd])
            .creation_flags(CREATE_NO_WINDOW)
            .status()
            .map_err(|e| format!("No se pudo abrir el diálogo de administrador: {e}"))?;
        if !status.success() {
            return Err("Cancelaste el permiso de administrador o Windows no pudo agregar la regla.".to_string());
        }
    }
    let ok = check_firewall_rule(p);
    Ok(compute_host_status(
        &state,
        Some(if ok {
            format!("✅ Puerto TCP {p} abierto en el Firewall de Windows.")
        } else {
            format!("⚠️ No se pudo verificar la regla para el puerto {p}. Probá aceptar el aviso de administrador.")
        }),
    ))
}

fn map_response(data: &Path, photos: &Path, decoded: &str) -> tauri::http::Response<Vec<u8>> {
    // Serve user-attached reference photos from %APPDATA%\ViceMeridian\photos\
    if let Some(rest) = decoded.strip_prefix("/user_photos/") {
        if let Some(full) = safe_join(photos, rest) {
            if let Ok(bytes) = fs::read(&full) {
                return tauri::http::Response::builder()
                    .status(200)
                    .header("Content-Type", "image/jpeg")
                    .header("Access-Control-Allow-Origin", "*")
                    .header("Cache-Control", "no-cache")
                    .body(bytes)
                    .unwrap();
            }
        }
    } else if let Some(full) = safe_join(data, decoded) {
        if let Ok(bytes) = geometry::read(&full) {
            return tauri::http::Response::builder()
                .status(200)
                .header("Content-Type", mime_for_path(&full))
                .header("Access-Control-Allow-Origin", "*")
                .header("Cache-Control", "public, max-age=3600")
                .body(bytes)
                .unwrap();
        }
    }
    tauri::http::Response::builder()
        .status(404)
        .header("Access-Control-Allow-Origin", "*")
        .body(Vec::new())
        .unwrap()
}

fn mime_for_path(p: &Path) -> &'static str {
    if p.extension().and_then(|e| e.to_str()) == Some("webp") {return "image/webp";}
    match p.extension().and_then(|s| s.to_str()).unwrap_or("").to_ascii_lowercase().as_str() {
        "json" => "application/json; charset=utf-8",
        "bin" => "application/octet-stream",
        "png" => "image/png",
        "svg" => "image/svg+xml",
        "jpg" | "jpeg" => "image/jpeg",
        "js" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "html" => "text/html; charset=utf-8",
        _ => "application/octet-stream",
    }
}

fn safe_join(root: &Path, rel: &str) -> Option<PathBuf> {
    let clean = rel.trim_start_matches('/');
    let mut out = root.to_path_buf();
    for comp in Path::new(clean).components() {
        match comp {
            Component::Normal(seg) => out.push(seg),
            Component::CurDir => {}
            _ => return None,
        }
    }
    Some(out)
}

#[derive(Serialize)]
struct WinBounds {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
}

#[tauri::command]
fn win_get_bounds(window: tauri::WebviewWindow) -> Option<WinBounds> {
    let sf = window.scale_factor().unwrap_or(1.0);
    let pos = window.outer_position().ok()?.to_logical::<f64>(sf);
    let sz = window.outer_size().ok()?.to_logical::<f64>(sf);
    Some(WinBounds { x: pos.x, y: pos.y, w: sz.width, h: sz.height })
}

#[tauri::command]
fn win_set_bounds(window: tauri::WebviewWindow, x: f64, y: f64, w: f64, h: f64) {
    let nw = w.max(280.0);
    let nh = h.max(220.0);
    let _ = window.set_position(tauri::Position::Logical(tauri::LogicalPosition::new(x, y)));
    let _ = window.set_size(tauri::Size::Logical(tauri::LogicalSize::new(nw, nh)));
}

#[tauri::command]
fn preview_status(details: String) {
    if preview() { let _ = fs::write(resolve_app_data_dir().join("status.txt"), details); }
}
fn preview() -> bool { std::env::current_exe().ok().and_then(|p| p.parent().map(|d| d.join("preview.flag").exists())).unwrap_or(false) }
#[tauri::command]
fn is_marker_preview() -> bool { preview() }

// Explicit, read-only preview. Old VISE snapshots have no slot ID, so they
// must never be consumed as an automatic update for the current playthrough.
#[tauri::command]
fn last_vise_stats(state: State<'_, Arc<SharedApp>>) -> Result<String, String> {
    let path = state.vise_dir.lock().map_err(|_| "busy")?
        .join("scripts").join(".data").join("leonida_stats.json");
    let mut text = String::new();
    fs::File::open(path).and_then(|f| f.take(1_000_001).read_to_string(&mut text))
        .map_err(|_| "missing")?;
    if text.len() > 1_000_000 { return Err("size".into()); }
    Ok(text)
}

mod geometry;
mod marker_feed;
mod open_save;
mod vicenav;
include!("screens.inc");
fn main() {
    let app_data_dir = resolve_app_data_dir();
    let data_dir = resolve_data_dir();
    let _ = fs::create_dir_all(&app_data_dir);
    let default_vise = detect_default_vise_dir(&app_data_dir);
    let host_cfg = load_host_config(&app_data_dir);

    let shared = Arc::new(SharedApp {
        live_state: Mutex::new(LiveState::default()),
        actions: Mutex::new(tracker::Actions::default()),
        vise_dir: Mutex::new(default_vise),
        watcher_reset: Mutex::new(false),
        data_dir: data_dir.clone(),
        app_data_dir,
        host_running: Arc::new(AtomicBool::new(false)),
        host_stop: Mutex::new(None),
        host_port: AtomicU16::new(host_cfg.port),
        host_auto_start: Mutex::new(host_cfg.auto_start),
        float_state: Mutex::new(FloatState::default()),
    });

    let shared_for_setup = shared.clone();
    let data_dir_for_proto = data_dir;
    let photos_dir_for_proto = shared.app_data_dir.join("photos");

    tauri::Builder::default()
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        if let Some(win) = app.get_webview_window("main") {
                            let is_min = win.is_minimized().unwrap_or(false);
                            let is_vis = win.is_visible().unwrap_or(true);
                            let is_foc = win.is_focused().unwrap_or(false);
                            if is_min || !is_vis {
                                let _ = win.unminimize();
                                let _ = win.show();
                                let _ = win.set_focus();
                            } else if is_foc {
                                let _ = win.minimize();
                            } else {
                                let _ = win.show();
                                let _ = win.set_focus();
                            }
                        }
                    }
                })
                .build(),
        )
        .manage(shared)
        .register_asynchronous_uri_scheme_protocol("mapdata", move |_ctx, req, responder| {
            // WebView2 invokes the handler on the UI thread. The map requests at
            // most 10 chunks concurrently. Move disk reads and VMG1 decoding off it.
            let data = data_dir_for_proto.clone();
            let photos = photos_dir_for_proto.clone();
            let path = req.uri().path().replace("%20", " ");
            tauri::async_runtime::spawn_blocking(move || {
                responder.respond(map_response(&data, &photos, &path));
            });
        })
        .setup(move |app| {
            {
                let scripts_dir = shared_for_setup.vise_dir.lock().unwrap().join("scripts");
                if !preview() && scripts_dir.join("leonida_phone.luau").is_file() && !phone_script_up_to_date(&scripts_dir) {
                    let _ = install_phone_files(&scripts_dir);
                }
                write_phone_sync(&shared_for_setup.app_data_dir, &scripts_dir);
            }
            start_vise_watcher(app.handle().clone(), shared_for_setup.clone());
            if *shared_for_setup.host_auto_start.lock().unwrap() {
                let p = shared_for_setup.host_port.load(Ordering::SeqCst);
                let _ = spawn_lan_host(app.handle().clone(), shared_for_setup.clone(), p);
            }
            // Register global hotkey Ctrl+Shift+M to show/hide Mapa de Leonida from inside any game
            let sc = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyM);
            if !preview() {let _ = app.global_shortcut().register(sc);}
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            preview_status,
            is_marker_preview,
            marker_feed::marker_state,
            marker_feed::save_marker_state,
            marker_feed::fetch_markers,
            vicenav::cloud_request,
            vicenav::tracker_export,
            open_save::save_sources,
            open_save::watched_save,
            open_save::roots::save_folders,
            open_save::roots::choose_save_folder,
            open_save::roots::forget_save_folder,
            open_save::choose_open_save,
            open_save::read_open_save,
            last_vise_stats,
            get_live_state,
            tracker::start_collections,
            tracker::vise_history,
            set_waypoint,
            get_mod_status,
            pick_vise_folder,
            pick_game_exe,
            launch_game,
            install_mod,
            uninstall_mod,
            install_phone_mod,
            uninstall_phone_mod,
            vault::checkpoint,vault::checkpoints,vault::restore_checkpoint,vault::read_component,vault::write_component,vault::export_feedback,
            marker_feed::fetch_component,capture_demo,
            load_progress,
            save_progress,
            save_poi_photo,
            delete_poi_photo,
            list_poi_photos,
            set_always_on_top,
            set_window_opacity,
            toggle_floating_mode,
            get_local_update_info,
            get_host_status,
            start_lan_host,
            stop_lan_host,
            set_host_auto_start,
            open_firewall_port,
            win_get_bounds,
            win_set_bounds,
            open_external_url,
        ])
        .run(tauri::generate_context!())
        .expect("Error ejecutando Mapa de Leonida - GTA VI");
}
