import {makeProgressSync,makeActionIndex,lostEvidence} from './sync.js';
import {holdFix,hasClock,raiseGoals} from './session.js';
let vmGameSession=null;
function vmTrackSession(s){
 if(typeof s.gameRunning!=='boolean')return;
 const start=s.gameRunning&&Number.isSafeInteger(s.gameSession)?s.gameSession:null;
 if(vmGameSession===start)return;
 vmGameSession=start;
 if(!start||player.updatedAt<start){
   player.gameHour=null;player.gameMin=null;player.live=false;
 }
 updateLiveUI();updateClock();checkProximityRadar(true);markRenderDirty();
}
import {merge,applyRevision,collect,resolveFound,inSubfilter} from './collections.js';
const [bundle,translations]=await Promise.all([
 fetch('./catalog.json').then(r=>r.json()),
 fetch('./descriptions.json').then(r=>r.json())
]);
const tables=bundle.tracker;
const useRevision2=disk.mapRevision!==1;
const revision=bundle.revision;
if(useRevision2){
 Object.assign(tables.lookup,revision.lookup);
 Object.assign(tables.known,revision.known);
}
const languageIndex={en:0,ru:1,zh:2,es:3};
// An installed translation pack requires a reload. Cache only the current
// locale so that a search never translates the whole catalogue twice.
let descriptionsLang,descriptionCache;
function descriptionFor(p,field='d'){
 if(!p)return '';
 if(descriptionsLang!==window.LEONIDA_I18N.lang){
   descriptionCache=new WeakMap();descriptionsLang=window.LEONIDA_I18N.lang;
 }
 let cache=descriptionCache.get(p);
 if(!cache){cache={};descriptionCache.set(p,cache)}
 return cache[field]??=resolveText(p,field);
}
function resolveText(p,field){
 const s=p?.[field];
 if(!s)return '';
 const id=p.safeLabel?.id??(p.alt&&s===p.alt[field]?p.alt.id:p.id);
 if(field==='h'&&bundle.titles.hints[id])return bundle.titles.hints[id][languageIndex[window.LEONIDA_I18N.lang]];
 if(field==='d'&&window.LEONIDA_I18N.lang==='ru'&&bundle.titles.russianNotes[id])return bundle.titles.russianNotes[id];
 if(field==='d'&&bundle.titles.notes[id])return bundle.titles.notes[id][languageIndex[window.LEONIDA_I18N.lang]];
 const key=translations.textIndex[id]?.[field==='d'?0:1];
 const text=translations.descriptions[key]?.[languageIndex[window.LEONIDA_I18N.lang]];
 return namedText(text||T_POI(s));
}
function catalogSettings(){
 markerPanel();
 const host=document.getElementById('set-tab-lang');
 const box=document.createElement('details');
 box.className='vm-catalog';
 const summary=document.createElement('summary'),info=document.createElement('p'),action=document.createElement('button');
 action.className='ic-btn';
 box.append(summary,info,action);host.append(box);
 function render(){
   const lang=languageIndex[window.LEONIDA_I18N.lang];
   summary.textContent=['Map database','База меток','地图库','Base de marcadores'][lang]+' · v'+(useRevision2?'2.'+markerState.active.version:1);
   const nums=[revision.items.length+(markerState?.active.add.length??bundle.patch.add.length),Object.keys(revision.links).length+Object.keys(revision.duplicates||{}).length,Object.keys(revision.lookup).length];
   const words=[['new points','matches','card links'],['новых точек','совпадений','привязок карточек'],['新增地点','合并配对','卡片关联'],['puntos nuevos','coincidencias','vínculos de cartas']][lang];
   info.textContent='v1 → v2 · '+nums.map((n,i)=>n+' '+words[i]).join(' · ')+'. '+['Your edits and progress are kept. The map will reload.','Правки и прогресс сохранятся. Карта перезагрузится.','保留修改和进度。地图将重新加载。','Se guardan tus cambios y el progreso. El mapa se recargará.'][lang];
   action.textContent=(useRevision2?['Restore v1','Вернуть v1','恢复 v1','Restaurar v1']:['Apply v2','Применить v2','应用 v2','Aplicar v2'])[lang];
 }
 render();window.LEONIDA_I18N.onChange(render);
 action.onclick=async()=>{
   action.disabled=true;
   disk.mapRevision=useRevision2?1:2;
   try{await flushProgress();location.reload()}
   catch(err){disk.mapRevision=useRevision2?2:1;action.disabled=false;showWpToast(String(err))}
 };
}

const review={};
let aliasMap=new Map(),availableIds=new Set();
const canonical=id=>aliasMap.get(id)||id;
// A reviewed door can sit on an existing car, objective or landmark. Only
// the dedicated code view spans categories, never the progress counters.
function codeView(cat,sf){
 return cat==='cajas_fuertes'&&sf==='claves';
}
function filterMember(p,cat,sf){
 if(codeView(cat,sf))return codeFilterPoint(p);
 return (p.c===cat||p.extraCat===cat)&&inSubfilter(p,sf);
}
function codeViewActive(){
 return enabledCats.has('cajas_fuertes')&&activeSubFilters.get('cajas_fuertes')==='claves';
}
function viewSubfilter(p,sf){
 return inSubfilter(p,sf)||(!!p.doorCode&&codeViewActive());
}
function visibleInGroup(p){
 if((lockCard(p)||p.doorCode)&&codeViewActive())return codeFilterPoint(p);
 return enabledCats.has(p.c)||(!!p.extraCat&&enabledCats.has(p.extraCat));
}
const isTracked=p=>catById.get(p.c)?.trackable||catById.get(p.extraCat)?.trackable;
async function integrate(db){
 const personal=new Set([...Object.keys(userNotes),...corrections.keys(),...Object.keys(disk.entrances||{}),...Object.keys(disk.placeChecks||{})]);
 for(const key of await invoke('list_poi_photos'))personal.add(key);
 const result=merge(db,bundle.layer,tables.weapons,personal);
 if(useRevision2){
   applyRevision(db,result,revision,personal);
   installMarkers(db,personal,result.aliases);
   for(const p of db.items){
     if(p.miss && p.alt && revision.links[p.alt.id]===p.id && p.alt.d?.length>25){
       // Keep the original marker's collection hint alongside the new description.
       p.d=p.alt.d;
     }
   }
 }
 aliasMap=result.aliases;
 // These kit IDs confirm ownership only, not identity across catalogues.
 Object.assign(tables.weapons,tables.inventory);
 tables.actions=makeActionIndex(db.items);
 availableIds=new Set([...db.items.map(i=>i.id),...aliasMap.keys()]);
 review.merged=result.merged.length;
 review.pending=result.ambiguous.length;
 foundSet=resolveFound(foundSet,aliasMap);
}
let progressSync=null;
async function watchCollections(){
 const status=document.createElement('span');
 status.style.cssText='display:block;font-size:11px;color:#8ce4cf;margin:4px 0';
 document.getElementById('fd-prog-val').parentElement.after(status);
 progressSync=makeProgressSync(disk,foundSet,canonical,tables,availableIds,collect);
 let refreshStatus=()=>{};
 window.LEONIDA_I18N.onChange(()=>refreshStatus());
 await listen('leonida-collections',async ({payload:s})=>{
   vmTrackSession(s);
   const result=progressSync.apply(s);
   if(useRevision2&&s.playing&&!s.baseline&&s.goals&&disk.liveGoals!==false&&raiseGoals(disk.goals??={},s.goals,vmTargets)){
     result.metadata=true;
     if(vmDlg.open&&vmPage==='goals')vmUpdateCounters();
   }
   const renderStatus=()=>status.textContent=s.denied?T('Sin acceso al juego','Game access denied'):!s.playing?T('Esperando partida','Waiting for game'):
     '● '+T('Sincronización','Sync')+' · '+result.matched+(s.done===null?' · '+tripText('No progress data','Нет данных о прогрессе','暂无进度数据','Sin datos de progreso'):'');
   refreshStatus=renderStatus;renderStatus();
   if(!s.playing||s.baseline||result.removed.size)tripUi?.invalidateGPS();
   if(result.changed){
     if(hideFound&&result.added.has(selectedPoi?.id))hideInfoCard();
     if(hideFound&&result.added.has(hoveredPoi?.id)){hoveredPoi=null;poiTooltip.style.display='none'}
     if(result.removed.has(selectedPoi?.id))openPoiCard(selectedPoi);
     saveFound(true);
     const saved=flushProgress();
     tripUi?.pickup(result,saved);
     updateProgressUI();markRenderDirty();
     await saved;
   }else if(result.metadata)writeProgress();
   await invoke('preview_status',{details:JSON.stringify({...review,tracker:true,playing:s.playing,inventory:s.done?.length??null,records:Object.keys(s.found).length,matched:result.matched,markers:poiItems.length,found:foundSet.size,categories:poiData.categories.length,live:player.live,webgl:!!renderer.getContext(),
     session:!!vmGameSession,gameClock:hasClock(player,vmGameSession),held:holdFix(player,vmGameSession),counters:Object.keys(s.goals||{}).length})});
 });
 await invoke('start_collections');
}
