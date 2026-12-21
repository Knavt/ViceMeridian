// Aplica el rediseño (configuración, guía y logo animado al iniciar) a visor_gtavi.html.
// Se puede correr las veces que haga falta: la primera vez reemplaza las partes viejas
// y después solo actualiza lo que está entre las marcas LM-*.
//   node "Extraer mapa 3D/rediseno/aplicar_rediseno.cjs"
// Después hay que regenerar las apps (generar_ui_tauri.js y generar_ui_android.js).
const fs = require('fs');
const path = require('path');

const AQUI = __dirname;
const MODS = path.resolve(AQUI, '..', '..');
const VISOR = path.join(AQUI, '..', 'visor_gtavi.html');
const INTRO = path.join(MODS, 'Leonida Map - Presentacion', 'intro-v2.html');
const ICONO_SVG = path.join(MODS, 'Leonida Map - Extras', 'marca', 'icono.svg');
const leer = f => fs.readFileSync(path.join(AQUI, f), 'utf8');

let html = fs.readFileSync(VISOR, 'utf8');
const intro = fs.readFileSync(INTRO, 'utf8');

// ---------------------------------------------------------------- íconos
const P = {
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z"/>',
  upd: '<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9"/><path d="M18.5 3v4.2h-4.2M5.5 21v-4.2h4.2"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  pc: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  star: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7L12 3Z"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8"/>',
  hand: '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11M12 10V4a1.5 1.5 0 0 1 3 0v7M15 10.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5-2.7L3 14.5a1.6 1.6 0 0 1 2.6-1.9L9 15.5V8a1.5 1.5 0 0 0-3 0"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15M15 6v15"/>',
  game: '<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3M15.5 11.5h.01M18 13.5h.01"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6" fill="currentColor"/>',
  photo: '<rect x="3" y="5" width="18" height="15" rx="2.5"/><circle cx="12" cy="12.5" r="3.5"/><path d="M8 5l1.5-2h5L16 5"/>',
  radar: '<path d="M12 12 19 5"/><path d="M20.5 12A8.5 8.5 0 1 1 12 3.5"/><path d="M16 12a4 4 0 1 1-4-4"/>',
  float: '<rect x="3" y="4" width="18" height="15" rx="2.5"/><rect x="12" y="11" width="7" height="6" rx="1.2" fill="currentColor" stroke="none"/>',
  bulb: '<path d="M12 3v3M5.6 5.6l2.1 2.1M3 12h3M18 12h3M16.3 7.7l2.1-2.1"/><path d="M9 16a3 3 0 1 1 6 0v2H9v-2Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>',
};
const icon = (name, color = 'currentColor') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`;

// Ícono vectorial del pin: cada copia lleva ids propios para no chocar entre sí
let nIcono = 0;
const iconoFuente = fs.readFileSync(ICONO_SVG, 'utf8').replace(/<\?xml[^>]*>\s*/, '');
function iconoInline(extraAttrs = '') {
  const pre = 'lmi' + (++nIcono) + '-';
  let s = iconoFuente
    .replace(/id="([^"]+)"/g, (m, id) => `id="${pre}${id}"`)
    .replace(/url\(#([^)]+)\)/g, (m, id) => `url(#${pre}${id})`)
    .replace(/xlink:href="#([^"]+)"/g, (m, id) => `xlink:href="#${pre}${id}"`)
    .replace(/\.cls-(\d)/g, `.${pre}c$1`)
    .replace(/class="([^"]+)"/g, (m, c) => `class="${c.replace(/cls-(\d)/g, `${pre}c$1`)}"`);
  s = s.replace('<svg ', `<svg ${extraAttrs} aria-hidden="true" `);
  return s;
}
function plantilla(txt) {
  return txt
    .replace(/\{\{ICONO\}\}/g, () => iconoInline())
    .replace(/\{\{I:(\w+)(?::(#[0-9a-fA-F]+))?\}\}/g, (m, n, c) => {
      if (!P[n]) throw new Error('Ícono desconocido: ' + n);
      return icon(n, c);
    });
}

// ---------------------------------------------------------------- logo animado (desde la intro)
function cssDeIntro() {
  const css = intro.match(/<style>([\s\S]*?)<\/style>/)[1];
  // separar bloques de primer nivel
  const bloques = [];
  let i = 0;
  while (i < css.length) {
    const ab = css.indexOf('{', i);
    if (ab < 0) break;
    const sel = css.slice(i, ab).replace(/\/\*[\s\S]*?\*\//g, '').trim();
    let d = 1, j = ab + 1;
    while (d > 0 && j < css.length) { if (css[j] === '{') d++; else if (css[j] === '}') d--; j++; }
    bloques.push([sel, css.slice(ab + 1, j - 1)]);
    i = j;
  }
  const fuera = /^(\*|html|body|#particles|\.hud|.*\.hud-|.*skip-btn|.*body:)/;
  const pref = s => s.split(',').map(x => {
    x = x.trim();
    if (x === ':root') return '#lm-splash';
    if (x.startsWith('.stage')) return '#lm-splash' + x.slice(6);
    return '#lm-splash ' + x;
  }).join(', ');
  let out = '';
  for (const [sel, cuerpo] of bloques) {
    if (sel.startsWith('@keyframes')) { out += `${sel} {${cuerpo}}\n`; continue; }
    if (sel.startsWith('@media')) {
      out += `${sel} {\n` + cuerpo.replace(/([^{}]+)\{([^{}]*)\}/g, (m, s2, c2) => {
        const t = s2.trim(); return fuera.test(t) ? '' : `  ${pref(t)} {${c2}}\n`;
      }) + '}\n';
      continue;
    }
    if (fuera.test(sel) || sel.split(',').some(x => fuera.test(x.trim()))) continue;
    out += `${pref(sel)} {${cuerpo}}\n`;
  }
  for (const id of ['glowGrad', 'softGlow', 'neonSweepGrad', 'heavyGlow', 'mapGrad']) out = out.split(`url(#${id})`).join(`url(#lms-${id})`);
  // en el celular (pantalla vertical) el conjunto pin + letras se achica para entrar a lo ancho
  out += '@media (max-aspect-ratio: 1/1) { #lm-splash { --w: min(24vw, 34vmax); } }\n';
  return out;
}

function splashHtml() {
  const pin = intro.match(/const PIN = '([^']+)'/)[1];
  const ini = intro.indexOf('<div class="lockup">');
  const fin = intro.indexOf('<div class="hud-controls');
  if (ini < 0 || fin < 0) throw new Error('No encontré el logo en intro-v2.html');
  let lock = intro.slice(ini, fin).trim();
  // ids propios
  for (const id of ['glowGrad', 'softGlow', 'neonSweepGrad', 'heavyGlow', 'mapGrad']) {
    lock = lock.split(`id="${id}"`).join(`id="lms-${id}"`).split(`url(#${id})`).join(`url(#lms-${id})`);
  }
  lock = lock.replace(/<path class="pin-outline"\/>/g, `<path class="pin-outline" d="${pin}"/>`)
             .replace(/<path class="pin-sweep pin-outline"/g, `<path class="pin-sweep pin-outline" d="${pin}"`);
  // El PNG se reemplaza por el ícono vectorial, ubicado sobre el contorno amarillo medido en la intro
  // (contorno del pin en la intro: x 148–362.8, y 111.8–398 sobre 512; en el vector: 5.8–169.65).
  const n = pin.match(/-?[\d.]+/g).map(Number);
  const xs = n.filter((v, k) => k % 2 === 0), ys = n.filter((v, k) => k % 2 === 1);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys);
  const s = (maxX - minX) / (169.65 - 5.8);
  const tx = (minX - 5.8 * s).toFixed(2), ty = (minY - 5.8 * s).toFixed(2);
  const vec = iconoInline().replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const logo = `<svg class="logo-img" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-label="Leonida Map"><g transform="translate(${tx} ${ty}) scale(${s.toFixed(4)})">${vec}</g></svg>`;
  lock = lock.replace(/<img class="logo-img"[^>]*>/, logo);
  return `<div id="lm-splash" aria-hidden="true">\n${lock}\n<button class="lm-skip" type="button">Saltar ›</button>\n</div>\n<script>\n${leer('splash.js')}</script>`;
}

// ---------------------------------------------------------------- aplicar
function bloque(marca, contenido) { return `<!--${marca}-->\n${contenido}\n<!--/${marca}-->`; }
function ponerEntreMarcas(marca, contenido, primeraVez) {
  const re = new RegExp(`<!--${marca}-->[\\s\\S]*?<!--\\/${marca}-->`);
  if (re.test(html)) { html = html.replace(re, () => bloque(marca, contenido)); return; }
  primeraVez();
}
function reemplazarUnaVez(viejo, nuevo, etiqueta) {
  const n = html.split(viejo).length - 1;
  if (n !== 1) throw new Error(`"${etiqueta}": se esperaba 1 coincidencia y hay ${n}`);
  html = html.replace(viejo, () => nuevo);
}

// 1) Estilos
const css = leer('estilos.css') + '\n' + cssDeIntro();
{
  const re = /\/\*LM-ESTILOS\*\/[\s\S]*?\/\*\/LM-ESTILOS\*\//;
  const nuevo = `/*LM-ESTILOS*/\n${css}\n/*/LM-ESTILOS*/`;
  if (re.test(html)) html = html.replace(re, () => nuevo);
  else reemplazarUnaVez('</style>', nuevo + '\n</style>', 'fin de los estilos');
}

// 2) Guía
ponerEntreMarcas('LM-AYUDA', plantilla(leer('ayuda.html')).trim(), () => {
  const ini = html.indexOf('<div id="help-modal-bg">');
  const fin = html.indexOf('<!-- Unified Settings Modal -->');
  if (ini < 0 || fin < ini) throw new Error('No encontré la guía vieja');
  html = html.slice(0, ini) + bloque('LM-AYUDA', plantilla(leer('ayuda.html')).trim()) + '\n\n' + html.slice(fin);
});

// 3) Configuración + comportamiento
const conf = plantilla(leer('configuracion.html')).trim() + '\n' + leer('capas-panel.html').trim() + `\n<script>\n${leer('interfaz.js')}</script>`;
ponerEntreMarcas('LM-CONFIG', conf, () => {
  const ini = html.indexOf('<!-- Unified Settings Modal -->');
  const fin = html.indexOf('<!-- Loader -->');
  if (ini < 0 || fin < ini) throw new Error('No encontré la configuración vieja');
  html = html.slice(0, ini) + bloque('LM-CONFIG', conf) + '\n\n' + html.slice(fin);
});

// 3b) Botón único de capas en la barra lateral (antes de los botones de capas, que quedan ocultos)
ponerEntreMarcas('LM-CAPAS', leer('capas.html').trim(), () => {
  reemplazarUnaVez('  <button class="side-btn active" id="btn-all"', '  ' + bloque('LM-CAPAS', leer('capas.html').trim()) + '\n  <button class="side-btn active" id="btn-all"', 'barra lateral');
});

// 4) Logo animado al iniciar (primero en el <body>)
ponerEntreMarcas('LM-SPLASH', splashHtml(), () => {
  reemplazarUnaVez('<body>\n', '<body>\n' + bloque('LM-SPLASH', splashHtml()) + '\n', 'inicio del body');
});

// 5) El logo se va cuando termina de cargar el mapa
if (!html.includes('// LM-SPLASH-FIN')) {
  reemplazarUnaVez(
    "    loaderEl.classList.add('done');\n",
    "    loaderEl.classList.add('done');\n    if (window.__lmSplashDone) window.__lmSplashDone(); // LM-SPLASH-FIN\n",
    'fin de la carga');
}

// 6) Traducción de los textos nuevos (atributo data-lm-en)
if (!html.includes('// LM-I18N')) {
  const ini = html.indexOf("  if (st) st.textContent = isEn ? '⚙️ Settings' : '⚙️ Configuración';");
  const finTxt = '';
  const fin = html.indexOf('\n}', ini);
  if (ini < 0 || fin < ini) throw new Error('No encontré los textos de la configuración en applyCoreI18n');
  html = html.slice(0, ini) +
`  // LM-I18N: textos del rediseño (atributo data-lm-en; el español queda guardado en data-lm-es)
  document.querySelectorAll('[data-lm-en]').forEach(el => {
    if (el.dataset.lmEs === undefined) el.dataset.lmEs = el.innerHTML;
    el.innerHTML = isEn ? el.dataset.lmEn : el.dataset.lmEs;
  });
  if (window.lmPlacePills) requestAnimationFrame(window.lmPlacePills);
` + html.slice(fin + finTxt.length);
}

fs.writeFileSync(VISOR, html);
console.log('Rediseño aplicado a', VISOR, '(' + Buffer.byteLength(html) + ' bytes)');
