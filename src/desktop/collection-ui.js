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
const [bundle,translations,savedMarkers,initialPhotos]=await Promise.all([
 fetch('./catalog.json').then(r=>r.json()),
 fetch('./descriptions.json').then(r=>r.json()),
 invoke('marker_state'),invoke('list_poi_photos')
]);
const tables=bundle.tracker;
// Older profiles keep their progress and personal edits on the current map.
if(disk.mapRevision===1)disk.mapRevision=2;
const revision=bundle.revision;
Object.assign(tables.lookup,revision.lookup);
Object.assign(tables.known,revision.known);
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
 const sound=document.createElement('label'),check=document.createElement('input'),caption=document.createElement('span');
 check.type='checkbox';check.id='vm-sound';check.checked=!radarMuted;
 check.onchange=()=>{
   setRadarMuted(!check.checked);
   checkProximityRadar(true);
 };
 sound.style.cssText='display:flex;align-items:center;gap:8px;margin:12px 0;cursor:pointer';
 sound.append(check,caption);
 const buttons=document.querySelector('.fd-mini-btns');
 buttons.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:8px 0';
 const progressTitle=document.createElement('strong');
 host.append(sound,progressTitle,buttons);
 const tip=document.createElement('div');
 tip.style.cssText='position:fixed;z-index:99999;background:#171728;color:white;border:1px solid #525267;border-radius:6px;padding:8px 12px;pointer-events:none;font-size:13px';
 tip.hidden=true;document.body.append(tip);
 for(const btn of document.querySelectorAll('.side-btn')){
   const show=()=>{
     const r=btn.getBoundingClientRect();
     tip.textContent=btn.dataset.tip;
     tip.style.left=r.right+9+'px';tip.style.top=r.top+'px';tip.hidden=false;
   };
   btn.onpointerenter=show;btn.onfocus=show;
   btn.onpointerleave=btn.onblur=()=>tip.hidden=true;
   btn.addEventListener('click',btn.onblur);
 }
 function render(){
   const lang=languageIndex[window.LEONIDA_I18N.lang];
   caption.textContent=['Proximity alert sound','Звук уведомлений о предметах поблизости','附近物品提示音','Sonido de avisos de proximidad'][lang];
   progressTitle.textContent=['My progress','Мой прогресс','我的进度','Mi progreso'][lang];
   document.getElementById('btn-layers').dataset.tip=T('Capas del mapa','Map layers');
   for(const btn of document.querySelectorAll('.side-btn'))btn.setAttribute('aria-label',btn.dataset.tip);
 }
 render();window.LEONIDA_I18N.onChange(render);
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
import {markerIndex as makeMapIndex} from './map-index.js';
const categoryRows=new Map();
let spatial,activeKey,activeTotal;
function countActive(){
 const key=JSON.stringify([[...enabledCats],[...activeSubFilters]]);
 if(key!==activeKey){
   activeKey=key;activeTotal=0;
   for(const p of poiItems){
     if(visibleInGroup(p)&&(viewSubfilter(p,activeSubFilters.get(p.c))||enabledCats.has(p.extraCat)))activeTotal++;
   }
 }
 return activeTotal;
}
const isTracked=p=>catById.get(p.c)?.trackable||catById.get(p.extraCat)?.trackable;
async function integrate(db){
 // Old filters named this layer after both flight challenges.
 if(enabledCats.delete('vuelo')){
   enabledCats.add('og6_bridge');enabledCats.add('og6_knife');
 }
 if(enabledCats.delete('saltos'))enabledCats.add('og6_stunt');
 for(const view of disk.views||[]){
   if(view.cats?.includes('saltos'))view.cats=[...new Set(view.cats.map(id=>id==='saltos'?'og6_stunt':id))];
   if(view.cats?.includes('vuelo'))view.cats=[...new Set(view.cats.flatMap(id=>id==='vuelo'?['og6_bridge','og6_knife']:[id]))];
 }
 const personal=new Set([...Object.keys(userNotes),...corrections.keys(),...Object.keys(disk.entrances||{}),...Object.keys(disk.placeChecks||{})]);
 for(const key of initialPhotos)personal.add(key);
 const result=merge(db,bundle.layer,tables.weapons,personal);
 applyRevision(db,result,revision,personal);
 installMarkers(db,personal,result.aliases);
 for(const p of db.items){
   if(p.miss && p.alt && revision.links[p.alt.id]===p.id && p.alt.d?.length>25){
     // Keep the original marker's collection hint alongside the new description.
     p.d=p.alt.d;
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
 const status=vx(fdDrawer.querySelector('.fd-prog-tools'),'span','','fd-sync');
 progressSync=makeProgressSync(disk,foundSet,canonical,tables,availableIds,collect);
 let refreshStatus=()=>{};
 window.LEONIDA_I18N.onChange(()=>refreshStatus());
 await listen('leonida-collections',async ({payload:s})=>{
   vmTrackSession(s);
   const result=progressSync.apply(s);
   if(s.playing&&!s.baseline&&s.goals&&disk.liveGoals!==false&&raiseGoals(disk.goals??={},s.goals,vmTargets)){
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
