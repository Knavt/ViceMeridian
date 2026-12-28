use super::*;
use std::net::{Ipv4Addr, TcpListener, TcpStream};
use std::sync::atomic::AtomicUsize;
use std::sync::mpsc;
use std::time::Instant;

const REQUEST_LIMIT: usize = 2 * 1024 * 1024;
const PAIR_PAGE: &[u8] = include_bytes!("lan-pair.html");

struct Attempts {
    start: Instant,
    failed: u8,
}

pub(super) struct Session {
    ip: Ipv4Addr,
    prefix: u8,
    port: u16,
    pin: String,
    token: String,
    attempts: Mutex<Attempts>,
    active: AtomicBool,
    clients: AtomicUsize,
    pending: Mutex<std::collections::HashMap<usize, mpsc::Sender<String>>>,
    worker: Mutex<Option<std::thread::JoinHandle<()>>>,
}

impl Session {
    fn create(ip: Ipv4Addr, prefix: u8, port: u16) -> Result<Self, String> {
        let mut bytes = [0u8; 36];
        getrandom::fill(&mut bytes).map_err(|_| "Cannot generate pairing code")?;
        let pin = format!(
            "{:06}",
            u32::from_le_bytes(bytes[..4].try_into().unwrap()) % 1_000_000
        );
        let token = bytes[4..].iter().map(|v| format!("{v:02x}")).collect();
        Ok(Self {
            ip,
            prefix,
            port,
            pin,
            token,
            attempts: Mutex::new(Attempts {
                start: Instant::now(),
                failed: 0,
            }),
            active: AtomicBool::new(true),
            clients: AtomicUsize::new(0),
            pending: Mutex::new(std::collections::HashMap::new()),
            worker: Mutex::new(None),
        })
    }
    fn network(&self) -> Ipv4Addr {
        Ipv4Addr::from(u32::from(self.ip) & (u32::MAX << (32 - self.prefix)))
    }
    fn accepts(&self, peer: Ipv4Addr) -> bool {
        if self.ip.is_loopback() {
            return peer == self.ip;
        }
        peer.is_private()
            && u32::from(peer) & (u32::MAX << (32 - self.prefix)) == u32::from(self.network())
    }
    fn pair(&self, input: &[u8]) -> u16 {
        let mut limit = self.attempts.lock().unwrap();
        if limit.start.elapsed().as_secs() >= 60 {
            *limit = Attempts {
                start: Instant::now(),
                failed: 0,
            };
        }
        if limit.failed >= 5 {
            return 429;
        }
        if input == self.pin.as_bytes() {
            limit.failed = 0;
            200
        } else {
            limit.failed += 1;
            401
        }
    }
    fn stop(&self) {
        self.active.store(false, Ordering::SeqCst);
        self.pending.lock().unwrap().clear();
        if let Some(thread) = self.worker.lock().unwrap().take() {
            let _ = thread.join();
        }
    }
}

fn rule_name(ip: Ipv4Addr, port: u16) -> String {
    format!("ViceMeridian Wi-Fi ({port}) {ip}")
}

fn check_firewall_rule(ip: Ipv4Addr, port: u16) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let name = rule_name(ip, port);
        return std::process::Command::new("netsh.exe")
            .args([
                "advfirewall",
                "firewall",
                "show",
                "rule",
                &format!("name={name}"),
            ])
            .creation_flags(0x08000000)
            .output()
            .is_ok_and(|out| {
                out.status.success() && String::from_utf8_lossy(&out.stdout).contains(&name)
            });
    }
    #[cfg(not(windows))]
    false
}

fn status(shared: &SharedApp) -> HostStatus {
    let session = shared
        .lan_host
        .lock()
        .unwrap()
        .clone()
        .filter(|s| s.active.load(Ordering::SeqCst));
    let running = session.is_some();
    let addr = session.as_ref().map(|h| h.ip).or_else(lan_ip::detect);
    let port = session
        .as_ref()
        .map(|h| h.port)
        .unwrap_or_else(|| shared.host_port.load(Ordering::SeqCst));
    let lan_ip = addr.map(|a| a.to_string()).unwrap_or_default();
    let server_url = addr
        .map(|a| format!("http://{a}:{port}"))
        .unwrap_or_default();
    let mobile_url = addr
        .map(|_| format!("{server_url}/mobile"))
        .unwrap_or_default();
    let pin = session.as_ref().map(|s| s.pin.clone()).unwrap_or_default();
    let pair_url = if running {
        format!("{mobile_url}#pin={pin}")
    } else {
        String::new()
    };
    let auto_start = *shared.host_auto_start.lock().unwrap();
    let firewall_open = addr.is_some_and(|a| check_firewall_rule(a, port));
    HostStatus {
        running,
        port,
        lan_ip,
        server_url,
        mobile_url,
        pair_url,
        pin,
        auto_start,
        firewall_open,
        has_mobile_ui: true,
    }
}

fn header<'a>(headers: &'a str, name: &str) -> Option<&'a str> {
    headers
        .lines()
        .skip(1)
        .filter_map(|l| l.split_once(':'))
        .find(|(k, _)| k.trim().eq_ignore_ascii_case(name))
        .map(|(_, v)| v.trim())
}

fn authenticated(headers: &str, session: &Session) -> bool {
    header(headers, "Cookie").is_some_and(|s| {
        s.split(';').any(|kv| {
            kv.trim()
                .split_once('=')
                .is_some_and(|(k, v)| k == "vm_pair" && v == session.token)
        })
    })
}

fn serve_ui(app: &tauri::AppHandle, stream: &mut TcpStream, name: &str) {
    if let Some(asset) = app.asset_resolver().get_for_scheme(name.to_owned(), false) {
        write_http_response(
            stream,
            "200 OK",
            mime_for_path(Path::new(name)),
            asset.bytes(),
            "",
        );
    } else {
        write_http_response(stream, "404 Not Found", "text/plain", b"Not found", "");
    }
}
fn static_module(path: &str) -> bool {
    let Some(name) = path.strip_prefix('/') else {
        return false;
    };
    !name.is_empty()
        && name.len() < 80
        && !name.contains("..")
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
        && matches!(
            name.rsplit_once('.'),
            Some((_, "js" | "mjs" | "svg" | "json" | "css"))
        )
}
fn handle(
    mut stream: TcpStream,
    shared: &Arc<SharedApp>,
    app: &tauri::AppHandle,
    session: &Session,
) {
    // Winsock inherits the listening socket's nonblocking flag. A worker
    // needs blocking I/O with timeouts to deliver the entire map catalog.
    if stream.set_nonblocking(false).is_err() {
        return;
    }
    let _ = stream.set_read_timeout(Some(Duration::from_secs(6)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(25)));
    let mut buf = Vec::with_capacity(4096);
    let mut tmp = [0; 4096];
    let end = loop {
        let n = match stream.read(&mut tmp) {
            Ok(0) | Err(_) => return,
            Ok(n) => n,
        };
        buf.extend_from_slice(&tmp[..n]);
        if let Some(i) = buf.windows(4).position(|q| q == b"\r\n\r\n") {
            break i + 4;
        }
        if buf.len() > 16384 {
            return;
        }
    };
    let headers = String::from_utf8_lossy(&buf[..end]);
    let mut parts = headers.lines().next().unwrap_or("").split_whitespace();
    let method = parts.next().unwrap_or("");
    let path_only = parts.next().unwrap_or("").split('?').next().unwrap_or("");
    let port = session.port;
    let host = format!("{}:{port}", session.ip);
    let origin = format!("http://{host}");
    let deny = |stream: &mut TcpStream| {
        write_http_response(stream, "403 Forbidden", "text/plain", b"Access denied", "")
    };
    if header(&headers, "Host") != Some(host.as_str())
        || header(&headers, "Origin").is_some_and(|o| o != origin)
        || !matches!(method, "GET" | "POST")
        || (method == "POST" && header(&headers, "Origin") != Some(origin.as_str()))
    {
        return deny(&mut stream);
    }
    if path_only == "/favicon.ico" {
        return write_http_response(&mut stream, "204 No Content", "image/x-icon", b"", "");
    }
    let home = matches!(
        path_only,
        "/" | "/dashboard" | "/mobile" | "/mobile/" | "/ui/mobile/index.html"
    );
    let pairing = method == "POST" && path_only == "/pair";
    if !pairing && !authenticated(&headers, session) {
        if home && method == "GET" {
            return write_http_response(
                &mut stream,
                "200 OK",
                "text/html; charset=utf-8",
                PAIR_PAGE,
                "",
            );
        }
        return write_http_response(
            &mut stream,
            "401 Unauthorized",
            "text/plain",
            b"Pair this device first",
            "",
        );
    }
    if method == "POST" && !matches!(path_only, "/api/waypoint" | "/api/progress" | "/pair") {
        return deny(&mut stream);
    }
    let limit = if pairing { 6 } else { REQUEST_LIMIT };
    let mut body = vec![];
    if method == "POST" {
        let Some(size) = header(&headers, "Content-Length")
            .and_then(|v| v.parse::<usize>().ok())
            .filter(|&n| n <= limit)
        else {
            return deny(&mut stream);
        };
        body.extend_from_slice(&buf[end..]);
        if body.len() > size {
            return deny(&mut stream);
        }
        let n = body.len();
        body.resize(size, 0);
        if stream.read_exact(&mut body[n..]).is_err() {
            return;
        }
    }
    if !session.active.load(Ordering::SeqCst) {
        return deny(&mut stream);
    }
    if pairing {
        return match session.pair(&body) {
            200 => write_http_response(
                &mut stream,
                "200 OK",
                "text/plain",
                b"OK",
                &format!(
                    "Set-Cookie: vm_pair={}; Path=/; HttpOnly; SameSite=Strict\r\n",
                    session.token
                ),
            ),
            429 => write_http_response(
                &mut stream,
                "429 Too Many Requests",
                "text/plain",
                b"Try again later",
                "Retry-After: 60\r\n",
            ),
            _ => write_http_response(
                &mut stream,
                "401 Unauthorized",
                "text/plain",
                b"Check code",
                "",
            ),
        };
    }
    if home {
        return serve_ui(app, &mut stream, "lan-mobile.html");
    }
    if path_only == "/data/catalog/current.json" {
        let current = catalog_db::current();
        return write_http_response(
            &mut stream,
            if current.is_some() { "200 OK" } else { "204 No Content" },
            "application/json",
            &current.unwrap_or_default(),
            "",
        );
    }
    if static_module(path_only) {
        return serve_ui(app, &mut stream, &path_only[1..]);
    }
    if path_only == "/api/ping" {
        let msg = serde_json::json!({"ok":true,"app":"ViceMeridian PC","embedded":true,"server_url":origin});
        return write_http_response(
            &mut stream,
            "200 OK",
            "application/json",
            msg.to_string().as_bytes(),
            "",
        );
    }
    if matches!(path_only, "/api/pos" | "/api/live/once") {
        let mut gps = shared.live_state.lock().unwrap().clone();
        gps.log_path.clear();
        let bytes = serde_json::to_vec(&gps).unwrap_or_default();
        return write_http_response(&mut stream, "200 OK", "application/json", &bytes, "");
    }
    if path_only == "/api/waypoint" && method == "POST" {
        let Ok(v) = serde_json::from_slice::<serde_json::Value>(&body) else {
            return deny(&mut stream);
        };
        let x = v["x"].as_f64().filter(|q| (-11000.0..=4900.0).contains(q));
        let y = v["y"].as_f64().filter(|q| (-8500.0..=9600.0).contains(q));
        let z = v["z"].as_f64().filter(|q| (-600.0..=2000.0).contains(q));
        let name = v["name"]
            .as_str()
            .map(|s| s.chars().filter(|c| !c.is_control()).take(80).collect());
        let res = set_waypoint(
            app.state(),
            x,
            y,
            z,
            name,
            v["clear"].as_bool(),
            v["liveOnly"].as_bool(),
        );
        let out = serde_json::json!({"ok":res.ok,"live":res.live,"seq":res.seq,"mode":res.mode});
        return write_http_response(
            &mut stream,
            "200 OK",
            "application/json",
            out.to_string().as_bytes(),
            "",
        );
    }

    if path_only == "/api/manifest" {
        let m = build_embedded_manifest(shared, port, app, session.ip);
        return write_http_response(
            &mut stream,
            "200 OK",
            "application/json",
            m.to_string().as_bytes(),
            "",
        );
    }
    if path_only == "/api/progress" {
        let _write = shared.progress_lock.lock().unwrap();
        let mut cur = match fs::read(shared.app_data_dir.join("progreso.json")) {
            Ok(bytes) => match serde_json::from_slice::<serde_json::Value>(&bytes) {
                Ok(obj) if obj.is_object() => obj,
                _ => {
                    return write_http_response(
                        &mut stream,
                        "500 Error",
                        "text/plain",
                        b"Cannot read progress",
                        "",
                    )
                }
            },
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => serde_json::json!({}),
            Err(_) => {
                return write_http_response(
                    &mut stream,
                    "500 Error",
                    "text/plain",
                    b"Cannot read progress",
                    "",
                )
            }
        };
        if method == "POST" {
            let Ok(inc) = serde_json::from_slice::<serde_json::Value>(&body) else {
                return deny(&mut stream);
            };
            let run = active_run(&cur).to_owned();
            if !same_run(&cur, &inc) {
                return write_http_response(&mut stream, "409 Conflict", "text/plain", b"profile", "");
            }
            // Validate under the same lock as profile writes. Only the active
            // desktop may commit this delta: it also sees pending note edits,
            // manual exclusions and queued saves absent from the file.
            if !notes_match(&cur, &inc) {
                return write_http_response(&mut stream, "409 Conflict", "text/plain", b"notes", "");
            }
            if !merge_progress(&mut cur, &inc) {
                return deny(&mut stream);
            }
            drop(_write);
            if !session.active.load(Ordering::SeqCst) {
                return deny(&mut stream);
            }
            static NEXT: AtomicUsize = AtomicUsize::new(1);
            let request = NEXT.fetch_add(1, Ordering::Relaxed);
            let (tx, rx) = mpsc::channel();
            session.pending.lock().unwrap().insert(request, tx);
            let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64;
            let event = serde_json::json!({"request":request,"run":run,"delta":inc,"expires":now+4500});
            let reply = app.emit("leonida-progress-sync", event).ok()
                .and_then(|_| rx.recv_timeout(Duration::from_secs(5)).ok());
            session.pending.lock().unwrap().remove(&request);
            match reply.as_deref() {
                Some("ok") => (),
                Some("profile") => return write_http_response(&mut stream, "409 Conflict", "text/plain", b"profile", ""),
                Some("notes") => return write_http_response(&mut stream, "409 Conflict", "text/plain", b"notes", ""),
                _ => return write_http_response(&mut stream, "503 Unavailable", "text/plain", b"Sync not confirmed", ""),
            }
            let _read = shared.progress_lock.lock().unwrap();
            let Some(saved) = fs::read(shared.app_data_dir.join("progreso.json")).ok()
                .and_then(|bytes| serde_json::from_slice::<serde_json::Value>(&bytes).ok()) else {
                return write_http_response(&mut stream, "500 Error", "text/plain", b"Cannot read progress", "");
            };
            if active_run(&saved) != run || !session.active.load(Ordering::SeqCst) {
                return write_http_response(&mut stream, "409 Conflict", "text/plain", b"profile", "");
            }
            cur = saved;
        }
        // Never send credentials, cloud links, other profiles, local paths or photos.
        let view = serde_json::json!({"ok":true,"run":active_run(&cur),"found":cur["found"],"notes":cur["notes"],"markers":cur["markers"]});
        return write_http_response(
            &mut stream,
            "200 OK",
            "application/json",
            view.to_string().as_bytes(),
            "",
        );
    }
    if path_only == "/download/android" {
        if let Some(apk) = find_apk_path(shared) {
            return stream_file_http(
                &mut stream,
                &apk,
                "application/vnd.android.package-archive",
                Some("ViceMeridian.apk"),
            );
        }
    }
    let rel = path_only
        .strip_prefix("/data/")
        .or_else(|| path_only.strip_prefix("/salida/mapa_3d_oficial/"))
        .or_else(|| {
            path_only
                .strip_prefix("/mobile/")
                .filter(|p| p.starts_with("vendor/"))
        })
        .or_else(|| {
            path_only
                .strip_prefix('/')
                .filter(|p| p.starts_with("vendor/"))
        });
    if let Some(rel) = rel {
        let name = url_decode_basic(rel);
        if allowed_data(&name) {
            if let Some(path) = safe_join(&shared.data_dir, &name) {
                if path.extension().is_some_and(|e| e == "bin") {
                    if let Ok(data) = geometry::read(&path) {
                        return write_http_response(
                            &mut stream,
                            "200 OK",
                            "application/octet-stream",
                            &data,
                            "",
                        );
                    }
                } else {
                    return stream_file_http(&mut stream, &path, mime_for_path(&path), None);
                }
            }
        }
    }
    write_http_response(&mut stream, "404 Not Found", "text/plain", b"Not found", "");
}
fn allowed_data(name: &str) -> bool {
    if matches!(
        name,
        "manifest.json"
            | "pois.json"
            | "labels_es.json"
            | "streets.json"
            | "county_borders.json"
            | "i18n_en.json"
    ) {
        return true;
    }
    let Some((kind, file)) = name.split_once('/') else {
        return false;
    };
    if file.contains("..") || file.contains(['\\', '/', ':', '\0']) {
        return false;
    }
    match kind {
        "base" | "bld" => file.ends_with(".bin"),
        "vendor" => matches!(
            file,
            "three.module.js" | "MapControls.js" | "OrbitControls.js"
        ),
        "icons" | "refs" => matches!(
            file.rsplit_once('.'),
            Some((_, "png" | "webp" | "jpg" | "jpeg" | "svg"))
        ),
        _ => false,
    }
}
#[tauri::command]
pub(super) fn finish_lan_progress(state: State<'_, Arc<SharedApp>>, request: usize, outcome: String) {
    if let Some(host) = state.lan_host.lock().unwrap().as_ref() {
        if let Some(tx) = host.pending.lock().unwrap().remove(&request) {
            let _ = tx.send(outcome);
        }
    }
}
fn active_run(profile: &serde_json::Value) -> &str {
    profile["activeRun"].as_str().filter(|id| !id.is_empty()).unwrap_or("default")
}
fn same_run(profile: &serde_json::Value, inc: &serde_json::Value) -> bool {
    match inc.get("run") {
        Some(id) => id.as_str() == Some(active_run(profile)),
        // Pre-2.2.6 clients have no run ID. They can only add to the
        // original profile before any additional playthroughs exist.
        None => active_run(profile) == "default"
            && profile["otherRuns"].as_object().is_none_or(|runs| runs.is_empty()),
    }
}
fn notes_match(profile: &serde_json::Value, inc: &serde_json::Value) -> bool {
    let Some(notes) = inc["notes"].as_object() else { return false };
    notes.iter().all(|(id, next)| {
        let prior = &inc["prior"][id];
        let current = &profile["notes"][id];
        // A missing key is never a deletion. Null explicitly removes a
        // previously observed string. Repeating a lost response is safe.
        (next.is_string() || (next.is_null() && prior.is_string()))
            && (current == prior || current == next)
    })
}
fn merge_progress(cur: &mut serde_json::Value, inc: &serde_json::Value) -> bool {
    use serde_json::json;
    use std::collections::HashSet;
    let valid = |s: &str| {
        !s.is_empty()
            && s.len() <= 150
            && s.bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"-_".contains(&b))
            && !matches!(s, "__proto__" | "constructor" | "prototype")
    };
    let (Some(found), Some(notes), Some(markers)) = (
        inc["found"].as_array(),
        inc["notes"].as_object(),
        inc["markers"].as_array(),
    ) else {
        return false;
    };
    if found.len() > 20000 || notes.len() > 20000 || markers.len() > 2000 {
        return false;
    }
    if cur["found"].is_null() {
        cur["found"] = json!([])
    }
    if cur["markers"].is_null() {
        cur["markers"] = json!([])
    }
    if cur["notes"].is_null() {
        cur["notes"] = json!({})
    }
    let Some(list) = cur["found"].as_array_mut() else {
        return false;
    };
    let mut seen: HashSet<String> = list
        .iter()
        .filter_map(|v| v.as_str().map(str::to_owned))
        .collect();
    for value in found {
        let Some(id) = value.as_str().filter(|s| valid(s)) else {
            return false;
        };
        if seen.insert(id.into()) {
            list.push(value.clone())
        }
    }
    let Some(map) = cur["notes"].as_object_mut() else {
        return false;
    };
    for (id, v) in notes {
        if !valid(id) || !(v.is_null() || v.as_str().is_some_and(|s| s.len() <= 16384)) {
            return false;
        }
        if v.is_null() {
            map.remove(id);
        } else {
            map.insert(id.clone(), v.clone());
        }
    }
    let Some(pins) = cur["markers"].as_array_mut() else {
        return false;
    };
    for m in markers {
        let Some(name) = m["name"].as_str().filter(|s| s.chars().count() <= 80) else {
            return false;
        };
        if !m["x"]
            .as_f64()
            .is_some_and(|x| (-11000.0..=4900.0).contains(&x))
            || !m["y"]
                .as_f64()
                .is_some_and(|y| (-8500.0..=9600.0).contains(&y))
            || !(m["z"].is_null() || m["z"].is_number())
            || !m.as_object().is_some_and(|obj| {
                obj.keys()
                    .all(|k| matches!(k.as_str(), "name" | "x" | "y" | "z"))
            })
        {
            return false;
        }
        if !pins
            .iter()
            .any(|p| p["x"] == m["x"] && p["y"] == m["y"] && p["name"] == name)
        {
            pins.push(m.clone())
        }
    }
    true
}

pub(super) fn spawn_lan_host(
    app: tauri::AppHandle,
    shared: Arc<SharedApp>,
    port: u16,
) -> Result<(), String> {
    if port < 1024 {
        return Err("Invalid port".into());
    }
    // Test copies must never publish a fixture profile to the LAN.
    let (ip, prefix) = if preview() {
        (Ipv4Addr::LOCALHOST, 8)
    } else {
        let ip = lan_ip::detect().ok_or("No LAN address")?;
        (ip, lan_ip::prefix(ip).ok_or("No LAN address")?)
    };
    let mut state = shared.lan_host.lock().unwrap();
    if let Some(old) = state.as_ref() {
        if old.ip == ip && old.port == port && old.active.load(Ordering::SeqCst) {
            return Ok(());
        }
        old.stop();
    }
    *state = None;
    let listener = TcpListener::bind((ip, port)).map_err(|_| format!("Port {port} unavailable"))?;
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let session = Arc::new(Session::create(ip, prefix, port)?);
    let worker = session.clone();
    let data = shared.clone();
    let run = std::thread::Builder::new()
        .name("meridian-wifi".into())
        .spawn(move || {
            let mut check = Instant::now();
            while worker.active.load(Ordering::SeqCst) {
                if check.elapsed() >= Duration::from_secs(10) {
                    if !ip.is_loopback() && lan_ip::prefix(ip) != Some(prefix) {
                        break;
                    }
                    check = Instant::now();
                }
                match listener.accept() {
                    Ok((stream, std::net::SocketAddr::V4(addr))) if worker.accepts(*addr.ip()) => {
                        if worker.clients.load(Ordering::SeqCst) >= 24 {
                            continue;
                        }
                        worker.clients.fetch_add(1, Ordering::SeqCst);
                        let session = worker.clone();
                        let shared = data.clone();
                        let app = app.clone();
                        if std::thread::Builder::new()
                            .spawn(move || {
                                handle(stream, &shared, &app, &session);
                                session.clients.fetch_sub(1, Ordering::SeqCst);
                            })
                            .is_err()
                        {
                            worker.clients.fetch_sub(1, Ordering::SeqCst);
                        }
                    }
                    Ok(_) => (),
                    Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                        std::thread::sleep(Duration::from_millis(15))
                    }
                    Err(_) => break,
                }
            }
            worker.active.store(false, Ordering::SeqCst);
        })
        .map_err(|e| e.to_string())?;
    *session.worker.lock().unwrap() = Some(run);
    *state = Some(session);
    shared.host_port.store(port, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
pub(super) async fn get_host_status(
    state: State<'_, Arc<SharedApp>>,
) -> Result<HostStatus, String> {
    Ok(status(&state))
}
#[tauri::command]
pub(super) async fn start_lan_host(
    app: tauri::AppHandle,
    state: State<'_, Arc<SharedApp>>,
    port: Option<u16>,
    auto_start: Option<bool>,
) -> Result<HostStatus, String> {
    let port = port.unwrap_or_else(|| state.host_port.load(Ordering::SeqCst));
    spawn_lan_host(app, state.inner().clone(), port)?;
    if let Some(value) = auto_start {
        *state.host_auto_start.lock().unwrap() = value
    }
    let cfg = HostConfig {
        port,
        auto_start: *state.host_auto_start.lock().unwrap(),
    };
    save_host_config(&state.app_data_dir, &cfg);
    Ok(status(&state))
}
#[tauri::command]
pub(super) async fn stop_lan_host(state: State<'_, Arc<SharedApp>>) -> Result<HostStatus, String> {
    if let Some(host) = state.lan_host.lock().unwrap().take() {
        host.stop()
    }
    Ok(status(&state))
}
#[tauri::command]
pub(super) async fn set_host_auto_start(
    state: State<'_, Arc<SharedApp>>,
    auto_start: bool,
    port: Option<u16>,
) -> Result<HostStatus, String> {
    if state.lan_host.lock().unwrap().is_none() {
        if let Some(port) = port.filter(|p| *p >= 1024) {
            state.host_port.store(port, Ordering::SeqCst)
        }
    }
    *state.host_auto_start.lock().unwrap() = auto_start;
    save_host_config(
        &state.app_data_dir,
        &HostConfig {
            port: state.host_port.load(Ordering::SeqCst),
            auto_start,
        },
    );
    Ok(status(&state))
}

#[tauri::command]
pub(super) async fn open_firewall_port(
    state: State<'_, Arc<SharedApp>>,
    port: Option<u16>,
) -> Result<HostStatus, String> {
    let host = state
        .lan_host
        .lock()
        .unwrap()
        .clone()
        .ok_or("Start Wi-Fi first")?;
    if port.is_some_and(|p| p != host.port) || !host.active.load(Ordering::SeqCst) {
        return Err("Check Wi-Fi port".into());
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let name = rule_name(host.ip, host.port);
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        let exe = exe.to_str().ok_or("Application path")?.replace('\'', "''");
        // Only after a button press. Restrict inbound traffic to the bound
        // adapter address, its subnet, this executable and the running port.
        if !check_firewall_rule(host.ip, host.port) {
            let cmd = format!(
                r#"$p=Start-Process -FilePath "$env:windir\System32\netsh.exe" -WindowStyle Hidden -Verb RunAs -PassThru -Wait -ArgumentList 'advfirewall firewall add rule name="{name}" dir=in action=allow protocol=TCP localport={} localip={} remoteip={}/{} program="{exe}" enable=yes'; if(!$p){{exit 1}}; exit $p.ExitCode"#,
                host.port,
                host.ip,
                host.network(),
                host.prefix
            );
            let result = std::process::Command::new("powershell.exe")
                .args(["-NoProfile", "-NonInteractive", "-Command", &cmd])
                .creation_flags(0x08000000)
                .status();
            if !result.is_ok_and(|s| s.success()) {
                return Err("Firewall permission".into());
            }
        }
    }
    Ok(status(&state))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    fn test_session() -> Session {
        Session::create(Ipv4Addr::new(192, 168, 2, 30), 24, 8787).unwrap()
    }
    #[test]
    fn nearby_devices_only() {
        let h = test_session();
        assert!(h.accepts(Ipv4Addr::new(192, 168, 2, 1)));
        assert!(!h.accepts(Ipv4Addr::new(192, 168, 3, 10)));
        assert!(!h.accepts(Ipv4Addr::LOCALHOST));
    }
    #[test]
    fn pairing_lifetime() {
        let h = test_session();
        assert_eq!(h.pair(h.pin.as_bytes()), 200);
        let headers = format!("GET / HTTP/1.1\r\nCookie: old=1; vm_pair={}", h.token);
        assert!(authenticated(&headers, &h));
        assert!(!authenticated(&headers, &test_session()));
        for _ in 0..5 {
            assert_eq!(h.pair(b""), 401)
        }
        assert_eq!(h.pair(h.pin.as_bytes()), 429);
    }
    #[test]
    fn progress_bound_to_current_run() {
        let legacy = json!({});
        let a = json!({"activeRun":"A","otherRuns":{"B":{}}});
        let b = json!({"activeRun":"B","otherRuns":{"A":{}}});
        assert!(same_run(&legacy, &json!({})));
        assert!(same_run(&legacy, &json!({"run":"default"})));
        assert!(!same_run(&a, &json!({})));
        assert!(same_run(&a, &json!({"run":"A"})));
        assert!(!same_run(&b, &json!({"run":"A"})));
        assert!(!same_run(&json!({"otherRuns":{"A":{}}}), &json!({})));
    }
    #[test]
    fn phone_note_changes_require_original_value() {
        let mut profile = json!({"notes":{"a":"old","b":"untouched"},"trackedV2":{"excluded":["c"]}});
        let delete = json!({"notes":{"a":null},"prior":{"a":"old"},"found":[],"markers":[]});
        assert!(!notes_match(&profile, &json!({"notes":{"a":null}})));
        assert!(!notes_match(&profile, &json!({"notes":{"a":"overwrite"}})));
        assert!(!notes_match(&json!({"notes":{"a":"new"}}), &delete));
        assert!(notes_match(&profile, &delete));
        assert!(merge_progress(&mut profile, &delete));
        assert_eq!(profile["notes"], json!({"b":"untouched"}));
        assert_eq!(profile["trackedV2"]["excluded"], json!(["c"]));
        assert!(notes_match(&profile, &delete));
    }
    #[test]
    fn additions_only() {
        let mut old = json!({"found":["prior"],"cloudLink":"unchanged"});
        let inc =
            json!({"found":["one"],"notes":{"one":"yes"},"markers":[{"x":1,"y":2,"name":"Pin"}]});
        assert!(merge_progress(&mut old, &inc));
        assert!(merge_progress(&mut old, &inc));
        assert_eq!(old["found"], json!(["prior", "one"]));
        assert_eq!(old["markers"].as_array().unwrap().len(), 1);
        assert_eq!(old["cloudLink"], "unchanged");
    }
    #[test]
    fn map_files() {
        assert!(allowed_data("base/0.bin"));
        assert!(allowed_data("vendor/MapControls.js"));
        assert!(!allowed_data("base/../test.bin"));
        assert!(!allowed_data("progreso.json"));
        assert!(static_module("/collections.js"));
        assert!(!static_module("/index.html"));
    }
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
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer\r\nCache-Control: no-store\r\nConnection: close\r\n{extra_headers}\r\n",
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
            write_http_response(
                stream,
                "404 Not Found",
                "text/plain; charset=utf-8",
                b"Not found",
                "",
            );
            return;
        }
    };
    let disp = download_name
        .map(|n| format!("Content-Disposition: attachment; filename=\"{n}\"\r\n"))
        .unwrap_or_default();
    let hdr = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: {mime}\r\nContent-Length: {}\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer\r\nCache-Control: no-store\r\nConnection: close\r\n{disp}\r\n",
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

fn build_embedded_manifest(
    shared: &SharedApp,
    port: u16,
    app: &tauri::AppHandle,
    lan_ip: Ipv4Addr,
) -> serde_json::Value {
    let mut data_files = Vec::new();
    let mut combined = Vec::new();
    let mut pois_count = 0usize;

    for fn_name in [
        "manifest.json",
        "pois.json",
        "labels_es.json",
        "streets.json",
        "county_borders.json",
    ] {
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
        if let Some(asset) = app
            .asset_resolver()
            .get_for_scheme("lan-mobile.html".into(), false)
        {
            let bytes = asset.bytes();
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
