// Genera salida/leonida_phone.luau (app del teléfono para VISE) a partir de los datos del mapa.
// Uso: node generar_app_telefono.js
const fs = require('fs');
const path = require('path');

const RAIZ = __dirname;
const DATA = path.join(RAIZ, '..', 'Mapa Leonida App', 'release', 'data');
const SALIDA = path.join(RAIZ, 'salida');

// Categorías "raras" que avisan por defecto (sin cajas fuertes, cajeros ni saltos, que son cientos).
const RARAS = new Set([
  'portal', 'perdibles', 'armas_unicas', 'vuelo', 'saltos_base', 'secretos', 'submarino',
  'pistas', 'guaridas', 'veh_raros', 'pesca_caza', 'arcades',
]);

const pois = JSON.parse(fs.readFileSync(path.join(DATA, 'pois.json'), 'utf8'));
const en = JSON.parse(fs.readFileSync(path.join(DATA, 'i18n_en.json'), 'utf8'));
// Nombres de categoría en inglés y colores de pin: se toman del visor (fuente común de las apps).
const VISOR = fs.readFileSync(path.join(RAIZ, '..', 'Extraer mapa 3D', 'visor_gtavi.html'), 'utf8');
function leerObjeto(nombre) {
  const m = new RegExp('const ' + nombre + ' = \\{([\\s\\S]*?)\\n\\};').exec(VISOR);
  const out = {};
  if (!m) throw new Error('No encontré ' + nombre + ' en visor_gtavi.html');
  for (const linea of m[1].split('\n')) {
    const mm = /^\s*([a-z_]+):\s*(['"])(.*)\2,?\s*$/.exec(linea);
    if (mm) out[mm[1]] = mm[3];
  }
  return out;
}
const CAT_EN = leerObjeto('I18N_CAT_EN');
const PIN = leerObjeto('GTA_PIN_FILL');
let version = 'dev';
try { version = fs.readFileSync(path.join(DATA, 'data_version.txt'), 'utf8').trim() || version; } catch {}

function luaStr(s) {
  return '"' + String(s)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ')
    .replace(/[\u0000-\u001f]/g, ' ') + '"';
}
// Saca emojis y símbolos que la letra del juego no tiene.
function limpiar(t) {
  return String(t || '').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim();
}
function luaOpt(t) {
  const c = limpiar(t);
  return c ? luaStr(c) : 'nil';
}
function hexRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  const v = m ? parseInt(m[1], 16) : 0xff5ca8;
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map(c => (c / 255).toFixed(3));
}
function num(v) {
  return (Math.round(Number(v || 0) * 10) / 10).toString();
}

const cats = pois.categories.filter(c => c.trackable);
const catIndex = new Map(cats.map((c, i) => [c.id, i + 1]));

const catLines = cats.map(c => {
  const [r, g, b] = hexRgb(PIN[c.id] || c.color);
  const nameEn = CAT_EN[c.id] || en[c.name] || c.name;
  return `    { ${luaStr(c.id)}, ${luaStr(c.name)}, ${luaStr(nameEn)}, ${r}, ${g}, ${b}, ${RARAS.has(c.id)}, ${luaOpt(c.guide)}, ${luaOpt(en[c.guide])} },`;
});

const items = pois.items.filter(p => catIndex.has(p.c) && Number.isFinite(p.x) && Number.isFinite(p.y));
const poiLines = items.map(p => {
  // { id, categoria, x, y, z, nombre_es, nombre_en, descripcion_es, descripcion_en, zona, paso }
  const nameEn = en[p.n] && en[p.n] !== p.n ? luaStr(en[p.n]) : 'nil';
  const dEn = p.d && en[p.d] && en[p.d] !== p.d ? luaOpt(en[p.d]) : 'nil';
  const paso = Number.isFinite(p.step) ? String(p.step) : 'nil';
  return `    { ${luaStr(p.id)}, ${catIndex.get(p.c)}, ${num(p.x)}, ${num(p.y)}, ${num(p.z ?? 10)}, ${luaStr(p.n)}, ${nameEn}, ${luaOpt(p.d)}, ${dEn}, ${luaOpt(p.r)}, ${paso} },`;
});

const plantilla = fs.readFileSync(path.join(RAIZ, 'plantilla_telefono.luau'), 'utf8');
// VISE limita cada .luau a 256 KB: los puntos van en módulos de scripts/lib/ que se cargan con require().
const LIMITE = 200 * 1024;
const partes = [];
let actual = [], tam = 0;
for (const l of poiLines) {
  if (tam + l.length > LIMITE && actual.length) { partes.push(actual); actual = []; tam = 0; }
  actual.push(l); tam += Buffer.byteLength(l) + 1;
}
if (actual.length) partes.push(actual);
fs.mkdirSync(path.join(SALIDA, 'lib'), { recursive: true });
for (const f of fs.readdirSync(path.join(SALIDA, 'lib'))) if (/^leonida_phone_data_\d+\.luau$/.test(f)) fs.unlinkSync(path.join(SALIDA, 'lib', f));
const requires = [];
partes.forEach((lineas, i) => {
  const nombre = 'leonida_phone_data_' + (i + 1);
  requires.push('require("' + nombre + '")');
  const txt = '-- Datos de la app Leonida Map del teléfono (parte ' + (i + 1) + ' de ' + partes.length + ', datos ' + version + ').\n-- Generado por generar_app_telefono.js: no editar a mano.\nreturn {\n' + lineas.join('\n') + '\n}\n';
  if (Buffer.byteLength(txt) > 250 * 1024) throw new Error(nombre + ' supera el límite de VISE');
  fs.writeFileSync(path.join(SALIDA, 'lib', nombre + '.luau'), txt);
});
const salida = plantilla
  .replace('__DATA_VERSION__', version)
  .replace('__CATS__', '{\n' + catLines.join('\n') + '\n}')
  .replace('__DATA_REQUIRES__', requires.join(', '));
if (Buffer.byteLength(salida) > 250 * 1024) throw new Error('leonida_phone.luau supera el límite de VISE');
fs.writeFileSync(path.join(SALIDA, 'leonida_phone.luau'), salida);
// Lista para la app de PC (main.rs la incluye con include!): todas las partes, sin tocar el Rust.
fs.writeFileSync(path.join(SALIDA, 'datos_rs.rs'), '// Generado por generar_app_telefono.js: no editar a mano.\n&[\n' + partes.map((_, i) => '    ("leonida_phone_data_' + (i + 1) + '.luau", include_str!("lib/leonida_phone_data_' + (i + 1) + '.luau")),\n').join('') + ']\n');
fs.writeFileSync(path.join(SALIDA, 'lib', 'partes.txt'), partes.map((_, i) => 'leonida_phone_data_' + (i + 1)).join('\n') + '\n');
console.log(`leonida_phone.luau: ${cats.length} categorías, ${items.length} puntos, ${(salida.length / 1024).toFixed(0)} KB, datos ${version}`);
