// Arma instalador.html a partir de plantilla.html y del logo animado de la intro v2 de la página.
const fs = require('fs'), path = require('path');
const intro = fs.readFileSync(path.join(__dirname, '../../Leonida Map - Presentacion/intro-v2.html'), 'utf8');
const css = intro.match(/<style>([\s\S]*?)<\/style>/)[1];
const lockStart = intro.indexOf('<div class="lockup">');
const lockEnd = intro.indexOf('<div class="hud-controls');
const lockup = intro.slice(lockStart, lockEnd).trim();
const pin = intro.match(/const PIN = '[^']*';/)[0];
let out = fs.readFileSync(path.join(__dirname, 'plantilla.html'), 'utf8')
  .replace('/*__INTRO_CSS__*/', () => css)
  .replace('<!--__LOCKUP__-->', () => lockup)
  .replace('/*__PIN__*/', () => pin);
fs.writeFileSync(path.join(__dirname, 'instalador.html'), out);
console.log('instalador.html listo', lockup.length, css.length);

// ---------- Versión real para la app (../app/ui/index.html) ----------
let app = out
  .replace(/<link rel="preconnect"[^>]*>\s*/g, '')
  .replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>\s*/g, '')
  .replace(/'Montserrat'/g, "'Segoe UI Variable Display', 'Segoe UI'")
  .replace('<body class="desk">', '<body class="app">')
  .replace(/<div class="demo-bar">[\s\S]*?<\/div>\s*/, '')
  .replace('</style>', `
/* ===== App real: la ventana ocupa todo y el fondo lo pone Windows (Mica) ===== */
body.app { background: transparent !important; overflow: hidden; display: block; min-height: 0; }
body.app .win { width: 100vw; height: 100vh; border-radius: 0; border: 0; box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none; }
body.app.mica .win { background: rgba(14, 8, 30, 0.58); }
body.app:not(.mica) .win { background: radial-gradient(120% 90% at 50% 0%, #241245 0%, #120a26 55%, #0b0618 100%); }
body.app .titlebar .ctl span { cursor: default; }
</style>`)
  .replace('</body>', () => `<script>\n${fs.readFileSync(path.join(__dirname, 'app-ui.js'), 'utf8')}\n</script>\n</body>`);
// la animación de la maqueta arranca sola; en la app arranca cuando se muestra la ventana
app = app.replace(/setLang\(lang\);\s*play\(\);\s*<\/script>/, 'setLang(lang);\n</script>');
const appUi = path.join(__dirname, '../app/ui/index.html');
fs.writeFileSync(appUi, app);
console.log('app/ui/index.html listo');
