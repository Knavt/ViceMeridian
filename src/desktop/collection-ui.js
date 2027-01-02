import {makeProgressSync,makeActionIndex,lostEvidence,makeCalibration,reconcileTrackedFlags,readingTables} from './sync.js';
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
import {merge,applyRevision,collect,resolveFound,inSubfilter as matchesOne,cardProgress,cardLabels,isCardReport,cardStops,selectedCardKeys,searchTerms} from './collections.js';
import {hasChoice,normalChoice,toggleChoice,toggleBranch,branchState,migrateAtms,restoreChoices} from './filter-selection.js';
import {sideStoryGroup,sideStoryRank,shirleyDetails} from './mission-groups.js';
import {addFilterGroups,lookoutDetails,reviewMapPositions} from './filter-groups.js';
import {reviewedText} from './marker-notes.js';
const [bundle,translations,savedMarkers,initialPhotos]=await Promise.all([
 vmData('catalog'),
 vmData('descriptions'),
 invoke('marker_state'),invoke('list_poi_photos')
]);
const vmDatabase=await databaseInfo;
const tables={...bundle.tracker};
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
 if(isCardReport(p))return field==='d'?tripText(...cardLabels.note):'';
 if(descriptionsLang!==window.LEONIDA_I18N.lang){
   descriptionCache=new WeakMap();descriptionsLang=window.LEONIDA_I18N.lang;
 }
 let cache=descriptionCache.get(p);
 if(!cache){cache={};descriptionCache.set(p,cache)}
 return cache[field]??=resolveText(p,field);
}
function resolveText(p,field){
 const textRow=field==='d'?p.reviewed?.notes:p.reviewed?.hints;
 if(textRow)return textRow[languageIndex[window.LEONIDA_I18N.lang]];
 if(p?.lookout&&field==='d')return p.lookout.notes[languageIndex[window.LEONIDA_I18N.lang]];
 if(p?.shirley&&field==='d')return shirleyDetails(p.shirley).notes[languageIndex[window.LEONIDA_I18N.lang]];
 if(p?.forestEstimate&&field==='d')return vt('Approximate search area near the log southeast of US-628.|Примерная зона поиска у бревна к юго-востоку от US-628.|搜索范围在 US-628 东南方的原木附近。|Zona de búsqueda aproximada junto al tronco al sureste de la US-628.');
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
 host.append(sound);
 if(!window.vmLan)host.append(progressTitle,buttons);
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
// A location-only chest label repeats the card heading and district.
function genericBox(p){
 return p.c==='og6_loot'&&/^Caja \/ lockbox robable en /.test(p.d||'');
}
function inSubfilter(p,sf){
 return Array.isArray(sf)?sf.some(id=>matchesOne(p,id)):matchesOne(p,sf);
}
function filterMember(p,cat,sf){
 if(cat==='cajas_fuertes'&&hasChoice(sf,'claves')&&codeFilterPoint(p))return true;
 return (p.c===cat||p.extraCat===cat)&&inSubfilter(p,sf);
}
function revealCategory(p){
 if(isCardReport(p))activeSubFilters.set(p.c,'unassigned');
 else activeSubFilters.delete(p.c);
}
function collectionCounts(){
 const totals=spatial.counts(foundSet),cards=catById.get('og6_card');
 const completed=cardProgress(cardPoints,foundSet).get('all');
 totals.trackTotal+=cards.size-cards.count;
 totals.trackFound+=completed-(totals.catFoundCounts.og6_card||0);
 totals.catFoundCounts.og6_card=completed;
 return totals;
}
// Use one representative per edition in statistics, including area totals.
function* progressItems(){
 const editions=new Map();
 for(const p of poiItems){
   if(p.c!=='og6_card'){yield p;continue}
   if(p.cardKey&&(!editions.has(p.cardKey)||foundSet.has(p.id)))editions.set(p.cardKey,p);
 }
 yield* editions.values();
}
function codeViewActive(enabled,subsets){
 return enabled.has('cajas_fuertes')&&hasChoice(subsets.get('cajas_fuertes'),'claves');
}
// This legacy layer is a local display preference, independent of progress,
// cloud presets and the list of standard categories selected by "Show all".
let vmShowReferences=false;
try{vmShowReferences=localStorage.getItem('vm-show-jump-references')==='1'}catch{}
function vmLayerAvailable(id){return id!=='jump_reference'||vmShowReferences}
function visibleInGroup(p,enabled=enabledCats,subsets=activeSubFilters){
 if(!vmLayerAvailable(p.c))return false;
 return enabled.has(p.c)&&inSubfilter(p,subsets.get(p.c))||
   !!p.extraCat&&enabled.has(p.extraCat)&&inSubfilter(p,subsets.get(p.extraCat))||
   !!p.doorCode&&codeViewActive(enabled,subsets);
}
import {markerIndex as makeMapIndex} from './map-index.js';
import {groupLayers,groupMarkers,isProgressPoint} from './marker-groups.js';
import {missionHint,missionJournalKeys} from './mission-hints.js';
let missionKeys;
function hideNewFinds(added){
 if(!hideFound||!added.size)return;
 // One edition can have several pins. Only dismiss the card or tooltip
 // affected by this update, including an alternate location.
 const completed=p=>p&&(added.has(p.id)||p.cardKey&&[...added].some(id=>vmPoints.get(id)?.cardKey===p.cardKey));
 if(completed(selectedPoi))hideInfoCard();
 if(completed(hoveredPoi)){hoveredPoi=null;poiTooltip.style.display='none'}
}
// Tracker, phone and LAN updates can arrive while a note is being typed.
// Refresh only the controls that depend on progress, preserving focus and photos.
function refreshOpenPoiProgress(poi){
 showMissionHint(poi);
 const toggle=icBody.querySelector('#ic-toggle-found'),found=foundSet.has(poi.id);
 if(!toggle||toggle.classList.contains('found-on')===found)return;
 toggle.classList.toggle('found-on',found);
 toggle.classList.toggle('primary',!found);
 toggle.textContent=found?T('✓ Encontrado','✓ Found'):T('✓ Marcar encontrado','✓ Mark as found');
 const icon=icBody.querySelector('.ic-badge-ico'),cat=catById.get(poi.c);
 const file=pinIcon(poi,cat,found);
 if(icon&&file&&file!==icon.dataset.ico){
   icon.dataset.ico=file;
   icon.src=symbolSources[file];
   const entry=getIconEntry(file);
   icon.classList.toggle('dark-ink',!!entry&&!entry.hasDarkOutline);
   icon.closest('.ic-badge').style.background=pinFillForItem(poi,cat?.color||'#f05a94');
 }
}
function showMissionHint(poi){
 const key=missionKeys?.get(poi.id);
 const text=missionHint(poi,foundSet,key&&vmStoryRead().flags[key]);
 const old=icBody.querySelector('.vm-mission-hint');
 if(!text){old?.remove();return}
 const hint=old||document.createElement('p');
 hint.className='ic-desc vm-mission-hint';
 hint.textContent=vt(text);
 if(!old)icBody.querySelector('.ic-cat-row')?.after(hint);
}
function questLinks(poi){
 showMissionHint(poi);
 const group=document.getElementById('vm-steps');
 if(!group)return;
 if(poi.rewardFor){
   const cat=catById.get(poi.rewardFor);
   const n=poi.requires.filter(id=>foundSet.has(id)).length;
   const b=document.createElement('button');
   b.className='ic-btn';
   b.textContent=vmI.catName(cat)+' · '+n+'/'+poi.requires.length;
   b.onclick=()=>{
     enabledCats.add(cat.id);activeSubFilters.delete(cat.id);
     refreshCategories();goToNearestUnfound(cat.id,'all');
   };
   group.append(b);
 }
 const add=(ids,heading,destinationOnly=false)=>{
   let host=group;
   if(ids?.length>2){
     host=document.createElement('details');
     const summary=document.createElement('summary');
     summary.textContent=vt(heading)+' · '+ids.filter(id=>foundSet.has(id)).length+'/'+ids.length;
     host.append(summary);group.append(host);
   }
   for(const id of ids||[]){
     const target=poiItems.find(p=>p.id===id);
     if(!target)continue;
     const button=document.createElement('button');
     button.className='ic-btn';
     button.dataset.step=id;
     button.textContent=(foundSet.has(id)?'✓ ':'')+(destinationOnly?vt(heading):(host===group?vt(heading)+' · ':'')+placeTitle(target));
     button.onclick=()=>{
       enabledCats.add(target.c);
       if(!inSubfilter(target,activeSubFilters.get(target.c)))revealCategory(target);
       saveCats();updateProgressUI();markRenderDirty();
       force2D=false;flyTo(target.x,target.y,700,null,0,720);openPoiCard(target);
     };
     host.append(button);
   }
 };
 if(!poi.rewardFor)add(poi.requires,'First|Сначала|先完成|Antes');
 add(poi.unlocks,'Next|Дальше|下一步|Después');
 if(poi.shirley==='rum'||poi.shirley==='warning')add(['og6_random-event-075'],'Show Shirley’s house|Показать дом Ширли|查看雪莉家|Ver la casa de Shirley',true);
 if(poi.shirley==='home')add(['v_0x0eb9c7e8_-2479_-5973'],'Show liquor store|Показать магазин с ромом|查看酒行|Ver la licorería',true);
 for(const id of poi.lookout?.links||[])add([id],lookoutDetails(id).towers.join('|'),true);
 for(const [id,label] of poi.reviewed?.links||[])add([id],label,true);
 if(poi.millLink)add([poi.millLink],poi.id==='og6_easter-egg-044'?'Show the table|Показать стол|查看桌子|Ver la mesa':'Show the pillar|Показать опору|查看砖柱|Ver el pilar',true);
}
const categoryRows=new Map();
let spatial,activeKey,activeTotal,cardPoints=[];
function countActive(){
 const key=JSON.stringify([[...enabledCats],[...activeSubFilters],vmShowReferences]);
 if(key!==activeKey){
   activeKey=key;activeTotal=0;
   for(const p of poiItems){
     if(filterAllows(p))activeTotal++;
   }
 }
 return activeTotal;
}
const isTracked=p=>isProgressPoint(p,catById);
// A note on a current pin must not bring its former IDs back as extra pins.
// Only keep a legacy row separate if the user has data on that row itself.
// Resolve against this snapshot (including downloaded databases), never a
// baked list of IDs. Retry the joins only for profiles with legacy edits.
function profileCatalog(db,layer,weapons,revision,personal){
 const draft=personal.size?structuredClone(db):db;
 const result=merge(draft,layer,weapons);
 applyRevision(draft,result,revision);
 if(!personal.size)return result;
 const legacy=new Set([...personal].filter(id=>result.aliases.has(id)||Object.hasOwn(revision.withdrawn||{},id)));
 if(!legacy.size){
   Object.assign(db,draft);
   return result;
 }
 // The original merge also handles pairs of separately edited safe codes.
 const kept=merge(db,layer,weapons,personal);
 applyRevision(db,kept,revision,legacy);
 return kept;
}
function profileFinds(found,aliases,tracked){
 // Older builds saved compatibility copies under every alias. A manually
 // unchecked primary may have just its old copy left after a split.
 const resolved=resolveFound(found,aliases);
 for(const id of tracked?.excluded||[]){
   if(!found.has(id)&&!aliases.has(id))resolved.delete(id);
 }
 return resolved;
}
async function integrate(db){
 const personal=new Set([...Object.keys(userNotes),...corrections.keys(),...Object.keys(disk.entrances||{}),...Object.keys(disk.placeChecks||{})]);
 for(const key of initialPhotos)personal.add(key);
 const result=profileCatalog(db,bundle.layer,tables.weapons,revision,personal);
 installMarkers(db,personal,result.aliases);
 reviewMapPositions(db.items,tables.known);
 Object.assign(db,groupMarkers(db.categories,db.items));
 addFilterGroups(db.categories,db.items);
 const saved={cats:groupLayers(currentLayers([...enabledCats]),db.categories),
   sub:Array.isArray(disk.betaV1?.subFilters)?disk.betaV1.subFilters.slice():[]};
 migrateAtms(saved);
 const categories=new Map(db.categories.map(c=>[c.id,c]));
 enabledCats.clear();
 for(const id of saved.cats)if(categories.has(id))enabledCats.add(id);
 activeSubFilters.clear();
 for(const [id,value] of restoreChoices(saved.sub,categories))activeSubFilters.set(id,value);
 for(const view of disk.views||[]){
   currentView(view);
   migrateAtms(view);
   if(Array.isArray(view.cats))view.cats=groupLayers(view.cats,db.categories);
 }
 cardPoints=db.items.filter(p=>p.c==='og6_card');
 for(const p of db.items){
   const log=lookoutDetails(p.id);
   if(log){
     p.lookout=log;
     p.d=descriptionFor(p);
   }
   if(p.shirley){
     const details=shirleyDetails(p.shirley);
     p.n=details.names[0];p.d=details.notes[0];
     // The old hint repeats the deadline and the source describes the
     // store as the quest giver's house. Player notes remain separate.
     delete p.h;
   }
   if(p.forestEstimate){
     p.n=forestTitle(p).split('|')[1];
     p.d=descriptionFor(p);
   }
   if(isCardReport(p)){
     // The old description can name an edition seen only once. Keep the
     // photo, location and personal notes, with a neutral translated caption.
     p.d=p.h='';
   }else if(p.miss && p.alt && revision.links[p.alt.id]===p.id && p.alt.d?.length>25){
     // Keep the original marker's collection hint alongside the new description.
     p.d=p.alt.d;
   }
   const copy=reviewedText(p.id);
   if(copy){
     p.reviewed=copy;
     if(copy.hidePhoto)delete p.img;
     if(copy.notes)p.d=copy.notes[languageIndex[window.LEONIDA_I18N.lang]];
     if(copy.hints)p.h=copy.hints[languageIndex[window.LEONIDA_I18N.lang]];
   }
 }
 aliasMap=result.aliases;
 Object.assign(tables,readingTables(bundle.tracker,aliasMap));
 // These kit IDs confirm ownership only, not identity across catalogues.
 Object.assign(tables.weapons,tables.inventory);
 tables.actions=makeActionIndex(db.items,revision.scoopObjects);
 availableIds=new Set([...db.items.map(i=>i.id),...aliasMap.keys()]);
 review.merged=result.merged.length;
 review.pending=result.ambiguous.length;
 foundSet=profileFinds(foundSet,aliasMap,disk.trackedV2);
 vmTrackedFlagsChanged=reconcileTrackedFlags(disk,foundSet,tables.lookup,availableIds,aliasMap);
}
let vmTrackedFlagsChanged=false;
let progressSync=null;
// The beta story catalogue has operation owners missing from the shared map
// table. Only bind a named operation to its own live, verified clear flag.
// Keep the source tables and import semantics unchanged.
function vmGangSync(disk,found,canonical,tables,available,collect,items,operations){
 const points=new Map(items.filter(p=>p.c==='guaridas'&&Number.isFinite(p.x)&&Number.isFinite(p.y))
   .map(p=>[p.id,p]));
 const stat={...tables.stat},extra=new Map();
 const bound=new Set(Object.values(stat).map(canonical));
 for(const [owner,,,pin] of operations){
   const n=parseInt(owner,16),id=canonical(pin);
   if(!/^[0-9a-f]{8}$/.test(owner)||Object.hasOwn(stat,n)||bound.has(id)||
      !points.has(id)||!available.has(id))continue;
   stat[n]=id;bound.add(id);extra.set(owner,id);
 }
 function checkedCollect(packet,_,ids){
   const result=collect(packet,tables,ids);
   if(packet.playing&&!packet.baseline&&Array.isArray(packet.done)&&Array.isArray(packet.checked)){
     for(const hash of packet.done){
       if(extra.has(hash)&&packet.checked.includes(hash))result.add(extra.get(hash));
     }
   }
   return result;
 }
 return makeProgressSync(disk,found,canonical,{...tables,stat},available,checkedCollect);
}
async function watchCollections(){
 if(vmTrackedFlagsChanged)writeProgress();
 const status=vx(fdDrawer.querySelector('.fd-prog-tools'),'span','','fd-sync');
 progressSync=vmGangSync(disk,foundSet,canonical,tables,availableIds,collect,poiItems,vmStoryOperations);
 let refreshStatus=()=>{};
 window.LEONIDA_I18N.onChange(()=>refreshStatus());
 await listen('leonida-collections',async ({payload:s})=>{
   vmTrackSession(s);
   const result=progressSync.apply(s);
   if(s.gameRunning&&result.observations?.length)vmMeasureObjects(result.observations,'live',s.gameSession);
   if(s.playing&&!s.baseline&&!vmPause&&!vmHold&&!vmSwitching){
     const added=s.valuables&&vmStoryLive(s.valuables);
     if((result.changed||added)&&vmDlg.open&&vmPage==='story')
       vmDlg.querySelector('main')?.vmStoryRefresh?.();
   }
   if(s.playing&&!s.baseline&&!vmPause&&!vmHold&&!vmSwitching&&s.goals&&disk.liveGoals!==false&&raiseGoals(disk.goals??={},s.goals,vmTargets,vmOptionalTasks())){
     result.metadata=true;
     if(vmDlg.open&&vmPage==='goals')vmUpdateCounters();
   }
   const renderStatus=()=>status.textContent=s.denied?T('Sin acceso al juego','Game access denied'):!s.playing?T('Esperando partida','Waiting for game'):
     '● '+T('Sincronización','Sync')+' · '+result.matched+(s.done===null?' · '+tripText('No progress data','Нет данных о прогрессе','暂无进度数据','Sin datos de progreso'):'');
   refreshStatus=renderStatus;renderStatus();
   if(!s.playing||s.baseline||result.removed.size)tripUi?.invalidateGPS();
   if(result.changed){
     hideNewFinds(result.added);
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
