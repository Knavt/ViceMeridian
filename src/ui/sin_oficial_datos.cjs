// Saca "oficial"/"official" de los textos visibles de pois.json e i18n_en.json (claves y valores por igual,
// así la traducción al inglés sigue encontrando cada texto). Los nombres de archivos e íconos no se tocan.
// Uso: node sin_oficial_datos.cjs <carpeta con pois.json e i18n_en.json>
const fs = require('fs'), path = require('path');
function limpiar(s) {
  if (typeof s !== 'string' || (!/\s/.test(s) && (/[\/.]/.test(s)))) return s; // rutas y nombres de archivo
  return s
    .replace(/ (oficiales|oficial)\b/g, '').replace(/ (Oficiales|Oficial)\b/g, '')
    .replace(/^(Official|OFFICIAL) (\w)/, (m, a, c) => c.toUpperCase())
    .replace(/ (official|Official) /g, ' ');
}
function recorrer(v) {
  if (typeof v === 'string') return limpiar(v);
  if (Array.isArray(v)) return v.map(recorrer);
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[limpiar(k)] = recorrer(v[k]); return o; }
  return v;
}
const dir = process.argv[2];
for (const f of ['pois.json', 'i18n_en.json']) {
  const p = path.join(dir, f); if (!fs.existsSync(p)) continue;
  const txt = fs.readFileSync(p, 'utf8');
  const out = JSON.stringify(recorrer(JSON.parse(txt)), null, txt.includes('\n  ') ? 2 : 0);
  fs.writeFileSync(p, out, 'utf8');
  const quedan = (out.match(/\b([Oo]ficial(es)?|[Oo]fficial|OFICIAL|OFFICIAL)\b/g) || []).length;
  console.log(f, txt.length, '->', out.length, '· quedan:', quedan);
}
