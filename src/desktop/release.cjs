// Keep the Windows additions in the same scope as the map and its renderer.
module.exports=(html,read)=>{
 function edit(a,b){if(!html.includes(a))throw Error('Missing '+a);html=html.replace(a,()=>b)}
 const review=read('../../docs/marker-review.tsv').trim().split('\n').slice(1).map(l=>l.split('\t'));
 const flagged=[...new Set(review.flatMap(([reason,a,b])=>reason==='height'?[]:[a,b]).filter(id=>id&&id!=='-'))];
 edit('</head>','<style>'+read('suite.css')+'</style></head>');
 edit('function initTrips(){','const vmReview=new Set('+JSON.stringify(flagged)+');\n'+
   ['suite.js','location-checks.js','journal.js','components.js','account.js','save-panel.js'].map(read).join('\n')+'\nfunction initTrips(){');
 edit('<div class="pin-lbl">${m.name}</div>', '<div class="pin-lbl"></div>');
 edit('    el.onclick = e => {\n      e.stopPropagation();\n      showInfoCard(m.name,','    el.firstElementChild.textContent=m.name;\n    el.onclick = e => {\n      e.stopPropagation();\n      showInfoCard(m.name,');
 html=html.replaceAll("T('⌖ Fijar en GTA VI', '⌖ Set in GTA VI')","markInGame()")
          .replaceAll("T('Fijar destino en GTA VI', 'Set GTA VI waypoint')","markInGame()");
 edit('initTrips();initLocalHelp();','initTrips();initLocalHelp();initSuite();');
 // Keep the last valid session on screen without faking fresh telemetry.
 edit('const useGame = player.live && player.gameHour !== null && player.gameMin !== null;',
   'const useGame=hasClock(player,vmGameSession);');
 edit("? (player.live ? T('Mapa automático", "? (hasClock(player,vmGameSession) ? T('Mapa automático");
 edit('!radarEnabled || !player.live || !player.hasPos', '!radarEnabled || (!player.live&&!holdFix(player,vmGameSession)) || !player.hasPos');
 edit("  if (player.live) {\n    const sp = Math.round(player.speedKmh);",
   "  if(holdFix(player,vmGameSession)){liveTxt.textContent=[tripText('GPS paused','GPS на паузе','GPS 已暂停','GPS en pausa'),zone].filter(Boolean).join(' · ')}else if (player.live) {\n    const sp = Math.round(player.speedKmh);");
 edit('positionControls(poi);tripCard(poi);','compactLockCard(poi,dist);positionControls(poi);tripCard(poi);suiteCard(poi);');
 html=html.replaceAll("(sfId === 'all' || i.sf === sfId)","inSubfilter(i,sfId)")
   .replaceAll("(!sf || sf === 'all' || p.sf === sf)","viewSubfilter(p,sf)")
   .replaceAll("sfActive && sfActive !== 'all' && it.sf !== sfActive","!viewSubfilter(it,sfActive)")
   .replaceAll("onlySf && onlySf !== 'all' && it.sf !== onlySf","!inSubfilter(it,onlySf)");
 edit("i.c === c.id && inSubfilter(i,sfId)","filterMember(i,c.id,sfId)");
 edit("if (it.c !== onlyCat && it.extraCat !== onlyCat) continue;","if (!filterMember(it,onlyCat,onlySf)) continue;");
 edit('if (!inSubfilter(it,onlySf)) continue;', '');
 edit("'cajas_fuertes::claves':", "'og6_safe::claves': '#34d399', 'cajas_fuertes::claves':");
 edit('if (e.button === 2 || e.ctrlKey) manualPitch = true;', 'if (e.ctrlKey && e.button !== 2) manualPitch = true;');
 edit("    openPoiCard(hit.poi);", "    openHitCard(hit);");
 edit('renderPoiCanvas(W, H, dist, now);tripPaint++;','renderPoiCanvas(W, H, dist, now);tripPaint++;vmLevels(dist,now);');
 edit('function filterAllows(p){','function filterAllows(p){if(!vmAllows(p))return false;');
 html=html.replaceAll('if (!visibleInGroup(it)) continue;', 'if (!vmAllows(it)||!visibleInGroup(it)) continue;');
 edit('const matches=districtSearch(term);','const matches=vmSearch(term);');
 edit('if (matches.length >= 24) break;', 'if(matches.length>=16)break;if(shown.has(p))continue;');
 edit('const matches=vmSearch(term);','const matches=vmSearch(term),shown=new Set(matches.map(m=>m.poi));');
 edit('(p.code && p.code.toLowerCase()', '(p.code && String(p.code).toLowerCase()');
 edit('searchEl.value = m.name;','searchEl.value = m.name;vmRemember(q);');
 edit('function saveFound(fromTracker=false) {','function saveFound(fromTracker=false) {vmLog(fromTracker);');
 edit("document.getElementById('btn-reset-prog').onclick = () => {","document.getElementById('btn-reset-prog').onclick = async () => {");
 edit('  foundSet.clear();\n  saveFound();','  if(!await vmCheckpoint())return;\n  foundSet.clear();\n  saveFound();');
 edit('const result=progressSync.apply(s);','if(vmGuard(s,status))return;const result=progressSync.apply(s);');
 edit("if(!readyToSave)return Promise.reject", "if(vmSwitching||!readyToSave)return Promise.reject");
 edit('function placeTitle(p){',read('game-names.js')+'\nfunction placeTitle(p){\n const name=catalogName(p);if(name)return lockName(p,name);');
 edit("const name=p.n||markerIndex.get(p.id)?.n||p.id;", "const name=catalogName(p)||p.n||markerIndex.get(p.id)?.n||p.id;");
 html=html.replaceAll('T_POI(poi.tier)','itemText(poi.tier)')
   .replaceAll("T('PERDIBLE', 'MISSABLE')","tripText('May become unavailable','Можно упустить навсегда','可能永久错过','Se puede perder para siempre')")
   .replaceAll("T_POI(descTxt)","namedText(T_POI(descTxt))")
   .replaceAll("${poi.n} · ${poi.r || 'Leonida'}","${placeTitle(poi)} · ${districtName(poi.r || 'Leonida')}")
   .replaceAll('${poi.n} marcado encontrado',"${placeTitle(poi)} · ${tripText('Found','Найдено','已找到','Encontrado')}");
 edit('const raw=T_POI(p.n);','const raw=vmItemTitle(T_POI(p.n));');
 edit("const s=p?.[field];","if(field==='d'&&vmTranslation(p,'description'))return vmTranslation(p,'description');const s=p?.[field];");
 edit('availableIds=new Set([...db.items','await vmLoadComponents(db.items);availableIds=new Set([...db.items');
 edit('if (onlyCat) {\n      if (!filterMember', 'if(!vmAllows(it))continue;\n    if (onlyCat) {\n      if (!filterMember');
 edit('[...activeSubFilters],hideFound])','[...activeSubFilters],hideFound,vmCriteria,vmCriteria.fav?[...vmFav]:null])');
 edit('src="${REF_BASE}${poi.img}"','src="${vmImage(poi)}"');
 edit('poi.img ? (REF_BASE + poi.img) : null','poi.img ? vmImage(poi) : null');
 edit('escHtml(poi.alt.n)','escHtml(placeTitle(poi.alt))');
 edit('poi.alt ? '+String.fromCharCode(96)+'<div class="ic-desc">','!lockCard(poi) && poi.alt && placeTitle(poi.alt)!==poiNameLoc ? '+String.fromCharCode(96)+'<div class="ic-desc">');
 html=html.replaceAll('escHtml(poi.n)','escHtml(placeTitle(poi))').replaceAll('?? 10, poi.n);','?? 10, placeTitle(poi));')
   .replaceAll('${placeTitle(poi)}${miniCode(poi)}','${labelHtml(placeTitle(poi))}${miniCode(poi)}');
 // Sixteen rows fit the results panel. Reuse the canonical name index
 // and keep the fallback text index lazy and limited to the active locale.
 const start=html.indexOf('    const pN = placeTitle(p);',html.indexOf('const matches=vmSearch(term)'));
 const stop=html.indexOf('      const cat = catById.get(p.c);',start);
 if(start<0||stop<0)throw Error('POI search');
 html=html.slice(0,start)+
   '    if(categoryHits.has(p.c)||categoryHits.has(p.extraCat)||districtHit(p,term)||catalogDetails(p,q)){\n      const pN=placeTitle(p);\n'+html.slice(stop);
 edit('if(!s.playing||s.baseline||result.removed.size)',"if(vmDlg.open&&['stats','history'].includes(vmPage)&&result.changed)vmOpen(vmPage);if(!s.playing||s.baseline||result.removed.size)");
 if(process.env.VM_SUITE_TEST==='1')edit(' readyToSave=true;',' readyToSave=true;\n'+read('test-suite.inc'));
 if(process.env.VM_JOURNEY_TEST==='1')edit(' readyToSave=true;',' readyToSave=true;\n'+read('test-journey.inc'));
 if(process.env.VM_ACCOUNT_TEST==='1')edit(' vmStartAccount();','\n'+read('test-account.inc'));
 return html;
};
