// Keep the Windows additions in the same scope as the map and its renderer.
module.exports=(html,read)=>{
 function edit(a,b){if(!html.includes(a))throw Error('Missing '+a);html=html.replace(a,()=>b)}
 const review=read('../../docs/marker-review.tsv').trim().split('\n').slice(1).map(l=>l.split('\t'));
 const flagged=[...new Set(review.flatMap(([reason,a,b])=>reason==='height'?[]:[a,b]).filter(id=>id&&id!=='-'))];
 edit('</head>','<style>'+read('suite.css')+'</style></head>');
 edit('function initTrips(){','const vmReview=new Set('+JSON.stringify(flagged)+');\n'+
   ['suite.js','journal.js','components.js'].map(read).join('\n')+'\nfunction initTrips(){');
 edit('initTrips();initLocalHelp();','initTrips();initLocalHelp();initSuite();');
 edit('positionControls(poi);tripCard(poi);','positionControls(poi);tripCard(poi);suiteCard(poi);');
 edit('const hit = hitTestPoi(e.clientX, e.clientY);','const hit = hitTestPoi(e.clientX, e.clientY);vmHover(hit,e);');
 edit('renderPoiCanvas(W, H, dist, now);tripPaint++;','renderPoiCanvas(W, H, dist, now);tripPaint++;vmLevels(dist,now);');
 edit('function filterAllows(p){','function filterAllows(p){if(!vmAllows(p))return false;');
 html=html.replaceAll('if (!visibleInGroup(it)) continue;', 'if (!vmAllows(it)||!visibleInGroup(it)) continue;');
 edit('const matches=districtSearch(term);','const matches=vmSearch(term);');
 edit('if (matches.length >= 24) break;', 'if (matches.length >= 24) break;if(matches.some(m=>m.poi===p))continue;');
 edit('(p.code && p.code.toLowerCase()', '(p.code && String(p.code).toLowerCase()');
 edit('searchEl.value = m.name;','searchEl.value = m.name;vmRemember(q);');
 edit('function saveFound(fromTracker=false) {','function saveFound(fromTracker=false) {vmLog(fromTracker);');
 edit("document.getElementById('btn-reset-prog').onclick = () => {","document.getElementById('btn-reset-prog').onclick = async () => {");
 edit('  foundSet.clear();\n  saveFound();','  if(!await vmCheckpoint())return;\n  foundSet.clear();\n  saveFound();');
 edit('const result=progressSync.apply(s);','if(vmGuard(s,status))return;const result=progressSync.apply(s);');
 edit("if(!readyToSave)return Promise.reject", "if(vmSwitching||!readyToSave)return Promise.reject");
 edit("const raw=T_POI(p.n);","const raw=vmTranslation(p,'title')||vmItemTitle(T_POI(p.n));");
 edit("const s=p?.[field];","if(field==='d'&&vmTranslation(p,'description'))return vmTranslation(p,'description');const s=p?.[field];");
 edit('availableIds=new Set([...db.items','await vmLoadComponents(db.items);availableIds=new Set([...db.items');
 edit('if (onlyCat) {\n      if (it.c', 'if(!vmAllows(it))continue;\n    if (onlyCat) {\n      if (it.c');
 edit('[...activeSubFilters],hideFound])','[...activeSubFilters],hideFound,vmCriteria,vmCriteria.fav?[...vmFav]:null])');
 edit('src="${REF_BASE}${poi.img}"','src="${vmImage(poi)}"');
 edit('poi.img ? (REF_BASE + poi.img) : null','poi.img ? vmImage(poi) : null');
 edit('escHtml(poi.alt.n)','escHtml(vmItemTitle(poi.alt.n))');
 edit('if(!s.playing||s.baseline||result.removed.size)',"if(vmDlg.open&&['stats','history'].includes(vmPage)&&result.changed)vmOpen(vmPage);if(!s.playing||s.baseline||result.removed.size)");
 if(process.env.VM_SUITE_TEST==='1')edit(' readyToSave=true;',' readyToSave=true;\n'+read('test-suite.inc'));
 if(process.env.VM_JOURNEY_TEST==='1')edit(' readyToSave=true;',' readyToSave=true;\n'+read('test-journey.inc'));
 return html;
};
