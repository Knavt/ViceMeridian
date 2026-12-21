// Saca de la interfaz todo texto visible que diga "oficial"/"official" o "1:1" (Leonida Map no es un producto oficial).
// Solo textos: no toca nombres de variables, clases ni rutas (officialUrl, is-official, mapa_3d_oficial…).
const PARES = [
  ["showWpToast('Foto de referencia guardada', 'ok')", "showWpToast(T('Foto de referencia guardada', 'Reference photo saved'), 'ok')"],
  ["showUser ? '(Mi captura)' :", "showUser ? T('(Mi captura)', '(My screenshot)') :"],
  ['<span class="ic-photo-tag is-official">Referencia oficial GTA VI</span>`', '<span class="ic-photo-tag is-official">${T(\'Foto de referencia\', \'Reference photo\')}</span>`'],
  ["'(Referencia oficial GTA VI)'", "T('(Foto de referencia)', '(Reference photo)')"],
  ['Buscá actualizaciones oficiales en <b>GitHub Releases</b>', 'Buscá actualizaciones en <b>GitHub Releases</b>'],
  ['Check official updates on <b>GitHub Releases</b>', 'Check for updates on <b>GitHub Releases</b>'],
  ['Actualizaciones oficiales (GitHub)', 'Actualizaciones (GitHub)'],
  ['Official updates (GitHub)', 'Updates (GitHub)'],
  ['Referencia oficial GTA VI', 'Foto de referencia'],
  ['Official GTA VI reference', 'Reference photo'],
  ['Cargando mapa oficial 3D…', 'Cargando mapa 3D…'],
  ['Loading official 3D map…', 'Loading 3D map…'],
  ['Cargando mapa 3D oficial de Leonida...', 'Cargando mapa 3D de Leonida...'],
  ['Loading official 3D map of Leonida...', 'Loading 3D map of Leonida...'],
  ['Vista completa 1:1', 'Vista completa'],
  ['Full 1:1 view', 'Full view'],
  ['Etiquetas oficiales', 'Etiquetas del mapa'],
  ['Official Labels', 'Map labels'],
  ["id=\"ic-tab-off\">Oficial</button>", "id=\"ic-tab-off\">${T('Referencia', 'Reference')}</button>"],
  ["T('Clave / Código Oficial', 'Official Key / Code')", "T('Clave / Código', 'Key / Code')"],
  ['volvió la foto oficial', 'volvió la foto de referencia'],
  ['official photo restored', 'reference photo restored'],
  ["['1:1 2D ↔ 3D Map & Counties'", "['2D ↔ 3D Map & Counties'"],
];
module.exports = function sinOficial(html) {
  for (const [a, b] of PARES) html = html.split(a).join(b);
  return html;
};
