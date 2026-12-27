const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^a-z0-9а-я]/gi,'');
const types={
  haircut:'barberias',tattoo:'tatuajes',clothing:'ropa','vehicle-mod-shop':'talleres',
  'ammu-nation':'armerias',gym:'gimnasios',atm:'atms',nightclub:'clubes',
  'food-and-drink':'bares_comida',bar:'bares_comida','cafe-takeout':'bares_comida',
  'gas-station':'combustible',marina:'botes','convenience-store':'comercios',
};
const groups={og6_bank:'bancos',og6_safehouse:'propiedades',og6_fence:'empeno',og6_gang:'guaridas',
  og6_loot:'cajas_fuertes',og6_safe:'cajas_fuertes',og6_stunt:'jump_reference',og6_basejump:'saltos_base',
  og6_arcade:'arcades',og6_special:'veh_raros',og6_fishing:'pesca_caza',og6_underwater:'submarino',
  og6_easteregg:'secretos'};
const tight=new Set(['og6_gang','og6_basejump','og6_stunt','og6_safehouse','og6_bank','og6_fence']);
const uniqueType=new Set(['tattoo','haircut','gym','ammu-nation','gas-station','vehicle-mod-shop','marina','atm']);
function candidate(a,b,type,d){
 if(b.c==='og6_loot'&&a.sf!=='cofres')return;
 if(b.c==='og6_safe'&&a.sf!=='grandes')return;
 const n=norm(a.n),m=norm(b.n);
 if(d<=18 && n.length>=5 && m.length>=5 && (m===n||m.startsWith(n)||n.startsWith(m)))return 'name';
 if(b.c==='og6_special'){
   const model=a.id.split('_')[1];
   if(d<=8&&model?.length>=5&&m.includes(model))return 'vehicle';
   return;
 }
 if((tight.has(b.c)||uniqueType.has(type))&&d<=8)return 'type';
 if(['og6_loot','og6_safe'].includes(b.c)&&d<=4&&Math.abs(a.z-b.z)<=6)return 'container';
}
// The original safe and its code can share X/Y but measure Z on different
// surfaces. Require a unique exact pair and the complete code, including zeros.
// Keep the height of the mapped safe and the specific label and hint of the code.
// Split before compacting the query so a district, series and object can
// be entered in any order. Keep code strings intact, including leading zeros.
export function searchTerms(raw){
 const text=String(raw).toLowerCase().replaceAll('ё','е')
   .replace(/п[еэ]й\s*[-'’]?\s*(?:э?н|и)\s*[-'’]?\s*спрей/gu,'paynspray')
   .replace(/pay[\s'’\-]*n[\s'’\-]*spray/gu,'paynspray')
   .replace(/(?:скуп|скупп)(?=$|[^\p{L}])/gu,'scoop')
   .normalize('NFD').replace(/\p{M}/gu,'');
 return [...new Set(text.match(/[\p{L}\d]+/gu)||[])].slice(0,12);
}
// Unconfirmed reports are places, never editions or members of a set.
export const cardLabels={
 collections:['All sets','Все коллекции','全部系列','Todas las colecciones'],
 locations:['All locations','Все места','全部地点','Todos los lugares'],
 reports:['Possible finds','Возможные находки','可能的发现','Posibles hallazgos'],
 report:['Possible card','Возможная карточка','可能有卡片','Posible carta'],
 note:['A card is not guaranteed here.','Карточка здесь не гарантирована.','此处不一定有卡片。','No siempre hay una carta aquí.']
};
export const isCardReport=p=>p?.c==='og6_card'&&!p.cardKey;
export function inSubfilter(p,id){
 if(p.c==='og6_card'){
   if(id==='allLocations')return true;
   if(!p.cardKey)return id==='unassigned';
 }
 return !id||id==='all'||p.sf===id||p.alsoSf===id;
}
function pairSafeCodes(items,protectedIds,aliases,merged){
 const groups=new Map();
 for(const p of items){
   if(p.c!=='cajas_fuertes'||!p.code||!['claves','grandes'].includes(p.sf))continue;
   const key=JSON.stringify([p.x,p.y,String(p.code).trim()]);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(p);
 }
 for(const pair of groups.values()){
   if(pair.length!==2)continue;
   const safe=pair.find(p=>p.sf==='grandes'),code=pair.find(p=>p.sf==='claves');
   if(!safe||!code||safe.alt||code.alt||protectedIds.has(safe.id)&&protectedIds.has(code.id))continue;
   const [keep,other]=protectedIds.has(code.id)?[code,safe]:[safe,code];
   const label={...code};
   keep.safeLabel=label;
   keep.safeBase=safe.id;
   keep.sf='claves';keep.alsoSf='grandes';
   keep.mapZ=safe.mapZ??safe.z;
   for(const field of ['n','sub','d','h','r','ic'])if(code[field])keep[field]=code[field];
   if(!keep.img&&other.img)keep.img=other.img;
   aliases.set(other.id,keep.id);
   merged.push([keep.id,other.id,0,'safe-code']);
 }
}
export function merge(db,layer,weapons,protectedIds=new Set()){
 const byId=new Map(db.items.map(i=>[i.id,i]));
 const bases=db.items.filter(i=>!i.id.startsWith('og6_'));
 const extra=layer.items.map(p=>byId.get(p.id)??{...p});
 const cats=new Map(db.categories.map(c=>[c.id,c]));
 for(const c of layer.categories)if(!cats.has(c.id))cats.set(c.id,{...c});
 for(const g of layer.groups)if(!db.groups.some(x=>x.id===g.id))db.groups.push(g);
 const source=new Map(),kits=new Map(),pairs=[],ambiguous=[];
 for(const a of bases){
   if(!source.has(a.c))source.set(a.c,[]);
   source.get(a.c).push(a);
   if(weapons[a.id]?.length===1)kits.set(weapons[a.id][0],a);
 }
 for(const b of extra){
   // Two pairs of ATMs were averaged by the original source. Revision 2
   // retires the empty midpoint and restores the two separate wall units.
   if(b.id==='og6_atm-225'||b.id==='og6_atm-226')continue;
   const type=b.id.slice(4).replace(/-\d+$/,'');
   const kit=weapons[b.id];
   if(kit?.length===1&&kits.has(kit[0])){
     const a=kits.get(kit[0]),d=distance(a,b);
     if(d<=100)pairs.push({a,b,d,reason:'kit'});
     else ambiguous.push([a.id,b.id,Math.round(d),'kit-distance']);
     continue;
   }
   const pool=source.get(types[type]||groups[b.c])||[];
   // Reject distant points before creating candidates. Preserve input order for ties.
   const near=[];
   for(const a of pool){
     if(Math.abs(a.x-b.x)>18||Math.abs(a.y-b.y)>18)continue;
     const d=distance(a,b);
     if(d<=18)near.push({a,b,d});
   }
   near.sort((left,right)=>left.d-right.d);
   if(!near.length)continue;
   const hit=near[0], reason=candidate(hit.a,b,type,hit.d);
   if(!reason||near[1]?.d<=hit.d+3){ambiguous.push([hit.a.id,b.id,+hit.d.toFixed(2),'review']);continue}
   pairs.push({...hit,reason});
 }
 const counts=new Map();
 for(const {a} of pairs)counts.set(a.id,(counts.get(a.id)||0)+1);
 const aliases=new Map(),merged=[];
 for(const {a,b,d,reason} of pairs){
   if(counts.get(a.id)!==1||protectedIds.has(b.id)){
     ambiguous.push([a.id,b.id,+d.toFixed(2),'conflict']);continue;
   }
   aliases.set(b.id,a.id);
   a.alt=b;
   a.extraCat=b.c;
   if(!a.img&&b.img)a.img=b.img;
   if(!a.d&&b.d)a.d=b.d;
   merged.push([a.id,b.id,+d.toFixed(2),reason]);
 }
 pairSafeCodes(bases,protectedIds,aliases,merged);
 db.items=[...db.items,...extra.filter(i=>!byId.has(i.id))].filter(i=>!aliases.has(i.id));
 db.total=db.items.length;
 db.categories=[...cats.values()];
 for(const c of db.categories)c.count=0;
 for(const i of db.items){
   cats.get(i.c).count++;
   if(i.extraCat)cats.get(i.extraCat).count++;
 }
 return {aliases,merged,ambiguous};
}
// A set counts editions. Multiple pickup locations may yield the same card.
// Reports have no cardKey and cannot increase the count.
export function cardProgress(items,found){
 const sets=new Map();
 for(const p of items){
   if(!p.cardKey||!found.has(p.id))continue;
   if(!sets.has(p.sf))sets.set(p.sf,new Set());
   sets.get(p.sf).add(p.cardKey);
 }
 const counts=new Map();
 let total=0;
 for(const [id,keys] of sets){counts.set(id,keys.size);total+=keys.size}
 counts.set('all',total);
 return counts;
}
// Automatic routes visit one place per edition. Preserve manually chosen stops.
export function cardStops(candidates,selectedKeys,mode,origin){
 const choices=new Map(),out=[];
 for(const p of candidates){
   if(p.c!=='og6_card'){out.push(p);continue}
   if(!p.cardKey){if(mode==='unassigned')out.push(p);continue}
   if(selectedKeys.has(p.cardKey))continue;
   const index=choices.get(p.cardKey);
   if(index===undefined){
     choices.set(p.cardKey,out.length);
     out.push(p);
   }else if(origin&&distance(origin,p)<distance(origin,out[index]))out[index]=p;
 }
 return out;
}
export function selectedCardKeys(items,selected){
 const keys=new Set();
 for(const p of items)if(p.cardKey&&selected.has(p.id))keys.add(p.cardKey);
 return keys;
}
export function resolveFound(ids,aliases){
 return new Set([...ids].map(id=>aliases.get(id)||id));
}
export function collect(packet,tables,available){
 const out=new Set();
 if(!packet.playing)return out;
 const {lookup,stat,multi,known,weapons}=tables;
 const add=id=>{if(available.has(id))out.add(id)};
 for(const [h,n] of Object.entries(packet.found))if(n>0)add(lookup[h]);
 const done=new Set(packet.done||[]);
 for(const h of done){
   const id=stat[parseInt(h,16)];
   if(id&&!/^og6_(unique-weapon|weapon-spawn)-/.test(id))add(id);
 }
 for(const [id,kits] of Object.entries(weapons))if(kits.length&&kits.every(h=>done.has(h)))add(id);
 for(const [h,x,y,types] of packet.events){
   if(!(packet.found[h]>0)||lookup[h]||!types.length)continue;
   const hits=(multi[h]||Object.keys(known)).filter(id=>{
     const k=known[id];return available.has(id)&&k&&types.includes(k[0])&&Math.hypot(x-k[1],y-k[2])<=15;
   });
   // A card or package counter does not prove its nearby container was searched.
   if(hits.length===1&&!tables.actions?.isContainer(hits[0]))add(hits[0]);
 }
 return out;
}

// Apply reviewed pairs after the original matching pass so new rows cannot
// silently change the decisions of revision 1.
export function applyRevision(db,result,rev,personal=new Set()){
 // Keep the two actual flight challenges next to the jumps in both maps.
 const flights=['og6_stunt','og6_bridge','og6_knife'].map(id=>db.categories.find(c=>c.id===id));
 const slot=db.categories.findIndex(c=>c.id==='saltos_base');
 if(slot>=0&&flights.every(Boolean)){
   db.categories=db.categories.filter(c=>!flights.includes(c));
   db.categories.splice(slot,0,...flights);
 }
 const points=new Map(db.items.map(p=>[p.id,p]));
 const cats=new Map(db.categories.map(c=>[c.id,c]));
 for(const p of rev.items){
   if(points.has(p.id))continue;
   const item={...p};
   points.set(p.id,item);
   db.items.push(item);
   cats.get(item.c).count++;
 }
 for(const [id,coord] of Object.entries(rev.positions)){
   const p=points.get(id);
   if(p&&!personal.has(id))Object.assign(p,coord,{mapZ:coord.z});
 }
 for(const id of rev.badPhotos||[]){
   const p=points.get(id);
   if(p&&!personal.has(id))delete p.img;
 }
 if(rev.waink){
   const {sets,ids}=rev.waink;
   cats.get('og6_waink').subfilters=Object.entries(sets).map(([id,names])=>({id,names,count:0}));
   for(const p of db.items)if(p.c==='og6_waink')p.sf=ids[p.id]||'other';
 }
 if(rev.cards){
   const {sets,ids,keys,sizes}=rev.cards;
   const cards=cats.get('og6_card');
   cards.subfilters=Object.entries(sets).filter(([id])=>sizes[id]>0)
     .map(([id,names])=>({id,names,size:sizes[id],count:0}));
   cards.subfilters.push({id:'unassigned',names:cardLabels.reports,size:0,count:0});
   cards.size=Object.values(sizes).reduce((a,b)=>a+b,0);
   for(const p of db.items)if(p.c==='og6_card'){
     p.sf=keys[p.id]?ids[p.id]:'unassigned';
     if(keys[p.id])p.cardKey=keys[p.id];
   }
 }
 // Reviewed independently of distance: same location and full combination.
 // Nearby records describing another safe or a different code stay separate.
 const safeMatches={'og6_safe-039':['safe_-3476_-4564','6769'],'og6_safe-336':['safe_-8779_-6756','80085']};
 const links=Object.entries(rev.links);
 // Confirmed laboratory safe by ID, building and code. The underwater
 // facility is a different lock. Respect both IDs when a user edited them.
 const lab=result.aliases.get('safe_-3953_-4097')||'safe_-3953_-4097';
 const keypad=points.get(lab),other=points.get('og6_safe-070');
 if(keypad?.safeLabel?.id==='code_burg_pelican_80085'&&other?.d?.includes('0072')&&distance(keypad,other)<4){
   links.push([other.id,lab]);
 }
 // One keypad in each shop. Keep multi-safe buildings and other floors separate.
 for(const [id,base,label] of [
   ['og6_safe-151','safe_-1204_-1708','code_donovan_0104'],
   ['og6_safe-157','safe_-333_2278','code_roval_7256']
 ]){
   const a=points.get(base),b=points.get(id);
   if(a?.safeLabel?.id===label&&b?.c==='og6_safe'&&b.d?.startsWith('Нужен код,')&&distance(a,b)<0.5)links.push([id,base]);
 }
 // The old lockup pin is 38 m south of Vanessa's Del Rio Boulevard garage.
 // Use the garage position only with the named garage and vehicle nearby.
 const gift=points.get('code_vanessa_lockup_92665'),garage=points.get('og6_safe-050');
 const garagePin=points.get('og6_garage-016'),growler=points.get('og6_standout-vehicle-112');
 if(gift?.code==='92665'&&garage?.d?.includes('Vanessa')&&garagePin&&growler&&
    distance(garage,garagePin)<4&&distance(garage,growler)<7&&distance(gift,garage)<40){
   links.push([garage.id,gift.id]);
 }
 for(const [id,[base,code]] of Object.entries(safeMatches)){
   const primary=result.aliases.get(base)||base;
   const a=points.get(primary),b=points.get(id);
   if(a?.code===code&&b?.c==='og6_safe'&&distance(a,b)<=6&&b.d?.includes(code))links.push([id,primary]);
 }
 for(const [id,primary] of links){
   const a=points.get(primary),b=points.get(id);
   if(!a||!b||a.alt||personal.has(id)||personal.has(primary))continue;
   result.aliases.set(id,primary);
   a.alt=b;a.extraCat=b.c;
   if(a===gift&&b===garage)Object.assign(a,{x:b.x,y:b.y,z:b.z,mapZ:b.mapZ??b.z});
   if(!a.img&&b.img)a.img=b.img;
   if(!a.d&&b.d)a.d=b.d;
   result.merged.push([primary,id,Math.round(distance(a,b)),'reviewed']);
 }
 // Withdrawals from the source are reviewed individually. Only redirect
 // confirmed duplicates. A withdrawn pin without a successor must never
 // mark another pin as collected. Personal edits keep the old pin visible.
 const excluded=new Set();
 for(const [id,target] of Object.entries(rev.withdrawn||{})){
   const old=points.get(id),primary=result.aliases.get(target)||target;
   if(!old||old.alt||personal.has(id)||result.aliases.has(id))continue;
   if(primary){
     const current=points.get(primary);
     if(!current||personal.has(primary)||personal.has(target))continue;
     result.aliases.set(id,primary);
     result.merged.push([primary,id,Math.round(distance(old,current)),'duplicate']);
   }else excluded.add(id);
   cats.get(old.c).count--;
 }
 // Collapse only byte-identical public service rows. Do not lose data tied to either ID.
 const signatures=new Map();
 for(const p of db.items){
   if(excluded.has(p.id)||personal.has(p.id)||result.aliases.has(p.id)||rev.withdrawn?.[p.id]||p.alt||cats.get(p.c).trackable||
      !['bares_comida','comercios','combustible'].includes(p.c))continue;
   const {id,...fields}=p,key=JSON.stringify(fields),first=signatures.get(key);
   if(!first){signatures.set(key,id);continue}
   result.aliases.set(id,first);
   result.merged.push([first,id,0,'identical']);
   cats.get(p.c).count--;
 }
 // Explicit cross-catalogue matches are applied last. This keeps earlier
 // service aliases stable even when their primary acquires a picture or hint.
 // Do not apply a chain or infer any new matches by name or distance here.
 for(const [id,primary] of Object.entries(rev.duplicates||{})){
   const a=points.get(primary),b=points.get(id);
   if(!a||!b||a.alt||b.alt||personal.has(id)||personal.has(primary)||
      result.aliases.has(id)||result.aliases.has(primary)||excluded.has(id)||excluded.has(primary))continue;
   result.aliases.set(id,primary);
   a.alt=b;
   if(a.cardKey&&b.c==='og6_card')b.sf=a.sf;
   // A clue or a secret attached to an event or a cache describes that same action.
   if(rev.yellowBoxes?.includes(id)){a.yellowBox=true;a.d=b.d}
   const singleLayer=(a.c==='og6_event'&&['secretos','og6_easteregg'].includes(b.c))||
     (a.c==='og6_package'&&b.c==='pistas')||a.yellowBox||(a.c==='armas_unicas'&&b.c==='og6_pickup');
   if(a.c===b.c||singleLayer)cats.get(b.c).count--;
   else a.extraCat=b.c;
   if(!a.img&&b.img)a.img=b.img;
   if(b.d&&(!a.d||a.c==='secretos'||a.c==='portal'||b.c==='og6_loot'||(a.id.startsWith('og6_native-card-')&&b.c==='og6_card')))a.d=b.d;
   result.merged.push([primary,id,Math.round(distance(a,b)),'verified-pair']);
 }
 // Preserve prior aliases when a district label, event or venue becomes
 // part of a reviewed site. Keep the link one hop long.
 const sites=new Map();
 for(const [id,primary] of Object.entries(rev.sites||{})){
   const old=points.get(id),current=points.get(primary);
   if(!old||!current||personal.has(id)||personal.has(primary)||personal.has(old.alt?.id)||
      result.aliases.has(id)||result.aliases.has(primary)||excluded.has(id)||excluded.has(primary))continue;
   if(old.c===current.c&&!current.img&&old.img)current.img=old.img;
   if(old.sf==='kenton'&&current.c==='submarino')current.sf=old.sf;
   if(old.c==='cajas_fuertes'&&old.sf==='grandes'&&current.c==='og6_safe')current.sf='grandes';
   sites.set(id,primary);
   result.aliases.set(id,primary);
   result.merged.push([primary,id,Math.round(distance(old,current)),'site']);
   const source=cats.get(old.c);
   source.count--;
   for(const sf of source.subfilters||[])if(inSubfilter(old,sf.id))sf.count--;
   if(old.extraCat)cats.get(old.extraCat).count--;
 }
 if(sites.size)for(const [id,target] of result.aliases)if(sites.has(target))result.aliases.set(id,sites.get(target));
 result.ambiguous=result.ambiguous.filter(([,id])=>!result.aliases.has(id));
 db.items=db.items.filter(p=>!result.aliases.has(p.id)&&!excluded.has(p.id));
 // Search in both clients includes the original label in addition to translations.
 for(const [id,label] of Object.entries(rev.sourceLabels||{})){
   const p=points.get(id);
   if(p)Object.assign(p,label);
 }
 // Resolve exceptions after pack and layer defaults, before counting filters.
 db.filterOverrides=rev.filterOverrides;
 // Apply category corrections after the historical source joins. Keep the
 // original IDs for photos, progress, and notes on every client.
 for(const [id,category] of Object.entries(rev.categories||{})){
   const p=points.get(id);
   if(!p||result.aliases.has(id)||excluded.has(id)||p.c===category)continue;
   cats.get(p.c).count--;cats.get(category).count++;
   p.c=category;delete p.sf;
 }
 // A later optional pack can contain a second ID for an existing object.
 // Resolve old finds even on rollback. Keep both if either pin was edited.
 db.packAliases=new Map();
 for(const [id,primary] of Object.entries(rev.packAliases||{})){
   if(personal.has(id)||personal.has(primary)||!points.has(primary)||
      result.aliases.has(primary)||excluded.has(primary)||points.has(id))continue;
   db.packAliases.set(id,primary);
   result.aliases.set(id,primary);
 }
 // Four old stunt records have a verified ramp. Keep their primary IDs.
 // All other old references are opt-in and must not count as jumps.
 const references=cats.get('jump_reference'),baseJumps=cats.get('saltos_base');
 for(const p of db.items){
   if(references&&p.c==='jump_reference'&&p.extraCat==='og6_stunt'){
     references.count--;p.c='og6_stunt';delete p.extraCat;
   }
   if(baseJumps&&p.c==='saltos_base'&&p.alt?.id.startsWith('og6_base-jump-')){
     cats.get('og6_basejump').count--;delete p.extraCat;
   }
   if(baseJumps&&p.c==='og6_basejump'&&p.id.startsWith('og6_base-jump-')){
     cats.get('og6_basejump').count--;baseJumps.count++;p.c='saltos_base';
   }
 }
 // Link only documented prerequisites, never infer them from map numbering.
 const live=new Map(db.items.map(p=>[p.id,p]));
 for(const [id,category] of Object.entries(rev.rewards||{})){
   const target=live.get(result.aliases.get(id)||id);
   if(!target)continue;
   target.rewardFor=category;
   target.requires=db.items.filter(p=>p.c===category).map(p=>p.id);
 }
 for(const [id,previous] of Object.entries(rev.requires||{})){
   const target=live.get(result.aliases.get(id)||id);
   if(!target)continue;
   for(const ref of previous){
     const first=live.get(result.aliases.get(ref)||ref);
     if(!first||first===target||target.requires?.includes(first.id))continue;
     (target.requires??=[]).push(first.id);
     (first.unlocks??=[]).push(target.id);
   }
 }
 db.total=db.items.length;
 return result;
}
