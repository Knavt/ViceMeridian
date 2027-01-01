//! Opt-in desktop integrations. Never expose the account, filenames, notes or raw saves.
use super::{preview, vault, SharedApp};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::{Read, Write},
    net::{TcpListener, TcpStream},
    path::Path,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    thread,
    time::Duration,
};

#[derive(Deserialize, Serialize, Clone)]
pub struct Point {
    id: String,
    title: String,
    x: f64,
    y: f64,
    z: f64,
    color: u32,
    sprite: String,
    #[serde(default)]
    art: String,
}
#[derive(Deserialize, Serialize, Clone)]
pub struct Frame {
    seq: String,
    pins: Vec<Point>,
    x: f64,
    y: f64,
    live: bool,
    found: u32,
    total: u32,
    cars: u32,
    cards: u32,
    notice: String,
    until: u64,
    controls: bool,
    blips: bool,
    palette: bool,
}
impl Frame {
    fn check(&self) -> Result<(), String> {
        let mut ids = std::collections::BTreeSet::new();
        if self.seq.len() != 16
            || !self.seq.bytes().all(|c| c.is_ascii_hexdigit())
            || self.pins.len() > 48
            || self.notice.len() > 1600
            || self.pins.iter().any(|p| {
                p.id.trim().is_empty()
                    || p.id.len() > 200
                    || p.id.chars().any(char::is_control)
                    || !ids.insert(p.id.as_str())
                    || p.title.len() > 500
                    || p.color > 0xFFFFFF
                    || p.sprite.len() > 100
                    || p.art.len() > 64
                    || !p.art.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
                    || (!p.sprite.is_empty()
                        && (!p.sprite.starts_with("blip_")
                            || !p.sprite.bytes().all(|b| {
                                b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_'
                            })))
                    || [p.x, p.y, p.z]
                        .iter()
                        .any(|n| !n.is_finite() || n.abs() > 100000.)
            })
        {
            return Err("Invalid map data".into());
        }
        Ok(())
    }
    fn script(&self) -> String {
        let mut pins = String::new();
        for p in &self.pins {
            pins += &format!(
                "{{id={},name={},x={},y={},z={},color=0x{:06X},sprite={},art={}}},\n",
                super::lua_quote(&p.id),
                super::lua_quote(&p.title),
                p.x,
                p.y,
                p.z,
                p.color,
                super::lua_quote(&p.sprite),
                super::lua_quote(&p.art)
            );
        }
        let msg = if self.until > super::now_ms() {
            &self.notice
        } else {
            ""
        };
        format!("{HEADER}local data={{seq=\"{}\",controls={},blips={},palette={},notice={},untilMs={},pins={{\n{pins}}}}}\n{SENDER}",
            self.seq,self.controls,self.blips,self.palette,super::lua_quote(msg),self.until)
    }
}
const BRIDGE: &str = concat!(
    include_str!("game-icons.inc"),
    "\n",
    include_str!("../../mod/vicemeridian_beta.luau")
);
const HEADER: &str = "-- ViceMeridian Beta / generated feed 1\n";
const SENDER: &str = r#"local sent = false
vise.events.on("vm_beta:request",function() sent=false end)
vise.on_tick(function()
    if not sent then
        sent=true
        vise.events.emit("vm_beta:frame",data)
    end
end)
"#;
static GAME: Mutex<()> = Mutex::new(());
fn read_optional_file(path: &Path) -> Result<Option<Vec<u8>>, String> {
    match fs::read(path) {
        Ok(bytes) => Ok(Some(bytes)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}
fn set_feed_file(path: &Path, bytes: Option<&[u8]>) -> Result<(), String> {
    match bytes {
        Some(data) => vault::replace(path, data),
        None => fs::remove_file(path).map_err(|e| e.to_string()),
    }
}
fn install(scripts: &Path, packet: Option<&str>) -> Result<(), String> {
    install_with_manifest(scripts, packet, set_feed_file)
}
fn install_with_manifest(
    scripts: &Path,
    packet: Option<&str>,
    set_manifest: impl FnOnce(&Path, Option<&[u8]>) -> Result<(), String>,
) -> Result<(), String> {
    let ui = scripts.join("vicemeridian_beta.luau");
    let feed = scripts.join("vicemeridian_beta_feed.luau");
    let manifest = scripts.join("vicemeridian_beta.sha256");
    use sha2::{Digest, Sha256};
    let digest = |s: &[u8]| {
        Sha256::digest(s)
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect::<String>()
    };
    // Only touch our unmodified files, including the dynamically written data script.
    // Accept only shipped bridges through 2.2.10 after normalizing Git line endings.
    let old = read_optional_file(&ui)?
        .map(String::from_utf8)
        .transpose()
        .map_err(|_| "ViceMeridian · file conflict")?
        .map(|s| s.replace("\r\n", "\n"));
    let current = old.as_deref() == Some(BRIDGE.replace("\r\n", "\n").as_str());
    let previous = read_optional_file(&feed)?;
    let previous_hash = previous.as_deref().map(digest);
    let manifest_bytes = read_optional_file(&manifest)?;
    if (!current
        && old.as_ref().is_some_and(|s| {
            !matches!(
                digest(s.as_bytes()).as_str(),
                "3aae4d4cb4c594bbdb155ddf787c12f5f04a0163109f29dfc584cbfe43ddc7f0"
                    | "3b9f34a3b08ba469419a05c6925cdac5a6a21b791e697892ce7475609d40f6d5"
                    | "ee66beb8627e735954c3841e557abba6f08fdd6e809c6e1786eaa402dcc3fab0"
            )
        }))
        || previous
            .as_ref()
            .is_some_and(|b| !b.starts_with(HEADER.as_bytes()))
        || manifest_bytes.as_deref() != previous_hash.as_deref().map(str::as_bytes)
    {
        return Err("ViceMeridian · file conflict".into());
    }
    if packet.is_some() && !current {
        vault::replace(&ui, BRIDGE.as_bytes())?;
    }
    if previous.is_some() || packet.is_some() {
        let next = packet.map(str::as_bytes);
        let next_hash = next.map(digest);
        set_feed_file(&feed, next)?;
        if let Err(error) = set_manifest(&manifest, next_hash.as_deref().map(str::as_bytes)) {
            // The watcher may have the manifest locked. Restore the verified
            // feed only if nobody changed either file during this update.
            if read_optional_file(&manifest)? != manifest_bytes
                || read_optional_file(&feed)?.as_deref() != next
            {
                return Err("ViceMeridian · file conflict".into());
            }
            set_feed_file(&feed, previous.as_deref())?;
            return Err(error);
        }
    }
    if packet.is_none() && old.is_some() {
        fs::remove_file(ui).map_err(|e| e.to_string())?;
    }
    Ok(())
}
#[tauri::command]
pub fn beta_feed(
    state: tauri::State<'_, Arc<SharedApp>>,
    frame: Option<Frame>,
) -> Result<(), String> {
    let _lock = GAME.lock().map_err(|_| "Busy")?;
    let dir = state.source.lock().map_err(|_| "Busy")?.dir.clone();
    if preview() || !dir.is_absolute() || !dir.join("scripts").is_dir() {
        return Err("VISE · scripts".into());
    }
    if let Some(f) = frame {
        if !super::detect_vise_loader(&dir) || !dir.join("scripts/lib/game_ui.luau").is_file() {
            return Err("VISE · game_ui".into());
        }
        if !super::check_watch_enabled(&dir) {
            return Err("VISE · watch_scripts".into());
        }
        f.check()?;
        install(&dir.join("scripts"), Some(&f.script()))
    } else {
        install(&dir.join("scripts"), None)
    }
}

// OBS reads a single immutable snapshot per request. No LAN binding, CORS or filesystem access.
struct Widget {
    url: String,
    running: Arc<AtomicBool>,
    state: Arc<Mutex<Vec<u8>>>,
}
static OBS: Mutex<Option<Widget>> = Mutex::new(None);
const PAGE: &str = include_str!("beta-widget.html");
fn request(
    socket: &mut TcpStream,
    host: &str,
    prefix: &str,
    state: &Mutex<Vec<u8>>,
) -> std::io::Result<()> {
    socket.set_read_timeout(Some(Duration::from_millis(400)))?;
    socket.set_write_timeout(Some(Duration::from_millis(400)))?;
    let mut buf = [0u8; 4096];
    let mut n = 0;
    while n < buf.len() {
        let size = socket.read(&mut buf[n..])?;
        if size == 0 {
            return Ok(());
        }
        n += size;
        if buf[..n].windows(4).any(|s| s == b"\r\n\r\n") {
            break;
        }
    }
    let raw = String::from_utf8_lossy(&buf[..n]);
    let mut lines = raw.lines();
    let path = lines
        .next()
        .and_then(|l| l.strip_prefix("GET "))
        .and_then(|s| s.split_whitespace().next())
        .and_then(|s| s.strip_prefix(prefix));
    let valid = lines.any(|l| {
        l.split_once(':')
            .is_some_and(|(k, v)| k.eq_ignore_ascii_case("host") && v.trim() == host)
    });
    let (code, kind, body) = match (valid, path) {
        (true, Some("state.json")) => ("200 OK", "application/json", state.lock().unwrap().clone()),
        (true, Some("map" | "progress" | "album" | "alerts")) => {
            ("200 OK", "text/html", PAGE.as_bytes().to_vec())
        }
        _ => ("404 Not Found", "text/plain", vec![]),
    };
    write!(socket,"HTTP/1.1 {code}\r\nContent-Type: {kind}; charset=utf-8\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'\r\n\r\n",body.len())?;
    socket.write_all(&body)
}
fn start(token: &str) -> Result<Widget, String> {
    if token.len() != 32 || !token.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("OBS key".into());
    }
    let host = "127.0.0.1:8791";
    let listener = TcpListener::bind(host).map_err(|e| e.to_string())?;
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let prefix = format!("/{token}/");
    let url = format!("http://{host}{prefix}");
    let running = Arc::new(AtomicBool::new(true));
    let state = Arc::new(Mutex::new(b"{}".to_vec()));
    let obs = Widget {
        url,
        running: running.clone(),
        state: state.clone(),
    };
    thread::spawn(move || {
        while running.load(Ordering::Relaxed) {
            match listener.accept() {
                Ok((mut socket, _)) => {
                    let _ = request(&mut socket, host, &prefix, &state);
                }
                Err(_) => thread::sleep(Duration::from_millis(35)),
            }
        }
    });
    Ok(obs)
}
#[tauri::command]
pub fn beta_widget(token: Option<String>, frame: Option<Frame>) -> Result<String, String> {
    let mut obs = OBS.lock().map_err(|_| "Busy")?;
    let Some(token) = token else {
        if let Some(w) = obs.take() {
            w.running.store(false, Ordering::Relaxed)
        }
        return Ok(String::new());
    };
    if let Some(f) = frame.as_ref() {
        f.check()?
    }
    if obs.is_none() {
        *obs = Some(start(&token)?)
    }
    let w = obs.as_ref().unwrap();
    if let Some(f) = frame {
        *w.state.lock().unwrap() = serde_json::to_vec(&f).map_err(|e| e.to_string())?
    }
    Ok(w.url.clone())
}

#[cfg(test)]
#[path = "beta_tests.rs"]
mod tests;
