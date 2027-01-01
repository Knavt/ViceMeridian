// Albums group map observations by collectible edition or vehicle preset.
// Vehicle names, set membership and preset identifiers are facts referenced in
// beta-album.json. No vehicle is unlocked by a model, a location or a nearby SCOOP.
// The ordered tuples are [preset ID, name, set, map IDs]. A reviewed point may
// have several old IDs. Resolve them with the active catalogue on every opening.
const vmAlbumData=__VM_ALBUM_DATA__;
const vmAlbumFacts=__VM_BETA_FACTS__;
const vmAlbumIds=new Set(vmAlbumData.variants.map(([key])=>key));
function vmAlbumId(value){
 let key;
 if(typeof value==='string'&&/^(?:0x)?[a-f0-9]{8}$/i.test(value))key=value.slice(-8).toLowerCase();
 else if(Number.isInteger(value)&&value>=-2147483648&&value<=4294967295)key=(value>>>0).toString(16).padStart(8,'0');
 else return null;
 key=vmAlbumData.aliases[key]||key;
 return vmAlbumIds.has(key)?key:null;
}
function vmAlbumKnown(values){
 const out=new Set();
 if(Array.isArray(values)||values instanceof Set)for(const x of values){
   const key=vmAlbumId(x);if(key)out.add(key);
 }
 return out;
}
function vmAlbumVehicles(){
 const saved=vmBetaRead('album',{})||{};
 return {owned:vmAlbumKnown(saved.vehicles),excluded:vmAlbumKnown(saved.excludedVehicles)};
}
function vmAlbumPendingVehicles(hashes){
 const {owned,excluded}=vmAlbumVehicles();
 return [...vmAlbumKnown(hashes)].filter(k=>!owned.has(k)&&!excluded.has(k));
}
function vmAlbumSaveVehicles({owned,excluded}){
 vmBetaSave('album',{...vmBetaRead('album',{}),vehicles:[...owned].sort(),excludedVehicles:[...excluded].sort()});
 vmDlg.querySelector('main.vma')?.vmAlbumRefresh?.();
}
function vmAlbumApplyVehicles(hashes){
 const newIds=vmAlbumPendingVehicles(hashes);
 if(!newIds.length)return 0;
 const data=vmAlbumVehicles();
 for(const id of newIds)data.owned.add(id);
 vmAlbumSaveVehicles(data);
 return newIds.length;
}
function vmAlbumToggleVehicle(id){
 const key=vmAlbumId(id);if(!key)return;
 const data=vmAlbumVehicles();
 if(data.owned.delete(key))data.excluded.add(key);
 else{data.owned.add(key);data.excluded.delete(key)}
 vmAlbumSaveVehicles(data);
}
// Only imported mission flags (1) establish the objective. A manual story tick
// (2), an acquired card or a hunting site cannot unlock an unrelated entry.
const vmAlbumMissions={
 just_like_paradise:'03da4607',trust:'9b42c930',break_the_bank:'e9816d77',
 family_matters:'766ee092',dwnfall:'125aa80e',hi_jacked:'37108ffc',snow_storm:'050f6e37'
};
// The counters under 100% can be edited. Use them for progress bars only.
const vmAlbumGoals={
 cunning_stunts:[29,250],the_shootist:[23,42],earn_cash_not_kudos:[21,20],
 dont_touch_my_deck:[13,3],you_wainker:[14,100],one_last_thing:[30,50],
 whip_it_good:[32,100],dime_on_the_dollar:[9,250000]
};
function vmAlbumProgress(id,goals){
 const rule=vmAlbumGoals[id];
 if(!rule)return null;
 const [index,need]=rule,value=goals?.[index];
 return Number.isInteger(value)&&value>=0?[Math.min(value,need),need]:null;
}
function vmAlbumTrophyProof(id,story){
 const mission=vmAlbumMissions[id];
 return mission?story?.flags?.['m'+mission]===1:id==='you_gotta_know'&&story?.percent===100;
}
function vmAlbumRecords(saved,story){
 const state=new Map();
 for(const book of ['animals','trophies']){
   for(const {id} of vmAlbumFacts[book]){
     const manual=saved?.[book]?.[id];
     const passed=book==='trophies'&&vmAlbumTrophyProof(id,story);
     state.set(book+'/'+id,manual===true?'manual':manual===false?'':passed?'save':'');
   }
 }
 return state;
}
function vmAlbumMark(book,id,value){
 if(!['animals','trophies'].includes(book)||!vmAlbumFacts[book].some(r=>r.id===id))return;
 const data=vmBetaRead('album',{})||{},flags={...data[book]};
 if(value===null)delete flags[id];else flags[id]=Boolean(value);
 vmBetaSave('album',{...data,[book]:flags});
}
function vmAlbumLocal(value,lang){
 const words=String(value??'').split('|');
 return words[lang]||words[0];
}
function vmAlbumIndex(items,lookup,weapons,resolve){
 const locations=new Map(items.map(p=>[p.id,p]));
 const flags=new Set(Object.values(lookup).map(resolve));
 const inventory=new Set(Object.keys(weapons).map(resolve));
 const books={vehicles:[],cards:[],weapons:[],items:[],places:[]},editions=new Map();
 for(const [id,name,group,refs] of vmAlbumData.variants){
   const points=[...new Set(refs.map(resolve))].map(k=>locations.get(k)).filter(p=>p?.c==='veh_raros');
   const at=vmAlbumData.positions[id];
   if(!points.length&&at)points.push({x:at[0],y:at[1],r:at[2],name,approx:true});
   books.vehicles.push({id,name,group,points,vehicle:true,facts:vmAlbumFacts.vehicles[id]});
 }
 const sites=new Set(['og6_scoop','og6_package','og6_hoop','og6_playlist','og6_pickup','og6_bottle','og6_loot']);
 for(const p of items){
   const row={id:p.id,points:[p],group:p.c};
   if(p.c==='og6_card'&&p.cardKey){
     let edition=editions.get(p.cardKey);
     if(!edition){
       edition={id:p.cardKey,group:p.sf,points:[]};
       books.cards.push(edition);editions.set(p.cardKey,edition);
     }
     if(flags.has(p.id))edition.points.unshift(p);else edition.points.push(p);
   }else if(inventory.has(p.id)||p.c==='armas_unicas'||p.extraCat==='armas_unicas'){
     row.group=inventory.has(p.id)?'kit':'manual';
     row.facts=vmAlbumFacts.weapons[p.id]||vmAlbumFacts.weapons[p.alt?.id];
     books.weapons.push(row);
   }else if(flags.has(p.id)||p.id==='og6_meteorite-327'){
     // The second fragment by Burg is collectible even though the save
     // duplicates its counter. Keep the player's manual tick in the album.
     books.items.push(row);
   }else if(p.c==='og6_card'||sites.has(p.c)){
     // Unconfirmed card locations are separate from the 480 named editions.
     if(p.c==='og6_card')row.group='reports';
     if(p.c==='og6_loot')row.group=p.sf==='yellow'?'yellow':'otherLoot';
     books.places.push(row);
   }
 }
 for(const book of ['animals','trophies']){
   books[book]=vmAlbumFacts[book].map(facts=>{
     const points=book==='animals'?[...new Set((facts.pins||[]).map(resolve))].map(k=>locations.get(k)).filter(Boolean):[];
     return {id:facts.id,record:book,group:facts.grade,points,facts};
   });
 }
 return books;
}
function vmAlbumComplete(entry,vehicles,markers,records){
 if(entry.record)return Boolean(records?.get(entry.record+'/'+entry.id));
 return entry.vehicle?vehicles.has(entry.id):entry.points.some(p=>markers.has(p.id));
}
function vmAlbumSearch(text){
 return text.toLowerCase().replaceAll('ё','е').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\d]/gu,'');
}
function vmAlbum(main){
 const words={
   vehicles:'Standouts|Транспорт|稀有载具|Vehículos',
   cards:'Cards|Карточки|卡牌|Cartas',
   weapons:'Weapons|Оружие|武器|Armas',
   items:'Collections|Коллекции|收藏品|Colecciones',
   places:'Locations|Места|地点|Lugares',
   animals:'Animals|Животные|动物|Animales',
   mapped:'With locations|С метками|已标注|Con ubicaciones',
   possible:'Possible locations|Возможные места|可能地点|Posibles ubicaciones',
   trophies:'Trophies|Трофеи|奖杯|Trofeos',
   named:'Wildlife|Дикие животные|野生动物|Fauna',
   rare:'Rare|Редкие|稀有|Raros',
   unique:'Unique|Уникальные|独特|Únicos',
   platinum:'Platinum|Платина|白金|Platino',gold:'Gold|Золото|金|Oro',
   silver:'Silver|Серебро|银|Plata',bronze:'Bronze|Бронза|铜|Bronce',
   reveal:'Show secrets|Раскрыть секретные|显示隐藏奖杯|Mostrar secretos',
   hide:'Hide secrets|Скрыть секретные|隐藏奖杯|Ocultar secretos',
   hidden:'Hidden trophy|Секретный трофей|隐藏奖杯|Trofeo oculto',
   saveMark:'From save|Из сохранения|来自存档|De la partida',
   study:'Mark as studied|Отметить изученным|标为已研究|Marcar como estudiado',
   earned:'Earned|Получено|已获得|Conseguido',
   studied:'Studied|Изучено|已研究|Estudiado',
   earn:'Mark as earned|Отметить полученным|标为已获得|Marcar como conseguido',
   specs:'Specs|Характеристики|参数|Características',
   speed:'Speed|Скорость|速度|Velocidad',accel:'Acceleration|Разгон|加速|Aceleración',
   road:'On-road|На асфальте|公路|Asfalto',trail:'Off-road|На грунте|越野|Tierra',
   strength:'Strength|Прочность|强度|Resistencia',
   damage:'Damage|Урон|伤害|Daño',accuracy:'Accuracy|Точность|精准度|Precisión',
   handling:'Handling|Управляемость|操控性|Manejo',range:'Range|Дальность|射程|Alcance',
   seats:'Seats|Мест|座位|Plazas',habitat:'Habitat|Среда обитания|栖息地|Hábitat',
   value:'Pristine value|Цена в идеальном состоянии|完美品相价值|Valor en perfecto estado',
   kit:'Inventory|Инвентарь|库存|Inventario',
   manual:'Manual|Вручную|手动|Manual',
   reports:'Possible card locations|Возможные находки карточек|可能有卡牌|Posibles cartas',
   yellow:'Yellow crates|Жёлтые ящики|黄色箱子|Cajas amarillas',
   otherLoot:'Other crates|Прочие ящики|其他箱子|Otras cajas',
   og6_request:'Vehicle parts|Детали машин|汽车零件|Piezas de vehículos',
   map:'Map|Карта|地图|Mapa',
   missing:'Missing|Осталось|未收集|Pendientes',
   owned:'Collected|Собрано|已收集|Conseguido',
   add:'Mark as collected|Отметить найденным|标记为已收集|Marcar como conseguido',
   remove:'Unmark|Снять отметку|取消标记|Quitar marca',
   groups:'All sets|Все наборы|全部套装|Todos los conjuntos',
   search:'Search this section|Поиск по разделу|在此分类搜索|Buscar en esta sección',
   detail:'View details|Подробнее|查看详情|Ver detalles',
   locations:'Locations|Места|位置|Lugares',
   empty:'No results|Ничего не найдено|没有结果|Sin resultados',
   approx:'Approximate location|Место указано примерно|大致位置|Ubicación aproximada',
   previous:'Previous|Назад|上一页|Anterior',next:'Next|Дальше|下一页|Siguiente'
 };
 const icons={
   vehicles:'M3 14v-3l2-1 2-5h10l2 5 2 1v6H3z M5 10h14 M6 13h2m8 0h2M6 17v2m12-2v2',
   cards:'M8 8h12v13H8z M5 17l-3-12 12-3 1 3 M11 12h6m-6 4h4',
   weapons:'M3 6h18v5h-7l-2 4H9l-1 4H4l2-8H3z M10 11l-1 4M6 8h5',
   items:'M2 9l5-6h10l5 6-10 12z M2 9h20M7 3l5 18 5-18',
   places:'M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12z M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
   animals:'M8 14Q12 7 16 14C23 21 16 22 12 20C8 22 1 21 8 14Z M7 6a2 3 0 1 0 4 0a2 3 0 1 0-4 0M13 6a2 3 0 1 0 4 0a2 3 0 1 0-4 0M2 11a1.8 2.4 0 1 0 3.6 0a1.8 2.4 0 1 0-3.6 0M18.4 11a1.8 2.4 0 1 0 3.6 0a1.8 2.4 0 1 0-3.6 0',
   trophies:'M6 3h12v5c0 4-3 7-6 7s-6-3-6-7zM6 5H2v2q0 4 5 4M18 5h4v2q0 4-5 4M12 15v5m-5 1h10',
   map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16m6-14v16',
   gps:'M3 11L21 3l-8 18-2-8z',yes:'M4 12l5 5L20 6',no:'M12 5v14M5 12h14',
   search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6'
 };
 const icon=(parent,key)=>{
   const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
   s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');path.setAttribute('d',icons[key]);
   s.append(path);parent.prepend(s);
 };
 const tr=key=>vt(words[key]||vmNames[key]);
 const local=value=>vmAlbumLocal(value,languageIndex[vmI.lang]);
 const btn=(host,label,fn,cls='',symbol)=>{
   const b=vb(host,label,fn,cls);if(symbol)icon(b,symbol);return b;
 };
 const books=vmAlbumIndex(poiItems,tables.lookup,tables.weapons,canonical);
 const cards=new Map((catById.get('og6_card')?.subfilters||[]).map(f=>[f.id,f.names?.[languageIndex[vmI.lang]]||f.id]));
 const category=id=>words[id]?tr(id):catById.has(id)?vmI.catName(catById.get(id)):id;
 const title=p=>p.id?placeTitle(p):p.name;
 const tabs=new Map(),counters=new Map(),groups=new Map(),pageSize=24;
 let current='vehicles',page=0,filter='all',entries=[],focus=null,scroll=0,owned,stamp,records,showHidden=false,mappedOnly=false;
 let selected=null;
 main.classList.add('vma');
 const bar=vx(main,'div','','vma-tabs');
 for(const [id,rows] of Object.entries(books)){
   const tab=btn(bar,'',()=>switchTab(id),'',id);
   vx(tab,'span',tr(id));tabs.set(id,tab);
   counters.set(id,vx(tab,'b'));
   const lookup=new Map();
   for(const row of rows){
     row.label=id==='cards'?cards.get(row.group)||row.group:id==='vehicles'?row.group:category(row.group);
     const info=row.facts;
     row.name??=row.record?local(info.name):title(row.points[0]);
     row.search=vmAlbumSearch([row.name,row.label,row.id,...(info?.aliases||[]),info?.name,info?.brand,info?.year,info?.type,info?.drive,
       info?.environment,info?.kind,info?.hint,...(info?.kits||[]).map(k=>[k.name,k.brand,k.hint].join(' ')),...row.points.flatMap(p=>
       row.group==='reports'?[p.r]:[p.n,p.r,...(catalogEntry(p)?.slice(0,4)||[])])].join(' '));
     if(!lookup.has(row.group))lookup.set(row.group,[]);
     lookup.get(row.group).push(row);
   }
   groups.set(id,lookup);
 }
 const controls=vx(main,'div','','vma-controls');
 const box=vx(controls,'label','','vma-query');icon(box,'search');
 const query=vx(box,'input');query.type='search';query.placeholder=tr('search');query.ariaLabel=query.placeholder;
 const group=vx(controls,'select');group.ariaLabel=tr('groups');
 const flags=vx(controls,'div','','vma-flags');
 for(const key of ['all','missing','owned'])btn(flags,tr(key),()=>{filter=key;change()}).dataset.filter=key;
 const groupsBar=vx(main,'div','','vma-sets');
 const panel=vx(main,'div','','vma-body');
 const footer=vx(main,'div','','vma-foot');
 const result=vx(footer,'small');result.setAttribute('aria-live','polite');
 const spoilers=btn(footer,'',()=>{showHidden=!showHidden;change()},'vma-spoilers');
 const mapped=btn(footer,tr('mapped'),()=>{mappedOnly=!mappedOnly;change()},'vma-spoilers','map');
 const pager=vx(footer,'div','','vma-pager');
 const prev=btn(pager,'‹',()=>move(-1)),pageText=vx(pager,'span'),next=btn(pager,'›',()=>move(1));
 prev.ariaLabel=tr('previous');next.ariaLabel=tr('next');
 query.oninput=()=>change(!query.value.trim());
 query.onkeydown=e=>{
   if(e.key==='Escape'&&query.value&&!e.isComposing){e.preventDefault();query.value='';query.oninput()}
 };
 group.onchange=()=>change();
 const has=row=>vmAlbumComplete(row,owned,foundSet,records);
 const masked=row=>row.record==='trophies'&&row.facts.hidden&&!showHidden&&!has(row);
 const label=row=>masked(row)?tr('hidden'):row.name;
 const earnedKey=row=>row?.record==='animals'?'studied':row?.record?'earned':'owned';
 const markKey=row=>row.record==='animals'?'study':row.record?'earn':'add';
 const count=rows=>rows.reduce((n,r)=>n+Number(has(r)),0)+' / '+rows.length;
 function measure(){
   owned=vmAlbumVehicles().owned;
   records=vmAlbumRecords(vmBetaRead('album',{}),vmStoryRead());
   stamp=new Set(foundSet);
   for(const [id,rows] of Object.entries(books)){
     const matched=rows.filter(has).length;
     counters.get(id).textContent=matched+' / '+rows.length;
     tabs.get(id).style.setProperty('--filled',(100*matched/Math.max(1,rows.length))+'%');
   }
   for(const opt of group.options){
     const rows=groups.get(current).get(opt.value);
     if(rows)opt.textContent=rows[0].label+' · '+count(rows);
   }
   for(const item of groupsBar.children){
     const rows=groups.get(current).get(item.dataset.group);
     if(rows)item.lastElementChild.textContent=count(rows);
   }
 }
 function switchTab(id){
   current=id;filter='all';mappedOnly=false;selected=null;query.value='';main.dataset.album=id;
   for(const [k,t] of tabs)t.setAttribute('aria-pressed',String(k===id));
   group.replaceChildren();
   group.add(new Option(id==='vehicles'||id==='cards'?tr('groups'):tr('all'),''));
   const buckets=[...groups.get(id)].sort((a,b)=>a[1][0].label.localeCompare(b[1][0].label,vmI.lang));
   for(const [key] of buckets)group.add(new Option('',key));
   flags.lastElementChild.textContent=tr(earnedKey(books[id][0]));
   groupsBar.replaceChildren();
   if(id==='items'||id==='cards'){
     for(const [key,rows] of buckets){
       const chip=btn(groupsBar,rows[0].label,()=>{group.value=group.value===key?'':key;change()});
       chip.dataset.group=key;vx(chip,'small');
     }
   }
   groupsBar.hidden=!groupsBar.childElementCount;
   measure();change();
 }
 function change(restore=false){
   page=scroll=0;focus=null;rebuild(restore);
 }
 function rebuild(restore=false){
   const q=query.value.trim().split(/\s+/).filter(Boolean).map(vmAlbumSearch);
   for(const b of flags.children)b.setAttribute('aria-pressed',String(filter===b.dataset.filter));
   for(const b of groupsBar.children)b.setAttribute('aria-pressed',String(b.dataset.group===group.value));
   entries=(groups.get(current).get(group.value)||books[current]).filter(row=>
     (!mappedOnly||row.points.length)&&(filter==='all'||(filter==='owned')===has(row))&&q.every(term=>
       (masked(row)?vmAlbumSearch(tr('hidden')+row.label):row.search).includes(term)));
   // A cleared search may put the selected record several pages away.
   const index=entries.indexOf(selected);
   if(index<0)selected=q.length?entries[0]||null:null;
   else if(restore||q.length)page=Math.floor(index/pageSize);
   page=Math.max(0,Math.min(page,Math.ceil(entries.length/pageSize)-1));
   display();
   if(restore&&selected){
     panel.querySelector('.vma-tile[aria-current]')?.scrollIntoView({block:'center'});
     scroll=panel.scrollTop;
   }
 }
 function move(delta){
   if(focus){focus=entries[entries.indexOf(focus)+delta];if(!focus)return;page=Math.floor(entries.indexOf(focus)/pageSize)}
   else page+=delta;
   if(query.value.trim()||selected)selected=focus||entries[page*pageSize];
   scroll=0;display();
 }
 function action(row){
   if(row.vehicle){vmAlbumToggleVehicle(row.id);return}
   if(row.record){vmAlbumMark(row.record,row.id,!has(row));refresh();return}
   const was=has(row);
   if(was){for(const p of row.points)foundSet.delete(p.id)}
   else foundSet.add(row.points[0].id);
   saveFound();updateProgressUI();markRenderDirty();
   if(selectedPoi&&row.points.includes(selectedPoi)){
     if(hideFound&&!was)hideInfoCard();else openPoiCard(selectedPoi);
   }
   refresh();
 }
 function location(row,p,host){
   const visit=btn(host,tr('map'),()=>{
     vmDlg.close();
     if(p.id){
       enabledCats.add(p.c);
       if(!inSubfilter(p,activeSubFilters.get(p.c)))revealCategory(p);
       saveCats();updateProgressUI();markRenderDirty();
     }
     tripUi.visit(p);
   },'vma-map','map');
   const gps=btn(host,'GPS',()=>{
     vmDlg.close();
     const xyz=p.c==='og6_scoop'&&revision.scoopObjects?.[p.id];
     const z=xyz&&Math.hypot(xyz[0]-p.x,xyz[1]-p.y)<=.1?xyz[2]:p.mapZ??p.z??10;
     return setGameWaypoint(p.x,p.y,p.gameZ??z,row.name);
   },'vma-gps','gps');
   visit.title=tr('map')+' · '+row.name;gps.title=markInGame()+' · '+row.name;
 }
 function image(row,host,point=row.points.find(p=>p.img||p.alt?.img)){
   const photo=point?.img?point:point?.alt?.img?point.alt:null;
   const blank=vx(host,'span','','vma-art');icon(blank,current);
   if(!photo)return;
   const img=vx(host,'img');img.alt='';img.loading='lazy';img.decoding='async';
   img.onerror=()=>img.remove();img.src=vmImage(photo);
 }
 function status(row,host){
   const on=has(row);
   const b=btn(host,'',()=>action(row),'vma-check',on?'yes':'no');
   b.title=tr(on?'remove':markKey(row));b.ariaLabel=b.title+' · '+label(row);
   b.setAttribute('aria-pressed',String(on));
 }
 function number(n){
   return n.toLocaleString(vmI.lang,{maximumFractionDigits:2});
 }
 function hint(host,s){
   if(s)vx(host,'p',s,'vma-hint');
 }
 function specs(host,f,vehicle){
   if(!f)return;
   if(f.kits?.length){
     for(const kit of f.kits){
       vx(host,'strong',local(kit.name),'vma-kit');
       specs(host,kit,false);
     }
     return;
   }
   const data=[local(f.brand),local(f.type),f.year,local(f.drive),f.seats?tr('seats')+' · '+f.seats:''].filter(Boolean);
   if(data.length){
     const meta=vx(host,'div','','vma-meta');
     for(const item of data)vx(meta,'span',item);
   }
   const fields=vehicle?['speed','accel','road','trail','strength']:['damage','accuracy','handling','range'];
   const scores=fields.map((key,i)=>[key,f.scores?.[i]])
     .filter(([,n])=>Number.isFinite(n)&&n>=0&&n<=10);
   if(scores.length){
     const stats=vx(host,'div','','vma-specs');stats.ariaLabel=tr('specs');
     for(const [k,v] of scores){
       vx(stats,'span',tr(k));
       const bar=vx(stats,'progress');bar.max=10;bar.value=v;bar.ariaLabel=tr(k);
       vx(stats,'b',number(v));
     }
   }
   hint(host,local(f.hint));
 }
 function recordDetail(host,row){
   const f=row.facts;
   if(row.record==='animals'){
     if(f.kind)vx(host,'p',local(f.kind));
     if(f.environment)vx(host,'p',tr('habitat')+' · '+local(f.environment));
     if(f.price)vx(host,'p',tr('value')+' · '+local(f.price));
   }else if(masked(row)){
     btn(host,tr('reveal'),()=>{showHidden=true;display()},'vma-spoilers');
   }else{
     hint(host,local(f.hint));
     const progress=vmAlbumProgress(row.id,disk.goals);
     if(progress){
       const [n,goal]=progress;
       const block=vx(host,'div','','vma-objective');
       vx(block,'span',vt(vmTabs.goals)+' · '+vt(vmTargets[vmAlbumGoals[row.id][0]][1]));
       vx(block,'b',number(n)+' / '+number(goal));
       const bar=vx(block,'progress');bar.max=goal;bar.value=n;bar.ariaLabel=label(row);
     }
     if(vmAlbumTrophyProof(row.id,vmStoryRead())&&records.get('trophies/'+row.id)!=='save'){
       btn(host,vt('Use save progress|Взять из сейва|使用存档进度|Usar partida'),()=>{
         vmAlbumMark('trophies',row.id,null);refresh();
       },'vma-spoilers');
     }
   }
 }
 function recordTile(row,open){
   const card=vx(panel,'article','','vma-tile vma-record');card.dataset.grade=row.group;
   const cover=btn(card,'',open,'vma-medal',row.record);cover.ariaLabel=tr('detail')+' · '+label(row);
   const text=vx(card,'div','','vma-info');
   const f=row.facts;
   vx(text,'small',[row.label,local(f.kind)].filter(Boolean).join(' · '));
   const heading=btn(text,label(row),open,'vma-name');heading.title=label(row);
   if(!masked(row)){
     const summary=[local(f.hint||f.environment),row.points.length?tr('locations')+' · '+row.points.length:''].filter(Boolean).join(' · ');
     if(summary){const caption=vx(text,'span',summary,'vma-caption');caption.title=summary}
   }
   status(row,vx(card,'div','','vma-actions'));
 }
 function tile(row){
   const open=()=>{scroll=panel.scrollTop;selected=focus=row;display()};
   if(row.record){recordTile(row,open);return}
   const card=vx(panel,'article','','vma-tile');
   card.classList.toggle('vma-collected',has(row));
   const cover=btn(card,'',open,'vma-cover');cover.ariaLabel=tr('detail')+' · '+row.name;
   image(row,cover);
   const p=row.points[0];
   if(p?.approx||row.points.length>1)vx(cover,'span',p?.approx?'≈':tr('locations')+' · '+row.points.length,'vma-badge');
   const text=vx(card,'div','','vma-info');
   vx(text,'small',[row.label,local(row.facts?.type||row.facts?.brand)].filter(Boolean).join(' · '));
   const heading=btn(text,row.name,open,'vma-name');heading.title=row.name;
   const actions=vx(card,'div','','vma-actions');
   status(row,actions);
   if(row.points.length>1)btn(actions,tr('locations')+' · '+row.points.length,open,'vma-sites','map');
   else if(p)location(row,p,actions);
 }
 function detail(row){
   const back=btn(panel,'‹  '+tr('back'),()=>{focus=null;display()},'vma-back');
   const wrap=vx(panel,'div','','vma-detail'),hero=vx(wrap,'div','','vma-picture');
   if(row.record){wrap.dataset.grade=row.group;wrap.classList.add('vma-entry')}
   image(row,hero);
   const body=vx(wrap,'div','','vma-data');
   vx(body,'small',row.label);vx(body,'h3',label(row));
   const mark=vx(body,'div','','vma-actions');
   status(row,mark);
   const source=records.get(row.record+'/'+row.id);
   const markText=tr(has(row)?earnedKey(row):markKey(row));
   vx(mark,'span',markText+(source?' · '+tr(source==='save'?'saveMark':'manual'):''));
   if(row.record)recordDetail(body,row);
   else{
     specs(body,row.facts,row.vehicle);
     if(!row.points.length)vx(body,'small',vt('No mapped location|Место пока неизвестно|位置未知|Ubicación desconocida'));
   }
   const points=[...row.points];
   if(row.record==='animals'&&points.length)vx(body,'strong',tr('possible')+' · '+points.length,'vma-kit');
   if(points.length>1){
     const fix=freshStart(true);
     if(fix.gps){
       const distance=p=>Math.hypot(p.x-fix.x,p.y-fix.y);
       points.sort((a,b)=>distance(a)-distance(b));
     }
   }
   for(const p of points){
     const item=vx(body,'div','','vma-place');
     const area=p.r?districtName(p.r):p.id?vmAreaLabel(vmArea(p)):'';
     const heading=[p.approx?tr('approx'):'',area,title(p)!==row.name?title(p):'',vmDistance(p)].filter(Boolean).join(' · ');
     if(heading)vx(item,'small',heading);
     if(row.points.length>1&&p.img){
       const photo=btn(item,'',()=>{hero.replaceChildren();image(row,hero,p)},'vma-thumb');
       photo.ariaLabel=title(p);image(row,photo,p);
     }
     if(p.id&&!row.record&&!row.facts?.hint&&!row.facts?.kits?.length&&
        (row.vehicle||current==='weapons'||current==='items')){
       const line=(p.h&&descriptionFor(p,'h')||p.d&&descriptionFor(p)||'').trim();
       if(line&&line!==row.name&&!/https?:|mapZ|Open GTA 6 Map|недоступная ссылка|поверхности карты/i.test(line))
         hint(item,line);
     }
     location(row,p,vx(item,'div','','vma-actions'));
     for(const id of p.requires||[]){
       const before=vmPoints.get(canonical(id));
       if(!before)continue;
       btn(item,vt('First|Сначала|先完成|Antes')+' · '+title(before),()=>{vmDlg.close();tripUi.visit(before)},'vma-before');
     }
   }
   back.focus({preventScroll:true});
 }
 function display(){
   panel.replaceChildren();
   const pos=focus?entries.indexOf(focus):page,limit=focus?entries.length:Math.ceil(entries.length/pageSize);
   prev.disabled=pos<=0;next.disabled=pos>=limit-1;pager.hidden=limit<2;
   pageText.textContent=(pos+1)+' / '+limit;
   result.textContent=tr(current)+' · '+entries.length;
   spoilers.hidden=current!=='trophies';
   mapped.hidden=current!=='animals';
   mapped.setAttribute('aria-pressed',String(mappedOnly));
   spoilers.textContent=tr(showHidden?'hide':'reveal');
   spoilers.setAttribute('aria-pressed',String(showHidden));
   panel.classList.toggle('vma-single',!!focus);
   panel.classList.toggle('vma-records',!focus&&(current==='animals'||current==='trophies'));
   if(focus)detail(focus);
   else if(!entries.length){
     const empty=vx(panel,'div','','vma-empty');vx(empty,'b',tr('empty'));
     btn(empty,vt('Reset filters|Сбросить фильтры|清除筛选|Restablecer filtros'),()=>switchTab(current));
   }else for(const row of entries.slice(page*pageSize,(page+1)*pageSize)){
     tile(row);
     const card=panel.lastElementChild;
     if(selected===row)card.setAttribute('aria-current','true');
     const selectTile=()=>{
       if(!query.value.trim()&&!selected)return;
       panel.querySelector('.vma-tile[aria-current]')?.removeAttribute('aria-current');
       selected=row;
       card.setAttribute('aria-current','true');
     };
     card.addEventListener('focusin',selectTile);
     card.addEventListener('pointerdown',selectTile);
   }
   panel.scrollTop=focus?0:scroll;
 }
 function refresh(){
   if(!main.isConnected||!vmDlg.open)return;
   if(!focus)scroll=panel.scrollTop;
   measure();
   if(focus&&filter!=='all'&&has(focus)!==(filter==='owned'))focus=null;
   rebuild();
 }
 main.vmAlbumRefresh=refresh;
 switchTab(current);
 // A live pickup can arrive while the album is open. Redraw only on an actual change.
 const timer=setInterval(()=>{
   if(!main.isConnected||!vmDlg.open){clearInterval(timer);return}
   if(!document.hidden&&(stamp.size!==foundSet.size||[...foundSet].some(k=>!stamp.has(k))))refresh();
 },1500);
}
