const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"../.."), source=path.resolve(process.argv[2]||"E:/ViceMeridian/data");
const output=path.join(__dirname,"ui");
fs.mkdirSync(output,{recursive:true});
for(const f of ["vendor","base","bld","pois.json","manifest.json","icons","refs"])if(!fs.existsSync(path.join(source,f)))throw Error("Missing "+f);
fs.cpSync(path.join(source,"vendor"),path.join(output,"vendor"),{recursive:true});
let html=fs.readFileSync(path.join(root,"data/mobile_ui.html"),"utf8").replaceAll("\r\n","\n");
function replace(a,b){if(!html.includes(a))throw Error("Cannot locate "+a);html=html.replace(a,()=>b)}
const {release,version}=require('../../updates/app.json');
if(release!==require('./tauri.conf.json').version||!Number.isSafeInteger(version)||version<1)throw Error('Check app release and build number');
replace('<title>Leonida Map - Android</title>',`<title>Leonida Map ${release}</title>`);
replace('const IS_ANDROID =',`const vmApp=${JSON.stringify({release,version})};\nconst IS_ANDROID =`);
replace('const IS_ANDROID =',fs.readFileSync(path.join(__dirname,"progress.js"),"utf8")+'\nconst IS_ANDROID =');
replace("const DATA_BASE = IS_ANDROID ? 'https://appassets.androidplatform.net/data/' : '/data/';","const DATA_BASE = 'http://mapdata.localhost/';");
// Start reading the independent map layers alongside the language and marker tables.
const bootFiles=html.match(/const \[mRes, lRes, sRes, pRes, cRes, enRes\] = await (Promise\.all\(\[[\s\S]*?\]\));/);
if(!bootFiles)throw Error('Map layers');
replace(bootFiles[0], 'const [mRes, lRes, sRes, pRes, cRes, enRes] = await mapLayers;');
replace("const DATA_BASE = 'http://mapdata.localhost/';","");
const manifest=require('../../updates/map-db.json');
const loader=fs.readFileSync(path.join(__dirname,'database.js'),'utf8');
replace("const vmApp=", "const DATA_BASE = 'http://mapdata.localhost/';\nconst vmBuiltin="+JSON.stringify(manifest)+";\n"+loader+"\nconst mapLayers = "+bootFiles[1]+";\nmapLayers.catch(()=>{});\nconst vmApp=");
// All tables come from the same verified database, even if an older portable copy is installed.
const embedded=require('../../.github/scripts/database.cjs').build(root,manifest);
for(const key of ['pois','labels_es','streets','county_borders','i18n_en','catalog','descriptions']){
 fs.writeFileSync(path.join(output,key+'.json'),JSON.stringify(embedded[key]));
 if(key!=='catalog'&&key!=='descriptions')replace("fetch(DATA_BASE + '"+key+".json').then(r => r.json())","vmData('"+key+"')");
}
replace('href="/data/icons/leonida_logo.png"','href="data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'icons/32x32.png')).toString('base64')+'"');
replace("lanPostJson('/api/waypoint', { x, y, z, name: label })","invoke('set_waypoint',{x,y,z,name:label,clear:false})");
replace("lanPostJson('/api/waypoint', { clear: true })","invoke('set_waypoint',{clear:true})");
replace("\nconnectLiveFeed();","\n// Native live events are attached after boot.");
replace("\nboot();","\nboot().then(startNativeSync).catch(err=>{invoke('preview_status',{details:String(err.stack||err)});document.body.textContent=String(err);console.error(err)});");
replace("function connectLiveFeed() {","function connectLiveFeed() { if(window.__TAURI__)return;");
fs.copyFileSync(path.join(__dirname,'heights.mjs'),path.join(output,'heights.js'));
replace('const IS_ANDROID =',fs.readFileSync(path.join(__dirname,'positions.js'),'utf8').replace('./heights.mjs','./heights.js')+'\nconst IS_ANDROID =');
replace('poiItems = pRes.items;', 'poiItems = pRes.items; registerPositions(poiItems);');
replace('const py = Math.max(1.5, it.z || 1.5);','const py = it.mapZ ?? it.z ?? 1.5;');
replace('Math.max(2, p.z || 2) + 1.5','(p.mapZ ?? p.z ?? 2) + 1.5');
replace('best.z || 10, best.n)','best.gameZ ?? best.mapZ ?? best.z ?? 10, best.n, false, best.mapZ ?? best.z)');
html=html.replaceAll('poi.z || 10, poi.n)','poi.gameZ ?? poi.mapZ ?? poi.z ?? 10, placeTitle(poi), false, poi.mapZ ?? poi.z)');
replace('function applyLocalWaypoint(wp) {','function applyLocalWaypoint(wp,mapZ) {');
replace('z: wp.z || 10','z: mapZ ?? wp.z ?? 10');
replace('Math.max(2, wp.z || 2)','mapZ ?? Math.max(2, wp.z ?? 2)');
// Distance comes from the current session. Coordinates belong in the GPS editor.
html=html.replace(/  const dist = Math\.hypot\(wx - controls\.target\.x,[^\n]+\n  const dStr = [^\n]+\n/,'');
replace('<div class="ic-meta"><span>X: ${Math.round(wx)} · Y: ${Math.round(wy)}</span><span>${dStr}</span></div>','');
replace('<div class="ic-meta"><span>X: ${Math.round(poi.x)} · Y: ${Math.round(poi.y)} · Z: ${Math.round(poi.z || 0)}</span><span>${dStr}</span></div>','');
replace('    ${portalNav}',`    <div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">
      <button class="ic-btn" id="lm-capture">\${T('Usar posición del jugador','Use player position')}</button>
      <button class="ic-btn" id="lm-reset" hidden>\${T('Restaurar original','Restore original')}</button>
      <small id="lm-position-msg" aria-live="polite"></small>
      <button class="ic-btn primary" id="lm-accept" hidden>\${T('Guardar posición','Save position')}</button>
    </div>
    \${portalNav}`);
// The generic note/waypoint card has no POI. Bind GPS controls only on real POI cards.
const noteHandler=html.indexOf("  const copyCodeBtn =",html.indexOf("function showInfoCard("));
const noteEnd=html.indexOf("\n}\nfunction hideInfoCard",noteHandler);
if(noteHandler<0||noteEnd<0||noteEnd-noteHandler>750)throw Error('Card template');
html=html.slice(0,noteHandler)+"  selectedPoi=null;"+html.slice(noteEnd);
replace('  const copyCodeBtn =', '  positionControls(poi);\n  const copyCodeBtn =');
replace('</head>','<style>#lm-accept[hidden],#lm-reset[hidden]{display:none!important}</style></head>');

// Keep one centered subtitle across languages.
fs.writeFileSync(path.join(output,'coast.svg'),require('./coast.cjs')());
const loadJSON=file=>JSON.parse(fs.readFileSync(file,'utf8'));

fs.copyFileSync(path.join(__dirname,'packs.mjs'),path.join(output,'packs.js'));
fs.copyFileSync(path.join(__dirname,'sync.mjs'),path.join(output,'sync.js'));
fs.writeFileSync(path.join(output,'save-import.js'),fs.readFileSync(path.join(__dirname,'save-import.mjs'),'utf8').replace("'./sync.mjs'","'./sync.js'"));
for(const file of ['cloud','open-jsav','session','map-index','marker-groups','filter-selection','mission-groups','mission-hints','marker-notes']){
  fs.copyFileSync(path.join(__dirname,file+'.mjs'),path.join(output,file+'.js'));
}
fs.writeFileSync(path.join(output,'filter-groups.js'),fs.readFileSync(path.join(__dirname,'filter-groups.mjs'),'utf8').replace("'./mission-groups.mjs'","'./mission-groups.js'"));
fs.copyFileSync(path.join(__dirname,'collections.mjs'),path.join(output,'collections.js'));
replace('const IS_ANDROID =',fs.readFileSync(path.join(__dirname,'collection-ui.js'),'utf8')+'\nconst IS_ANDROID =');
replace('function catalogSettings(){',fs.readFileSync(path.join(__dirname,'updates.js'),'utf8')+'\nfunction catalogSettings(){');
replace('poiData = pRes;','await integrate(pRes); poiData = pRes;');
const countStart=html.indexOf('  let trackTotal = 0, trackFound = 0;'),countEnd=html.indexOf('  const pct = trackTotal',countStart);
if(countStart<0||countEnd<countStart||countEnd-countStart>800)throw Error('Progress counters');
replace(html.slice(countStart,countEnd),'  const {trackTotal,trackFound,catFoundCounts}=spatial.counts(foundSet);\n');
replace('    portalItems = poiItems.filter', '    spatial=makeMapIndex(poiItems,isTracked);\n    portalItems = poiItems.filter');
replace("  fdList.innerHTML = '';", "  categoryRows.clear();fdList.innerHTML = '';");
replace('const row = fdList.querySelector(`.fd-cat[data-cat="${cat.id}"]`);','const row = categoryRows.get(cat.id);');
replace('  let activeCount = 0;', '  const activeCount=countActive();');
replace('    if (on) activeCount += shownCatTotal;', '');
replace('cntEl.textContent = cat.trackable ?', 'cntEl.textContent = (cat.trackable || catFoundCounts[cat.id]) ?');
html=html.replaceAll('enabledCats.has(it.c)','visibleInGroup(it)')
 .replaceAll('!cat || !cat.trackable','!cat || !isTracked(it)')
 .replaceAll('if (it.c !== onlyCat)','if (it.c !== onlyCat && it.extraCat !== onlyCat)');
replace('p.n.toLowerCase().includes(q) || pN','p.alt?.n.toLowerCase().includes(q) || p.alt?.d?.toLowerCase().includes(q) || p.n.toLowerCase().includes(q) || pN');
replace('    ${missBanner}', '    ${poi.alt ? `<div class="ic-desc">${escHtml(poi.alt.n)}</div>` : ""}\n    ${missBanner}');
replace('for (const id of data.found) {','for (const oldId of data.found) {const id=canonical(oldId);');
replace('Object.entries(data.notes)', 'Object.entries(markerNotes(data.notes,null,canonical))');
replace(`const exists = customMarkers.some(q => Math.hypot(q.x - m.x, q.y - m.y) < 3 && q.name === m.name);
            if (!exists) { customMarkers.push({ name: m.name || 'Marcador', x: m.x, y: m.y }); addedMarkers++; }`,
  'if(vmImportPin(customMarkers,m))addedMarkers++;');
// An old blur timer must not reapply the text after a successful LAN edit.
replace('noteEl.onblur = commitNote;', 'noteEl.onblur = () => { clearTimeout(noteTimer); commitNote(); };');

html=require("./stage3.cjs")(html);
replace('const poiDescLoc = T_POI(poi.d);',"const poiDescLoc = lockCard(poi)||genericBox(poi) ? '' : descriptionFor(poi);");
// Category/source notes describe the catalog, not an action at this marker.
replace("const howTxt = T_POI(poi.h || cat.guide || '');",`const hint = lockCard(poi)||!poi.h ? '' : descriptionFor(poi,'h').trim();
  const howTxt = hint && hint!==descriptionFor(poi).trim() ? labelHtml(hint) : '';`);
replace("const pD = p.d ? T_POI(p.d) : '';","const pD = descriptionFor(p);");
replace('T_POI(descTxt)','poi.d ? descriptionFor(poi) : T_POI(descTxt)');
replace('    ${gtaviRowsHtml}', '    ${poiDescLoc && poi.d && poiDescLoc !== poi.d ? `<details class="vm-original"><summary>${T("Original","Original text")}</summary><p class="ic-desc">${escHtml(poi.d)}</p></details>` : ""}\n    ${gtaviRowsHtml}');

html=html.replaceAll('Leonida Interactive Map','ViceMeridian').replaceAll('Leonida Map','ViceMeridian');
replace('async function integrate(db){',fs.readFileSync(path.join(__dirname,'details.js'),'utf8')+'\nasync function integrate(db){');
replace('aliasMap=result.aliases;', 'applyCodes(db.items,db.categories);aliasMap=result.aliases;');
// The standard note handler is already gone. Replace only the marker card.
const codeStart=html.indexOf('  const codeBanner = poi.code ?');
const codeEnd=html.indexOf('  const gtaviRowsHtml',codeStart);
const copyStart=html.indexOf('  const copyCodeBtn =',codeEnd);
const copyEnd=html.indexOf('  // Wire official reference photo',copyStart);
if(codeStart<0||codeEnd<0||copyStart<0||copyEnd<0||copyEnd-copyStart>850)throw Error('POI code template');
html=html.slice(0,codeStart)+'  const codeBanner=codePanel(poi);\n'+html.slice(codeEnd,copyStart)+
 html.slice(copyEnd);
replace("const descTxt = poi.d || (cat && cat.guide ? cat.guide : '');","const descTxt = lockCard(poi)||genericBox(poi) ? '' : poi.d || '';");
replace('${T_POI(poi.n)}${extraTags}', '${T_POI(poi.n)}${miniCode(poi)}${extraTags}');
replace('class="pr-name">${T_POI(poi.n)}','class="pr-name">${T_POI(poi.n)}${miniCode(poi)}');

fs.writeFileSync(path.join(output,'native-icons.js'),'export default '+JSON.stringify(require('./native-icons.cjs')())+';');
fs.copyFileSync(path.join(__dirname,'symbols.mjs'),path.join(output,'symbols.js'));
// Use the shared palette and keep only the vehicle method labels from the mobile template.
const palette=html.indexOf('const GTA_PIN_FILL ='),labels=html.indexOf('const VEH_METHOD_INFO ='),
  labelEnd=html.indexOf('const SUBFILTER_PIN_FILL ='),iconEnd=html.indexOf('let hoveredPoi = null;',labelEnd);
if(palette<0||labels<palette||labelEnd<labels||iconEnd<labelEnd)throw Error('Marker renderer template');
html=html.slice(0,palette)+html.slice(labels,labelEnd).replace(/fill: '#[a-f0-9]{6}', /g,'')+
  fs.readFileSync(path.join(__dirname,'marker-ui.js'),'utf8')+'\n'+html.slice(iconEnd);
html=html.replaceAll('pinFillFor(c.id, c.color)','c.color')
  .replaceAll('poi.ic || cat.icon','pinIcon(poi,cat)');
replace("poi.ic || (cat ? cat.icon : '')",'pinIcon(poi,cat)');
replace('const fill = pinFillForItem(it, cat ? cat.color : \'#f5f6fa\');',
  'const icon=pinIcon(it,cat,isFound),fill=symbolColor(icon,it.fill||cat?.color);');
replace('background: var(--accent-pink); border: 2px solid #fff;', 'background: #ff74a6; border: 2px solid #101626;');
replace('background: #b45cff;', 'background: #22e8cd;');
replace('color: 0xb45cff','color: 0x22e8cd');
replace('color: 0xd07cff','color: 0x22e8cd');
replace('preloadIcons(pRes.categories, poiItems);','await preloadIcons(pRes.categories, poiItems);');
html=html.replaceAll(/\$\{ICON_BASE\}\$\{(\w+(?:\.icon)?)\}/g,'${symbolSources[$1]}');
replace('width:16px;height:16px;border-radius:4px;border:1px solid #161822;background:${fillT};','width:20px;height:20px;');
replace('width:11px;height:11px;object-fit:contain;${inkT}', 'width:20px;height:20px;object-fit:contain;');
html=require("./refinements.cjs")(html.replaceAll("\r\n","\n"));
html=require("./stage8.cjs")(html);
replace('const matches=vmSearch(term,q),shown=', 'const matches=vmSearch(term,q,vmAllows).filter(vmBetaHit),shown=');
replace("document.getElementById('ic-set-wp').onclick = () => {", "document.getElementById('ic-set-wp').disabled=poi.c==='jump_reference'&&!waypointMatches(poi);\n  document.getElementById('ic-set-wp').onclick = () => {");
replace('if(shown.has(p))continue;', 'if(shown.has(p)||!vmAllows(p))continue;');
replace("searchRes.querySelectorAll('.sr-item').forEach(el => {","searchRes.querySelectorAll('.sr-item').forEach(el => {\n    el.vmPoint=matches[+el.dataset.i]?.poi;");
replace('searchEl.value = m.name;vmRemember(q);','vmRemember(q);drawerPick(m.poi);');
html=html.replaceAll('\n        saveFound();','\n        saveFound(false,false);');
// Paired browsers have their own window controls. Fork before embedding the Windows frame.
require('./lan-mobile.cjs')(output,html);
const frameFile=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replaceAll('\r\n','\n');
replace('</head>','<style>'+frameFile('window-frame.css')+'</style></head>');
replace('<div id="topbar">','<div id="topbar" data-tauri-drag-region="deep">'+
  frameFile('window-frame.html').replace(/(?:meridian|wordmark)\.svg/g,name=>
    'data:image/svg+xml;base64,'+Buffer.from(frameFile('icons/'+name)).toString('base64')));
replace('<div class="nav-tabs" id="nav-tabs">','<div class="nav-tabs" id="nav-tabs" data-tauri-drag-region="false">');
replace("districtName('Leonida').toUpperCase()","districtName('Leonida')");
replace("liveTxt.textContent = T('ESPERANDO JUEGO', 'WAITING FOR GAME');",
  "liveTxt.textContent=vt('Waiting for game|Ожидание игры|等待游戏|Esperando el juego');");
replace("return districtName(co.name).replace(/^(округ |condado de )| county$|[县郡]$/ig,'').toUpperCase();",
  "return districtName(co.name).replace(/^(округ |condado de )| county$|[县郡]$/ig,'');");
replace('function vmError(e){',frameFile('window-frame.js')+'\nfunction vmError(e){');
// Validate the assembled scripts too. Build-time fragments may be valid individually.
for(const [,type,body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)){
 if(type.includes('importmap')||!body.trim())continue;
 const check=require('node:child_process').spawnSync(process.execPath,['--check',type.includes('module')?'--input-type=module':'--input-type=commonjs'],{input:body,encoding:'utf8'});
 if(check.status!==0)throw check.error||Error(check.stderr);
}
fs.writeFileSync(path.join(output,"index.html"),html);
const db=loadJSON(path.join(output,'pois.json'));
if(db.total!==db.items.length||new Set(db.items.map(i=>i.id)).size!==db.total)throw Error('POI integrity');
console.log(db.total,'markers',db.categories.length,'categories');
