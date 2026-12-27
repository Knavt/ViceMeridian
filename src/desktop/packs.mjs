// Public data only. Coordinates are map positions, never measured game heights.
export const base='vm-2.0.0-1',limit=524288;
export const empty={base,version:0,moves:[],add:[]};
function requireOk(ok){if(!ok)throw Error('Invalid marker pack')}
function shape(row,fields){
 requireOk(row&&Object.getPrototypeOf(row)===Object.prototype&&Object.keys(row).sort().join(',')===fields);
}
export function validatePack(pack,index){
 shape(pack,'add,base,moves,version');
 requireOk(pack.base===base&&Number.isSafeInteger(pack.version)&&pack.version>=0);
 requireOk(Array.isArray(pack.moves)&&Array.isArray(pack.add)&&pack.moves.length<=2500&&pack.add.length<=500);
 requireOk(Boolean(pack.version)===Boolean(pack.moves.length+pack.add.length));
 const seen=new Set();
 function point(p){
   requireOk(typeof p.id==='string'&&/^[a-zA-Z0-9_-]{1,105}$/.test(p.id)&&!seen.has(p.id));
   requireOk([p.x,p.y,p.z].every(Number.isFinite)&&p.x>=-11000&&p.x<=4900&&p.y>=-8500&&p.y<=9600&&p.z>=-60&&p.z<=450);
   seen.add(p.id);
 }
 for(const p of pack.moves){
   shape(p,'id,x,y,z');point(p);
   const prev=index.get(p.id);
   requireOk(prev&&Math.hypot(p.x-prev.x,p.y-prev.y)<=100);
 }
 for(const p of pack.add){
   shape(p,'c,id,n,x,y,z');point(p);
   requireOk(!index.has(p.id)&&/^og6_[a-z0-9-]+-\d+$/.test(p.id));
   requireOk(['og6_special','og6_easteregg','og6_event','og6_building','og6_scoop','og6_card','og6_pickup','og6_safe'].includes(p.c));
   requireOk(typeof p.n==='string'&&p.n.trim()&&p.n.length<=120&&/^[\p{L}\p{M}\p{N} ()'’.,:!+_#\/-]+$/u.test(p.n));
 }
 requireOk(new TextEncoder().encode(JSON.stringify(pack)).length<=limit);
 return pack;
}
export function loadPacks(text,embedded,index){
 let fallback;
 try{fallback={active:validatePack(embedded,index),previous:empty}}
 catch{return {active:empty,previous:empty,recovered:true}}
 if(!text)return fallback;
 try{
   const {active,previous}=JSON.parse(text);
   validatePack(active,index);validatePack(previous,index);
   if(active.version>previous.version)previewPack(active,previous,index);
   else previewPack(previous,active,index);
   return {active,previous};
 }catch{return {...fallback,recovered:true}}
}
export function previewPack(pack,active,index){
 validatePack(pack,index);
 requireOk(pack.version>active.version);
 const incoming=new Map(pack.add.map(p=>[p.id,p]));
 // Existing added rows keep their IDs and meaning across releases.
 for(const p of active.add){
   const q=incoming.get(p.id);
   requireOk(q&&q.c===p.c&&q.n===p.n&&Math.hypot(q.x-p.x,q.y-p.y)<=100);
 }
 const before=new Map([...active.moves,...active.add].map(p=>[p.id,p]));
 const current=new Set(pack.moves.map(p=>p.id));
 const changes=[];
 for(const p of [...pack.moves,...pack.add]){
   const old=before.get(p.id)||index.get(p.id);
   if(!old||p.x!==old.x||p.y!==old.y||p.z!==old.z)changes.push({p,old});
 }
 for(const p of active.moves)if(!current.has(p.id))changes.push({p:index.get(p.id),old:p});
 return changes;
}
// Keep source IDs intact until matching, aliases and signed-off pack additions
// are resolved. Only the user-facing catalog uses the combined categories.
const combined=new Map([
 ['og6_easteregg','secretos'],['og6_unique','armas_unicas'],
 ['og6_special','veh_raros'],['og6_spawn','veh_raros'],['og6_safe','cajas_fuertes'],
 ['og6_gang','guaridas'],['og6_fishing','pesca_caza'],['og6_hunting','pesca_caza'],
 ['og6_underwater','submarino'],['og6_arcade','arcades'],['og6_bank','bancos'],
 ['og6_payday','bancos'],['og6_safehouse','propiedades'],['og6_building','lugares'],
 ['og6_food','bares_comida'],['og6_store','comercios']
]);
const shops=new Map([
 ['haircut','barberias'],['tattoo','tatuajes'],['clothing','ropa'],['footwear','ropa'],
 ['vehicle-mod-shop','talleres'],['car-wash','talleres'],['ammu-nation','armerias'],
 ['atm','atms'],['gas-station','combustible'],['ev-charger','combustible'],
 ['electronics','comercios'],['phone-store','comercios'],['vehicle-rental','og6_transport']
]);
const renamed=new Map([
 ['vuelo',['og6_bridge','og6_knife']],['saltos',['og6_stunt']],
 ['og6_shop',[...new Set(shops.values())]],['og6_food',['bares_comida','clubes']],
 ['og6_store',['comercios','bares_comida']],['og6_building',['lugares','propiedades']]
]);
export function currentLayers(ids){
 return [...new Set(ids.flatMap(id=>renamed.get(id)??[combined.get(id)??id]))];
}
export function currentView(view){
 if(!Array.isArray(view.cats))return;
 // In an older preset the chest choice belonged to the safes row.
 if(view.sub?.some(([c,s])=>c==='cajas_fuertes'&&s==='cofres')){
   view.cats=view.cats.map(c=>c==='cajas_fuertes'?'og6_loot':c);
   view.sub=view.sub.filter(([c])=>c!=='cajas_fuertes');
 }
 view.cats=currentLayers(view.cats);
}
// Keep each source-specific activity under its own subject. The original
// catalog is still used to interpret tracker IDs and downloaded packs.
function subject(p){
 const type=p.id.startsWith('og6_')?p.id.slice(4).replace(/-\d+$/,''):'';
 if(type==='wyman-car')return 'og6_request';
 if(p.id==='v_0xcb69e1a3_-3171_-5206'||p.id==='v_0x03cdad54_-4820_4349')return 'misiones';
 if(p.id==='v_0xd28cd5fa_-1193_226'){
   p.sf='empeno';p.sub='Casa de Empeños';p.ic='blip_store_pawn.png';
   if(p.alt?.d)p.d=p.alt.d;
   return 'empeno';
 }
 if(p.c==='og6_shop')return shops.get(type)??'comercios';
 if(p.c==='og6_store'&&type==='liquor-store')return 'bares_comida';
 if(p.c==='og6_leisure'&&type==='gym')return 'gimnasios';
 if(p.c==='og6_fence'){
   if(type==='pay-n-spray')return 'talleres';
   if(/^Ломбард /.test(p.n))return 'empeno';
 }
 if(type==='nightclub'||p.id==='v_0x9e7aec30_1470_1339')return 'clubes';
 if(p.c==='og6_building'&&type==='safehouse')return 'propiedades';
 if(type==='shipwreck')return 'submarino';
 if(p.c==='clubes'){
   if(p.id==='v_0xb7c4c9dc_2015_1596')return 'og6_leisure';
   if(!['v_0xf3cca870_-700_1193','v_0xa8a68d7b_-668_472','v_0x142b7313_-787_490','v_0x9864a5fc_1939_1156'].includes(p.id))return 'guaridas';
 }
 return combined.get(p.c)??p.c;
}
function combineLayers(db,cats){
 const safes=cats.get('cajas_fuertes');
 safes.subfilters=safes.subfilters.filter(s=>s.id!=='cofres');
 function add(cat,id,...names){
   (cats.get(cat).subfilters??=[]).push({id,names,count:0});
 }
 add('og6_loot','yellow','Yellow boxes','Жёлтые ящики','黄色箱子','Cajas amarillas');
 add('og6_loot','cofres','Other boxes','Другие ящики','其他箱子','Otras cajas');
 const impacts=cats.get('pistas').subfilters.find(s=>s.id==='meteoritos');
 impacts.names=['Impact sites','Места падения','坠落地点','Lugares de impacto'];
 cats.get('veh_raros').group='og6g1';
 add('veh_raros','standout','Special vehicles','Особый транспорт','特殊载具','Vehículos especiales');
 add('veh_raros','vehicle_spawn','Spawn locations','Места появления','刷新位置','Puntos de aparición');
 add('armas_unicas','other_weapon','Other weapons','Другие места','其他位置','Otros lugares');
 add('submarino','finds','Other finds','Другие находки','其他发现','Otros hallazgos');
 add('arcades','machines','Arcade machines','Автоматы','街机','Máquinas');
 add('arcades','pool','Pool','Бильярд','台球','Billar');
 add('arcades','mini_golf','Mini golf','Мини-гольф','迷你高尔夫','Minigolf');
 add('bancos','bank','Banks','Банки','银行','Bancos');
 add('bancos','loan','Payday loans','Микрозаймы','小额贷款','Préstamos');
 add('comercios','robbery','Robbable','Для ограбления','可抢劫','Para robar');
 add('comercios','other_store','Other shops','Другие магазины','其他商店','Otras tiendas');
 for(const c of db.categories){
   c.count=0;
   for(const s of c.subfilters||[])s.count=0;
 }
 const tracked=p=>!!(cats.get(p.c)?.trackable||cats.get(p.extraCat)?.trackable);
 for(const p of db.items){
   const wasTracked=tracked(p),source=p.c,extra=p.extraCat;
   const box=source==='cajas_fuertes'&&p.sf==='cofres'&&!p.code&&!p.doorCode;
   p.c=box?'og6_loot':subject(p);
   if(extra){
     // The former broad service overlays were duplicate memberships.
     if(['og6_shop','og6_food','og6_store','og6_fence','og6_leisure'].includes(extra))delete p.extraCat;
     else p.extraCat=combined.get(extra)??extra;
     if(p.extraCat===p.c||p.extraCat==='og6_other'&&p.alt?.id.startsWith('og6_shipwreck-'))delete p.extraCat;
   }
   if(p.c==='og6_card'&&!p.sf)p.sf='unassigned';
   if(p.c==='veh_raros'&&source!=='veh_raros')p.sf=p.id.startsWith('og6_vehicle-spawn-')?'vehicle_spawn':'standout';
   if(p.c==='armas_unicas'&&!p.sf)p.sf='other_weapon';
   if(p.c==='og6_loot')p.sf=source==='og6_loot'||extra==='og6_loot'||p.yellowBox?'yellow':'cofres';
   if(p.c==='submarino'&&!p.sf)p.sf=p.id.startsWith('og6_shipwreck-')?'naufragios':'finds';
   if(source==='og6_fishing')p.sf='pesca';
   if(source==='og6_hunting')p.sf=/^og6_hunting-00[1-7]$/.test(p.id)?'caza':'legendario';
   if(p.c==='arcades')p.sf=p.alt?.id.startsWith('og6_pool-')?'pool':p.id.startsWith('og6_mini-golf-')?'mini_golf':'machines';
   if(p.c==='bancos')p.sf=extra==='og6_payday'||source==='og6_payday'?'loan':'bank';
   if(p.c==='comercios')p.sf=extra==='og6_store'||source==='og6_store'?'robbery':'other_store';
   if(source==='og6_shop'){
     if(p.c==='combustible')p.sf=p.id.startsWith('og6_ev-charger-')?'ev':'nafta';
     if(p.c==='talleres')p.sf=p.id.startsWith('og6_car-wash-')?'lavado':'modshop';
     if(p.c==='ropa')p.sf=p.id.startsWith('og6_footwear-')?'zapatos':'ropa';
   }
   if(source==='og6_fence')p.sf=p.c==='talleres'?'paynspray':p.c==='empeno'?'empeno':undefined;
   if(source==='og6_food'&&p.c==='bares_comida'){
     p.sf=p.id.startsWith('og6_bar-')?'bar':p.id.startsWith('og6_cafe-')?'cafe':p.id.startsWith('og6_street-')?'rapida':'restaurante';
   }
   const override=db.filterOverrides?.[p.id];
   if(override?.sf)p.sf=override.sf;
   if(override?.extraCat)p.extraCat=override.extraCat;
   if(wasTracked!==tracked(p))p.trackable=wasTracked;
   const c=cats.get(p.c);
   c.count++;
   for(const s of c.subfilters||[])if(s.id===p.sf||s.id===p.alsoSf)s.count++;
   if(p.extraCat)cats.get(p.extraCat).count++;
 }
 db.categories=db.categories.filter(c=>!combined.has(c.id)&&c.id!=='og6_shop');
}
export function installPack(db,pack,personal){
 const items=new Map(db.items.map(p=>[p.id,p])),cats=new Map(db.categories.map(c=>[c.id,c]));
 let skipped=0;
 for(const p of pack.moves){
   const target=items.get(p.id);
   if(!target||personal.has(p.id)){skipped++;continue}
   Object.assign(target,{x:p.x,y:p.y,z:p.z,mapZ:p.z});
 }
 for(const p of pack.add){
   if(db.packAliases?.has(p.id))continue;
   db.items.push({...p,r:''});
   cats.get(p.c).count++;
 }
 combineLayers(db,cats);
 db.total=db.items.length;
 return skipped;
}
