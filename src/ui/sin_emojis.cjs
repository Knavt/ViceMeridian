// Estilo minimalista: saca los emojis de la interfaz generada.
//  - Los botones que eran solo un emoji pasan a tener un ícono blanco de línea (SVG).
//  - Los emojis que decoraban un texto se quitan.
//  - Los nombres de categorías y subfiltros que vienen con emoji en los datos se limpian al mostrarse.
//  - Se mantienen los signos simples: ✓ ✕ ⌖ ↻ → ↔ ▶
// Lo usan generar_ui_tauri.js y generar_ui_android.js justo antes de guardar.
const svg = (d, extra = '') =>
  `<svg class="lm-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>${d}</svg>`;
const IC = {
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>'),
  dusk: svg('<path d="M17 18a5 5 0 0 0-10 0M12 3v6M4.2 10.2l1.4 1.4M2 18h2M20 18h2M18.4 11.6l1.4-1.4M23 22H1M8 6l4-4 4 4"/>'),
  trash: svg('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>'),
  mute: svg('<path d="M11 5 6 9H2v6h4l5 4V5ZM22 9l-6 6M16 9l6 6"/>'),
  sound: svg('<path d="M11 5 6 9H2v6h4l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>'),
  target: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>'),
  pin: svg('<path d="M9 4h6l-1 6 3 3v2H7v-2l3-3-1-6ZM12 15v6"/>'),
  menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  sync: svg('<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9"/><path d="M18.5 3v4.2h-4.2M5.5 21v-4.2h4.2"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'),
  photo: svg('<rect x="3" y="5" width="18" height="15" rx="2.5"/><circle cx="12" cy="12.5" r="3.5"/><path d="M8 5l1.5-2h5L16 5"/>'),
  note: svg('<path d="M4 4h12l4 4v12H4V4Z"/><path d="M8 10h8M8 14h8M8 18h5"/>'),
};

// Emoji = pictogramas (incluye secuencias con ZWJ y selector de variación).
const EMOJI = /(?:[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2300}-\u{23FF}]\u{FE0F}?(?:‍[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]\u{FE0F}?)*)[  ]?/gu;
const KEEP = new Set(['✓', '✔', '✕', '✖', '✗', '✘', '⌖', '⏎']);

module.exports = function sinEmojis(html) {
  const pasos = [
    // botones que eran solo un emoji -> ícono blanco
    ['<span id="clk-ico">🌙</span>', `<span id="clk-ico">${IC.moon}</span>`],
    ["clkIco.textContent = '☀️';", 'clkIco.innerHTML = LM_IC.sun;'],
    ["clkIco.textContent = '🌙';", 'clkIco.innerHTML = LM_IC.moon;'],
    ["clkIco.textContent = f.dusk > 0.35 ? '🌅' : (f.day >= 0.5 ? '☀️' : '🌙');", 'clkIco.innerHTML = f.dusk > 0.35 ? LM_IC.dusk : (f.day >= 0.5 ? LM_IC.sun : LM_IC.moon);'],
    ['title="Quitar mi captura">🗑</button>', `title="Quitar mi captura">${IC.trash}</button>`],
    ["${radarMuted ? '🔇' : '🔊'}", '${radarMuted ? LM_IC.mute : LM_IC.sound}'],
    ['>🎯</button>', `>${IC.target}</button>`],
    ['>📌</button>', `>${IC.pin}</button>`],
    ['>☰</button>', `>${IC.menu}</button>`],
    ['>🔄 <span>PC</span>', `>${IC.sync} <span>PC</span>`],
    ['>⚙️</button>', `>${IC.gear}</button>`],
    ["(photoMetaSet.has(poi.id) ? ' 📸' : '')", "(photoMetaSet.has(poi.id) ? ' ' + LM_IC.photo : '')"],
    ["(userNotes[poi.id] ? ' 📝' : '')", "(userNotes[poi.id] ? ' ' + LM_IC.note : '')"],
    // estados: tilde y cruz simples
    ['✅', '✓'], ['❌', '✕'], ['✔️', '✓'],
    // nombres que vienen con emoji en los datos (categorías y subfiltros)
    ["catName(c) { return (", 'catName(c) { return lmNoEmoji(('],
    ["sfLabel(sf) { return (", 'sfLabel(sf) { return lmNoEmoji(('],
  ];
  for (const [a, b] of pasos) html = html.split(a).join(b);
  // cerrar el paréntesis agregado en catName / sfLabel
  html = html.replace(/(catName\(c\) \{ return lmNoEmoji\(\([^\n]*?);( \},)/, '$1);$2')
             .replace(/(sfLabel\(sf\) \{ return lmNoEmoji\(\([^\n]*?);( \},)/, '$1);$2');

  // quitar el resto de los emojis decorativos
  html = html.replace(EMOJI, m => {
    const ch = m.trim().replace(/\u{FE0F}/gu, '');
    return KEEP.has(ch) ? m : '';
  });

  // íconos y limpiador disponibles para el código de la página
  const ayuda = `<script>
window.LM_IC = ${JSON.stringify(IC)};
window.lmNoEmoji = function (s) { return String(s == null ? '' : s).replace(/(?:[\\u{1F000}-\\u{1FAFF}\\u{2600}-\\u{27BF}\\u{2B00}-\\u{2BFF}\\u{2300}-\\u{23FF}]\\u{FE0F}?(?:\\u200D[\\u{1F000}-\\u{1FAFF}\\u{2600}-\\u{27BF}]\\u{FE0F}?)*)\\s?/gu, function (m) { return /^[✓✔✕✖✗✘⌖⏎]/.test(m) ? m : ''; }).trim(); };
// Los textos que vienen de los datos (fichas, búsqueda, filtros, avisos) también salen sin emojis
(function lmLimpiarEmojis() {
  var ZONAS = '#info-card, #search-results, #filter-drawer, #poi-tooltip, #wp-toast, #toast, .county-menu, #prox-radar, #subfilter-bar, #sm-log, .cm-grid';
  function limpiar(n) {
    if (n.nodeType === 3) { var t = n.nodeValue, c = window.lmNoEmoji(t); if (c !== t.trim() && /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2300}-\u{23FF}]/u.test(t)) n.nodeValue = (t.match(/^\s*/)[0]) + c + (t.match(/\s*$/)[0]); return; }
    if (n.nodeType !== 1 || n.closest('#labels-layer')) return;
    var w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), x; while ((x = w.nextNode())) limpiar(x);
  }
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      var el = m.target.nodeType === 3 ? m.target.parentElement : m.target;
      if (!el || !el.closest || !el.closest(ZONAS)) return;
      if (m.type === 'characterData') limpiar(m.target); else m.addedNodes.forEach(limpiar);
    });
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
})();
</script>
<style>.lm-i { width: 1.15em; height: 1.15em; vertical-align: -0.2em; flex: none; }</style>
`;
  if (!html.includes('window.LM_IC =')) html = html.replace('<head>', '<head>\n' + ayuda);
  return require('./traducciones.cjs')(html); // textos que faltaban en inglés
};
