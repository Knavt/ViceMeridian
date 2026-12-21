// Textos que quedaban en español con el idioma en inglés.
// Se aplica sobre la interfaz generada (PC y Android), desde sin_emojis.cjs.
// Cada par: [texto exacto en el código, reemplazo]. Si un texto no está (por ejemplo, en Android), se saltea.
const q = s => s.replace(/'/g, "\\'");
const t = (es, en) => [`'${es}'`, `T('${q(es)}', '${q(en)}')`];

const PARES = [
  ["name: 'DESTINO', isWp: true", "name: T('DESTINO', 'WAYPOINT'), isWp: true"],
  // código: avisos y estados
  ["chkHideFoundLbl.textContent = foundSet.size ? `Ocultar encontrados (${foundSet.size})` : 'Ocultar encontrados';",
   "chkHideFoundLbl.textContent = foundSet.size ? `${T('Ocultar encontrados', 'Hide found')} (${foundSet.size})` : T('Ocultar encontrados', 'Hide found');"],
  ["loaderTxt.textContent = `Cargando mapa 3D… (${loadedBase}/${totalBase} sectores · ${loadedBld} edificios)`;",
   "loaderTxt.textContent = T(`Cargando mapa 3D… (${loadedBase}/${totalBase} sectores · ${loadedBld} edificios)`, `Loading 3D map… (${loadedBase}/${totalBase} sectors · ${loadedBld} buildings)`);"],
  ["? `Destino fijado en X:", "? T('Destino fijado en X:', 'Waypoint set at X:') + `"],
  [": `Marcador personal en X:", ": T('Marcador personal en X:', 'Personal marker at X:') + `"],
  ["font-weight:700\">Eliminar marcador</button>`", "font-weight:700\">${T('Eliminar marcador', 'Delete marker')}</button>`"],
  ["font-weight:700\">Quitar destino</button>`", "font-weight:700\">${T('Quitar destino', 'Clear waypoint')}</button>`"],
  ["copyCodeBtn.textContent = '✓ Copiado';", "copyCodeBtn.textContent = T('✓ Copiado', '✓ Copied');"],
  ["copyCodeBtn.textContent = 'Copiar';", "copyCodeBtn.textContent = T('Copiar', 'Copy');"],
  t('Archivo de progreso inválido', 'Invalid progress file'),
  t('No se pudo guardar la foto', 'Could not save the photo'),
  t('No se pudo guardar la captura pegada', 'Could not save the pasted screenshot'),
  t('¡Ya encontraste todos los elementos activos!', 'You already found every active item!'),
  ["showWpToast(`Más cercano: ${best.n} (${dTxt})`, 'ok');", "showWpToast(`${T('Más cercano', 'Nearest')}: ${best.n} (${dTxt})`, 'ok');"],
  ["confirm(`¿Seguro que querés reiniciar tus ${foundSet.size} elementos encontrados?`)",
   "confirm(T(`¿Seguro que querés reiniciar tus ${foundSet.size} elementos encontrados?`, `Reset your ${foundSet.size} found items?`))"],
  ["photoZone.innerHTML = `<span class=\"ic-photo-hint\">Adjuntá una captura o pegala con <b>Ctrl+V</b> para recordar qué buscar acá.</span>`;",
   "photoZone.innerHTML = `<span class=\"ic-photo-hint\">${T('Adjuntá una captura o pegala con <b>Ctrl+V</b> para recordar qué buscar acá.', 'Attach a screenshot or paste it with <b>Ctrl+V</b> to remember what to look for here.')}</span>`;"],
  ["officialUrl ? 'Captura eliminada (volvió la foto de referencia)' : 'Foto eliminada'",
   "officialUrl ? T('Captura eliminada (volvió la foto de referencia)', 'Screenshot removed (reference photo restored)') : T('Foto eliminada', 'Photo removed')"],
  ["radarEnabled ? 'Radar de cercanía activado (220 m)' : 'Radar de cercanía desactivado'",
   "radarEnabled ? T('Radar de cercanía activado (220 m)', 'Proximity radar on (220 m)') : T('Radar de cercanía desactivado', 'Proximity radar off')"],
  ["st.modInstalled ? (st.modUpToDate ? '✓ Instalado y al día' : 'Versión vieja') : '✗ No instalado'",
   "st.modInstalled ? (st.modUpToDate ? T('✓ Instalado y al día', '✓ Installed and up to date') : T('Versión vieja', 'Old version')) : T('✗ No instalado', '✗ Not installed')"],
  ["confirm('¿Desinstalar leonida_tracker.luau de tu carpeta de VISE?')", "confirm(T('¿Desinstalar leonida_tracker.luau de tu carpeta de VISE?', 'Uninstall leonida_tracker.luau from your VISE folder?'))"],
  t('Modo flotante activo — arrastrá los bordes para agrandar a tu gusto', 'Floating mode on — drag the edges to resize it'),
  ["stSrv.textContent = 'Sin conexión';", "stSrv.textContent = T('Sin conexión', 'Offline');"],
  ["setUmMsg('No se pudo consultar GitHub Releases (' + e + ').', true);", "setUmMsg(T('No se pudo consultar GitHub Releases (', 'Could not reach GitHub Releases (') + e + ').', true);"],
  t('Esta función requiere la app nativa de Windows.', 'This feature needs the Windows app.'),
  ["res.dataVersion.slice(0, 8) + ' (Al día)'", "res.dataVersion.slice(0, 8) + T(' (Al día)', ' (Up to date)')"],
  ["setUmMsg('✓ Todos los archivos (' + res.totalFiles + ') ya estaban al día (' + res.dataVersion.slice(0, 8) + '). No hizo falta descargar nada.');",
   "setUmMsg(T('✓ Todos los archivos (', '✓ All files (') + res.totalFiles + T(') ya estaban al día (', ') were already up to date (') + res.dataVersion.slice(0, 8) + T('). No hizo falta descargar nada.', '). Nothing to download.'));"],
  ["setUmMsg('✓ Listo: ' + res.updatedCount + ' de ' + res.totalFiles + ' archivos actualizados (' + res.dataVersion.slice(0, 8) + '). Recargando mapa...');",
   "setUmMsg(T('✓ Listo: ', '✓ Done: ') + res.updatedCount + T(' de ', ' of ') + res.totalFiles + T(' archivos actualizados (', ' files updated (') + res.dataVersion.slice(0, 8) + T('). Recargando mapa...', '). Reloading map...'));"],
  t('Nota: para sincronizar progreso con Android, iniciá primero el Host Wi-Fi en CELU.', 'Note: to sync progress with Android, start the Wi-Fi Host first.'),
  ["exeNew ? '¡Nueva versión de Leonida Map!' : '¡Actualización de mapa disponible!'",
   "exeNew ? T('¡Nueva versión de Leonida Map!', 'New Leonida Map version!') : T('¡Actualización de mapa disponible!', 'Map update available!')"],
  ["st.firewallOpen ? '✓ Puerto abierto' : 'Pendiente (tocá abajo)'", "st.firewallOpen ? T('✓ Puerto abierto', '✓ Port open') : T('Pendiente (tocá abajo)', 'Pending (tap below)')"],
  ["st.hasApk ? '✓ Lista en /download/android' : 'Opcional (usá /mobile en navegador)'", "st.hasApk ? T('✓ Lista en /download/android', '✓ Ready at /download/android') : T('Opcional (usá /mobile en navegador)', 'Optional (use /mobile in a browser)')"],
  ["showWpToast('Dirección copiada: ' + u, 'ok');", "showWpToast(T('Dirección copiada: ', 'Address copied: ') + u, 'ok');"],
  ["showWpToast('Progreso sincronizado desde tu teléfono (' + foundSet.size + ' encontrados)', 'ok');",
   "showWpToast(T('Progreso sincronizado desde tu teléfono (', 'Progress synced from your phone (') + foundSet.size + T(' encontrados)', ' found)'), 'ok');"],
  // Android: panel de sincronización y avisos
  t('Modo Ultra-Fluido activado (máximos FPS y menor batería).', 'Ultra-smooth mode on (max FPS, more battery).'),
  t('Modo Balanceado 3D activado.', 'Balanced 3D mode on.'),
  t('Buscar PC automáticamente en mi Wi-Fi', 'Find my PC on Wi-Fi automatically'),
  t('Buscando PC en tu Wi-Fi...', 'Looking for your PC on Wi-Fi...'),
  t('✓ ¡PC encontrada automáticamente en ', '✓ PC found automatically at '),
  t('! Conectando GPS...', '! Connecting GPS...'),
  t('No se encontró ninguna PC con Host Wi-Fi activo en tu red (puerto 8787). Activá "CELU → Iniciar Host Wi-Fi" y abrí el Firewall en tu PC.', 'No PC with the Wi-Fi Host running was found on your network (port 8787). Start the Wi-Fi Host in the PC app and open the firewall.'),
  t('En el navegador web ya estás conectado a ', 'In the web browser you are already connected to '),
  t('¡Nueva versión del APK lista!', 'New APK version ready!'),
  t('¡Actualización disponible en GitHub!', 'Update available on GitHub!'),
  t('Probando conexión con ', 'Testing connection to '),
  t('✓ Conectado', '✓ Connected'),
  t('Respuesta inválida', 'Invalid response'),
  t('Conectado a ', 'Connected to '),
  t(' · GTA VI EN VIVO', ' · GTA VI LIVE'),
  t(' · Última posición lista', ' · Last position ready'),
  t(' · Esperando que abras GTA VI', ' · Waiting for GTA VI'),
  t('✕ Sin respuesta', '✕ No response'),
  t('No se pudo conectar con ', 'Could not connect to '),
  t('. Verificá: 1) Mismo Wi-Fi que tu PC, 2) "Leonida Local Server" abierto, 3) Puerto 8787 habilitado en el Firewall de Windows.', '. Check: 1) same Wi-Fi as your PC, 2) the PC app is open, 3) port 8787 allowed in the Windows firewall.'),
  t('Disponible (', 'Available ('),
  t(' archivos)', ' files)'),
  t('Al día ✓', 'Up to date ✓'),
  t('Hay una versión nueva lista (', 'A new version is ready ('),
  t('). Tocá "Actualizar Mapa, Fotos e Interfaz".', '). Tap "Update map, photos and interface".'),
  t('Tus datos y fotos ya están al día (podés forzar sincronización igual).', 'Your data and photos are up to date (you can still force a sync).'),
  t('✕ Sin conexión', '✕ Offline'),
  t('No se pudo consultar GitHub Releases: ', 'Could not reach GitHub Releases: '),
  t('Iniciando actualización OTA desde ', 'Starting update from '),
  t('Recargando versión más reciente...', 'Reloading the latest version...'),
  t('Sincronizando progreso PC ↔ Teléfono...', 'Syncing progress PC ↔ phone...'),
  t('Error al sincronizar: ', 'Sync error: '),
  t('desconocido', 'unknown'),
  t('No se pudo sincronizar con ', 'Could not sync with '),
  ["photoZone.innerHTML = `<span class=\"ic-photo-hint\">Tocá <b>Adjuntar captura</b> para recordar qué buscar acá.</span>`;",
   "photoZone.innerHTML = `<span class=\"ic-photo-hint\">${T('Tocá <b>Adjuntar captura</b> para recordar qué buscar acá.', 'Tap <b>Attach screenshot</b> to remember what to look for here.')}</span>`;"],
];

// Textos fijos de la página: se traducen al cambiar de idioma con data-lm-en.
const FIJOS = [
  ['<div class="ic-title" id="ic-title">UBICACIÓN</div>', '<div class="ic-title" id="ic-title" data-lm-en="LOCATION">UBICACIÓN</div>'],
  ['id="um-st-srv">Sin comprobar</span>', 'id="um-st-srv" data-lm-en="Not checked">Sin comprobar</span>'],
  ['id="hm-st-fw">Sin comprobar</span>', 'id="hm-st-fw" data-lm-en="Not checked">Sin comprobar</span>'],
  ['color:#86efac">Dirección en tu Wi-Fi</div>', 'color:#86efac" data-lm-en="Address on your Wi-Fi">Dirección en tu Wi-Fi</div>'],
  ['<span id="ut-desc">Hay nuevos datos o una nueva versión lista en el servidor local.</span>', '<span id="ut-desc" data-lm-en="New data or a new version is ready.">Hay nuevos datos o una nueva versión lista en el servidor local.</span>'],
  ['<b id="sm-st-srv">Sin comprobar</b>', '<b id="sm-st-srv" data-lm-en="Not checked">Sin comprobar</b>'],
  ['<b id="sm-st-loc">Integrada (APK)</b>', '<b id="sm-st-loc" data-lm-en="Built-in (APK)">Integrada (APK)</b>'],
  ['<div class="sm-log" id="sm-log">Tocá "Buscar actualizaciones"', '<div class="sm-log" id="sm-log" data-lm-en="Tap &quot;Check for updates&quot; to see if there is new data or a new version on GitHub.">Tocá "Buscar actualizaciones"'],
  ['<span id="mut-desc">Hay nuevos datos o una nueva versión lista en tu PC.</span>', '<span id="mut-desc" data-lm-en="New data or a new version is ready on your PC.">Hay nuevos datos o una nueva versión lista en tu PC.</span>'],
];

// Tooltips y etiquetas accesibles: se cambian por código al cambiar de idioma.
const ATRIBUTOS = {
  '#clock|title': ['Hora actual (GTA VI en vivo / Windows si está cerrado) · Clic para alternar Auto / Día / Noche', 'Current time (live from GTA VI / Windows when closed) · Click to switch Auto / Day / Night'],
  '#live-pill|title': ['Ir a tu ubicación en el juego (VISE vise.log)', 'Go to your in-game location (VISE vise.log)'],
  '.fh-op-wrap|title': ['Transparencia de la ventana flotante', 'Floating window opacity'],
  '#mob-fab-settings|title': ['Configuración (Idioma, Updates)', 'Settings (language, updates and )'],
  '#hm-close|aria-label': ['Cerrar', 'Close'],
  '#set-close|aria-label': ['Cerrar', 'Close'],
};

// Nombres y tipos de lugares del menú de condados que faltaban en el diccionario.
const LUGARES = {
  'Aeropuerto de Vice City (VCIA)': 'Vice City Airport (VCIA)',
  'Islas': 'Islands', 'Mansiones': 'Mansions', 'Circuito': 'Racetrack', 'Isla / Muelles': 'Island / Docks',
  'Aeródromo': 'Airfield', 'Pueblo': 'Town', 'Zona': 'Area', 'Cañón': 'Canyon', 'Costa': 'Coast',
  'Sierra': 'Mountains', 'Represa': 'Dam', 'Mina': 'Mine', 'Cayos': 'Keys', 'Pantanos': 'Marshes',
  'Cantera': 'Quarry', 'Valle': 'Valley', 'Base Aérea': 'Air Base',
  // inventario de tiendas
  'ALTA GAMA': 'HIGH END', 'ECONÓMICA': 'BUDGET', 'ESPECIALIZADO': 'SPECIALIZED', 'ESTÁNDAR': 'STANDARD', 'MOTOS': 'MOTORCYCLES',
};

module.exports = function traducir(html) {
  html = require('./sin_oficial.cjs')(html); // nada de "oficial" ni "1:1" en pantalla
  for (const [a, b] of PARES) html = html.split(a).join(b);
  for (const [a, b] of FIJOS) html = html.split(a).join(b);
  const js = `<script>
(function () {
  var A = ${JSON.stringify(ATRIBUTOS)};
  var L = ${JSON.stringify(LUGARES)};
  function aplicar() {
    var I = window.LEONIDA_I18N; if (!I) return; var en = I.isEn();
    Object.keys(A).forEach(function (k) {
      var p = k.split('|'); document.querySelectorAll(p[0]).forEach(function (el) { el.setAttribute(p[1], A[k][en ? 1 : 0]); });
    });
  }
  // nombres de lugares: se suman al diccionario de traducción sin pisar lo que ya existe
  function lugares() { if (typeof POI_EN_DICT_EXTRA === 'undefined') window.POI_EN_DICT_EXTRA = L; }
  lugares();
  document.addEventListener('DOMContentLoaded', function () {
    aplicar(); var I = window.LEONIDA_I18N; if (I && I.onChange) I.onChange(aplicar);
  });
})();
</script>
`;
  if (!html.includes('POI_EN_DICT_EXTRA')) html = html.replace('</body>', js + '</body>');
  // el traductor de lugares también mira los nombres extra
  html = html.split("const T_POI = (s) => (s && window.LEONIDA_I18N.isEn() && POI_EN_DICT[s]) ? POI_EN_DICT[s] : s;")
    .join("const T_POI = (s) => (s && window.LEONIDA_I18N.isEn() && (POI_EN_DICT[s] || (window.POI_EN_DICT_EXTRA || {})[s])) ? (POI_EN_DICT[s] || window.POI_EN_DICT_EXTRA[s]) : s;");
  return html;
};
