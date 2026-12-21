module.exports=function polish(html,read){
 function edit(a,b){if(!html.includes(a))throw Error('Missing '+a);html=html.replace(a,()=>b)}
 function cut(a,b,s=''){const from=html.indexOf(a),to=html.indexOf(b,from+1);if(from<0||to<0)throw Error(a);html=html.slice(0,from)+s+html.slice(to)}
 const places=read('districts.txt').trim().split('\n').map(l=>l.split('|').slice(0,5));
 const roads=read('streets.txt').trim().split('\n').map(l=>l.split('|').slice(0,4));
 edit('function initLabels(arr) {',read('districts.js').replace('/* VM_ROADS */',JSON.stringify(roads)).replace('/* VM_AREAS */',JSON.stringify(places))+'\nfunction initLabels(arr) {\n  registerDistricts(arr);');
 edit('el.textContent = isEn ? (l.en || l.name) : l.name;', 'el.textContent = districtName(l.name);');
 edit('l.el.textContent = isEn ? (l.nameEn || l.name) : (l.nameEs || l.name);','l.el.textContent = districtName(l.name);');
 edit("rootTab.textContent = 'LEONIDA';","rootTab.textContent = districtName('Leonida').toUpperCase();");
 edit('${co.short} <span class="county-caret">','${countyShort(co)} <span class="county-caret">');
 cut('    const coName = window.LEONIDA_I18N','    head.innerHTML =','    const coName = districtName(co.name);\n');
 edit('${T_POI(pl.name)}','${districtName(pl.name)}');
 edit('${poi.r || \'Leonida\'}',"${escHtml(districtName(poi.r || 'Leonida'))}");
 cut('  if (q.length < 2) { searchRes','  for (const p of poiItems) {',`  const term=normPlace(q);
  if (!term||term.length<2&&!/[\\u3400-\\u9fff]/.test(q)) { searchRes.style.display = 'none'; return; }
  const matches=districtSearch(term);
  const categoryHits=new Set(poiData.categories.filter(c=>normPlace(window.LEONIDA_I18N.catName(c)).includes(term)).map(c=>c.id));
`);
 edit("(p.r && p.r.toLowerCase().includes(q) && p.c === 'portal')","districtHit(p,term)");
 edit('const catShort = cat ? window.LEONIDA_I18N.catName(cat).split(\' \')[0].toUpperCase()','const catShort = cat ? window.LEONIDA_I18N.catName(cat)');
 cut('  for (let i = 0; i < streetNames.length && matches.length < 30; i++)','  if (!matches.length) { searchRes', '');
 edit('bestName = streetNames[s[4]];', 'bestName = streetName(streetNames[s[4]]);');
 edit("T('Ver condado →', 'View county →')","tripText('View county →','Показать округ →','查看郡 →','Ver condado →')");
 edit('<span>${m.name}</span><span class="sr-tag">${m.tag}</span>','<span>${escHtml(m.name)}</span><span class="sr-tag">${escHtml(m.tag)}</span>');
 cut('  // 1) Draw glowing neon-pink Vice City Portal','  // 2) Collect & project visible markers');
 cut("    if (markingFound && poi.c === 'portal'","    if (markingFound && hideFound)");
 cut('      <button data-hp="feat">','    </div>',`      <button class="on" data-hp="keys"></button><button data-hp="credits"></button>\n`);
 cut('      <div class="lm-pane" data-hp="feat">','<!--/LM-HELP-BODY-->',`      <div class="lm-pane on" data-hp="keys"></div>
      <div class="lm-pane" data-hp="credits"></div>
    </div>\n`);
 edit("liveTxt.textContent = T('ESPERANDO JUEGO', 'WAITING FOR GAME');\n  }","liveTxt.textContent = T('ESPERANDO JUEGO', 'WAITING FOR GAME');\n  }\n  liveTxt.title=liveTxt.textContent;");
 edit('catalogSettings();initTrips();','catalogSettings();initTrips();initLocalHelp();');
 edit("else if (k === 'l') toggleFilterDrawer();","else if (k === 'r') tripUi?.toggle();\n  else if (k === 'l') toggleFilterDrawer();");
 edit('function chapterText(value){',`function chapterText(value){
   if(value==='Prólogo')return tripText('Prologue','Пролог','序章','Prólogo');
   const ch=/^(?:Cap|Ch)\\.\\s*(\\d+)$/i.exec(value);
   if(ch)return tripText('Chapter '+ch[1],'Глава '+ch[1],'第'+ch[1]+'章','Capítulo '+ch[1]);`);
 edit("T('PERDIBLE', 'MISSABLE')","tripText('May become unavailable','Можно упустить навсегда','可能永久错过','Se puede perder para siempre')");
 edit('function saveFound() {','function saveFound(fromTracker=false) { if(!fromTracker)progressSync?.manual(foundSet);');
 edit('  hideFound = !!on;', '  hideFound = !!on;tripUi?.progress();');
 edit('function saveCats() {','function saveCats() {tripUi?.progress();');
 edit('  renderPoiCanvas(W, H, dist, now);','  renderPoiCanvas(W, H, dist, now);tripPaint++;');

 edit("T('Ir al más cercano sin encontrar de esta categoría y fijar GPS', 'Jump to nearest unfound in this category & set GPS')","tripText('Show nearest unfound','Показать ближайшую ненайденную точку','显示最近未找到的地点','Ver el pendiente más cercano')");
 edit('  const term=normPlace(q);',`  const term=normPlace(q);
  const escHtml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');`);
 edit('best = l.name;', 'best = districtName(l.name);');
 edit('T_POI(pl.tag)','districtTag(pl.tag)');
 edit('const pN = T_POI(p.n);','const pN = placeTitle(p);');
 edit('const poiNameLoc = T_POI(poi.n);','const poiNameLoc = placeTitle(poi);');
 html=html.replaceAll('${T_POI(poi.n)}${miniCode(poi)}','${placeTitle(poi)}${miniCode(poi)}');
 cut('  if (autoWp) {',"}\ndocument.getElementById('btn-nearest-unfound').onclick", "  showWpToast(tripText('Nearest','Ближайшая точка','最近','Más cercano')+' · '+placeTitle(best)+' ('+dTxt+')','ok');\n");
 edit('goToNearestUnfound(onlyCat = null, onlySf = \'all\', autoWp = false)',"goToNearestUnfound(onlyCat = null, onlySf = 'all')");
 edit("goToNearestUnfound(null, 'all', false)","goToNearestUnfound()");
 edit("goToNearestUnfound(c.id, curSf, true)","goToNearestUnfound(c.id, curSf)");
 edit("    showWpToast(\n      hideFound\n        ? `Encontrados ocultos del mapa (${foundSet.size})`\n        : `Mostrando todos los encontrados en el mapa (${foundSet.size})`,",`    showWpToast((hideFound?tripText('Found hidden','Найденные скрыты','已隐藏找到的标记','Encontrados ocultos'):tripText('Found shown','Найденные показаны','已显示找到的标记','Encontrados visibles'))+' · '+foundSet.size,`);
 edit("showWpToast(`✓ ${poi.n} oculto del mapa (tecla H para volver a verlo)`, 'ok');","showWpToast('✓ '+placeTitle(poi)+' · '+tripText('Found','Найдено','已找到','Encontrado'), 'ok');");
 return html;
};
