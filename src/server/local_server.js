// Leonida Local Server — Mini servidor local de actualizaciones, sincronización y GPS LAN
// Sirve actualizaciones locales para:
//   - App Android (Leonida Map - Mapa Interactivo.apk + actualización rápida OTA de UI/datos/fotos)
//   - App Escritorio Rust (Leonida Map - Mapa Interactivo.exe + actualización rápida de datos/fotos)
//   - Sincronización de progreso PC <-> Teléfono y puente GPS en vivo (VISE) por Wi-Fi
// Sin dependencias externas (Node.js puro).

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = Number(process.argv[2] || process.env.LEONIDA_PORT || 8787);

const ROOT_MODS = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_MODS, 'Extraer mapa 3D', 'salida', 'mapa_3d_oficial');
const DESKTOP_EXE_RELEASE = path.join(ROOT_MODS, 'Mapa Leonida App', 'release', 'Leonida Map - Mapa Interactivo.exe');
const DESKTOP_EXE_BUILT = path.join(ROOT_MODS, 'Mapa Leonida App', 'src-tauri', 'target', 'release', 'mapa-leonida-gtavi.exe');
function getLatestDesktopExe() {
  const rOk = fs.existsSync(DESKTOP_EXE_RELEASE);
  const bOk = fs.existsSync(DESKTOP_EXE_BUILT);
  if (bOk && rOk) {
    return fs.statSync(DESKTOP_EXE_BUILT).mtimeMs >= fs.statSync(DESKTOP_EXE_RELEASE).mtimeMs
      ? DESKTOP_EXE_BUILT : DESKTOP_EXE_RELEASE;
  }
  return bOk ? DESKTOP_EXE_BUILT : DESKTOP_EXE_RELEASE;
}
const ANDROID_APK = path.join(ROOT_MODS, 'Mapa Leonida Android', 'release', 'Leonida Map - Mapa Interactivo.apk');
const MOBILE_UI_DIR = path.join(ROOT_MODS, 'Mapa Leonida Android', 'app', 'src', 'main', 'assets', 'ui');
const SHOWCASE_DIR = path.join(ROOT_MODS, 'Leonida Map - Presentacion');
const SYNC_FILE = path.join(__dirname, 'sync_progress.json');
const VISE_DIR = 'C:\\Games\\GTA\\vodka-win64';
const VISE_LOG = path.join(VISE_DIR, 'vise.log');
const VISE_SCRIPTS_DIR = path.join(VISE_DIR, 'scripts');
const VISE_WP_CMD = path.join(VISE_SCRIPTS_DIR, 'leonida_waypoint_cmd.luau');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.apk': 'application/vnd.android.package-archive',
  '.exe': 'application/octet-stream',
};

function getLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const [name, list] of Object.entries(nets)) {
    if (!list) continue;
    for (const ni of list) {
      if (ni.family !== 'IPv4' || ni.internal) continue;
      if (ni.address.startsWith('169.254.')) continue;
      const prio = /wi-fi|wifi|ethernet/i.test(name) && !/vethernet|wsl|virtual|vmware|vbox/i.test(name)
        ? (ni.address.startsWith('192.168.') ? 1 : 2)
        : (ni.address.startsWith('192.168.') ? 3 : 4);
      candidates.push({ prio, ip: ni.address, name });
    }
  }
  candidates.sort((a, b) => a.prio - b.prio);
  return candidates[0]?.ip || '127.0.0.1';
}

// Fast SHA-256 cache keyed by path + mtimeMs + size
const hashCache = new Map();
function fileHashInfo(fullPath) {
  if (!fs.existsSync(fullPath)) return null;
  const st = fs.statSync(fullPath);
  if (!st.isFile()) return null;
  const key = `${fullPath}|${st.mtimeMs}|${st.size}`;
  let sha256 = hashCache.get(key);
  if (!sha256) {
    const h = crypto.createHash('sha256');
    h.update(fs.readFileSync(fullPath));
    sha256 = h.digest('hex');
    hashCache.set(key, sha256);
  }
  return { size: st.size, mtime: Math.floor(st.mtimeMs), sha256 };
}

function collectDirFiles(baseDir, subDir, relPrefix, out) {
  const dir = subDir ? path.join(baseDir, subDir) : baseDir;
  if (!fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!ent.isFile()) continue;
    const full = path.join(dir, ent.name);
    const info = fileHashInfo(full);
    if (!info) continue;
    out.push({
      path: relPrefix ? `${relPrefix}/${ent.name}` : ent.name,
      size: info.size,
      mtime: info.mtime,
      sha256: info.sha256,
    });
  }
}

let manifestCache = null;
let manifestAt = 0;

function buildManifest(includeMeshes = false) {
  const now = Date.now();
  if (!includeMeshes && manifestCache && now - manifestAt < 5000) {
    return manifestCache;
  }
  const lanIp = getLanIp();
  const dataFiles = [];
  // Core JSON metadata files
  for (const fn of ['manifest.json', 'pois.json', 'labels_es.json', 'streets.json', 'county_borders.json']) {
    const full = path.join(DATA_DIR, fn);
    const info = fileHashInfo(full);
    if (info) dataFiles.push({ path: fn, ...info });
  }
  collectDirFiles(DATA_DIR, 'icons', 'icons', dataFiles);
  collectDirFiles(DATA_DIR, 'refs', 'refs', dataFiles);
  if (includeMeshes) {
    collectDirFiles(DATA_DIR, 'base', 'base', dataFiles);
    collectDirFiles(DATA_DIR, 'bld', 'bld', dataFiles);
  }

  // Combined data fingerprint
  const dataFingerprint = crypto.createHash('sha256')
    .update(dataFiles.map(f => `${f.path}:${f.sha256}`).sort().join('\n'))
    .digest('hex').slice(0, 16);

  const uiIndexInfo = fileHashInfo(path.join(MOBILE_UI_DIR, 'index.html'));
  const desktopPath = getLatestDesktopExe();
  const desktopInfo = fileHashInfo(desktopPath);
  const androidInfo = fileHashInfo(ANDROID_APK);

  const poisCount = (() => {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'pois.json'), 'utf8'));
      return d.total || (d.items ? d.items.length : 0);
    } catch { return 0; }
  })();

  const manifest = {
    app: 'Leonida Map - Mapa Interactivo',
    version: '1.2.0',
    data_version: dataFingerprint,
    pois_count: poisCount,
    generated_at: new Date().toISOString(),
    server_url: `http://${lanIp}:${PORT}`,
    data_files_count: dataFiles.length,
    data_files: dataFiles,
    ui_mobile: uiIndexInfo ? {
      path: 'index.html',
      url: '/ui/mobile/index.html',
      ...uiIndexInfo,
    } : null,
    desktop_exe: desktopInfo ? {
      name: 'Leonida Map - Mapa Interactivo.exe',
      url: '/download/desktop',
      ...desktopInfo,
    } : null,
    android_apk: androidInfo ? {
      name: path.basename(ANDROID_APK),
      url: '/download/android',
      ...androidInfo,
    } : null,
  };

  if (!includeMeshes) {
    manifestCache = manifest;
    manifestAt = now;
  }
  return manifest;
}

// ===== LIVE GTA VI VISE LOG TRACKER (LAN BRIDGE FOR PHONE & PC) =====
let liveState = {
  hasPos: false, live: false, x: 0, y: 0, z: 0, heading: 0, headingRad: 0,
  speedKmh: 0, teleported: false, waypoint: null, wpAckSeq: null, wpAckMode: null,
  gameHour: null, gameMin: null, updatedAt: 0, logFound: false,
};
let logOffset = -1;
let partialLine = '';
let speedKmh = 0;
let lastMovePos = null;
const sseClients = new Set();

function parsePosLine(line) {
  const idx = line.indexOf('LEONIDA_POS ');
  if (idx < 0) return null;
  const parts = line.slice(idx + 12).trim().split(/\s+/);
  if (parts.length < 3) return null;
  const x = parseFloat(parts[0]);
  const y = parseFloat(parts[1]);
  const z = parseFloat(parts[2]);
  const h = parts.length >= 4 ? parseFloat(parts[3]) : 0;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  if (x === 0 && y === 0) return null;
  return { x, y, z, h: Number.isFinite(h) ? h : 0 };
}

function parseWpLine(line) {
  const idx = line.indexOf('LEONIDA_WP ');
  if (idx < 0) return undefined;
  const rest = line.slice(idx + 11).trim();
  if (rest === 'OFF') return null;
  const parts = rest.split(/\s+/);
  if (parts.length < 2) return undefined;
  const x = parseFloat(parts[0]);
  const y = parseFloat(parts[1]);
  const z = parts.length >= 3 ? parseFloat(parts[2]) : 0;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  return { x: +x.toFixed(2), y: +y.toFixed(2), z: Number.isFinite(z) ? +z.toFixed(2) : 0 };
}

function parseWpAckLine(line) {
  const idx = line.indexOf('LEONIDA_WP_OK ');
  if (idx < 0) return null;
  const parts = line.slice(idx + 14).trim().split(/\s+/);
  if (parts.length < 2) return null;
  return { seq: parts[0], mode: parts[1] };
}

function parseTimeLine(line) {
  const idx = line.indexOf('LEONIDA_TIME ');
  if (idx < 0) return null;
  const parts = line.slice(idx + 13).trim().split(/\s+/);
  if (parts.length < 2) return null;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return { h, m };
}

function broadcastLiveState() {
  if (!sseClients.size) return;
  const payload = `data: ${JSON.stringify(liveState)}\n\n`;
  for (const res of sseClients) {
    try { res.write(payload); } catch { sseClients.delete(res); }
  }
}

function applyPos(p, isFresh, nowMs) {
  let teleported = false;
  if (isFresh && lastMovePos) {
    const dt = Math.max(0.03, (nowMs - lastMovePos.t) / 1000);
    const dist = Math.hypot(p.x - lastMovePos.x, p.y - lastMovePos.y);
    if (dist > 150) {
      speedKmh = 0;
      teleported = true;
    } else if (dt < 2.5) {
      const instKmh = (dist / dt) * 3.6;
      speedKmh = speedKmh * 0.6 + Math.min(500, instKmh) * 0.4;
      if (speedKmh < 0.8) speedKmh = 0;
    } else {
      speedKmh = 0;
    }
  } else if (!isFresh) {
    speedKmh = 0;
  }
  if (isFresh) lastMovePos = { x: p.x, y: p.y, t: nowMs };

  const deg = ((360 - (p.h * 180) / Math.PI) % 360 + 360) % 360;
  liveState = {
    ...liveState,
    hasPos: true,
    live: isFresh,
    x: +p.x.toFixed(2),
    y: +p.y.toFixed(2),
    z: +p.z.toFixed(2),
    heading: +deg.toFixed(1),
    headingRad: +p.h.toFixed(4),
    speedKmh: +speedKmh.toFixed(1),
    teleported,
    updatedAt: nowMs,
    logFound: true,
  };
}

function processLogLines(lines, isFresh, nowMs) {
  let latestPos = null;
  let dirty = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.includes('LEONIDA_')) continue;
    const p = parsePosLine(line);
    if (p) latestPos = p;
    const wp = parseWpLine(line);
    if (wp !== undefined) { liveState.waypoint = wp; dirty = true; }
    const ack = parseWpAckLine(line);
    if (ack) { liveState.wpAckSeq = ack.seq; liveState.wpAckMode = ack.mode; dirty = true; }
    const tm = parseTimeLine(line);
    if (tm) { liveState.gameHour = tm.h; liveState.gameMin = tm.m; dirty = true; }
  }
  if (latestPos) { applyPos(latestPos, isFresh, nowMs); dirty = true; }
  if (dirty) broadcastLiveState();
}

function pollViseLog() {
  try {
    if (!fs.existsSync(VISE_LOG)) {
      if (liveState.live || liveState.logFound) {
        liveState.logFound = false;
        liveState.live = false;
        broadcastLiveState();
      }
      logOffset = -1;
      return;
    }
    const st = fs.statSync(VISE_LOG);
    liveState.logFound = true;
    const now = Date.now();
    if (logOffset < 0) {
      // Initial tail: read last 128 KB so we immediately pick up last position/time/waypoint
      const start = Math.max(0, st.size - 131072);
      const fd = fs.openSync(VISE_LOG, 'r');
      const buf = Buffer.alloc(st.size - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      fs.closeSync(fd);
      logOffset = st.size;
      const isFresh = (now - st.mtimeMs) < 4000;
      processLogLines(buf.toString('utf8').split(/\r?\n/), isFresh, isFresh ? now : st.mtimeMs);
      return;
    }
    if (st.size < logOffset) {
      logOffset = 0;
      partialLine = '';
      lastMovePos = null;
      speedKmh = 0;
    }
    if (st.size === logOffset) {
      if (liveState.live && (now - liveState.updatedAt) > 3500) {
        liveState.live = false;
        liveState.speedKmh = 0;
        speedKmh = 0;
        broadcastLiveState();
      }
      return;
    }
    const toRead = Math.min(262144, st.size - logOffset);
    const readFrom = logOffset;
    logOffset += toRead;
    const fd = fs.openSync(VISE_LOG, 'r');
    const buf = Buffer.alloc(toRead);
    const bytesRead = fs.readSync(fd, buf, 0, toRead, readFrom);
    fs.closeSync(fd);
    if (bytesRead <= 0) return;
    partialLine += buf.toString('utf8', 0, bytesRead);
    const lastNl = partialLine.lastIndexOf('\n');
    if (lastNl < 0) return;
    const chunk = partialLine.slice(0, lastNl);
    partialLine = partialLine.slice(lastNl + 1);
    processLogLines(chunk.split(/\r?\n/), true, now);
  } catch {}
}
setInterval(pollViseLog, 120);
pollViseLog();

function buildWaypointLuau({ seq, clear, x, y, z, label }) {
  const safeLabel = String(label || '').replace(/[\r\n"\\]/g, ' ').slice(0, 80);
  if (clear) {
    return `-- Auto-generated by Leonida Local Server (one-shot waypoint clear; hot-reloaded by VISE)
local CMD_SEQ = "${seq}"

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
    pcall(vise.native.call, "MAP::SET_WAYPOINT_OFF", "->")
    pcall(vise.native.call, "MAP::CLEAR_GPS_PLAYER_WAYPOINT", "->")
    vise.storage.set("leonida_wp_seq", CMD_SEQ)
    vise.log("LEONIDA_WP_OK " .. CMD_SEQ .. " CLEAR")
end)
`;
  }
  const fx = Number(x).toFixed(2);
  const fy = Number(y).toFixed(2);
  const fz = Number(Number.isFinite(z) ? z : 10).toFixed(2);
  return `-- Auto-generated by Leonida Local Server (one-shot waypoint set; hot-reloaded by VISE)
-- Target: ${safeLabel || `${fx}, ${fy}`}
local CMD_SEQ = "${seq}"
local TARGET_X = ${fx}
local TARGET_Y = ${fy}
local TARGET_Z = ${fz}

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
`;
}

// ===== PROGRESS SYNC (PC <-> ANDROID) =====
function loadSyncProgress() {
  try {
    if (fs.existsSync(SYNC_FILE)) return JSON.parse(fs.readFileSync(SYNC_FILE, 'utf8'));
  } catch {}
  // Seed from Desktop AppData if present
  const appData = path.join(process.env.APPDATA || '', 'MapaLeonidaGTAVI', 'progreso.json');
  try {
    if (fs.existsSync(appData)) {
      const d = JSON.parse(fs.readFileSync(appData, 'utf8'));
      return { found: d.found || [], notes: d.notes || {}, markers: d.markers || [], updatedAt: Date.now() };
    }
  } catch {}
  return { found: [], notes: {}, markers: [], updatedAt: 0 };
}

function saveSyncProgress(incoming) {
  const cur = loadSyncProgress();
  const mode = incoming.mode || 'merge';
  let next;
  if (mode === 'replace') {
    next = {
      found: Array.isArray(incoming.found) ? [...new Set(incoming.found)] : [],
      notes: incoming.notes && typeof incoming.notes === 'object' ? incoming.notes : {},
      markers: Array.isArray(incoming.markers) ? incoming.markers : [],
      updatedAt: Date.now(),
    };
  } else {
    const foundSet = new Set([...(cur.found || []), ...(Array.isArray(incoming.found) ? incoming.found : [])]);
    const notes = { ...(cur.notes || {}), ...(incoming.notes && typeof incoming.notes === 'object' ? incoming.notes : {}) };
    const mMap = new Map();
    for (const m of (cur.markers || [])) if (m && m.id) mMap.set(m.id, m);
    for (const m of (Array.isArray(incoming.markers) ? incoming.markers : [])) if (m && m.id) mMap.set(m.id, m);
    next = { found: [...foundSet], notes, markers: [...mMap.values()], updatedAt: Date.now() };
  }
  fs.writeFileSync(SYNC_FILE, JSON.stringify(next, null, 2), 'utf8');
  return next;
}

// ===== SAFE FILE SERVING =====
function serveStatic(res, baseDir, relPath, downloadName) {
  const clean = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const full = path.join(baseDir, clean);
  if (!full.startsWith(path.resolve(baseDir))) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
    res.writeHead(404); res.end('Not found'); return;
  }
  const st = fs.statSync(full);
  const ext = path.extname(full).toLowerCase();
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': st.size,
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-cache',
  };
  if (downloadName) {
    headers['Content-Disposition'] = `attachment; filename="${downloadName}"`;
  }
  res.writeHead(200, headers);
  fs.createReadStream(full).pipe(res);
}

// ===== DASHBOARD HTML =====
function renderDashboard() {
  const m = buildManifest(false);
  const lanIp = getLanIp();
  const prog = loadSyncProgress();
  const foundCount = (prog.found || []).length;
  const notesCount = Object.keys(prog.notes || {}).length;
  const poisFmt = (m.pois_count || 0).toLocaleString('es-AR');
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Leonida Map — Servidor Local &amp; Puente GPS</title>
<link rel="icon" type="image/png" href="/data/icons/leonida_logo.png">
<style>
  :root {
    --bg:#0a0817; --card:rgba(20,16,42,0.86); --border:rgba(255,255,255,0.12);
    --pink:#ff4d94; --teal:#49e2a8; --cyan:#5ce1ff; --txt:#f1f4ff; --muted:rgba(214,220,248,0.68);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    background:
      radial-gradient(600px 380px at 88% -8%, rgba(255,77,148,0.22), transparent 65%),
      radial-gradient(520px 360px at 10% 105%, rgba(73,226,168,0.16), transparent 65%),
      var(--bg);
    color: var(--txt); min-height: 100vh; padding: 28px 18px;
  }
  .wrap { max-width: 860px; margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
  header {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px;
    padding: 18px 22px; background: var(--card); border: 1px solid var(--border);
    border-radius: 16px; backdrop-filter: blur(12px);
    box-shadow: 0 18px 46px rgba(0,0,0,0.45);
  }
  .brand { display: flex; align-items: center; gap: 14px; }
  .brand img {
    width: 48px; height: 48px; border-radius: 12px; object-fit: cover;
    border: 1px solid rgba(255,77,148,0.45);
    box-shadow: 0 0 22px rgba(255,77,148,0.28);
  }
  h1 {
    font-size: 21px; font-weight: 900; letter-spacing: 0.04em; line-height: 1.1;
    background: linear-gradient(90deg, #ff7ab5, #7bf0c8);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  }
  .sub { font-size: 12.5px; color: var(--muted); margin-top: 4px; }
  .url-pill {
    display: inline-flex; align-items: center; gap: 9px;
    font-family: ui-monospace, Consolas, monospace; font-size: 13.5px; font-weight: 800;
    padding: 9px 15px; border-radius: 99px; cursor: pointer;
    background: rgba(73,226,168,0.13); border: 1px solid rgba(73,226,168,0.48); color: #9ff7d6;
    transition: transform 0.14s, background 0.14s;
  }
  .url-pill:hover { background: rgba(73,226,168,0.22); transform: translateY(-1px); }
  .dot {
    width: 8px; height: 8px; border-radius: 50%; background: var(--teal);
    box-shadow: 0 0 10px var(--teal); flex-shrink: 0;
  }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 16px; }
  .card {
    background: var(--card); border: 1px solid var(--border); border-radius: 14px;
    padding: 18px 20px; display: flex; flex-direction: column; gap: 11px;
    box-shadow: 0 14px 36px rgba(0,0,0,0.35);
  }
  .card-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 2px; }
  .card h2 { font-size: 12.5px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.1em; color: #ff98c4; }
  .kv {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    font-size: 13px; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.06);
  }
  .kv:last-of-type { border-bottom: none; }
  .kv span:first-child { color: var(--muted); }
  .kv b { font-family: ui-monospace, Consolas, monospace; color: #fff; text-align: right; font-size: 12.5px; }
  .badge { display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 99px; font-size: 11px; font-weight: 800; letter-spacing: 0.04em; }
  .badge.ok { background: rgba(52,211,153,0.18); color: #6ee7b7; border: 1px solid rgba(52,211,153,0.45); }
  .badge.warn { background: rgba(250,204,21,0.14); color: #fde68a; border: 1px solid rgba(250,204,21,0.4); }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 4px; }
  .btn {
    flex: 1; min-width: 140px; display: inline-flex; align-items: center; justify-content: center; gap: 7px;
    padding: 10px 14px; border-radius: 9px; text-decoration: none;
    font-size: 12.5px; font-weight: 800; color: #fff;
    border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.07);
    cursor: pointer; transition: 0.15s;
  }
  .btn:hover { background: rgba(255,255,255,0.15); transform: translateY(-1px); }
  .btn.pri { background: linear-gradient(90deg, rgba(255,77,148,0.68), rgba(73,226,168,0.48)); border-color: rgba(255,120,178,0.65); }
  .steps {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px;
  }
  .step {
    background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08);
    border-radius: 10px; padding: 12px 14px; font-size: 12.5px; line-height: 1.5; color: rgba(226,232,255,0.84);
  }
  .step b { color: #fff; }
  code { background: rgba(255,255,255,0.1); padding: 1px 6px; border-radius: 5px; font-family: ui-monospace, Consolas, monospace; font-size: 11.5px; color: #9ff7d6; }
  footer { text-align: center; font-size: 12px; color: var(--muted); padding-top: 2px; }
  footer a { color: var(--cyan); text-decoration: none; font-weight: 700; }
  footer a:hover { text-decoration: underline; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="brand">
      <img src="/data/icons/leonida_logo.png" alt="Leonida Map">
      <div>
        <h1>LEONIDA MAP</h1>
        <div class="sub">Servidor Local · Puente GPS en Vivo y Sincronización Wi-Fi</div>
      </div>
    </div>
    <button class="url-pill" id="copy-url" title="Clic para copiar la dirección local">
      <span class="dot"></span>
      <span id="url-txt">${m.server_url}</span>
    </button>
  </header>

  <div class="grid">
    <div class="card">
      <div class="card-head">
        <h2>📡 Estado en Vivo · GTA VI</h2>
        <span class="badge ${liveState.live ? 'ok' : 'warn'}" id="st-live">${liveState.live ? '● EN VIVO' : 'ESPERANDO JUEGO'}</span>
      </div>
      <div class="kv"><span>Posición (X, Y, Z)</span><b id="st-pos">—</b></div>
      <div class="kv"><span>Velocidad / Rumbo</span><b id="st-spd">—</b></div>
      <div class="kv"><span>Hora en Leonida</span><b id="st-time">—</b></div>
      <div class="kv"><span>Destino GPS activo</span><b id="st-wp">Sin destino</b></div>
      <div class="actions">
        <a class="btn pri" href="/mobile">📱 Abrir Mapa Móvil en Navegador</a>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <h2>🗺️ Datos del Mapa y Sync</h2>
        <span class="badge ok">ACTIVO</span>
      </div>
      <div class="kv"><span>Ubicaciones (POIs)</span><b>${poisFmt}</b></div>
      <div class="kv"><span>Archivos sincronizados</span><b>${m.data_files_count} (JSON + íconos + fotos)</b></div>
      <div class="kv"><span>Versión de datos</span><b>${m.data_version}</b></div>
      <div class="kv"><span>Progreso guardado</span><b id="st-prog">${foundCount} encontrados · ${notesCount} notas</b></div>
      <div class="actions">
        <a class="btn" href="/api/manifest" target="_blank">📄 Ver /api/manifest</a>
        <a class="btn" href="/presentacion/">✨ Página de Presentación</a>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h2>📶 Conectar tu teléfono en el mismo Wi-Fi</h2></div>
    <div class="steps">
      <div class="step"><b>1. Misma red Wi-Fi</b><br>Asegurate de que tu celular esté en el mismo Wi-Fi que esta PC (<code>${lanIp}</code>).</div>
      <div class="step"><b>2. Conectá la App Android</b><br>Tocá <b>🔄 PC → 🔎 Buscar PC en Wi-Fi</b> o pegá <code>${m.server_url}</code> para recibir GPS en vivo y sincronizar progreso.</div>
      <div class="step"><b>3. Modo navegador</b><br>Si no instalaste la app todavía, abrí <code>${m.server_url}/mobile</code> desde el navegador del celular.</div>
    </div>
  </div>

  <footer>
    Leonida Map · Para descargar el instalador de Windows o el APK de Android usá la <a href="/presentacion/">Página Oficial de Presentación</a>.
  </footer>
</div>

<script>
const copyBtn = document.getElementById('copy-url');
const urlTxt = document.getElementById('url-txt');
const rawUrl = urlTxt.textContent;
copyBtn.onclick = () => {
  try { navigator.clipboard.writeText(rawUrl); } catch {}
  urlTxt.textContent = '✓ Copiado al portapapeles';
  setTimeout(() => { urlTxt.textContent = rawUrl; }, 1600);
};

async function pollLive() {
  try {
    const r = await fetch('/api/pos', { cache: 'no-store' });
    if (!r.ok) return;
    const d = await r.json();
    const b = document.getElementById('st-live');
    if (d.live) {
      b.className = 'badge ok'; b.textContent = '● EN VIVO';
    } else if (d.hasPos) {
      b.className = 'badge warn'; b.textContent = 'ÚLTIMA POSICIÓN';
    } else {
      b.className = 'badge warn'; b.textContent = 'ESPERANDO JUEGO';
    }
    document.getElementById('st-pos').textContent = d.hasPos
      ? (Number(d.x).toFixed(0) + ', ' + Number(d.y).toFixed(0) + ', ' + Number(d.z).toFixed(0))
      : '—';
    document.getElementById('st-spd').textContent = d.hasPos
      ? (Math.round(d.speedKmh || 0) + ' km/h · ' + Math.round(d.heading || 0) + '°')
      : '—';
    if (typeof d.gameHour === 'number' && typeof d.gameMin === 'number') {
      const hh = String(d.gameHour).padStart(2, '0');
      const mm = String(d.gameMin).padStart(2, '0');
      const phase = (d.gameHour >= 6 && d.gameHour < 18) ? 'Día' : ((d.gameHour >= 18 && d.gameHour < 21) ? 'Atardecer' : 'Noche');
      document.getElementById('st-time').textContent = hh + ':' + mm + ' (' + phase + ')';
    } else {
      document.getElementById('st-time').textContent = '—';
    }
    document.getElementById('st-wp').textContent = d.waypoint
      ? (Math.round(d.waypoint.x) + ', ' + Math.round(d.waypoint.y))
      : 'Sin destino';
  } catch {}
}
pollLive();
setInterval(pollLive, 1500);
</script>
</body>
</html>`;
}

const server = http.createServer((req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = urlObj.pathname;

  // CORS + Private Network Access preflight (required for Android WebView HTTPS -> LAN HTTP)
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Private-Network': 'true',
    });
    res.end();
    return;
  }

  if (p === '/' || p === '/dashboard') {
    const html = renderDashboard();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(html);
    return;
  }

  if (p === '/api/ping') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Private-Network': 'true' });
    res.end(JSON.stringify({ ok: true, app: 'Leonida Local Server', server_url: `http://${getLanIp()}:${PORT}`, live: liveState.live, hasPos: liveState.hasPos }));
    return;
  }

  if (p === '/api/manifest') {
    const full = urlObj.searchParams.get('full') === '1';
    if (urlObj.searchParams.get('refresh') === '1') manifestCache = null;
    const m = buildManifest(full);
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Private-Network': 'true', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify(m));
    return;
  }

  if (p === '/download/desktop') {
    const dp = getLatestDesktopExe();
    if (!fs.existsSync(dp)) { res.writeHead(404); res.end('Desktop EXE not found'); return; }
    serveStatic(res, path.dirname(dp), path.basename(dp), 'Leonida Map - Mapa Interactivo.exe');
    return;
  }

  if (p === '/download/android') {
    if (!fs.existsSync(ANDROID_APK)) { res.writeHead(404); res.end('Android APK not built yet'); return; }
    serveStatic(res, path.dirname(ANDROID_APK), path.basename(ANDROID_APK), 'Leonida Map - Mapa Interactivo.apk');
    return;
  }

  if (p.startsWith('/data/')) {
    serveStatic(res, DATA_DIR, decodeURIComponent(p.slice('/data/'.length)));
    return;
  }

  if (p === '/presentacion' || p === '/presentacion/') {
    serveStatic(res, SHOWCASE_DIR, 'index.html');
    return;
  }

  if (p.startsWith('/presentacion/')) {
    serveStatic(res, SHOWCASE_DIR, decodeURIComponent(p.slice('/presentacion/'.length)));
    return;
  }

  if (p === '/mobile' || p === '/mobile/') {
    serveStatic(res, MOBILE_UI_DIR, 'index.html');
    return;
  }

  if (p.startsWith('/mobile/')) {
    serveStatic(res, MOBILE_UI_DIR, decodeURIComponent(p.slice('/mobile/'.length)));
    return;
  }

  if (p.startsWith('/ui/mobile/')) {
    serveStatic(res, MOBILE_UI_DIR, decodeURIComponent(p.slice('/ui/mobile/'.length)));
    return;
  }

  if (p.startsWith('/vendor/')) {
    serveStatic(res, path.join(MOBILE_UI_DIR, 'vendor'), decodeURIComponent(p.slice('/vendor/'.length)));
    return;
  }

  // Fallback for relative paths like /salida/mapa_3d_oficial/... when testing mobile UI in browser
  if (p.startsWith('/salida/mapa_3d_oficial/')) {
    serveStatic(res, DATA_DIR, decodeURIComponent(p.slice('/salida/mapa_3d_oficial/'.length)));
    return;
  }

  if (p === '/api/live') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Private-Network': 'true',
    });
    res.write(`data: ${JSON.stringify(liveState)}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  if (p === '/api/live/once' || p === '/api/pos') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Private-Network': 'true',
      'Cache-Control': 'no-cache',
    });
    res.end(JSON.stringify(liveState));
    return;
  }

  if (p === '/api/waypoint' && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 65536) req.destroy(); });
    req.on('end', () => {
      try {
        const j = JSON.parse(body || '{}');
        const seq = String(Date.now());
        if (fs.existsSync(VISE_SCRIPTS_DIR)) {
          const content = buildWaypointLuau({
            seq,
            clear: !!j.clear,
            x: Number(j.x),
            y: Number(j.y),
            z: Number(j.z || 10),
            label: j.name || 'Destino',
          });
          const tmpFile = VISE_WP_CMD + '.tmp';
          try {
            fs.writeFileSync(tmpFile, content, 'utf8');
            fs.renameSync(tmpFile, VISE_WP_CMD);
          } catch {
            try { fs.unlinkSync(tmpFile); } catch {}
            fs.writeFileSync(VISE_WP_CMD, content, 'utf8');
          }
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Private-Network': 'true' });
          res.end(JSON.stringify({ ok: true, seq, mode: j.clear ? 'CLEAR' : 'SET' }));
        } else {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Private-Network': 'true' });
          res.end(JSON.stringify({ ok: false, error: 'Carpeta VISE scripts no encontrada en la PC' }));
        }
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Private-Network': 'true' });
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  if (p === '/api/progress' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-cache' });
    res.end(JSON.stringify(loadSyncProgress()));
    return;
  }

  if (p === '/api/progress' && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 2 * 1024 * 1024) req.destroy(); });
    req.on('end', () => {
      try {
        const j = JSON.parse(body || '{}');
        const saved = saveSyncProgress(j);
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ ok: true, ...saved }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '0.0.0.0', () => {
  const ip = getLanIp();
  console.log('======================================================');
  console.log('  LEONIDA LOCAL SERVER — Actualizador + Sync + GPS');
  console.log(`  PC Local : http://127.0.0.1:${PORT}/`);
  console.log(`  Red Wi-Fi: http://${ip}:${PORT}/`);
  console.log(`  Móvil Web: http://${ip}:${PORT}/mobile`);
  console.log(`  Manifiesto: http://${ip}:${PORT}/api/manifest`);
  console.log('======================================================');
});
