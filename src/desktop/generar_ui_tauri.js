// generar_ui_tauri.js — Toma visor_gtavi.html 1:1 y genera Mapa Leonida App/ui/index.html
// con Three.js offline, protocolo mapdata://, IPC nativo de Rust, persistencia en %APPDATA%
// y el botón + modal nativo para instalar/actualizar/desinstalar el mod de VISE.
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '..', 'Extraer mapa 3D', 'visor_gtavi.html');
const DST = path.join(__dirname, 'ui', 'index.html');

let html = fs.readFileSync(SRC, 'utf8');
html = html.replace('href="salida/mapa_3d_oficial/icons/leonida_logo.png"', 'href="http://mapdata.localhost/icons/leonida_logo.png"');

function mustReplace(target, replacement, label) {
  if (!html.includes(target)) {
    throw new Error('Target not found for: ' + label);
  }
  html = html.replace(target, replacement);
}

// Íconos de la ventana del mod y del botón Jugar
const LM_ICONO = (() => {
  const src = fs.readFileSync(path.resolve(__dirname, '..', 'Leonida Map - Extras', 'marca', 'icono.svg'), 'utf8').replace(/<\?xml[^>]*>\s*/, '');
  const pre = 'lmmod-';
  return src
    .replace(/id="([^"]+)"/g, (m, id) => `id="${pre}${id}"`)
    .replace(/url\(#([^)]+)\)/g, (m, id) => `url(#${pre}${id})`)
    .replace(/xlink:href="#([^"]+)"/g, (m, id) => `xlink:href="#${pre}${id}"`)
    .replace(/\.cls-(\d)/g, `.${pre}c$1`)
    .replace(/class="([^"]+)"/g, (m, c) => `class="${c.replace(/cls-(\d)/g, `${pre}c$1`)}"`)
    .replace('<svg ', '<svg aria-hidden="true" ');
})();
const SV = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z"/></svg>',
  game: SV('<path d="M6 11h4M8 9v4"/><path d="M15 12h.01M18 10h.01"/><path d="M17.3 5H6.7a4 4 0 0 0-3.96 3.43l-.7 4.95A3 3 0 0 0 7.2 15.4L9 13.6h6l1.8 1.8a3 3 0 0 0 5.16-2.02l-.7-4.95A4 4 0 0 0 17.3 5Z"/>'),
  live: SV('<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>'),
  phone: SV('<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>'),
  folder: SV('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>'),
  exe: SV('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>'),
  pin: SV('<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  flag: SV('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  sun: SV('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  radar: SV('<path d="M12 12 19 5"/><path d="M21 12a9 9 0 1 1-9-9"/><path d="M16.5 12A4.5 4.5 0 1 1 12 7.5"/>'),
  near: SV('<circle cx="12" cy="12" r="2"/><path d="M4.9 19.1a10 10 0 0 1 0-14.2M19.1 4.9a10 10 0 0 1 0 14.2M7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4"/>'),
  route: SV('<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.5"/>'),
  sync: SV('<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>'),
  info: SV('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
};

// 1. Add CSS for #mod-pill and #mod-modal right after #live-pill styles
mustReplace(
`  #live-pill.is-last .live-dot { background: #facc15; }`,
`  #live-pill.is-last .live-dot { background: #facc15; }
  /* Native Rust Mod Installer Pill & Modal */
  #mod-pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 5px 10px; border-radius: 99px; cursor: pointer;
    background: rgba(16, 14, 34, 0.85); border: 1px solid rgba(240, 90, 148, 0.55);
    color: #ffd1e6; font-size: 11px; font-weight: 800; letter-spacing: 0.08em;
    text-transform: uppercase; transition: background 0.15s, border-color 0.15s, color 0.15s;
  }
  #mod-pill:hover { background: rgba(32, 26, 58, 0.96); color: #fff; }
  #mod-pill.is-ok { border-color: rgba(73, 209, 160, 0.55); color: #b8fae0; }
  #mod-pill .mod-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent-pink); flex-shrink: 0; }
  #mod-pill.is-ok .mod-dot { background: #34d399; box-shadow: 0 0 6px #34d399; }
  #play-pill {
    display: inline-flex; align-items: center; justify-content: center;
    width: 27px; height: 27px; padding: 0; border-radius: 50%; cursor: pointer; margin-left: -2px;
    background: rgba(16, 14, 34, 0.85); border: 1px solid rgba(73, 209, 160, 0.55); color: #b8fae0;
    transition: background 0.15s, border-color 0.15s, color 0.15s, opacity 0.15s;
  }
  #play-pill svg { width: 12px; height: 12px; margin-left: 2px; }
  #play-pill:hover { background: rgba(73, 209, 160, 0.2); color: #fff; border-color: #34d399; }
  #play-pill.no-exe { border-color: rgba(255,255,255,0.22); color: rgba(255,255,255,0.6); }
  #play-pill.is-running { display: none; }

  #mod-modal-bg {
    position: fixed; inset: 0; z-index: 90; display: none;
    align-items: center; justify-content: center;
    background: rgba(6, 5, 16, 0.68); backdrop-filter: blur(6px);
  }
  #mod-modal-bg.open { display: flex; }
  #mod-modal {
    width: 470px; max-width: calc(100vw - 32px);
    background: rgba(14, 12, 30, 0.97); border: 1px solid rgba(255,255,255,0.18);
    border-radius: 8px; box-shadow: 0 22px 56px rgba(0,0,0,0.75); overflow: hidden;
  }
  .mm-head {
    padding: 13px 16px; background: linear-gradient(90deg, rgba(240,90,148,0.16), rgba(73,209,160,0.08));
    border-bottom: 1px solid rgba(255,255,255,0.12);
    display: flex; align-items: center; justify-content: space-between;
  }
  .mm-title { font-size: 13px; font-weight: 900; letter-spacing: 0.1em; text-transform: uppercase; color: #fff; }
  .mm-close { background: none; border: none; color: rgba(255,255,255,0.65); font-size: 20px; cursor: pointer; line-height: 1; }
  .mm-close:hover { color: #fff; }
  .mm-body { padding: 15px 16px 16px; display: flex; flex-direction: column; gap: 12px; }
  .mm-desc { font-size: 12.5px; line-height: 1.48; color: rgba(232, 236, 255, 0.86); }
  .mm-path-box {
    display: flex; align-items: center; gap: 8px; padding: 8px 10px;
    background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.12); border-radius: 5px;
  }
  .mm-path {
    flex: 1; min-width: 0; font-size: 11.5px; font-family: Consolas, monospace;
    color: #e2e8f0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .mm-btn-sm {
    padding: 5px 10px; border-radius: 4px; border: 1px solid rgba(255,255,255,0.18);
    background: rgba(255,255,255,0.09); color: #fff; font-size: 11px; font-weight: 700; cursor: pointer; flex-shrink: 0;
  }
  .mm-btn-sm:hover { background: rgba(255,255,255,0.18); }
  .mm-checks {
    display: flex; flex-direction: column; gap: 6px; padding: 10px 12px;
    background: rgba(255,255,255,0.035); border-radius: 5px; border: 1px solid rgba(255,255,255,0.08);
  }
  .mm-row { display: flex; align-items: center; justify-content: space-between; font-size: 12px; }
  .mm-row-lbl { color: rgba(215, 222, 245, 0.8); font-weight: 600; }
  .mm-row-r { display: flex; align-items: center; gap: 8px; }
  .mm-row-r .mm-btn-sm { padding: 3px 9px; font-size: 10.5px; }
  .mm-badge.info { background: rgba(148, 163, 184, 0.14); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.35); }
  .mm-note { font-size: 11.5px; line-height: 1.45; color: rgba(215, 222, 245, 0.7); }
  .mm-game { display: flex; align-items: center; gap: 8px; padding: 8px 10px;
    background: rgba(73, 209, 160, 0.07); border: 1px solid rgba(73, 209, 160, 0.3); border-radius: 5px; }
  .mm-game .mm-path { color: #c7f9e5; }
  #mm-play { flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; }
  #mm-play svg { width: 12px; height: 12px; }
  #live-pill.can-play { cursor: pointer; }
  .mm-badge { font-size: 11px; font-weight: 800; padding: 2px 7px; border-radius: 99px; }
  .mm-badge.ok { background: rgba(52, 211, 153, 0.18); color: #6ee7b7; border: 1px solid rgba(52, 211, 153, 0.45); }
  .mm-badge.warn { background: rgba(250, 204, 21, 0.18); color: #fde68a; border: 1px solid rgba(250, 204, 21, 0.45); }
  .mm-badge.bad { background: rgba(248, 113, 113, 0.18); color: #fecaca; border: 1px solid rgba(248, 113, 113, 0.45); }
  .mm-msg {
    font-size: 12px; line-height: 1.42; padding: 8px 10px; border-radius: 4px;
    background: rgba(73, 209, 160, 0.12); border-left: 3px solid var(--accent-teal); color: #d5f9eb; display: none;
  }
  .mm-msg.err { background: rgba(248, 113, 113, 0.14); border-left-color: #f87171; color: #fee2e2; }
  .mm-actions { display: flex; gap: 8px; margin-top: 2px; }
  .mm-btn {
    flex: 1; padding: 9px 12px; border-radius: 5px; font-size: 12px; font-weight: 800;
    letter-spacing: 0.04em; cursor: pointer; border: 1px solid rgba(255,255,255,0.16);
    background: rgba(255,255,255,0.08); color: #fff; transition: background 0.15s;
  }
  .mm-btn:hover { background: rgba(255,255,255,0.16); }
  .mm-btn.install {
    background: linear-gradient(90deg, rgba(240,90,148,0.42), rgba(73,209,160,0.34));
    border-color: var(--accent-pink);
  }
  .mm-btn.install:hover { background: linear-gradient(90deg, rgba(240,90,148,0.62), rgba(73,209,160,0.48)); }
  .mm-btn.danger { background: rgba(239, 68, 68, 0.18); border-color: rgba(248, 113, 113, 0.5); color: #fecaca; flex: 0 0 auto; }
  .mm-btn.danger:hover { background: rgba(239, 68, 68, 0.34); }
  /* Native Overlay & Transparency Floating Popover */
  .ov-wrap { position: relative; display: inline-flex; align-items: center; }
  #ov-pill {
    display: inline-flex; align-items: center; justify-content: center; gap: 4px;
    padding: 5px 9px; border-radius: 99px; cursor: pointer;
    background: rgba(16, 14, 34, 0.85); border: 1px solid rgba(255,255,255,0.18);
    color: rgba(220,226,250,0.85); font-size: 11px; font-weight: 800;
    transition: background 0.15s, border-color 0.15s, color 0.15s;
  }
  #ov-pill:hover { background: rgba(32, 26, 58, 0.96); color: #fff; }
  #ov-pill.is-on { border-color: rgba(73, 209, 160, 0.72); color: #7bf0c8; background: rgba(20, 48, 44, 0.88); }
  #ov-pop {
    position: absolute; top: calc(100% + 8px); left: 0; width: 256px; z-index: 80;
    display: none; flex-direction: column; gap: 10px; padding: 12px 13px;
    background: rgba(13, 11, 28, 0.97); backdrop-filter: blur(14px);
    border: 1px solid rgba(255,255,255,0.18); border-radius: 7px;
    box-shadow: 0 16px 42px rgba(0,0,0,0.72);
  }
  #ov-pop.open { display: flex; }
  .ov-head { font-size: 10.5px; font-weight: 900; letter-spacing: 0.1em; text-transform: uppercase; color: #fff; display: flex; justify-content: space-between; align-items: center; }
  .ov-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; color: rgba(230,236,255,0.88); font-weight: 600; cursor: pointer; }
  .ov-row input[type="checkbox"] { accent-color: var(--accent-teal); width: 15px; height: 15px; cursor: pointer; }
  .ov-slider-box { display: flex; flex-direction: column; gap: 4px; }
  .ov-slider-lbl { display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; color: rgba(215, 224, 248, 0.82); }
  .ov-slider { width: 100%; accent-color: var(--accent-pink); cursor: pointer; }
  .ov-foot { font-size: 10.5px; color: rgba(185, 196, 232, 0.68); padding-top: 6px; border-top: 1px solid rgba(255,255,255,0.1); }
  .ov-foot kbd { background: rgba(255,255,255,0.12); padding: 1px 5px; border-radius: 3px; color: #fff; font-weight: 700; font-size: 10px; }
  /* Local LAN Updater, Wi-Fi Host & Update Notification Banner */
  #host-pill {
    display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    padding: 5px 10px; border-radius: 99px; cursor: pointer;
    background: rgba(16, 14, 34, 0.85); border: 1px solid rgba(125, 211, 252, 0.42);
    color: #bae6fd; font-size: 11px; font-weight: 800; letter-spacing: 0.04em;
    transition: background 0.15s, border-color 0.15s, color 0.15s;
  }
  #host-pill:hover { background: rgba(32, 26, 58, 0.96); color: #fff; }
  #host-pill.is-on {
    border-color: rgba(52, 211, 153, 0.78); color: #86efac;
    background: rgba(16, 54, 44, 0.90);
    box-shadow: 0 0 12px rgba(52, 211, 153, 0.25);
  }
  #host-modal-bg {
    position: fixed; inset: 0; z-index: 93; display: none;
    align-items: center; justify-content: center;
    background: rgba(6, 5, 16, 0.68); backdrop-filter: blur(6px);
  }
  #host-modal-bg.open { display: flex; }
  #host-modal {
    width: 470px; max-width: calc(100vw - 32px);
    background: rgba(14, 12, 30, 0.98); border: 1px solid rgba(255,255,255,0.18);
    border-radius: 9px; box-shadow: 0 22px 56px rgba(0,0,0,0.78); overflow: hidden;
  }
  .hm-url-box {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    padding: 9px 11px; border-radius: 6px;
    background: rgba(52, 211, 153, 0.12); border: 1px solid rgba(52, 211, 153, 0.42);
  }
  .hm-url-txt { font-family: Consolas, monospace; font-size: 13.5px; font-weight: 800; color: #a7f3d0; white-space: nowrap; }
  .hm-tip {
    font-size: 11.5px; line-height: 1.45; color: rgba(215, 224, 248, 0.8);
    background: rgba(255,255,255,0.04); border-left: 3px solid var(--accent-teal);
    padding: 8px 10px; border-radius: 5px;
  }
  #upd-pill {
    position: relative;
    display: inline-flex; align-items: center; justify-content: center; gap: 4px;
    padding: 5px 9px; border-radius: 99px; cursor: pointer;
    background: rgba(16, 14, 34, 0.85); border: 1px solid rgba(73, 209, 160, 0.45);
    color: #9ff7d6; font-size: 11px; font-weight: 800;
    transition: background 0.15s, border-color 0.15s, color 0.15s;
  }
  #upd-pill:hover { background: rgba(32, 26, 58, 0.96); color: #fff; }
  #upd-pill.has-upd {
    border-color: var(--accent-pink); color: #ffc7e0;
    animation: updPulse 1.8s infinite;
  }
  #upd-pill.has-upd::after {
    content: ''; position: absolute; top: -2px; right: -2px;
    width: 9px; height: 9px; border-radius: 50%;
    background: #ff4b91; border: 1.5px solid #120f24;
  }
  @keyframes updPulse { 0%,100% { box-shadow: 0 0 0 0 rgba(240,90,148,0.5); } 50% { box-shadow: 0 0 0 6px rgba(240,90,148,0); } }
  #upd-toast {
    position: fixed; top: 64px; right: 16px; z-index: 88; display: none;
    align-items: center; gap: 10px; max-width: 390px; padding: 10px 13px;
    background: rgba(16, 13, 34, 0.97); border: 1px solid rgba(240, 90, 148, 0.72);
    border-radius: 9px; box-shadow: 0 14px 36px rgba(0,0,0,0.68);
  }
  #upd-toast.show { display: flex; }
  .ut-txt { font-size: 12px; line-height: 1.35; color: #eef2ff; flex: 1; }
  .ut-txt b { color: #ff8dc0; display: block; font-size: 12.5px; margin-bottom: 1px; }
  .ut-btn {
    padding: 6px 10px; border-radius: 6px; border: 1px solid var(--accent-pink);
    background: linear-gradient(90deg, rgba(240,90,148,0.65), rgba(73,209,160,0.45));
    color: #fff; font-size: 11.5px; font-weight: 800; cursor: pointer; flex-shrink: 0;
  }
  .ut-close { background: none; border: none; color: rgba(255,255,255,0.6); font-size: 18px; cursor: pointer; padding: 0 2px; }
  #upd-modal-bg {
    position: fixed; inset: 0; z-index: 92; display: none;
    align-items: center; justify-content: center;
    background: rgba(6, 5, 16, 0.68); backdrop-filter: blur(6px);
  }
  #upd-modal-bg.open { display: flex; }
  #upd-modal {
    width: 460px; max-width: calc(100vw - 32px);
    background: rgba(14, 12, 30, 0.97); border: 1px solid rgba(255,255,255,0.18);
    border-radius: 8px; box-shadow: 0 22px 56px rgba(0,0,0,0.75); overflow: hidden;
  }
  .um-input {
    flex: 1; min-width: 0; padding: 7px 10px; border-radius: 5px;
    background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.18);
    color: #fff; font-size: 12px; font-family: Consolas, monospace; outline: none;
  }
  .um-input:focus { border-color: var(--accent-teal); }

  /* 1-Click Floating Mini-Window Mode (body.is-floating) */
  #float-hud {
    position: fixed; top: 0; left: 0; right: 0; height: 34px;
    z-index: 95; display: none; align-items: center; justify-content: space-between; gap: 6px;
    padding: 0 10px;
    background: rgba(12, 10, 26, 0.94);
    border-bottom: 1px solid rgba(240, 90, 148, 0.5);
    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.55);
    cursor: grab; user-select: none;
  }
  #float-hud:active { cursor: grabbing; }
  .fh-grip {
    display: inline-flex; align-items: center; gap: 5px;
    font-size: 11px; font-weight: 800; letter-spacing: 0.06em;
    color: rgba(255, 255, 255, 0.72); pointer-events: none; white-space: nowrap;
  }
  .fh-actions { display: inline-flex; align-items: center; gap: 5px; }
  body.is-floating #float-hud { display: flex; }
  body.is-floating #topbar,
  body.is-floating #county-bar,
  body.is-floating #county-dropdown,
  body.is-floating #subfilter-bar,
  body.is-floating #legend,
  body.is-floating #coords-pill,
  body.is-floating #guide-fab,
  body.is-floating #upd-toast { display: none !important; }
  body.is-floating #fd-tab { top: 44px !important; }
  body.is-floating #filter-drawer { top: 42px !important; max-height: calc(100vh - 50px) !important; width: 250px !important; }
  body.is-floating #info-card {
    left: 8px !important; right: 8px !important; bottom: 8px !important; top: auto !important;
    width: auto !important; max-width: calc(100vw - 16px) !important; max-height: 55vh !important;
    overflow-y: auto !important; transform: none !important;
  }
  .fh-btn {
    background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.16);
    color: #fff; font-size: 11px; font-weight: 800; padding: 4px 8px; border-radius: 99px;
    cursor: pointer; white-space: nowrap; transition: background 0.14s, border-color 0.14s;
  }
  .fh-btn:hover { background: rgba(255,255,255,0.18); }
  .fh-btn.exit {
    background: linear-gradient(90deg, rgba(240,90,148,0.72), rgba(73,209,160,0.45));
    border-color: rgba(255,150,196,0.7);
  }
  .fh-op-wrap { display: inline-flex; align-items: center; gap: 5px; }
  .fh-slider { width: 68px; accent-color: #f05a94; cursor: pointer; height: 4px; }
  .fh-pct { font-size: 10.5px; font-weight: 800; color: #7bf0c8; min-width: 30px; text-align: right; }
  /* Frameless floating mini-window edge & corner resize handles (active only in body.is-floating) */
  .win-rz { display: none; position: fixed; z-index: 99999; background: transparent; touch-action: none; }
  body.is-floating .win-rz { display: block; }
  .win-rz[data-dir="n"]  { top: 0; left: 14px; right: 14px; height: 7px; cursor: ns-resize; }
  .win-rz[data-dir="s"]  { bottom: 0; left: 14px; right: 14px; height: 7px; cursor: ns-resize; }
  .win-rz[data-dir="w"]  { left: 0; top: 14px; bottom: 14px; width: 7px; cursor: ew-resize; }
  .win-rz[data-dir="e"]  { right: 0; top: 14px; bottom: 14px; width: 7px; cursor: ew-resize; }
  .win-rz[data-dir="nw"] { top: 0; left: 0; width: 14px; height: 14px; cursor: nwse-resize; }
  .win-rz[data-dir="ne"] { top: 0; right: 0; width: 14px; height: 14px; cursor: nesw-resize; }
  .win-rz[data-dir="sw"] { bottom: 0; left: 0; width: 14px; height: 14px; cursor: nesw-resize; }
  .win-rz[data-dir="se"] { bottom: 0; right: 0; width: 14px; height: 14px; cursor: nwse-resize; }
  /* ===== Mod de GTA VI y Jugar, con el mismo diseño que la configuración ===== */
  #mod-modal-bg, #play-setup-bg {
    position: fixed; inset: 0; z-index: 90; display: none; align-items: center; justify-content: center;
    background: rgba(6, 3, 16, 0.55); backdrop-filter: blur(3px);
  }
  #mod-modal-bg.open, #play-setup-bg.open { display: flex; }
  #mod-modal.lm-win, #play-setup.lm-win {
    position: relative; display: flex; flex-direction: column; overflow: hidden;
    width: min(600px, calc(100vw - 32px)); max-width: none; max-height: calc(100vh - 40px);
    border-radius: 14px; padding: 0; color: #fff; font-family: var(--lm-ui);
    background: rgba(16, 10, 34, 0.86);
    -webkit-backdrop-filter: blur(40px) saturate(1.5); backdrop-filter: blur(40px) saturate(1.5);
    border: 1px solid rgba(255, 255, 255, 0.12); box-shadow: 0 30px 80px rgba(0, 0, 0, 0.6);
    animation: lmPop .35s cubic-bezier(.16, 1, .3, 1);
  }
  #play-setup.lm-win { width: min(470px, calc(100vw - 32px)); }
  #mod-modal .lm-body { min-height: min(470px, calc(100vh - 230px)); }
  #mod-modal .lm-seg > button { gap: 7px; }
  .lm-sd { width: 7px; height: 7px; border-radius: 50%; flex: none; background: var(--lm-gold); box-shadow: 0 0 6px rgba(255, 207, 86, .8); }
  .lm-sd.ok { background: #34d399; box-shadow: 0 0 6px rgba(52, 211, 153, .8); }
  .lm-sd.off { background: rgba(255, 255, 255, .28); box-shadow: none; }
  .lm-pane > .lm-lbl:first-child { margin-top: 0; }
  .lm-pathbox {
    display: flex; align-items: center; gap: 10px; padding: 7px 7px 7px 12px; border-radius: 12px;
    background: rgba(0, 0, 0, .28); border: 1px solid var(--lm-line);
  }
  .lm-pathbox > svg { width: 18px; height: 18px; flex: none; color: var(--lm-muted); }
  .lm-path {
    flex: 1; min-width: 0; font: 600 12px 'Cascadia Mono', Consolas, monospace; color: #ece6ff;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .lm-path.empty { font: 500 12.5px var(--lm-sys); color: var(--lm-muted); }
  .lm-btn {
    min-height: 40px; padding: 10px 16px; border-radius: 10px; cursor: pointer;
    display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    border: 1px solid rgba(255, 255, 255, .16); background: rgba(255, 255, 255, .06);
    color: #fff; font: 700 12.5px var(--lm-ui); transition: background .15s, transform .15s, box-shadow .15s;
  }
  .lm-btn:hover { background: rgba(255, 255, 255, .12); }
  .lm-btn.sm { min-height: 34px; padding: 7px 12px; font-size: 12px; flex: none; }
  .lm-btn svg { width: 15px; height: 15px; flex: none; fill: currentColor; }
  .lm-btn.pri { border: 0; background: linear-gradient(100deg, var(--lm-pink), #d946ef 60%, var(--lm-violet)); box-shadow: 0 8px 22px rgba(255, 79, 154, .32); }
  .lm-btn.pri:hover { transform: translateY(-1px); box-shadow: 0 12px 28px rgba(255, 79, 154, .5); }
  .lm-btn.go { border: 0; color: #fff; text-shadow: 0 1px 2px rgba(60, 20, 70, .45); background: linear-gradient(100deg, #fdb46d, #f39575 22%, #e46583 50%, #935091 80%, #59419b); box-shadow: 0 8px 22px rgba(228, 101, 131, .32); }
  .lm-btn.go:hover { transform: translateY(-1px); box-shadow: 0 12px 28px rgba(228, 101, 131, .5); }
  .lm-btn.danger { background: rgba(251, 113, 133, .1); border-color: rgba(251, 113, 133, .4); color: #fecdd3; }
  .lm-btn.danger:hover { background: rgba(251, 113, 133, .2); }
  .lm-btn:disabled { opacity: .45; pointer-events: none; }
  .lm-btn[hidden] { display: none; }
  .lm-acts { display: flex; gap: 10px; margin-top: 16px; }
  .lm-acts .lm-btn { flex: 1; }
  .lm-acts .lm-btn.danger { flex: 0 0 auto; }
  .lm-badge { padding: 4px 10px; border-radius: 99px; font: 700 11px var(--lm-sys); white-space: nowrap; flex: none; }
  .lm-badge.ok { background: rgba(52, 211, 153, .15); color: #6ee7b7; box-shadow: 0 0 0 1px rgba(52, 211, 153, .35) inset; }
  .lm-badge.warn { background: rgba(255, 207, 86, .12); color: #fde68a; box-shadow: 0 0 0 1px rgba(255, 207, 86, .32) inset; }
  .lm-badge.bad { background: rgba(251, 113, 133, .14); color: #fda4af; box-shadow: 0 0 0 1px rgba(251, 113, 133, .35) inset; }
  .lm-badge.info { background: rgba(255, 255, 255, .08); color: rgba(255, 255, 255, .78); box-shadow: 0 0 0 1px rgba(255, 255, 255, .12) inset; }
  .lm-row-r { display: flex; align-items: center; gap: 8px; flex: none; }
  .lm-msg {
    margin-top: 14px; padding: 10px 12px; border-radius: 10px; font: 500 12px/1.45 var(--lm-sys);
    background: rgba(52, 211, 153, .1); border: 1px solid rgba(52, 211, 153, .3); color: #d1fae5;
  }
  .lm-msg.err { background: rgba(251, 113, 133, .1); border-color: rgba(251, 113, 133, .35); color: #ffe4e6; }
  .lm-msg[hidden] { display: none; }
  .lm-step { display: flex; align-items: center; gap: 12px; margin: 16px 0 8px; }
  .lm-step:first-of-type { margin-top: 4px; }
  .lm-num {
    width: 26px; height: 26px; border-radius: 50%; flex: none; display: grid; place-items: center;
    font: 900 12px var(--lm-ui); background: linear-gradient(135deg, var(--lm-pink), var(--lm-violet));
  }
  .lm-step.done .lm-num { background: linear-gradient(135deg, #34d399, #2dd4bf); color: #04291c; }
  .lm-ico-play { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; color: #fff;
    background: linear-gradient(135deg, #fdb46d, #e46583 55%, #59419b); filter: drop-shadow(0 0 10px rgba(228, 101, 131, .45)); }
  .lm-ico-play svg { width: 16px !important; height: 16px; margin-left: 2px; fill: currentColor; }
  #mod-modal .lm-foot .lm-btn, #play-setup .lm-foot .lm-btn { min-width: 130px; }
  #mod-modal .lm-tip, #play-setup .lm-tip { margin-top: 14px; }
  /* Bloque de juego abajo a la izquierda: chico, se despliega al pasar el mouse */
  #mod-pill { display: none !important; }
  #game-dock { position: fixed; left: 16px; bottom: 16px; z-index: 26; width: 40px; height: 40px; font-family: var(--lm-ui); }
  .gd-panel {
    position: absolute; left: -1px; bottom: -1px;
    display: flex; flex-direction: column; align-items: flex-start; gap: 0; padding: 0; border-radius: 14px;
    background: transparent; border: 1px solid transparent;
    transition: background .25s, padding .25s, gap .25s, border-color .25s, box-shadow .25s, left .25s, bottom .25s;
  }
  #game-dock:hover .gd-panel, #game-dock:focus-within .gd-panel {
    left: -10px; bottom: -10px;
    gap: 7px; padding: 9px; background: rgba(16, 10, 34, 0.9); border-color: rgba(255, 255, 255, 0.1);
    -webkit-backdrop-filter: blur(20px) saturate(1.4); backdrop-filter: blur(20px) saturate(1.4);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
  }
  body.is-floating #game-dock, body.is-floating #lm-coords-top { display: none !important; }
  .gd-status {
    display: flex; align-items: center; gap: 8px; padding: 0 4px; border: 0; background: none; cursor: pointer;
    color: #b8fae0; font: 800 10.5px var(--lm-ui); letter-spacing: .1em; text-transform: uppercase; border-radius: 6px;
    max-height: 0; opacity: 0; overflow: hidden; white-space: nowrap; transition: max-height .25s, opacity .2s, padding .25s;
  }
  #game-dock:hover .gd-status, #game-dock:focus-within .gd-status { max-height: 22px; opacity: 1; padding: 2px 4px; }
  .gd-status:hover { color: #fff; background: rgba(255, 255, 255, .06); }
  .gd-dot { width: 7px; height: 7px; border-radius: 50%; background: #34d399; box-shadow: 0 0 6px #34d399; }
  #game-dock.warn .gd-status { color: #fde68a; }
  #game-dock.warn .gd-dot { background: var(--lm-gold); box-shadow: 0 0 6px rgba(255, 207, 86, .8); }
  @keyframes lmBlink { 50% { opacity: .35; } }
  .gd-row { display: flex; gap: 0; transition: gap .25s; }
  #game-dock:hover .gd-row, #game-dock:focus-within .gd-row { gap: 6px; }
  .gd-play {
    position: relative; height: 40px; min-width: 40px; padding: 0 11px; border: 0; border-radius: 11px; cursor: pointer;
    display: flex; align-items: center; justify-content: center; gap: 0;
    color: #fff; font: 900 13px var(--lm-ui); letter-spacing: .1em; text-shadow: 0 1px 2px rgba(60, 20, 70, .45);
    background: linear-gradient(100deg, #fdb46d, #f39575 22%, #e46583 50%, #935091 80%, #59419b); box-shadow: 0 6px 18px rgba(228, 101, 131, .3); opacity: .82;
    transition: opacity .2s, gap .25s, padding .25s, box-shadow .2s;
  }
  .gd-play svg { width: 15px; height: 15px; fill: currentColor; flex: none; margin-left: 1px; filter: drop-shadow(0 1px 2px rgba(60, 20, 70, .45)); }
  .gd-play > span { max-width: 0; opacity: 0; overflow: hidden; white-space: nowrap; transition: max-width .3s, opacity .2s; }
  #game-dock:hover .gd-play, #game-dock:focus-within .gd-play { opacity: 1; gap: 8px; padding: 0 22px; }
  #game-dock:hover .gd-play > span, #game-dock:focus-within .gd-play > span { max-width: 110px; opacity: 1; }
  .gd-play:hover { box-shadow: 0 10px 26px rgba(228, 101, 131, .55); }
  /* puntito de estado del mod sobre el botón chico */
  .gd-play::after {
    content: ''; position: absolute; top: -3px; right: -3px; width: 10px; height: 10px; border-radius: 50%;
    background: #34d399; border: 2px solid #120c24; transition: opacity .2s;
  }
  #game-dock.warn .gd-play::after { background: var(--lm-gold); animation: lmBlink 1.6s ease-in-out infinite; }
  #game-dock:hover .gd-play::after, #game-dock:focus-within .gd-play::after { opacity: 0; }
  .gd-play.is-running { color: #ffc4a3; text-shadow: none; background: rgba(28, 16, 48, .92); box-shadow: 0 0 0 1px rgba(253, 180, 109, .55) inset; opacity: 1; }
  .gd-play.is-running::before {
    content: ''; position: absolute; inset: -3px; border-radius: 14px; pointer-events: none;
    box-shadow: 0 0 0 2px rgba(253, 180, 109, .5); animation: lmPlayRing 1.8s ease-out infinite;
  }
  .gd-cfg {
    width: 0; height: 40px; flex: none; border-radius: 11px; cursor: pointer; display: grid; place-items: center; padding: 0; overflow: hidden;
    border: 0; background: rgba(255, 255, 255, .06); color: rgba(255, 255, 255, .8); opacity: 0;
    transition: width .25s, opacity .2s, background .15s, color .15s;
  }
  #game-dock:hover .gd-cfg, #game-dock:focus-within .gd-cfg { width: 40px; opacity: 1; box-shadow: 0 0 0 1px rgba(255, 255, 255, .14) inset; }
  .gd-cfg svg { width: 18px; height: 18px; fill: currentColor; transition: transform .4s ease; }
  .gd-cfg:hover { background: rgba(255, 255, 255, .12); color: #fff; }
  .gd-cfg:hover svg { transform: rotate(60deg); }
  /* Esperando juego y Jugar, abajo a la derecha debajo de los atajos */
  #bottom-right .br-live { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; margin-top: 6px; }
  #bottom-right .br-live #coords-bar {
    position: static !important; transform: none !important; margin: 0 !important; padding: 0 2px !important;
    background: none !important; border: 0 !important; box-shadow: none !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important;
    font-size: 11px !important; font-weight: 600 !important; color: rgba(232, 224, 255, .55) !important; white-space: nowrap;
    text-shadow: 0 1px 3px rgba(0, 0, 0, .9); pointer-events: none;
  }
  #bottom-right #live-pill {
    background: none !important; border: 0 !important; box-shadow: none !important; -webkit-backdrop-filter: none !important; backdrop-filter: none !important;
    padding: 2px 2px !important; height: auto !important; white-space: nowrap; gap: 8px;
    color: rgba(232, 224, 255, .72) !important; font-size: 11.5px !important; font-weight: 700 !important; letter-spacing: .1em;
    text-shadow: 0 1px 3px rgba(0, 0, 0, .9), 0 0 10px rgba(0, 0, 0, .5); transition: color .3s;
  }
  #bottom-right #live-pill.is-live { color: #7ff0c8 !important; text-shadow: 0 1px 3px rgba(0, 0, 0, .9), 0 0 12px rgba(52, 211, 153, .35); }
  #bottom-right #live-pill.is-last { color: #ffd08a !important; text-shadow: 0 1px 3px rgba(0, 0, 0, .9), 0 0 12px rgba(253, 180, 109, .3); }
  #bottom-right #live-pill.is-last .live-dot { background: #fdb46d; box-shadow: 0 0 6px rgba(253, 180, 109, .8); }
  #bottom-right #live-pill:hover { color: #fff !important; }
  #bottom-right #live-pill #live-txt { white-space: nowrap; }
  /* Caja de búsqueda redondeada */
  #search { border-radius: 99px !important; padding-left: 34px !important; padding-right: 14px !important; }
  #search-results { border-radius: 14px !important; top: 40px !important; overflow-x: hidden; }
  .search-wrap .search-ico { left: 13px !important; }
  #search-results { scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .18) transparent; }
  #search-results::-webkit-scrollbar { width: 6px; }
  #search-results::-webkit-scrollbar-track { background: transparent; margin: 8px 0; }
  #search-results::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, .18); border-radius: 6px; }
  #search-results::-webkit-scrollbar-thumb:hover { background: rgba(255, 255, 255, .3); }
  #search-results::-webkit-scrollbar-button { display: none; height: 0; }
  /* coordenadas debajo de la hora */
  #lm-coords-top { position: fixed; z-index: 24; left: 22px; top: 50px; pointer-events: none; }
  #lm-coords-top:empty { display: none; }
  #lm-coords-top #coords-bar {
    position: static !important; transform: none !important; margin: 0 !important; padding: 3px 10px !important;
    border-radius: 99px !important; background: rgba(14, 12, 28, .72) !important; border: 1px solid rgba(255, 255, 255, .08) !important;
    box-shadow: none !important; font-size: 10.5px !important; color: rgba(232, 224, 255, .72) !important; white-space: nowrap;
  }
  /* Botón Jugar en la barra lateral (ya no se usa) */
  #btn-play {
    color: #34d399; background: rgba(52, 211, 153, .13);
    box-shadow: 0 0 0 1px rgba(52, 211, 153, .42) inset;
  }
  #btn-play svg { transform: translateX(-1px); }
  /* Botón del mod en la barra lateral */
  #btn-mod .lm-dot { position: absolute; top: 5px; right: 5px; width: 7px; height: 7px; border-radius: 50%; background: var(--lm-gold); box-shadow: 0 0 6px rgba(255, 207, 86, .8); display: none; }
  #btn-mod.needs .lm-dot { display: block; }
  #mod-pill.is-ok { display: none !important; }
  .lm-hint { margin: 7px 2px 0; font: 500 11.5px/1.45 var(--lm-sys); color: var(--lm-muted); }
  .lm-hint b { color: #fff; font-weight: 600; }
  .lm-hint code { font: 600 11px 'Cascadia Mono', Consolas, monospace; color: #ece6ff; background: rgba(255, 255, 255, .07); padding: 1px 5px; border-radius: 5px; word-break: break-all; }
  #btn-play:hover { color: #04291c; background: linear-gradient(135deg, #34d399, #2dd4bf); box-shadow: 0 0 14px rgba(52, 211, 153, .45); }
  #btn-play.is-running { color: #04291c; background: linear-gradient(135deg, #34d399, #2dd4bf); }
  #btn-play.is-running::before {
    content: ''; position: absolute; inset: -3px; border-radius: 6px; pointer-events: none;
    box-shadow: 0 0 0 2px rgba(52, 211, 153, .55); animation: lmPlayRing 1.8s ease-out infinite;
  }
  @keyframes lmPlayRing { from { opacity: 1; transform: scale(.92); } to { opacity: 0; transform: scale(1.18); } }`,
  'mod CSS'
);

// 1b. Update HTML title to official app name
html = html.replace(/<title>[^<]*<\/title>/, '<title>Leonida Map - Mapa Interactivo</title>');

// 2. Replace importmap with 100% offline local Three.js vendor modules
mustReplace(
`<script type="importmap">
{
  "imports": {
    "three": "https://unpkg.com/three@0.160.0/build/three.module.js",
    "three/addons/": "https://unpkg.com/three@0.160.0/examples/jsm/"
  }
}
</script>`,
`<script type="importmap">
{
  "imports": {
    "three": "./vendor/three.module.js",
    "three/addons/controls/MapControls.js": "./vendor/MapControls.js"
  }
}
</script>`,
  'offline importmap'
);

// 3. Add #mod-pill button right next to #live-pill in #topbar
mustReplace(
`    <button id="live-pill" title="Ir a tu ubicación en el juego (VISE vise.log)">
      <span class="live-dot"></span>
      <span id="live-txt">ESPERANDO JUEGO</span>
    </button>
  </div>`,
`    <button id="live-pill" title="Ir a tu ubicación en el juego (VISE vise.log)">
      <span class="live-dot"></span>
      <span id="live-txt">ESPERANDO JUEGO</span>
    </button>
    <button id="mod-pill" title="Instalar o configurar el mod de rastreo y GPS en GTA VI (VISE)">
      <span class="mod-dot"></span>
      <span id="mod-txt">MOD</span>
    </button>
    <div class="ov-wrap">
      <button id="ov-pill" title="Activar Ventana Flotante (mini-mapa siempre arriba redimensionable) · Atajo Ctrl+Shift+M">📌</button>
    </div>
  </div>`,
  'topbar mod button'
);

// 3b. Bloque de juego abajo a la izquierda: estado del mod, Jugar, tuerquita de configuración y coordenadas
mustReplace(
`<!-- Loader -->`,
`<div id="game-dock"><div class="gd-panel">
  <button class="gd-status" id="gd-status"><span class="gd-dot"></span><span id="gd-st">MOD</span></button>
  <div class="gd-row">
    <button class="gd-play" id="gd-play">${IC.play}<span id="gd-play-txt">JUGAR</span></button>
    <button class="gd-cfg" id="gd-cfg" title="Configurar el juego y los mods"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96a7 7 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.47.41l-.36 2.54a7.4 7.4 0 0 0-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87a.48.48 0 0 0 .12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54a7 7 0 0 0 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.49.49 0 0 0-.12-.61l-2.01-1.58ZM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2Z"/></svg></button>
  </div>
</div></div>

<!-- Loader -->`,
  'game dock'
);

// 4. Add #mod-modal HTML right after #info-card
mustReplace(
`<!-- Loader -->`,
`<!-- Compact Floating Mini-Window HUD (visible only in body.is-floating) -->
<div class="win-rz" data-dir="n"></div><div class="win-rz" data-dir="s"></div>
<div class="win-rz" data-dir="w"></div><div class="win-rz" data-dir="e"></div>
<div class="win-rz" data-dir="nw"></div><div class="win-rz" data-dir="ne"></div>
<div class="win-rz" data-dir="sw"></div><div class="win-rz" data-dir="se"></div>
<div id="float-hud" title="Arrastrá desde acá para mover la mini-ventana">
  <span class="fh-grip">⋮⋮</span>
  <div class="fh-actions">
    <button class="fh-btn" id="fh-center" title="Centrar en tu posición en GTA VI">⌖</button>
    <button class="fh-btn" id="fh-filters" title="Mostrar u ocultar panel de filtros">☰</button>
    <div class="fh-op-wrap" title="Transparencia de la ventana flotante">
      <input class="fh-slider" id="fh-opacity" type="range" min="35" max="100" step="2" value="90">
      <span class="fh-pct" id="fh-pct">90%</span>
    </div>
    <button class="fh-btn exit" id="fh-exit" title="Volver a la ventana normal (Esc)">⛶ Expandir</button>
  </div>
</div>

<!-- Ventana del mod de GTA VI (VISE): juego, mapa en vivo y app del teléfono -->
<div id="mod-modal-bg">
  <div id="mod-modal" class="lm-win" role="dialog" aria-modal="true">
    <div class="lm-head">
      <span class="lm-ico">${LM_ICONO}</span>
      <div>
        <div class="lm-h1" data-lm-en="Game &amp; mods">Juego y mods</div>
        <small class="lm-sub" data-lm-en="Runs on VISE · live map, GPS and phone app">Funciona con VISE · mapa en vivo, GPS y app del teléfono</small>
      </div>
      <button class="lm-x" id="mm-close" aria-label="Cerrar">✕</button>
    </div>
    <div class="lm-seg" id="mm-seg">
      <span class="lm-pill"></span>
      <button class="on" data-mt="game">${IC.game}<span data-lm-en="Game">Juego</span><i class="lm-sd" id="mm-sd-game"></i></button>
      <button data-mt="track">${IC.live}<span data-lm-en="Live map">Mapa en vivo</span><i class="lm-sd" id="mm-sd-track"></i></button>
      <button data-mt="phone">${IC.phone}<span data-lm-en="Phone app">App del teléfono</span><i class="lm-sd" id="mm-sd-phone"></i></button>
    </div>
    <div class="lm-body">
      <div class="lm-pane on" data-mt="game">
        <div class="lm-lbl" data-lm-en="Game folder">Carpeta del juego</div>
        <div class="lm-pathbox">${IC.folder}<div class="lm-path" id="mm-path">…</div><button class="lm-btn sm" id="mm-pick" data-lm-en="Change">Cambiar</button></div>
        <div class="lm-hint" id="mm-path-hint">…</div>
        <div class="lm-lbl" data-lm-en="What the Play button opens">Lo que abre el botón Jugar</div>
        <div class="lm-pathbox">${IC.exe}<div class="lm-path" id="mm-game-path">…</div><button class="lm-btn sm" id="mm-game-pick" data-lm-en="Change">Cambiar</button></div>
        <div class="lm-hint" data-lm-en="Set the <b>.exe</b> that launches the game or your port's launcher.">Configurá el <b>.exe</b> que ejecuta el juego o el launcher de tu port.</div>
        <div class="lm-lbl" data-lm-en="Requirements">Requisitos</div>
        <div class="lm-rows">
          <div class="lm-row">
            <span class="lm-tx"><b data-lm-en="Game folder">Carpeta del juego</b><small data-lm-en="vodka-win64, or bin depending on the port">vodka-win64, o bin según el port</small></span>
            <span class="lm-badge info" id="mm-st-vise">…</span>
          </div>
          <div class="lm-row">
            <span class="lm-tx"><b data-lm-en="VISE (mod loader)">VISE (cargador de mods)</b><small data-lm-en="Loads through xinput1_4.dll">Se carga con xinput1_4.dll</small></span>
            <span class="lm-row-r"><button class="lm-btn sm" id="mm-get-vise" hidden data-lm-en="Download">Descargar</button><span class="lm-badge info" id="mm-st-loader">…</span></span>
          </div>
          <div class="lm-row">
            <span class="lm-tx"><b>ScriptHook VI</b><small data-lm-en="Optional. Works alongside VISE (hid.dll)">Opcional. Convive con VISE (hid.dll)</small></span>
            <span class="lm-badge info" id="mm-st-shvi">…</span>
          </div>
          <div class="lm-row">
            <span class="lm-tx"><b data-lm-en="Auto reload">Recarga automática</b><small data-lm-en="enable_luau_watch in vise.ini, turned on when installing">enable_luau_watch en vise.ini, se activa al instalar</small></span>
            <span class="lm-badge info" id="mm-st-watch">…</span>
          </div>
        </div>
      </div>

      <div class="lm-pane" data-mt="track">
        <p class="lm-lead" data-lm-en="The <b>leonida_tracker.luau</b> script connects the game with this map.">El script <b>leonida_tracker.luau</b> conecta el juego con este mapa.</p>
        <div class="lm-feats">
          <div class="lm-card"><span class="lm-cic" style="color:#ff7ab6">${IC.pin}</span><div><h3 data-lm-en="Live location">Tu ubicación en vivo</h3><p data-lm-en="The map follows you while you play.">El mapa te sigue mientras jugás.</p></div></div>
          <div class="lm-card"><span class="lm-cic" style="color:#c084fc">${IC.flag}</span><div><h3 data-lm-en="GPS from the map">GPS desde el mapa</h3><p data-lm-en="Pick a point and it shows up as the in-game waypoint.">Elegí un punto y aparece como destino en el juego.</p></div></div>
          <div class="lm-card"><span class="lm-cic" style="color:#ffcf56">${IC.sun}</span><div><h3 data-lm-en="Day and night">Día y noche</h3><p data-lm-en="The map uses the in-game time.">El mapa usa la hora del juego.</p></div></div>
          <div class="lm-card"><span class="lm-cic" style="color:#34d399">${IC.radar}</span><div><h3 data-lm-en="Nearby radar">Radar de cercanía</h3><p data-lm-en="Shows the unfound secrets around you.">Muestra los secretos sin encontrar a tu alrededor.</p></div></div>
        </div>
        <div class="lm-lbl" data-lm-en="Status">Estado</div>
        <div class="lm-rows">
          <div class="lm-row">
            <span class="lm-tx"><b>leonida_tracker.luau</b><small id="mm-track-sub">…</small></span>
            <span class="lm-badge info" id="mm-st-mod">…</span>
          </div>
        </div>
        <div class="lm-acts">
          <button class="lm-btn pri" id="mm-install">…</button>
          <button class="lm-btn danger" id="mm-uninstall" data-lm-en="Uninstall">Desinstalar</button>
        </div>
      </div>

      <div class="lm-pane" data-mt="phone">
        <p class="lm-lead" data-lm-en="A <b>Leonida Map</b> app inside your character's iFruit, drawn on the phone screen. It syncs with this map by itself.">Una app <b>Leonida Map</b> dentro del iFruit del personaje, dibujada en la pantalla del teléfono. Se sincroniza sola con este mapa.</p>
        <div class="lm-feats">
          <div class="lm-card"><span class="lm-cic" style="color:#ff7ab6">${IC.near}</span><div><h3 data-lm-en="Near you">Cerca tuyo</h3><p data-lm-en="The closest secrets with their icon and distance.">Los secretos más cercanos con su ícono y distancia.</p></div></div>
          <div class="lm-card"><span class="lm-cic" style="color:#c084fc">${IC.flag}</span><div><h3 data-lm-en="GPS in one tap">GPS en un toque</h3><p data-lm-en="Set any point as your waypoint without leaving the game.">Poné cualquier punto de destino sin salir del juego.</p></div></div>
          <div class="lm-card"><span class="lm-cic" style="color:#ffcf56">${IC.route}</span><div><h3 data-lm-en="Portal route">Ruta del Portal</h3><p data-lm-en="Step by step. When you mark one, the GPS jumps to the next.">Paso a paso. Al marcar uno, el GPS salta al siguiente.</p></div></div>
          <div class="lm-card"><span class="lm-cic" style="color:#34d399">${IC.sync}</span><div><h3 data-lm-en="Synced">Sincronizada</h3><p data-lm-en="What you mark on the phone shows up here, and the other way round.">Lo que marcás en el teléfono aparece acá, y al revés.</p></div></div>
        </div>
        <div class="lm-lbl" data-lm-en="Status">Estado</div>
        <div class="lm-rows">
          <div class="lm-row">
            <span class="lm-tx"><b>leonida_phone.luau</b><small id="mm-phone-sub">…</small></span>
            <span class="lm-badge info" id="mm-st-phone">…</span>
          </div>
        </div>
        <div class="lm-acts">
          <button class="lm-btn pri" id="mm-phone-install">…</button>
          <button class="lm-btn danger" id="mm-phone-uninstall" data-lm-en="Uninstall">Desinstalar</button>
        </div>
        <div class="lm-tip">${IC.info}<span data-lm-en="In the game, open the phone and look for the <b>Leonida Map</b> icon. If it doesn't show up, restart the game once.">En el juego, abrí el teléfono y buscá el ícono <b>Leonida Map</b>. Si no aparece, reiniciá el juego una vez.</span></div>
      </div>

      <div class="lm-msg" id="mm-msg" hidden></div>
    </div>
    <div class="lm-foot">
      <small id="mm-foot-txt">…</small>
      <button class="lm-btn go" id="mm-play">${IC.play}<span data-lm-en="Play">Jugar</span></button>
    </div>
  </div>
</div>

<!-- Configurar Jugar (solo la primera vez) -->
<div id="play-setup-bg">
  <div id="play-setup" class="lm-win" role="dialog" aria-modal="true">
    <div class="lm-head">
      <span class="lm-ico lm-ico-play">${IC.play}</span>
      <div>
        <div class="lm-h1" data-lm-en="Set up Play">Configurar Jugar</div>
        <small class="lm-sub" data-lm-en="Only once · then change it with the gear next to Play">Solo esta vez · después lo cambiás con la tuerquita al lado de Jugar</small>
      </div>
      <button class="lm-x" id="ps-close" aria-label="Cerrar">✕</button>
    </div>
    <div class="lm-body">
      <p class="lm-lead" data-lm-en="Choose what opens GTA VI. It can be the game itself or the port launcher.">Elegí qué abre GTA VI. Puede ser el juego o el launcher del port.</p>
      <div class="lm-step" id="ps-step-dir"><span class="lm-num">1</span><span class="lm-tx"><b data-lm-en="Game folder">Carpeta del juego</b><small data-lm-en="Where VISE is (vodka-win64)">Donde está VISE (vodka-win64)</small></span><span class="lm-badge info" id="ps-st-dir">…</span></div>
      <div class="lm-pathbox">${IC.folder}<div class="lm-path" id="ps-dir">…</div><button class="lm-btn sm" id="ps-pick-dir" data-lm-en="Choose">Elegir</button></div>
      <div class="lm-step" id="ps-step-exe"><span class="lm-num">2</span><span class="lm-tx"><b data-lm-en="Game program">Programa del juego</b><small data-lm-en="The .exe of the game or the launcher">El .exe del juego o del launcher</small></span><span class="lm-badge info" id="ps-st-exe">…</span></div>
      <div class="lm-pathbox">${IC.exe}<div class="lm-path" id="ps-exe">…</div><button class="lm-btn sm" id="ps-pick-exe" data-lm-en="Choose .exe">Elegir .exe</button></div>
      <div class="lm-msg" id="ps-msg" hidden></div>
    </div>
    <div class="lm-foot">
      <small data-lm-en="Then just press Play">Después solo tocás Jugar</small>
      <button class="lm-btn go" id="ps-play" disabled>${IC.play}<span data-lm-en="Play">Jugar</span></button>
    </div>
  </div>
</div>

<!-- Native Rust Local LAN Updater & PC <-> Android Sync Modal -->
<div id="upd-modal-bg">
  <div id="upd-modal">
    <div class="mm-head">
      <div class="mm-title">🔄 Actualizador (GitHub Releases)</div>
      <button class="mm-close" id="um-close">×</button>
    </div>
    <div class="mm-body">
      <div class="mm-desc">
        Buscá actualizaciones oficiales en <b>GitHub Releases</b> para mantener al día el mapa, las fotos y el <b>.exe</b> en 1 clic, o sincronizá tu progreso con Android por Wi-Fi.
      </div>
      <button class="mm-btn install" id="um-check" style="width:100%">🔍 Buscar actualizaciones en GitHub</button>
      <div class="mm-checks">
        <div class="mm-row"><span class="mm-row-lbl">Estado GitHub</span><span class="mm-badge warn" id="um-st-srv">Sin comprobar</span></div>
        <div class="mm-row"><span class="mm-row-lbl">Datos locales / GitHub</span><span class="mm-badge warn" id="um-st-ver">—</span></div>
        <div class="mm-row"><span class="mm-row-lbl">Ejecutable (.exe)</span><span class="mm-badge warn" id="um-st-exe">—</span></div>
      </div>
      <div class="mm-msg" id="um-msg"></div>
      <div class="mm-actions">
        <button class="mm-btn install" id="um-upd-data">⬇ Actualizar Mapa y Fotos</button>
        <button class="mm-btn" id="um-upd-exe">💻 Actualizar .exe</button>
      </div>
      <button class="mm-btn" id="um-sync-prog">☁️ Sincronizar progreso PC ↔ Android</button>
    </div>
  </div>
</div>

<!-- Native Rust Embedded Wi-Fi Host for Phone + 1-Click Firewall Modal -->
<div id="host-modal-bg">
  <div id="host-modal">
    <div class="mm-head">
      <div class="mm-title">📱 Host Wi-Fi Integrado · Conectar Teléfono</div>
      <button class="mm-close" id="hm-host-close">×</button>
    </div>
    <div class="mm-body">
      <div class="mm-desc">
        Activá el <b>servidor local integrado</b> en esta app (sin instalar Node.js ni scripts aparte) para usar el mapa, el <b>GPS en vivo de GTA VI</b>, fijar destinos y sincronizar progreso desde tu teléfono en el mismo Wi-Fi.
      </div>
      <div class="mm-path-box">
        <span style="font-size:11.5px;font-weight:700;color:rgba(215,224,248,0.8)">Puerto TCP:</span>
        <input class="um-input" id="hm-port" type="number" min="1024" max="65535" value="8787" style="max-width:105px;text-align:center">
        <button class="mm-btn install" id="hm-toggle" style="flex:1;padding:7px 10px">▶ Iniciar Host Wi-Fi</button>
      </div>
      <div class="hm-url-box">
        <div>
          <div style="font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:#86efac">Dirección en tu Wi-Fi</div>
          <div class="hm-url-txt" id="hm-url">http://127.0.0.1:8787</div>
        </div>
        <button class="mm-btn-sm" id="hm-copy">Copiar</button>
      </div>
      <div class="mm-checks">
        <div class="mm-row"><span class="mm-row-lbl">Estado del Host Wi-Fi</span><span class="mm-badge warn" id="hm-st-run">Detenido</span></div>
        <div class="mm-row"><span class="mm-row-lbl">Firewall de Windows (TCP)</span><span class="mm-badge warn" id="hm-st-fw">Sin comprobar</span></div>
        <div class="mm-row"><span class="mm-row-lbl">App Android (.apk) para compartir</span><span class="mm-badge warn" id="hm-st-apk">—</span></div>
      </div>
      <label class="ov-row" style="padding:2px 2px">
        <span>Iniciar Host Wi-Fi automáticamente al abrir la app</span>
        <input type="checkbox" id="hm-autostart">
      </label>
      <div class="mm-msg" id="hm-msg"></div>
      <div class="mm-actions">
        <button class="mm-btn" id="hm-firewall" style="border-color:rgba(250,204,21,0.55);color:#fde68a">🛡️ Abrir puerto en Firewall</button>
      </div>
      <div class="hm-tip">
        <b>Cómo conectar tu teléfono:</b> asegurate de estar en el mismo Wi-Fi, tocá <b>🛡️ Abrir puerto en Firewall</b> una vez, activá <b>▶ Iniciar Host Wi-Fi</b> y en el celular abrí la app Android (<b>🔄 PC → Buscar PC en Wi-Fi</b>) o entrá a la dirección de arriba desde el navegador.
      </div>
    </div>
  </div>
</div>

<!-- Automatic Update Notification Banner -->
<div id="upd-toast">
  <div class="ut-txt">
    <b id="ut-title">🔔 ¡Actualización disponible!</b>
    <span id="ut-desc">Hay nuevos datos o una nueva versión lista en el servidor local.</span>
  </div>
  <button class="ut-btn" id="ut-open">Actualizar</button>
  <button class="ut-close" id="ut-close">×</button>
</div>

<!-- Loader -->`,
  'mod modal HTML'
);

// 5. Add IS_TAURI + DATA_BASE helper right after MapControls import
mustReplace(
`import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';`,
`import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';

const IS_TAURI = !!(window.__TAURI__ && window.__TAURI__.core);
const DATA_BASE = IS_TAURI ? 'http://mapdata.localhost/' : 'salida/mapa_3d_oficial/';
async function tauriInvoke(cmd, args) {
  return window.__TAURI__.core.invoke(cmd, args || {});
}`,
  'tauri constants'
);

// 6. Use DATA_BASE for chunk fetches, ICON_BASE, crossOrigin for offscreen icon canvas, and boot fetches
mustReplace(
`const res = await fetch('salida/mapa_3d_oficial/' + entry.meta.file);`,
`const res = await fetch(DATA_BASE + entry.meta.file);`,
  'chunk fetch DATA_BASE'
);
mustReplace(
`const ICON_BASE = 'salida/mapa_3d_oficial/icons/';`,
`const ICON_BASE = DATA_BASE + 'icons/';`,
  'ICON_BASE DATA_BASE'
);
mustReplace(
`const REF_BASE = 'salida/mapa_3d_oficial/refs/';`,
`const REF_BASE = DATA_BASE + 'refs/';`,
  'REF_BASE DATA_BASE'
);
mustReplace(
`    const img = new Image();
    rec = { ok: false, canvas: null, hasDarkOutline: false, img };`,
`    const img = new Image();
    img.crossOrigin = 'anonymous';
    rec = { ok: false, canvas: null, hasDarkOutline: false, img };`,
  'icon crossOrigin'
);
mustReplace(
`    fetch('salida/mapa_3d_oficial/manifest.json').then(r => r.json()),
    fetch('salida/mapa_3d_oficial/labels_es.json').then(r => r.json()),
    fetch('salida/mapa_3d_oficial/streets.json').then(r => r.json()),
    fetch('salida/mapa_3d_oficial/pois.json').then(r => r.json()).catch(() => null),
    fetch('salida/mapa_3d_oficial/county_borders.json').then(r => r.json()).catch(() => null),
    fetch('salida/mapa_3d_oficial/i18n_en.json').then(r => r.json()).catch(() => ({})),`,
`    fetch(DATA_BASE + 'manifest.json').then(r => r.json()),
    fetch(DATA_BASE + 'labels_es.json').then(r => r.json()),
    fetch(DATA_BASE + 'streets.json').then(r => r.json()),
    fetch(DATA_BASE + 'pois.json').then(r => r.json()).catch(() => null),
    fetch(DATA_BASE + 'county_borders.json').then(r => r.json()).catch(() => null),
    fetch(DATA_BASE + 'i18n_en.json').then(r => r.json()).catch(() => ({})),`,
  'boot fetches DATA_BASE'
);

// 7. Persist progress to %APPDATA%\MapaLeonidaGTAVI\progreso.json in Rust when running in Tauri
mustReplace(
`function saveFound() {
  try { localStorage.setItem('gtavi_found_v1', JSON.stringify([...foundSet])); } catch {}
}
function saveCats() {
  try { localStorage.setItem('gtavi_cats_v2', JSON.stringify([...enabledCats])); } catch {}
}`,
`let _diskSaveTimer = null;
function scheduleDiskProgressSave() {
  if (!IS_TAURI) return;
  clearTimeout(_diskSaveTimer);
  _diskSaveTimer = setTimeout(() => {
    try {
      const payload = JSON.stringify({
        found: [...foundSet],
        cats: [...enabledCats],
        markers: customMarkers,
        notes: userNotes,
        hideFound,
        todMode,
        lang: (window.LEONIDA_I18N && window.LEONIDA_I18N.lang === 'en') ? 'en' : 'es',
      });
      tauriInvoke('save_progress', { json: payload }).catch(() => {});
    } catch {}
  }, 250);
}
function saveFound() {
  try { localStorage.setItem('gtavi_found_v1', JSON.stringify([...foundSet])); } catch {}
  scheduleDiskProgressSave();
}
function saveCats() {
  try { localStorage.setItem('gtavi_cats_v2', JSON.stringify([...enabledCats])); } catch {}
  scheduleDiskProgressSave();
}`,
  'appdata persistence save'
);

// 8. Wire native Rust IPC for setGameWaypoint / clearGameWaypoint / connectLiveFeed + Mod Manager modal
mustReplace(
`    const res = await fetch('/api/waypoint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ x, y, z, name: label }),
    }).then(r => r.json());`,
`    const res = IS_TAURI
      ? await tauriInvoke('set_waypoint', { x, y, z, name: label, clear: false })
      : await fetch('/api/waypoint', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ x, y, z, name: label }),
        }).then(r => r.json());`,
  'setGameWaypoint IPC'
);

mustReplace(
`    const res = await fetch('/api/waypoint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clear: true }),
    }).then(r => r.json());`,
`    const res = IS_TAURI
      ? await tauriInvoke('set_waypoint', { clear: true })
      : await fetch('/api/waypoint', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clear: true }),
        }).then(r => r.json());`,
  'clearGameWaypoint IPC'
);

mustReplace(
`function connectLiveFeed() {
  if (typeof EventSource === 'undefined') return;
  const es = new EventSource('/api/live');
  es.onmessage = ev => {
    try { onLiveData(JSON.parse(ev.data)); } catch {}
  };
  es.onerror = () => {
    player.live = false;
    updateLiveUI();
  };
}
connectLiveFeed();`,
`function connectLiveFeed() {
  if (IS_TAURI) {
    tauriInvoke('get_live_state').then(onLiveData).catch(() => {});
    if (window.__TAURI__.event && window.__TAURI__.event.listen) {
      window.__TAURI__.event.listen('leonida-live', ev => {
        if (ev && ev.payload) onLiveData(ev.payload);
      });
      // El idioma también viaja al teléfono del juego
      try { if (window.LEONIDA_I18N) window.LEONIDA_I18N.onChange(() => scheduleDiskProgressSave()); } catch {}
      // App Leonida Map del teléfono del juego: marcar/desmarcar encontrados en vivo
      window.__TAURI__.event.listen('leonida-phone-found', ev => {
        const d = ev && ev.payload;
        if (!d || typeof d.id !== 'string') return;
        const poi = (poiData && Array.isArray(poiData.items)) ? poiData.items.find(p => p.id === d.id) : null;
        const had = foundSet.has(d.id);
        if (d.found === had) return;
        if (d.found) foundSet.add(d.id); else foundSet.delete(d.id);
        saveFound();
        updateProgressUI();
        try {
          const name = poi ? poi.n : d.id;
          showWpToast((d.found ? T('Teléfono: encontrado ', 'Phone: found ') : T('Teléfono: desmarcado ', 'Phone: unmarked ')) + name, 'ok');
        } catch {}
      });
    }
    return;
  }
  if (typeof EventSource === 'undefined') return;
  const es = new EventSource('/api/live');
  es.onmessage = ev => {
    try { onLiveData(JSON.parse(ev.data)); } catch {}
  };
  es.onerror = () => {
    player.live = false;
    updateLiveUI();
  };
}
connectLiveFeed();

// =========================================================================
// 5E. MOD DE GTA VI (VISE): juego, mapa en vivo, app del teléfono y Jugar
// =========================================================================
const $m = id => document.getElementById(id);
const modPill = $m('mod-pill');
const modTxt = $m('mod-txt');
const modModalBg = $m('mod-modal-bg');
const mmMsg = $m('mm-msg');
const mmInstall = $m('mm-install');
const mmUninstall = $m('mm-uninstall');
const mmPhoneInstall = $m('mm-phone-install');
const mmPhoneUninstall = $m('mm-phone-uninstall');
const psBg = $m('play-setup-bg');
const btnPlay = $m('gd-play');
let lmModSt = null;

function setMmBadge(el, kind, text) {
  if (!el) return;
  el.className = 'lm-badge ' + kind;
  el.textContent = text;
}
function setMmPath(el, val, empty) {
  if (!el) return;
  el.textContent = val || empty;
  el.title = val || '';
  el.classList.toggle('empty', !val);
}
function setMmDot(id, kind) {
  const el = $m(id);
  if (el) el.className = 'lm-sd' + (kind ? ' ' + kind : '');
}
function mmShowMsg(el, text, isErr) {
  if (!el) return;
  if (!text) { el.hidden = true; return; }
  el.hidden = false;
  el.className = 'lm-msg' + (isErr ? ' err' : '');
  el.textContent = String(text).replace(/^ *[✓✔] */, '');
}
function mmTab(name) {
  document.querySelectorAll('#mm-seg button[data-mt]').forEach(b => b.classList.toggle('on', b.dataset.mt === name));
  document.querySelectorAll('#mod-modal .lm-pane').forEach(p => p.classList.toggle('on', p.dataset.mt === name));
  mmShowMsg(mmMsg, '');
  requestAnimationFrame(() => { if (window.lmPlacePills) window.lmPlacePills(); });
}
document.querySelectorAll('#mm-seg button[data-mt]').forEach(b => b.addEventListener('click', () => mmTab(b.dataset.mt)));

function updatePlayBtn() {
  if (!btnPlay) return;
  const running = !!(player && player.live);
  btnPlay.classList.toggle('is-running', running);
  $m('gd-play-txt').textContent = running ? T('EN JUEGO', 'IN GAME') : T('JUGAR', 'PLAY');
  btnPlay.title = (running
    ? T('GTA VI está abierto', 'GTA VI is running')
    : (window.__lmGameExe ? T('Jugar GTA VI', 'Play GTA VI') : T('Jugar GTA VI (configurar la primera vez)', 'Play GTA VI (first-time setup)')));
}

function renderPlaySetup(st) {
  setMmPath($m('ps-dir'), st.viseDir, T('Sin carpeta elegida', 'No folder chosen'));
  setMmBadge($m('ps-st-dir'), st.viseFound ? 'ok' : 'bad', st.viseFound ? T('Detectada', 'Found') : T('No encontrada', 'Not found'));
  $m('ps-step-dir').classList.toggle('done', !!st.viseFound);
  setMmPath($m('ps-exe'), st.gameExe, T('Elegí el .exe del juego o del launcher', 'Choose the game or launcher .exe'));
  setMmBadge($m('ps-st-exe'), st.gameExe ? 'ok' : 'warn', st.gameExe ? T('Listo', 'Ready') : T('Falta elegirlo', 'Not chosen'));
  $m('ps-step-exe').classList.toggle('done', !!st.gameExe);
  $m('ps-play').disabled = !st.gameExe;
}

function renderModStatus(st, errMsg) {
  if (!st) return;
  lmModSt = st;
  const gameOk = st.viseFound && st.viseLoader;
  const trackOk = st.modInstalled && st.modUpToDate;
  const phoneOk = st.phoneInstalled && st.phoneUpToDate;
  const allOk = gameOk && trackOk && st.watchEnabled;
  modPill.classList.toggle('is-ok', allOk);
  modTxt.textContent = allOk ? 'MOD OK' : (st.modInstalled ? T('ACTUALIZAR MOD', 'UPDATE MOD') : T('INSTALAR MOD', 'INSTALL MOD'));
  setMmDot('mm-sd-game', gameOk ? 'ok' : '');
  setMmDot('mm-sd-track', trackOk ? 'ok' : '');
  setMmDot('mm-sd-phone', phoneOk ? 'ok' : (st.phoneInstalled ? '' : 'off'));

  // Juego
  setMmPath($m('mm-path'), st.viseDir, T('Sin carpeta elegida', 'No folder chosen'));
  $m('mm-path-hint').innerHTML = T('La carpeta donde está VISE. Los mods se instalan en <code>\\\\scripts</code>', 'The folder where VISE is. Mods are installed in <code>\\\\scripts</code>');
  const gs = $m('gd-status');
  if (gs) {
    $m('game-dock').classList.toggle('warn', !allOk);
    $m('gd-play').setAttribute('aria-label', allOk ? 'MOD OK' : T('Falta instalar o actualizar el mod', 'The mod needs installing or updating'));
    $m('gd-st').textContent = allOk ? 'MOD OK' : (st.modInstalled ? T('ACTUALIZAR MOD', 'UPDATE MOD') : T('INSTALAR MOD', 'INSTALL MOD'));
    gs.title = allOk ? T('El mod está instalado y al día', 'The mod is installed and up to date') : T('Tocá para instalar o actualizar el mod', 'Click to install or update the mod');
  }
  setMmPath($m('mm-game-path'), st.gameExe, T('Sin elegir: tocá Cambiar', 'Not set: click Change'));
  setMmBadge($m('mm-st-vise'), st.viseFound ? 'ok' : 'bad', st.viseFound ? T('Detectada', 'Found') : T('No encontrada', 'Not found'));
  setMmBadge($m('mm-st-loader'), st.viseLoader ? 'ok' : 'bad', st.viseLoader ? T('Instalado', 'Installed') : T('No instalado', 'Not installed'));
  $m('mm-get-vise').hidden = !!st.viseLoader;
  setMmBadge($m('mm-st-shvi'), st.scripthook ? 'ok' : 'info', st.scripthook ? T('Detectado', 'Found') : T('No hace falta', 'Not needed'));
  setMmBadge($m('mm-st-watch'), st.watchEnabled ? 'ok' : 'warn', st.watchEnabled ? T('Activa', 'On') : T('Apagada', 'Off'));

  // Mapa en vivo
  setMmBadge($m('mm-st-mod'),
    st.modInstalled ? (st.modUpToDate ? 'ok' : 'warn') : 'bad',
    st.modInstalled ? (st.modUpToDate ? T('Al día', 'Up to date') : T('Versión vieja', 'Old version')) : T('No instalado', 'Not installed'));
  $m('mm-track-sub').textContent = st.modInstalled
    ? (st.modUpToDate ? T('Instalado en la carpeta scripts de VISE', 'Installed in the VISE scripts folder') : T('Hay una versión nueva para instalar', 'A new version is ready to install'))
    : T('Todavía no está en el juego', 'Not in the game yet');
  mmInstall.textContent = st.modInstalled ? (st.modUpToDate ? T('Reinstalar', 'Reinstall') : T('Actualizar', 'Update')) : T('Instalar en GTA VI', 'Install in GTA VI');
  mmInstall.disabled = !st.viseFound;
  mmUninstall.hidden = !st.modInstalled;

  // App del teléfono
  setMmBadge($m('mm-st-phone'),
    st.phoneInstalled ? (st.phoneUpToDate ? 'ok' : 'warn') : 'info',
    st.phoneInstalled ? (st.phoneUpToDate ? T('Al día', 'Up to date') : T('Versión vieja', 'Old version')) : T('No instalada', 'Not installed'));
  $m('mm-phone-sub').textContent = st.phoneInstalled
    ? (st.phoneUpToDate ? T('Ícono Leonida Map en el iFruit', 'Leonida Map icon on the iFruit') : T('Hay una versión nueva para instalar', 'A new version is ready to install'))
    : T('Opcional. Se instala aparte del mapa en vivo', 'Optional. Installed separately from the live map');
  mmPhoneInstall.textContent = st.phoneInstalled ? (st.phoneUpToDate ? T('Reinstalar', 'Reinstall') : T('Actualizar', 'Update')) : T('Instalar en el teléfono', 'Install on the phone');
  mmPhoneInstall.disabled = !st.viseFound;
  mmPhoneUninstall.hidden = !st.phoneInstalled;

  // Pie
  $m('mm-foot-txt').textContent = !st.viseFound
    ? T('Primero elegí la carpeta del juego', 'First choose the game folder')
    : (allOk ? T('Todo listo para jugar', 'All set to play') : T('Falta instalar o actualizar algo', 'Something needs installing or updating'));

  window.__lmGameExe = st.gameExe || '';
  renderPlaySetup(st);
  updatePlayBtn();

  if (errMsg) mmShowMsg(mmMsg, errMsg, true);
}

async function refreshModStatus() {
  if (!IS_TAURI) {
    modPill.style.display = 'none';
    return null;
  }
  try {
    const st = await tauriInvoke('get_mod_status');
    renderModStatus(st);
    return st;
  } catch { return null; }
}
async function mmCall(cmd, okToast, okMsg) {
  if (!IS_TAURI) return null;
  mmShowMsg(mmMsg, '');
  try {
    const st = await tauriInvoke(cmd);
    renderModStatus(st);
    if (okMsg) mmShowMsg(mmMsg, okMsg, false);
    if (okToast) showWpToast(okToast, 'ok');
    return st;
  } catch (e) {
    renderModStatus(await tauriInvoke('get_mod_status').catch(() => null), String(e));
    return null;
  }
}

function openModModal(tab) {
  mmShowMsg(mmMsg, '');
  modModalBg.classList.add('open');
  const pick = st => {
    if (tab) return tab;
    if (!st || !st.viseFound || !st.viseLoader) return 'game';
    if (!st.modInstalled || !st.modUpToDate) return 'track';
    if (st.phoneInstalled && !st.phoneUpToDate) return 'phone';
    return 'game';
  };
  mmTab(pick(lmModSt));
  refreshModStatus().then(st => { if (!tab && st && modModalBg.classList.contains('open')) mmTab(pick(st)); });
}
function closeModModal() { modModalBg.classList.remove('open'); }
window.lmOpenMod = openModModal;
modPill.onclick = () => openModModal();
(function () {
  const dock = $m('game-dock');
  if (!dock) return;
  if (!IS_TAURI) { dock.remove(); return; }
  $m('gd-status').onclick = () => openModModal();
  $m('gd-cfg').onclick = () => openModModal('game');
  const br = $m('bottom-right');
  const lp = $m('live-pill');
  if (br && lp) {
    const row = document.createElement('div');
    row.className = 'br-live';
    row.appendChild(lp);
    br.appendChild(row);
  }
  const cb = $m('coords-bar');
  const brLive = document.querySelector('#bottom-right .br-live');
  if (cb && brLive) brLive.appendChild(cb);
})();
$m('mm-close').onclick = closeModModal;
modModalBg.onclick = e => { if (e.target === modModalBg) closeModModal(); };

$m('mm-pick').onclick = () => mmCall('pick_vise_folder');
$m('mm-game-pick').onclick = () => mmCall('pick_game_exe');
$m('mm-get-vise').onclick = () => {
  const url = 'https://github.com/letilav0/VISE';
  if (IS_TAURI) tauriInvoke('open_external_url', { url }).catch(() => window.open(url, '_blank', 'noopener'));
  else window.open(url, '_blank', 'noopener');
};
mmInstall.onclick = () => mmCall('install_mod', T('Mod instalado en GTA VI', 'Mod installed in GTA VI'), T('Listo. Si GTA VI está abierto, VISE lo carga solo en unos segundos.', 'Done. If GTA VI is open, VISE loads it by itself in a few seconds.'));
mmUninstall.onclick = () => {
  if (!confirm(T('¿Desinstalar el mapa en vivo (leonida_tracker.luau) de tu carpeta de VISE?', 'Uninstall the live map (leonida_tracker.luau) from your VISE folder?'))) return;
  mmCall('uninstall_mod', T('Mapa en vivo desinstalado', 'Live map uninstalled'));
};
mmPhoneInstall.onclick = () => mmCall('install_phone_mod', T('App del teléfono instalada', 'Phone app installed'), T('Listo. En el juego abrí el teléfono y buscá el ícono Leonida Map.', 'Done. In the game, open the phone and look for the Leonida Map icon.'));
mmPhoneUninstall.onclick = () => {
  if (!confirm(T('¿Desinstalar la app Leonida Map del teléfono del juego?', 'Uninstall the Leonida Map app from the in-game phone?'))) return;
  mmCall('uninstall_phone_mod', T('App del teléfono desinstalada', 'Phone app uninstalled'));
};

// Jugar: si no hay nada configurado, primero se elige el programa del juego
async function lmLaunchGame() {
  if (!IS_TAURI) return false;
  try {
    const name = await tauriInvoke('launch_game');
    showWpToast(T('Abriendo ', 'Launching ') + name + '…', 'ok');
    return true;
  } catch (e) {
    showWpToast(String(e), 'err');
    return false;
  }
}
function openPlaySetup() {
  mmShowMsg($m('ps-msg'), '');
  psBg.classList.add('open');
  refreshModStatus();
}
function closePlaySetup() { psBg.classList.remove('open'); }
function lmPlay() {
  if (player && player.live) { showWpToast(T('GTA VI ya está abierto', 'GTA VI is already running'), 'ok'); return; }
  if (window.__lmGameExe) lmLaunchGame();
  else openPlaySetup();
}
window.lmPlay = lmPlay;
$m('mm-play').onclick = async () => {
  if (!window.__lmGameExe) { closeModModal(); openPlaySetup(); return; }
  if (await lmLaunchGame()) closeModModal();
};
$m('ps-close').onclick = closePlaySetup;
psBg.onclick = e => { if (e.target === psBg) closePlaySetup(); };
async function psPick(cmd) {
  if (!IS_TAURI) return;
  try {
    const st = await tauriInvoke(cmd);
    renderModStatus(st);
    mmShowMsg($m('ps-msg'), '');
  } catch (e) {
    mmShowMsg($m('ps-msg'), String(e), true);
  }
}
$m('ps-pick-dir').onclick = () => psPick('pick_vise_folder');
$m('ps-pick-exe').onclick = () => psPick('pick_game_exe');
$m('ps-play').onclick = async () => { if (await lmLaunchGame()) closePlaySetup(); };

window.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (psBg.classList.contains('open')) closePlaySetup();
  else if (modModalBg.classList.contains('open')) closeModModal();
});
if (window.LEONIDA_I18N && window.LEONIDA_I18N.onChange) {
  window.LEONIDA_I18N.onChange(() => { mmShowMsg(mmMsg, ''); if (lmModSt) renderModStatus(lmModSt); });
}

// Botón Jugar de la barra lateral y «Esperando juego» de la barra superior
(function () {
  if (!IS_TAURI) { if (btnPlay) btnPlay.remove(); return; }
  if (btnPlay) btnPlay.onclick = lmPlay;
  const lp = $m('live-pill');
  if (lp) {
    lp.addEventListener('click', e => {
      if (player.live || player.hasPos) return;
      e.stopImmediatePropagation();
      lmPlay();
    }, true);
  }
  setInterval(() => {
    updatePlayBtn();
    if (!lp) return;
    const can = !player.live && !player.hasPos;
    lp.classList.toggle('can-play', can);
    lp.title = can ? T('Tocá para abrir el juego', 'Click to launch the game') : '';
  }, 1000);
})();
refreshModStatus();

// =========================================================================
// 5F. 1-CLICK FLOATING MINI-WINDOW MODE (Resizable PiP Overlay over GTA VI)
// =========================================================================
const ovPill = document.getElementById('ov-pill');
const fhCenter = document.getElementById('fh-center');
const fhFilters = document.getElementById('fh-filters');
const fhOpacity = document.getElementById('fh-opacity');
const fhPct = document.getElementById('fh-pct');
const fhExit = document.getElementById('fh-exit');

if (ovPill) {
  if (!IS_TAURI) {
    ovPill.parentElement.style.display = 'none';
  } else {
    let isFloating = false;
    let wasDrawerOpenBeforeFloat = true;
    const savedOp = Math.min(100, Math.max(35, Number(localStorage.getItem('leonida_float_opacity') || 92)));
    if (fhOpacity) fhOpacity.value = String(savedOp);
    if (fhPct) fhPct.textContent = savedOp + '%';

    const setFloatingMode = async (enable) => {
      try {
        const opPct = fhOpacity ? Number(fhOpacity.value || 92) : 92;
        if (enable) {
          wasDrawerOpenBeforeFloat = typeof fdDrawer !== 'undefined' && fdDrawer && !fdDrawer.classList.contains('collapsed');
          if (wasDrawerOpenBeforeFloat && typeof toggleFilterDrawer === 'function') toggleFilterDrawer();
        }
        await tauriInvoke('toggle_floating_mode', { enable, opacity: enable ? opPct / 100 : 1.0 });
        isFloating = !!enable;
        document.body.classList.toggle('is-floating', isFloating);
        ovPill.classList.toggle('is-on', isFloating);
        if (!enable && wasDrawerOpenBeforeFloat && typeof fdDrawer !== 'undefined' && fdDrawer && fdDrawer.classList.contains('collapsed')) {
          if (typeof toggleFilterDrawer === 'function') toggleFilterDrawer();
        }
        // Let Three.js renderer adjust immediately to the new window dimensions
        setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
        setTimeout(() => window.dispatchEvent(new Event('resize')), 240);
        if (isFloating) {
          showWpToast('📌 Modo flotante activo — arrastrá los bordes para agrandar a tu gusto', 'ok');
        }
      } catch (err) {
        showWpToast('Error cambiando modo flotante: ' + err, 'err');
      }
    };

    ovPill.onclick = () => setFloatingMode(!isFloating);
    if (fhExit) fhExit.onclick = () => setFloatingMode(false);
    if (fhFilters) fhFilters.onclick = () => { if (typeof toggleFilterDrawer === 'function') toggleFilterDrawer(); };
    if (fhCenter) fhCenter.onclick = () => {
      const lp = document.getElementById('live-pill');
      if (lp) lp.click();
    };
    if (fhOpacity) {
      fhOpacity.oninput = () => {
        const pct = Number(fhOpacity.value || 92);
        if (fhPct) fhPct.textContent = pct + '%';
        try { localStorage.setItem('leonida_float_opacity', String(pct)); } catch {}
        if (isFloating) {
          tauriInvoke('set_window_opacity', { opacity: pct / 100 }).catch(() => {});
        }
      };
    }
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isFloating) {
        const ic = document.getElementById('info-card');
        if (!ic || !ic.classList.contains('open')) {
          setFloatingMode(false);
        }
      }
    });
  }
  // Mount Updater & Wi-Fi Host panels inside the unified Settings modal tabs
  const setTabUpd = document.getElementById('set-tab-upd');
  const updBody = document.querySelector('#upd-modal .mm-body');
  if (setTabUpd && updBody) { setTabUpd.innerHTML = ''; setTabUpd.appendChild(updBody); }
  const setTabHost = document.getElementById('set-tab-host');
  const hostBody = document.querySelector('#host-modal .mm-body');
  if (setTabHost && hostBody) { setTabHost.innerHTML = ''; setTabHost.appendChild(hostBody); }
  const setHostBtn = document.getElementById('set-tab-btn-host');
  if (setHostBtn) setHostBtn.addEventListener('click', () => setTimeout(() => { if (typeof refreshHostStatus === 'function') refreshHostStatus(); }, 40));

  // Windows-specific ES / EN i18n
  const _winEsCache = new Map();
  const WIN_I18N_EN = [
    ['#mod-pill', 'title', 'Install or configure GTA VI live tracking & GPS mod (VISE)'],
    ['#ov-pill', 'title', 'Toggle Floating Window (always-on-top resizable mini-map) · Shortcut Ctrl+Shift+M'],
    ['#host-pill', 'title', 'Start built-in Wi-Fi Host to connect your phone (live GPS, mobile map & APK)'],
    ['#host-pill-txt', 'text', 'PHONE'],
    ['#upd-pill', 'title', 'Check GitHub updates & sync progress with Android'],
    ['#float-hud', 'title', 'Drag from here to move mini-window'],
    ['#fh-center', 'title', 'Center on your GTA VI position'],
    ['#fh-filters', 'title', 'Show or hide filters panel'],
    ['#fh-opacity', 'title', 'Floating window opacity'],
    ['#fh-exit', 'title', 'Return to normal window (Esc)'],
    ['#fh-exit', 'text', '⛶ Expand'],
    ['#upd-modal .mm-title', 'text', '🔄 Updater (GitHub Releases)'],
    ['#set-tab-upd .mm-desc', 'html', 'Check official updates on <b>GitHub Releases</b> to keep the map, photos, and <b>.exe</b> up to date in 1 click, or sync your progress with Android over Wi-Fi.'],
    ['#um-check', 'text', '🔍 Check for updates on GitHub'],
    ['#set-tab-upd .mm-row:nth-child(1) .mm-row-lbl', 'text', 'GitHub status'],
    ['#set-tab-upd .mm-row:nth-child(2) .mm-row-lbl', 'text', 'Local / GitHub data'],
    ['#set-tab-upd .mm-row:nth-child(3) .mm-row-lbl', 'text', 'Executable (.exe)'],
    ['#um-upd-data', 'text', '⬇ Update Map & Photos'],
    ['#um-upd-exe', 'text', '💻 Update .exe'],
    ['#um-sync-prog', 'text', '☁️ Sync progress PC ↔ Android'],
    ['#host-modal .mm-title', 'text', '📱 Built-in Wi-Fi Host · Connect Phone'],
    ['#set-tab-host .mm-desc', 'html', 'Enable the <b>built-in local server</b> in this app (no Node.js or extra scripts needed) to use the map, <b>live GTA VI GPS</b>, set waypoints, and sync progress from your phone on the same Wi-Fi.'],
    ['#set-tab-host .mm-path-box span', 'text', 'TCP Port:'],
    ['#hm-copy', 'text', 'Copy'],
    ['#set-tab-host .mm-row:nth-child(1) .mm-row-lbl', 'text', 'Wi-Fi Host status'],
    ['#set-tab-host .mm-row:nth-child(2) .mm-row-lbl', 'text', 'Windows Firewall (TCP)'],
    ['#set-tab-host .mm-row:nth-child(3) .mm-row-lbl', 'text', 'Android App (.apk)'],
    ['#set-tab-host .ov-row span', 'text', 'Start Wi-Fi Host automatically on app launch'],
    ['#hm-firewall', 'text', '🛡️ Open Firewall port'],
    ['#set-tab-host .hm-tip', 'html', '<b>How to connect your phone:</b> make sure you are on the same Wi-Fi, click <b>🛡️ Open Firewall port</b> once, enable <b>▶ Start Wi-Fi Host</b>, and in the Android app tap <b>🔄 PC → Find PC on Wi-Fi</b>.'],
    ['#ut-title', 'text', '🔔 Update available!'],
    ['#ut-open', 'text', 'Update'],
  ];
  const applyTauriI18n = () => {
    const isEn = window.LEONIDA_I18N && window.LEONIDA_I18N.isEn();
    for (const [sel, kind, enVal] of WIN_I18N_EN) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const k = sel + '::' + kind;
      if (!_winEsCache.has(k)) {
        _winEsCache.set(k, kind === 'text' ? el.textContent : (kind === 'html' ? el.innerHTML : el.getAttribute(kind)));
      }
      const val = isEn ? enVal : _winEsCache.get(k);
      if (kind === 'text') el.textContent = val;
      else if (kind === 'html') el.innerHTML = val;
      else el.setAttribute(kind, val);
    }
    const hmToggle = document.getElementById('hm-toggle');
    if (hmToggle && hmToggle.textContent) {
      if (isEn) hmToggle.textContent = hmToggle.textContent.replace('Iniciar Host Wi-Fi', 'Start Wi-Fi Host').replace('Detener Host Wi-Fi', 'Stop Wi-Fi Host');
      else hmToggle.textContent = hmToggle.textContent.replace('Start Wi-Fi Host', 'Iniciar Host Wi-Fi').replace('Stop Wi-Fi Host', 'Detener Host Wi-Fi');
    }
  };
  if (window.LEONIDA_I18N) {
    applyTauriI18n();
    window.LEONIDA_I18N.onChange(applyTauriI18n);
  }
}

// =========================================================================
// 5G. LOCAL LAN UPDATER & PC <-> ANDROID PROGRESS SYNC
// =========================================================================
const updPill = document.getElementById('btn-settings');
const updModalBg = document.getElementById('upd-modal-bg');
const umClose = document.getElementById('um-close');
const umCheck = document.getElementById('um-check');
const umUpdData = document.getElementById('um-upd-data');
const umUpdExe = document.getElementById('um-upd-exe');
const umSyncProg = document.getElementById('um-sync-prog');
const umMsg = document.getElementById('um-msg');

if (updPill) {
  const GH_UPD_BASE = '';
  let localInfo = null;
  const setUmMsg = (txt, isErr = false) => {
    umMsg.style.display = 'block';
    umMsg.textContent = txt;
    umMsg.classList.toggle('err', isErr);
  };
  const openUpdModal = async () => {
    if (window.openSettingsModal) window.openSettingsModal('upd');
    if (IS_TAURI) {
      localInfo = await tauriInvoke('get_local_update_info').catch(() => null);
    }
  };
  if (umClose && updModalBg) umClose.onclick = () => updModalBg.classList.remove('open');
  if (updModalBg) updModalBg.onclick = e => { if (e.target === updModalBg) updModalBg.classList.remove('open'); };

  const getUpdCreds = () => ({ base: GH_UPD_BASE, apiKey: '' });

  umCheck.onclick = async () => {
    const { base, apiKey } = getUpdCreds();
    setUmMsg('Consultando GitHub Releases...');
    try {
      const m = IS_TAURI
        ? await tauriInvoke('fetch_update_manifest', { serverUrl: base, apiKey })
        : await fetch(base + '/manifest.json', { cache: 'no-store' }).then(r => r.json());
      const stSrv = document.getElementById('um-st-srv');
      const stVer = document.getElementById('um-st-ver');
      const stExe = document.getElementById('um-st-exe');
      stSrv.textContent = '✅ GitHub OK'; stSrv.className = 'mm-badge ok';
      const locV = localInfo?.localDataVersion || 'Local';
      stVer.textContent = locV.slice(0, 8) + ' → ' + (m.data_version || '').slice(0, 8);
      stVer.className = 'mm-badge ' + (locV === m.data_version ? 'ok' : 'warn');
      if (m.desktop_exe) {
        stExe.textContent = (m.desktop_exe.size / 1048576).toFixed(2) + ' MB (' + m.desktop_exe.sha256.slice(0, 8) + ')';
        stExe.className = 'mm-badge ok';
      } else {
        stExe.textContent = 'No disponible'; stExe.className = 'mm-badge warn';
      }
      const hasUpd = !m.embedded && ((m.data_version && locV !== m.data_version) || (m.desktop_exe && localStorage.getItem('leonida_pc_exe_sha') && localStorage.getItem('leonida_pc_exe_sha') !== m.desktop_exe.sha256));
      updPill.classList.toggle('has-upd', !!hasUpd);
      setUmMsg('Conectado a GitHub Releases · ' + m.pois_count + ' POIs y ' + m.data_files_count + ' archivos listos.');
    } catch (e) {
      const stSrv = document.getElementById('um-st-srv');
      stSrv.textContent = 'Sin conexión'; stSrv.className = 'mm-badge bad';
      setUmMsg('No se pudo consultar GitHub Releases (' + e + ').', true);
    }
  };

  if (IS_TAURI && window.__TAURI__ && window.__TAURI__.event) {
    window.__TAURI__.event.listen('update-progress', (ev) => {
      if (ev && typeof ev.payload === 'string' && ev.payload) {
        setUmMsg('⏳ ' + ev.payload);
      }
    }).catch(() => {});
  }

  umUpdData.onclick = async () => {
    const { base, apiKey } = getUpdCreds();
    if (!IS_TAURI) { setUmMsg('Esta función requiere la app nativa de Windows.', true); return; }
    umUpdData.disabled = true;
    umUpdExe.disabled = true;
    setUmMsg('⏳ Verificando archivos locales contra ' + base + '...');
    try {
      const res = await tauriInvoke('apply_local_data_update', { serverUrl: base, apiKey });
      updPill.classList.remove('has-upd');
      const stVer = document.getElementById('um-st-ver');
      if (stVer && res.dataVersion) {
        stVer.textContent = res.dataVersion.slice(0, 8) + ' (Al día)';
        stVer.className = 'mm-badge ok';
      }
      if (res.updatedCount === 0) {
        setUmMsg('✅ Todos los archivos (' + res.totalFiles + ') ya estaban al día (' + res.dataVersion.slice(0, 8) + '). No hizo falta descargar nada.');
      } else {
        setUmMsg('✅ Listo: ' + res.updatedCount + ' de ' + res.totalFiles + ' archivos actualizados (' + res.dataVersion.slice(0, 8) + '). Recargando mapa...');
        setTimeout(() => location.reload(), 900);
      }
    } catch (e) {
      setUmMsg('Error actualizando datos: ' + e, true);
    } finally {
      umUpdData.disabled = false;
      umUpdExe.disabled = false;
    }
  };

  umUpdExe.onclick = async () => {
    const { base, apiKey } = getUpdCreds();
    if (!IS_TAURI) { setUmMsg('Esta función requiere la app nativa de Windows.', true); return; }
    umUpdData.disabled = true;
    umUpdExe.disabled = true;
    setUmMsg('⏳ Descargando nuevo Leonida Map - Mapa Interactivo.exe y preparando reinicio...');
    try {
      try {
        const m = await tauriInvoke('fetch_update_manifest', { serverUrl: base, apiKey });
        if (m && m.desktop_exe && m.desktop_exe.sha256) localStorage.setItem('leonida_pc_exe_sha', m.desktop_exe.sha256);
      } catch {}
      const msg = await tauriInvoke('apply_local_exe_update', { serverUrl: base, apiKey });
      setUmMsg('✅ ' + msg);
    } catch (e) {
      setUmMsg('Error actualizando .exe: ' + e, true);
      umUpdData.disabled = false;
      umUpdExe.disabled = false;
    }
  };

  umSyncProg.onclick = async () => {
    const lanPort = (document.getElementById('hm-port')?.value || '8787').trim();
    const lanBase = 'http://127.0.0.1:' + lanPort;
    setUmMsg('Sincronizando progreso PC ↔ Android...');
    try {
      const merged = await fetch(lanBase + '/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'merge',
          found: [...foundSet],
          notes: userNotes || {},
          markers: customMarkers || [],
        }),
      }).then(r => r.json());
      if (merged.ok) {
        foundSet.clear();
        for (const id of (merged.found || [])) foundSet.add(id);
        Object.assign(userNotes, merged.notes || {});
        if (Array.isArray(merged.markers)) {
          customMarkers.length = 0;
          for (const mk of merged.markers) customMarkers.push(mk);
        }
        saveFound();
        saveNotes();
        if (typeof saveCustomMarkers === 'function') saveCustomMarkers();
        if (typeof refreshFilterCounts === 'function') refreshFilterCounts();
        setUmMsg('✅ Progreso sincronizado con el Host Wi-Fi: ' + foundSet.size + ' encontrados · ' + Object.keys(userNotes).length + ' notas.');
      } else {
        setUmMsg('Error sincronizando: ' + (merged.error || ''), true);
      }
    } catch (e) {
      setUmMsg('Nota: para sincronizar progreso con Android, iniciá primero el Host Wi-Fi en 📱 CELU.', true);
    }
  };

  // Automatic silent update check on PC startup via GitHub Releases
  const updToast = document.getElementById('upd-toast');
  const utTitle = document.getElementById('ut-title');
  const utDesc = document.getElementById('ut-desc');
  const utOpen = document.getElementById('ut-open');
  const utClose = document.getElementById('ut-close');
  if (utOpen) utOpen.onclick = () => { updToast && updToast.classList.remove('show'); openUpdModal(); setTimeout(() => umCheck.click(), 120); };
  if (utClose) utClose.onclick = () => updToast && updToast.classList.remove('show');

  setTimeout(async () => {
    if (!IS_TAURI) return;
    try {
      localInfo = await tauriInvoke('get_local_update_info').catch(() => null);
      const m = await tauriInvoke('fetch_update_manifest', { serverUrl: GH_UPD_BASE, apiKey: '' });
      if (!m || m.embedded) return; // never notify against our own embedded host
      const locVer = localInfo?.localDataVersion || 'Local';
      const seenExe = localStorage.getItem('leonida_pc_exe_sha') || '';
      const dataNew = m.data_version && locVer !== 'Local' && locVer !== m.data_version;
      const exeNew = m.desktop_exe && m.desktop_exe.sha256 && seenExe && seenExe !== m.desktop_exe.sha256;
      if (m.desktop_exe && m.desktop_exe.sha256 && !seenExe) {
        localStorage.setItem('leonida_pc_exe_sha', m.desktop_exe.sha256);
      }
      if (dataNew || exeNew || (m.data_version && locVer === 'Local')) {
        updPill.classList.add('has-upd');
        if (updToast && utTitle && utDesc) {
          utTitle.textContent = exeNew ? '🔔 ¡Nueva versión de Leonida Map!' : '🔔 ¡Actualización de mapa disponible!';
          utDesc.textContent = exeNew
            ? 'Hay un nuevo .exe y datos actualizados (' + (m.pois_count || 0) + ' POIs) listos para descargar.'
            : 'Hay nuevos datos/claves/fotos disponibles (' + (m.pois_count || 0) + ' POIs · v' + String(m.data_version).slice(0, 8) + ').';
          updToast.classList.add('show');
        }
      }
    } catch {}
  }, 3200);
}

// =========================================================================
// 5H. EMBEDDED WI-FI HOST FOR PHONE + 1-CLICK WINDOWS FIREWALL
// =========================================================================
const hostPill = document.getElementById('host-pill');
const hostPillTxt = document.getElementById('host-pill-txt');
const hostModalBg = document.getElementById('host-modal-bg');
const hmHostClose = document.getElementById('hm-host-close');
const hmPort = document.getElementById('hm-port');
const hmToggle = document.getElementById('hm-toggle');
const hmUrl = document.getElementById('hm-url');
const hmCopy = document.getElementById('hm-copy');
const hmStRun = document.getElementById('hm-st-run');
const hmStFw = document.getElementById('hm-st-fw');
const hmStApk = document.getElementById('hm-st-apk');
const hmAutostart = document.getElementById('hm-autostart');
const hmFirewall = document.getElementById('hm-firewall');
const hmMsg = document.getElementById('hm-msg');

if (hostPill && hostModalBg) {
  let curHost = null;
  const setHmMsg = (txt, isErr = false) => {
    if (!hmMsg) return;
    if (!txt) { hmMsg.style.display = 'none'; return; }
    hmMsg.style.display = 'block';
    hmMsg.textContent = txt;
    hmMsg.classList.toggle('err', isErr);
  };
  const renderHostStatus = (st, err) => {
    if (st) {
      curHost = st;
      hostPill.classList.toggle('is-on', !!st.running);
      if (hostPillTxt) hostPillTxt.textContent = st.running ? 'HOST ON' : 'CELU';
      if (hmPort && document.activeElement !== hmPort) hmPort.value = st.port || 8787;
      if (hmUrl) hmUrl.textContent = st.serverUrl || ('http://' + st.lanIp + ':' + st.port);
      if (hmAutostart) hmAutostart.checked = !!st.autoStart;
      if (hmToggle) {
        hmToggle.textContent = st.running ? '⏹ Detener Host Wi-Fi' : '▶ Iniciar Host Wi-Fi';
        hmToggle.className = st.running ? 'mm-btn danger' : 'mm-btn install';
      }
      if (hmStRun) {
        hmStRun.textContent = st.running ? ('✓ Activo (:' + st.port + ')') : 'Detenido';
        hmStRun.className = 'mm-badge ' + (st.running ? 'ok' : 'warn');
      }
      if (hmStFw) {
        hmStFw.textContent = st.firewallOpen ? '✓ Puerto abierto' : '⚠ Pendiente (tocá abajo)';
        hmStFw.className = 'mm-badge ' + (st.firewallOpen ? 'ok' : 'warn');
      }
      if (hmStApk) {
        hmStApk.textContent = st.hasApk ? '✓ Lista en /download/android' : 'Opcional (usá /mobile en navegador)';
        hmStApk.className = 'mm-badge ' + (st.hasApk ? 'ok' : 'warn');
      }
    }
    if (err) setHmMsg(err, true);
    else if (st && st.message) setHmMsg(st.message, false);
  };
  const refreshHostStatus = async () => {
    if (!IS_TAURI) return;
    try { renderHostStatus(await tauriInvoke('get_host_status')); } catch {}
  };
  if (hostPill) {
    hostPill.onclick = () => {
      setHmMsg('');
      if (window.openSettingsModal) window.openSettingsModal('host');
      refreshHostStatus();
    };
  }
  if (hmHostClose && hostModalBg) hmHostClose.onclick = () => hostModalBg.classList.remove('open');
  if (hostModalBg) hostModalBg.onclick = e => { if (e.target === hostModalBg) hostModalBg.classList.remove('open'); };
  hmCopy.onclick = () => {
    const u = hmUrl ? hmUrl.textContent : '';
    try { navigator.clipboard && navigator.clipboard.writeText(u); } catch {}
    showWpToast('📋 Dirección copiada: ' + u, 'ok');
  };
  hmToggle.onclick = async () => {
    if (!IS_TAURI) return;
    setHmMsg('');
    try {
      if (curHost && curHost.running) {
        renderHostStatus(await tauriInvoke('stop_lan_host'));
      } else {
        const port = parseInt(hmPort.value || '8787', 10) || 8787;
        renderHostStatus(await tauriInvoke('start_lan_host', { port, autoStart: !!(hmAutostart && hmAutostart.checked) }));
      }
    } catch (e) {
      renderHostStatus(await tauriInvoke('get_host_status').catch(() => null), String(e));
    }
  };
  hmAutostart.onchange = async () => {
    if (!IS_TAURI) return;
    const port = parseInt(hmPort.value || '8787', 10) || 8787;
    try { renderHostStatus(await tauriInvoke('set_host_auto_start', { autoStart: hmAutostart.checked, port })); } catch {}
  };
  hmFirewall.onclick = async () => {
    if (!IS_TAURI) return;
    const port = parseInt(hmPort.value || '8787', 10) || 8787;
    setHmMsg('Abriendo permiso de administrador de Windows para permitir el puerto TCP ' + port + '...');
    try {
      const st = await tauriInvoke('open_firewall_port', { port });
      renderHostStatus(st);
    } catch (e) {
      renderHostStatus(await tauriInvoke('get_host_status').catch(() => null), String(e));
    }
  };
  // Receive live progress syncs pushed from phone directly into PC map!
  if (IS_TAURI && window.__TAURI__.event && window.__TAURI__.event.listen) {
    window.__TAURI__.event.listen('leonida-progress-sync', ev => {
      const d = ev && ev.payload;
      if (!d) return;
      if (Array.isArray(d.found)) { foundSet.clear(); for (const x of d.found) foundSet.add(x); }
      if (d.notes && typeof d.notes === 'object') Object.assign(userNotes, d.notes);
      if (typeof updateProgressUI === 'function') updateProgressUI();
      showWpToast('☁️ Progreso sincronizado desde tu teléfono (' + foundSet.size + ' encontrados)', 'ok');
    });
  }
  refreshHostStatus();

  // Floating mini-window drag (#float-hud) & edge-resize (.win-rz) when frameless
  if (IS_TAURI) {
    document.querySelectorAll('.win-rz').forEach(el => {
      let rzState = null, rzDown = false, rzRaf = 0;
      el.addEventListener('pointerdown', async (e) => {
        if (e.button !== 0 || !document.body.classList.contains('is-floating')) return;
        e.preventDefault(); e.stopPropagation();
        rzDown = true;
        try { el.setPointerCapture(e.pointerId); } catch {}
        const dir = el.dataset.dir, sx = e.screenX, sy = e.screenY;
        const b = await tauriInvoke('win_get_bounds').catch(() => null);
        if (!b || !rzDown) return;
        rzState = { dir, sx, sy, b };
      });
      el.addEventListener('pointermove', (e) => {
        if (!rzState || !rzDown) return;
        const { dir, sx, sy, b } = rzState;
        const dx = e.screenX - sx, dy = e.screenY - sy;
        let x = b.x, y = b.y, w = b.w, h = b.h;
        if (dir.includes('e')) w = Math.max(280, b.w + dx);
        if (dir.includes('s')) h = Math.max(220, b.h + dy);
        if (dir.includes('w')) { const nw = Math.max(280, b.w - dx); x = b.x + (b.w - nw); w = nw; }
        if (dir.includes('n')) { const nh = Math.max(220, b.h - dy); y = b.y + (b.h - nh); h = nh; }
        if (rzRaf) cancelAnimationFrame(rzRaf);
        rzRaf = requestAnimationFrame(() => tauriInvoke('win_set_bounds', { x, y, w, h }).catch(() => {}));
      });
      const endRz = (e) => { rzDown = false; rzState = null; try { el.releasePointerCapture(e.pointerId); } catch {} };
      el.addEventListener('pointerup', endRz);
      el.addEventListener('pointercancel', endRz);
    });

    const fh = document.getElementById('float-hud');
    if (fh) {
      let dragState = null, dragDown = false, dragRaf = 0;
      fh.addEventListener('pointerdown', async (e) => {
        if (e.button !== 0 || e.target.closest('button, input, a, select, label')) return;
        e.preventDefault();
        dragDown = true;
        try { fh.setPointerCapture(e.pointerId); } catch {}
        const sx = e.screenX, sy = e.screenY;
        const b = await tauriInvoke('win_get_bounds').catch(() => null);
        if (!b || !dragDown) return;
        dragState = { sx, sy, b };
      });
      fh.addEventListener('pointermove', (e) => {
        if (!dragState || !dragDown) return;
        const { sx, sy, b } = dragState;
        const x = b.x + (e.screenX - sx), y = b.y + (e.screenY - sy);
        if (dragRaf) cancelAnimationFrame(dragRaf);
        dragRaf = requestAnimationFrame(() => tauriInvoke('win_set_bounds', { x, y, w: b.w, h: b.h }).catch(() => {}));
      });
      const endDrag = (e) => { dragDown = false; dragState = null; try { fh.releasePointerCapture(e.pointerId); } catch {} };
      fh.addEventListener('pointerup', endDrag);
      fh.addEventListener('pointercancel', endDrag);
    }
  }
}`,
  'connectLiveFeed + mod manager'
);

// 9. Load %APPDATA% progress at the start of boot() when running in Tauri
mustReplace(
`async function boot() {`,
`async function boot() {
  if (IS_TAURI) {
    try {
      const savedRaw = await tauriInvoke('load_progress');
      if (savedRaw) {
        const saved = JSON.parse(savedRaw);
        if (Array.isArray(saved.found)) { foundSet.clear(); for (const x of saved.found) foundSet.add(x); }
        if (Array.isArray(saved.cats) && saved.cats.length) { enabledCats.clear(); for (const x of saved.cats) enabledCats.add(x); }
        if (Array.isArray(saved.markers)) { customMarkers.length = 0; for (const m of saved.markers) customMarkers.push(m); }
        if (saved.notes && typeof saved.notes === 'object') { userNotes = { ...userNotes, ...saved.notes }; }
        if (typeof saved.hideFound === 'boolean') setHideFound(saved.hideFound, false);
        if (saved.todMode) { todMode = saved.todMode; updateClock(); }
      }
    } catch {}
  }`,
  'boot load_progress'
);

html = require(path.resolve(__dirname, '..', 'Extraer mapa 3D', 'rediseno', 'sin_emojis.cjs'))(html); // estilo minimalista sin emojis
html = require('./barra_ventana.cjs')(html); // barra de título integrada (minimizar, maximizar, cerrar)
fs.writeFileSync(DST, html, 'utf8');
console.log('Generated 1:1 Tauri UI at:', DST, 'size:', html.length, 'bytes');
