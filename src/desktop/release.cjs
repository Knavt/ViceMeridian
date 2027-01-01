// Keep the Windows additions in the same scope as the map and its renderer.
module.exports=(html,read)=>{
 function edit(a,b){if(!html.includes(a))throw Error('Missing '+a);html=html.replace(a,()=>b)}
 const review=read('../../docs/marker-review.tsv').trim().split('\n').slice(1).map(l=>l.split('\t'));
 const flagged=[...new Set(review.flatMap(([reason,a,b])=>reason==='height'?[]:[a,b]).filter(id=>id&&id!=='-'))];
 edit('</head>','<style>'+['suite.css','beta-settings.css','beta.css','beta-map.css','beta-tools.css','beta-album.css','beta-story.css'].map(read).join('\n')+'</style></head>');
 edit('function initTrips(){','const vmReview=new Set('+JSON.stringify(flagged)+');\n'+
   ['lan-qr.js','suite.js','beta-settings.js','location-checks.js','journal.js','components.js','account.js','save-panel.js','beta-symbols.js','beta.js','beta-map.js','beta-tools.js','beta-story.js','beta-album.js'].map(file=>file==='journal.js'?require('./beta-journal.cjs')(read(file)):file==='beta-album.js'?read(file).replace('__VM_ALBUM_DATA__',()=>read('beta-album.json')).replace('__VM_BETA_FACTS__',()=>read('beta-facts.json').replaceAll('<','\\u003c')):read(file)).join('\n')+'\nfunction initTrips(){');
 edit('<div class="pin-lbl">${m.name}</div>', '<div class="pin-lbl"></div>');
 edit('    el.onclick = e => {\n      e.stopPropagation();\n      showInfoCard(m.name,','    el.firstElementChild.textContent=m.name;\n    const target=m.isWp?waypoint:customMarkers[m.idx];\n    el.onclick = e => {\n      e.stopPropagation();\n      showInfoCard(m.name,');
 // A sync can reorder or replace pins while an older card is still open.
 // Bind the displayed button synchronously and only act on its original object.
 edit(`      setTimeout(() => {
        const b1 = document.getElementById('rm-wp');
        if (b1) b1.onclick = () => { waypoint = null; wpGroup.visible = false; rebuildMarkerDOM(); hideInfoCard(); };
        const b2 = document.getElementById('rm-mk');
        if (b2) b2.onclick = () => { customMarkers.splice(m.idx, 1); saveMarkers(); rebuildMarkerDOM(); hideInfoCard(); };
      }, 0);`,`      const remove=document.getElementById(m.isWp?'rm-wp':'rm-mk');
      if(remove)remove.onclick=()=>{
        if(m.isWp){
          if(waypoint===target)clearGameWaypoint();
        }else{
          const index=customMarkers.indexOf(target);
          if(index>=0){customMarkers.splice(index,1);saveMarkers();rebuildMarkerDOM()}
        }
        hideInfoCard();
      };`);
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
 edit('positionControls(poi);tripCard(poi);','compactLockCard(poi);positionControls(poi);tripCard(poi);suiteCard(poi);');
 // Use one union for both memberships, code-only doors and multi-selection.
 edit("const sf = activeSubFilters.get(p.c);\n  const visible = enabledCats.has(p.c) && (!sf || sf === 'all' || p.sf === sf) && !(hideFound && foundSet.has(p.id));","const visible = pinSelectable(p);");
 edit("const sfActive = activeSubFilters.get(it.c);\n      if (sfActive && sfActive !== 'all' && it.sf !== sfActive) continue;","");
 edit("const sfActive = activeSubFilters.get(it.c);\n    if (sfActive && sfActive !== 'all' && it.sf !== sfActive && !(selectedPoi && selectedPoi.id === it.id)) continue;","");
 edit("if (it.c !== onlyCat && it.extraCat !== onlyCat) continue;","if (!filterMember(it,onlyCat,onlySf)) continue;");
 edit("if (onlySf && onlySf !== 'all' && it.sf !== onlySf) continue;", '');
 // A code or secondary membership can belong to another primary category.
 // A global nearest search already limits candidates to the active layers.
 edit('enabledCats.add(best.c);','if(onlyCat)enabledCats.add(onlyCat);');
 edit('const {trackTotal,trackFound,catFoundCounts}=spatial.counts(foundSet);',
   'const {trackTotal,trackFound,catFoundCounts}=collectionCounts();');
 edit('for(const p of poiItems)if(isTracked(p)){','for(const p of progressItems())if(isTracked(p)){');
 edit('let best = null, bestD2 = Infinity;',`let best = null, bestD2 = Infinity;
  const foundCards=selectedCardKeys(cardPoints,foundSet);
  const reports=hasChoice(onlyCat?onlySf:activeSubFilters.get('og6_card'),'unassigned');`);
 edit('if (foundSet.has(it.id)) continue;',
   'if(foundSet.has(it.id)||foundCards.has(it.cardKey)||(!reports&&isCardReport(it)))continue;');
 edit('if(!mine)return poiItems.filter(filterAllows);',`if(!mine){
     const available=poiItems.filter(p=>p.c!=='jump_reference'&&filterAllows(p)),fix=fromPlayer.checked&&freshStart(true);
     const collected=only.checked||hideFound?selectedCardKeys(cardPoints,foundSet):new Set();
     const mode=hasChoice(activeSubFilters.get('og6_card'),'unassigned')?'unassigned':'all';
     return cardStops(available,collected,mode,fix?.gps?fix:available[0]);
   }`);
 edit('if (e.button === 2 || e.ctrlKey) manualPitch = true;', 'if (e.ctrlKey && e.button !== 2) manualPitch = true;');
 edit("    openPoiCard(hit.poi);", "    if(vmPauseMap.active())vmPauseMap.click(hit);else openHitCard(hit);");
 edit('renderer.setAnimationLoop(now => {', 'renderer.setAnimationLoop(now => {\n  if (!vmPauseMap.frameDue(now)) return;');
 edit("function renderPoiCanvas(W,H,dist,now){","function renderPoiCanvas(W,H,dist,now){if(vmPauseMap.active()){batchOn=false;vmPauseMap.paint(W,H,dist);return;}");
 edit("    const poi = hit.poi;\n    hoveredPoi = poi;", "    if(vmPauseMap.active()&&hit.group){vmPauseMap.tip(hit);return;}\n    const poi = hit.poi;\n    hoveredPoi = poi;");
 edit('renderPoiCanvas(W, H, dist, now);tripPaint++;','renderPoiCanvas(W, H, dist, now);tripPaint++;vmLevels(dist,now);');
 edit('if (hideFound && isFound && !(selectedPoi', 'if (hideFound && (isFound || vmCardDone(it)) && !(selectedPoi');
 edit('function filterAllows(p){','function filterAllows(p){if(!vmAllows(p))return false;');
 edit('if (on) enabledCats.add(c.id);','if (on) showWholeCategory(c.id);');
 edit('      saveCats();\n      updateProgressUI();\n      dropHiddenSelection();','      refreshCategories();');
 html=html.replaceAll('if (!visibleInGroup(it)) continue;', 'if (!vmAllows(it)||!visibleInGroup(it)) continue;');
 edit('const matches=districtSearch(term);','const matches=vmSearch(term);');
 edit('if (matches.length >= 24) break;', 'if(matches.length>=16)break;if(shown.has(p))continue;');
 edit('const matches=vmSearch(term);','const matches=vmSearch(term),shown=new Set(matches.map(m=>m.poi));');
 edit('(p.code && p.code.toLowerCase()', '(p.code && String(p.code).toLowerCase()');
 edit('searchEl.value = m.name;','searchEl.value = m.name;vmRemember(q);');
 edit('function saveFound(fromTracker=false) {','function saveFound(fromTracker=false,advance=true) {vmLog(fromTracker,advance);');
 edit("document.getElementById('btn-reset-prog').onclick = () => {","document.getElementById('btn-reset-prog').onclick = async () => {");
 edit('  foundSet.clear();\n  saveFound();','  if(!await vmCheckpoint())return;\n  foundSet.clear();\n  saveFound();');
 edit('const result=progressSync.apply(s);','if(vmGuard(s,status))return;const result=progressSync.apply(s);');
 edit("if(!readyToSave)return Promise.reject", "if(vmSwitching||!readyToSave)return Promise.reject");
 edit('function placeTitle(p){',read('game-names.js')+'\nfunction placeTitle(p){\n if(isCardReport(p))return tripText(...cardLabels.report);\n const name=catalogName(p);if(name)return lockName(p,name);');
 // Do not turn an old report of a random drop into a specific search result.
 edit('const names=new Set(),extra=new Set();',`if(isCardReport(p)){
     index.push({p,names:cardLabels.report.map(catalogKey),extra:cardLabels.reports.map(catalogKey)});
     continue;
   }
   const names=new Set(),extra=new Set();`);
 edit('function catalogDetails(p,q){','function catalogDetails(p,q){if(isCardReport(p))return false;');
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
 edit('poi.alt ? '+String.fromCharCode(96)+'<div class="ic-desc">','!lockCard(poi) && poi.alt && poi.c!=="og6_card" && placeTitle(poi.alt)!==poiNameLoc ? '+String.fromCharCode(96)+'<div class="ic-desc">');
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
 edit('const matches=vmSearch(term),shown','const matches=vmSearch(term,q),shown');
 // A door or an alternate category can already expose the pin. Searching
 // for it or opening it from radar must not enable the entire primary layer.
 edit('if (!enabledCats.has(m.poi.c)) {','if (!visibleInGroup(m.poi)) { revealCategory(m.poi);');
 edit('enabledCats.add(poi.c); saveCats(); updateProgressUI();',
   'if(!visibleInGroup(poi)){revealCategory(poi);enabledCats.add(poi.c);refreshCategories()}');
 // Multiple locations can give the same card. Recheck on click as the
 // tracker may confirm another location while the radar is still visible.
 edit('if (foundSet.has(it.id) || dismissedRadarIds.has(it.id)) continue;',
   'if (foundSet.has(it.id) || vmCardDone(it) || dismissedRadarIds.has(it.id)) continue;');
 edit("document.getElementById('pr-mark').onclick = () => {",
   "document.getElementById('pr-mark').onclick = () => {\n    if(foundSet.has(poi.id)||vmCardDone(poi)){renderProxRadar(null,0);return}");
 edit('escHtml(m.tag)',"escHtml([m.tag,m.poi?.r&&districtName(m.poi.r)].filter(Boolean).join(' · '))");
 if(process.env.VM_SUITE_TEST==='1')edit(' readyToSave=true;',' readyToSave=true;\n'+read('test-suite.inc'));
 if(process.env.VM_JOURNEY_TEST==='1')edit(' readyToSave=true;',' readyToSave=true;\n'+read('test-journey.inc'));
 if(process.env.VM_ACCOUNT_TEST==='1')edit(' vmStartAccount();','\n'+read('test-account.inc'));
 return html;
};
