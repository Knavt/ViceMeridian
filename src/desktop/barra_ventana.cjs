// Barra de título integrada (ventana sin marco de Windows).
//  - Minimizar / Maximizar / Cerrar dentro de la barra superior, al estilo Windows 11.
//  - Arrastre NATIVO de Windows (startDragging): al llevarla arriba se maximiza, a los costados se acomoda
//    a media pantalla, y al arrastrarla maximizada vuelve a su tamaño.
//  - Doble clic en la barra: maximiza o restaura.
//  - Bordes y esquinas: redimensionado nativo (startResizeDragging).
// Solo en la app de PC y fuera del modo flotante (ese tiene su propia barra).
const CSS = `
  /* ---------- Barra de título integrada ---------- */
  body.lm-frameless #topbar { padding-right: 0; }
  #lm-drag { display: none; }
  body.lm-frameless #lm-drag { display: block; position: absolute; left: 0; right: 0; top: 0; height: 46px; z-index: 0; pointer-events: auto; }
  body.lm-frameless #topbar > :not(#lm-drag) { position: relative; z-index: 1; }
  body.lm-frameless .search-wrap { margin-right: 8px; width: 220px; flex: none; }
  body.lm-frameless #topbar { padding-left: 18px; gap: 12px; }
  body.lm-frameless .top-left { gap: 8px; flex: none; }
  body.lm-frameless #live-pill, body.lm-frameless #mod-pill, body.lm-frameless #clock { white-space: nowrap; flex: none; }
  body.lm-frameless .nav-tabs { gap: 16px; min-width: 0; }
  body.lm-frameless #topbar > .top-left, body.lm-frameless #topbar > .nav-tabs { pointer-events: none; }
  body.lm-frameless #topbar > .top-left > *, body.lm-frameless #topbar > .nav-tabs > * { pointer-events: auto; }
  @media (max-width: 1500px) { body.lm-frameless .nav-tabs { gap: 11px; font-size: 11.5px; letter-spacing: .07em; } body.lm-frameless .search-wrap { width: 190px; } }
  @media (max-width: 1320px) { body.lm-frameless .nav-tabs { gap: 8px; font-size: 10.5px; letter-spacing: .04em; } body.lm-frameless .search-wrap { width: 150px; } }
  /* Barra simétrica: hora a la izquierda, condados en el centro exacto, búsqueda a la derecha */
  body.lm-frameless #topbar { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; column-gap: 24px; padding-left: 18px; padding-right: 0; }
  body.lm-frameless #topbar > .top-left { grid-column: 1; justify-self: start; }
  body.lm-frameless #topbar > .nav-tabs { grid-column: 2; justify-self: center; gap: 26px; font-size: 15.5px; letter-spacing: .12em; }
  body.lm-frameless #topbar > .search-wrap { grid-column: 3; justify-self: end; width: 280px; margin-right: 156px; }
  body.lm-frameless #topbar > #lm-wc { position: absolute; top: 0; right: 0; }
  body.lm-frameless #search { font-size: 14.5px !important; padding-top: 8px !important; padding-bottom: 8px !important; }
  body.lm-frameless #clock { font-size: 15px; }
  body.lm-frameless #lm-coords-top #coords-bar { font-size: 12px !important; }
  @media (max-width: 1500px) {
    body.lm-frameless #topbar > .nav-tabs { gap: 16px; font-size: 13.5px; letter-spacing: .09em; }
    body.lm-frameless #topbar > .search-wrap { width: 220px; }
  }
  @media (max-width: 1250px) {
    body.lm-frameless #topbar > .nav-tabs { gap: 10px; font-size: 12px; letter-spacing: .05em; }
    body.lm-frameless #topbar > .search-wrap { width: 170px; }
  }
  #topbar .ov-wrap { display: none !important; }
  #lm-wc { display: none; }
  body.lm-frameless #lm-wc { display: flex; align-self: flex-start; height: 36px; }
  .lm-wc-b {
    width: 46px; height: 36px; display: grid; place-items: center; border: 0; padding: 0; cursor: default;
    background: transparent; color: rgba(255, 255, 255, .86); transition: background .12s, color .12s;
  }
  .lm-wc-b svg { width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1; shape-rendering: crispEdges; }
  .lm-wc-b:hover { background: rgba(255, 255, 255, .10); color: #fff; }
  .lm-wc-b:active { background: rgba(255, 255, 255, .06); }
  .lm-wc-b.close:hover { background: #c42b1c; color: #fff; }
  .lm-wc-b.close:active { background: #b22a1c; }
  .lm-wc-b .ic-restore { display: none; }
  body.lm-max .lm-wc-b .ic-max { display: none; }
  body.lm-max .lm-wc-b .ic-restore { display: block; }
  body.is-floating #lm-wc, body.is-floating #lm-drag { display: none !important; }
  /* bordes para redimensionar la ventana normal (no maximizada) */
  .lm-rz { display: none; position: fixed; z-index: 99998; background: transparent; }
  body.lm-frameless:not(.lm-max):not(.is-floating) .lm-rz { display: block; }
  .lm-rz[data-d="North"] { top: 0; left: 10px; right: 10px; height: 5px; cursor: ns-resize; }
  .lm-rz[data-d="South"] { bottom: 0; left: 10px; right: 10px; height: 6px; cursor: ns-resize; }
  .lm-rz[data-d="West"]  { left: 0; top: 10px; bottom: 10px; width: 6px; cursor: ew-resize; }
  .lm-rz[data-d="East"]  { right: 0; top: 10px; bottom: 10px; width: 6px; cursor: ew-resize; }
  .lm-rz[data-d="NorthWest"] { top: 0; left: 0; width: 10px; height: 10px; cursor: nwse-resize; }
  .lm-rz[data-d="NorthEast"] { top: 0; right: 0; width: 10px; height: 10px; cursor: nesw-resize; }
  .lm-rz[data-d="SouthWest"] { bottom: 0; left: 0; width: 10px; height: 10px; cursor: nesw-resize; }
  .lm-rz[data-d="SouthEast"] { bottom: 0; right: 0; width: 10px; height: 10px; cursor: nwse-resize; }
`;

const BOTONES = `
  <div id="lm-wc">
    <button class="lm-wc-b" id="lm-wc-min" title="Minimizar" data-en="Minimize"><svg viewBox="0 0 10 10"><path d="M0 5.5h10"/></svg></button>
    <button class="lm-wc-b" id="lm-wc-max" title="Maximizar" data-en="Maximize">
      <svg class="ic-max" viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9"/></svg>
      <svg class="ic-restore" viewBox="0 0 10 10"><rect x=".5" y="2.5" width="7" height="7"/><path d="M2.5 2.5V.5h7v7h-2"/></svg>
    </button>
    <button class="lm-wc-b close" id="lm-wc-close" title="Cerrar" data-en="Close"><svg viewBox="0 0 10 10"><path d="M0 0l10 10M10 0L0 10"/></svg></button>
  </div>`;

const BORDES = ['North', 'South', 'West', 'East', 'NorthWest', 'NorthEast', 'SouthWest', 'SouthEast']
  .map(d => `<div class="lm-rz" data-d="${d}"></div>`).join('');

const JS = `<script>
(function () {
  var T = window.__TAURI__;
  if (!T || !T.window || !T.window.getCurrentWindow) return;
  var W = T.window.getCurrentWindow();
  var body = document.body;
  body.classList.add('lm-frameless');

  function syncMax() {
    W.isMaximized().then(function (m) {
      body.classList.toggle('lm-max', m);
      var b = document.getElementById('lm-wc-max');
      var en = window.LEONIDA_I18N && window.LEONIDA_I18N.isEn();
      if (b) b.title = m ? (en ? 'Restore' : 'Restaurar') : (en ? 'Maximize' : 'Maximizar');
    }).catch(function () {});
  }
  syncMax();
  W.onResized(function () { syncMax(); });

  document.getElementById('lm-wc-min').onclick = function () { W.minimize(); };
  document.getElementById('lm-wc-max').onclick = function () { W.toggleMaximize(); };
  document.getElementById('lm-wc-close').onclick = function () { W.close(); };

  // Arrastre nativo: arranca recién cuando el mouse se mueve, así el doble clic sigue funcionando.
  var drag = document.getElementById('lm-drag');
  var down = null;
  drag.addEventListener('mousedown', function (e) {
    if (e.button !== 0) return;
    down = { x: e.screenX, y: e.screenY };
  });
  drag.addEventListener('mousemove', function (e) {
    if (!down || !(e.buttons & 1)) { down = null; return; }
    if (Math.abs(e.screenX - down.x) + Math.abs(e.screenY - down.y) < 3) return;
    down = null;
    W.startDragging();
  });
  drag.addEventListener('mouseup', function () { down = null; });
  drag.addEventListener('dblclick', function (e) { if (e.button === 0) W.toggleMaximize(); });

  // Bordes: redimensionado nativo de Windows
  document.querySelectorAll('.lm-rz').forEach(function (el) {
    el.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      W.startResizeDragging(el.dataset.d);
    });
  });

  // Ventana flotante desde la barra lateral (usa el botón original, oculto)
  var fb = document.getElementById('btn-float');
  if (fb) fb.addEventListener('click', function () { var o = document.getElementById('ov-pill'); if (o) o.click(); });
  // Textos de ayuda en inglés
  function lang() {
    var en = window.LEONIDA_I18N && window.LEONIDA_I18N.isEn();
    document.querySelectorAll('#lm-wc [data-en]').forEach(function (b) {
      if (!b.dataset.es) b.dataset.es = b.title;
      b.title = en ? b.dataset.en : b.dataset.es;
    });
    if (fb) fb.setAttribute('data-tip', en ? 'Floating window [Ctrl+Shift+M]' : 'Ventana flotante [Ctrl+Shift+M]');
    syncMax();
  }
  if (window.LEONIDA_I18N && window.LEONIDA_I18N.onChange) window.LEONIDA_I18N.onChange(lang);
  lang();
})();
</script>
`;

module.exports = function barraVentana(html) {
  const once = (a, b, label) => {
    const n = html.split(a).length - 1;
    if (n !== 1) throw new Error('barra_ventana: "' + label + '" aparece ' + n + ' veces');
    html = html.replace(a, () => b);
  };
  once('<div id="topbar">', '<div id="topbar">\n  <div id="lm-drag"></div>', 'barra superior');
  once('    <div id="search-results"></div>\n  </div>\n</div>', '    <div id="search-results"></div>\n  </div>' + BOTONES + '\n</div>\n' + BORDES, 'fin de la barra superior');
  once('    <svg viewBox="0 0 24 24"><path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/></svg>\n  </button>',
    '    <svg viewBox="0 0 24 24"><path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/></svg>\n  </button>\n' +
    '  <button class="side-btn" id="btn-float" data-tip="Ventana flotante [Ctrl+Shift+M]">\n' +
    '    <svg viewBox="0 0 24 24"><path d="M19 7h-8v6h8V7zm2-4H3c-1.1 0-2 .9-2 2v14c0 1.1.9 1.98 2 1.98h18c1.1 0 2-.88 2-1.98V5c0-1.1-.9-2-2-2zm0 16.01H3V4.98h18v14.03z"/></svg>\n' +
    '  </button>', 'botón Norte de la barra lateral');
  once('</body>', '<style>' + CSS + '</style>\n' + JS + '</body>', 'fin del body');
  return html;
};
