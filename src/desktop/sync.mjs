// These are request IDs, never the spawn or special-vehicle markers.
const randyModels=new Map(Object.entries({
 tempesta:'002',vitello:'006',paragon:'008',infernus2:'011',coquette4:'012',
 zorrusso:'013',banshee:'014',furia:'015',gauntlet4:'016',dubsta:'017',
 italirsx:'020',growler:'021',thrax:'022',mambagt:'023',windsor2:'024',
 jubilee:'025',toros:'026',jugular:'027',baller8:'028'
}).map(([model,n])=>[model,'og6_vehicle-request-'+n]));

const objectTypes=new Map([['30c4edff75b22870','og6_scoop'],['1beed6bac0323ac3','og6_loot']]);
// Keep the inclusive limits stable when subtracting large world coordinates.
const pinTolerance=.10+1e-9,objectTolerance=.20+1e-9;
// Phone box 95a6a5c1 has a separate loot box (1ca49b32) just 4.575 m away.
const containerRadius=(id,radius)=>id==='og6_yellow-loot-box-019'?4:radius;
// Multiple possible objects share these approximate pins, including stacks.
const ambiguousContainers=new Set([
 ...['226','227','235','236','245','298','392'].map(n=>'og6_scoop-container-'+n),
 ...['172','182','219','592','637','638','690','739','741','760','822','927','928','1147'].map(n=>'og6_yellow-loot-box-'+n)
]);
export function makeActionIndex(items,scoopObjects={}){
 const targets=new Map([['og6_scoop',[]],['og6_loot',[]]]);
 const requests=new Set(randyModels.values()),deliveries=new Set(),containers=new Set(),blocked=new Set(),aliases=new Set();
 const bindings=new Map(),keys=new Set(),duplicateKeys=new Set();
 for(const p of items){
   if(p.c==='og6_request'&&requests.has(p.id))deliveries.add(p.id);
   const paired=(p.c==='og6_loot'||p.extraCat==='og6_loot')&&p.alt?.c==='og6_loot';
   if(paired)aliases.add(p.alt.id);
   // Original chest markers sometimes supply the canonical ID. A combination
   // safe, a door or a different type of container is not a yellow loot box.
   if(p.c==='og6_loot'&&(p.sf==='cofres'||p.code||p.doorCode))continue;
   const chest=paired&&(p.sf==='cofres'||p.sf==='yellow')&&!p.code&&!p.doorCode;
   const group=targets.get(chest?'og6_loot':p.c);
   if(!group)continue;
   group.push(p);containers.add(p.id);
   const original=chest?p.alt:p;
   if(ambiguousContainers.has(original.id)||/контейнеры|ящики|containers|crates|loot boxes|[(][2-9][)]/i.test(original.n))blocked.add(p.id);
   const ref=p.c==='og6_scoop'&&scoopObjects?.[p.id];
   if(!Array.isArray(ref)||ref.length!==4)continue;
   const [x,y,z,key]=ref;
   if(![x,y,z].every(Number.isFinite)||typeof key!=='string'||!key.trim())continue;
   if(keys.has(key))duplicateKeys.add(key);
   keys.add(key);
   bindings.set(p,ref);
 }
 // A group label can be tracked by an exact object, never by proximity.
 const exactOnly=new Set(blocked);
 const aligned=(p,ref)=>Math.hypot(p.x-ref[0],p.y-ref[1])<=pinTolerance;
 for(const [p,ref] of bindings){
   if(duplicateKeys.has(ref[3])){blocked.add(p.id);exactOnly.add(p.id)}
   else if(aligned(p,ref))blocked.delete(p.id);
 }
 function match(a){
   if(a?.kind==='randy'){
     const id=randyModels.get(a.model);
     return deliveries.has(id)?id:null;
   }
   if(a?.kind!=='loot'||typeof a.fresh!=='boolean'||![a.x,a.y,a.z].every(Number.isFinite)||(a.x===0&&a.y===0))return null;
   const type=objectTypes.get(a.model),group=targets.get(type);
   if(!group)return null;
   // Object coordinates are independent of terrain height. Recheck the
   // current pin because edits can move it after the index has been built.
   if(type==='og6_scoop'){
     let exact=null;
     for(const [p,ref] of bindings){
       if(Math.abs(a.x-ref[0])>objectTolerance||Math.hypot(a.x-ref[0],a.y-ref[1],a.z-ref[2])>objectTolerance)continue;
       if(exact!==null||duplicateKeys.has(ref[3])||!aligned(p,ref)||
          (Number.isFinite(p.gameZ)&&Math.abs(p.gameZ-a.z)>2))return null;
       exact=p.id;
     }
     if(exact!==null)return exact;
   }
   // Use object coordinates, never the player's position. Approximate terrain
   // elevations are not reliable on roofs. A captured gameZ can exclude a floor.
   const radius=a.fresh?8:4;
   let hit=null;
   for(const p of group){
     if(Math.hypot(a.x-p.x,a.y-p.y)>containerRadius(p.id,radius))continue;
     if(Number.isFinite(p.gameZ)&&Math.abs(p.gameZ-a.z)>2)continue;
     const ref=bindings.get(p);
     if(hit||exactOnly.has(p.id)||(ref&&aligned(p,ref)&&Math.abs(ref[2]-a.z)>2))return null;
     hit=p.id;
   }
   return hit;
 }
 return {containers,blocked,deliveries,match,isContainer:id=>containers.has(id)||aliases.has(id)};
}

// Keep measurement separate from collection. Always match against the catalogue
// at boot, never against a point that a previous observation has already moved.
export function makeCalibration(items,actions,scoopObjects={},settings={},manual=new Map()){
 const sites=new Map(),cells=new Map(),records=new Map();
 const cell=(x,y)=>Math.floor(x/32)+','+Math.floor(y/32);
 const valid=xyz=>Array.isArray(xyz)&&xyz.length===3&&xyz.every(n=>Number.isFinite(n)&&Math.abs(n)<16384)
   &&(xyz[0]!==0||xyz[1]!==0)&&Math.abs(xyz[2])<2048;
 const agrees=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<=.25;
 const time=n=>Number.isSafeInteger(n)&&n>0;
 let enabled=settings?.enabled!==false;
 for(const p of items){
   if(!actions.containers.has(p.id))continue;
   const site={id:p.id,c:p.c,x:p.x,y:p.y,z:p.mapZ??p.z,
     fixed:actions.blocked.has(p.id)||Number.isFinite(p.gameZ)||!!scoopObjects?.[p.id]||
       !(p.c==='og6_scoop'||p.c==='og6_loot'&&p.sf==='yellow')};
   sites.set(p.id,site);
   const key=cell(site.x,site.y);
   if(!cells.has(key))cells.set(key,[]);
   cells.get(key).push(site);
 }
 function candidate(model,xyz){
   const cat=objectTypes.get(model);
   if(!cat||!valid(xyz))return;
   const [x,y]=xyz;
   for(const [id,edit] of manual){
     if(sites.get(id)?.c===cat&&Math.hypot(edit?.x-x,edit?.y-y)<=16)return;
   }
   let best;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
     const group=cells.get(cell(x+i*32,y+j*32));
     if(!group)continue;
     for(const p of group){
       if(p.c!==cat)continue;
       const d=Math.hypot(p.x-x,p.y-y);
       if(d>16)continue;
       // Reject the whole stack, including other floors and known bindings.
       if(d>containerRadius(p.id,8)||best||p.fixed||manual.has(p.id))return;
       best=p;
     }
   }
   return best;
 }
 // Do not reapply a local result to a different revision of the same point.
 for(const r of Array.isArray(settings?.records)?settings.records:[]){
   const site=sites.get(r?.id);
   if(!site||site.fixed||site.x!==r.x||site.y!==r.y||site.z!==r.z||(!r.live&&!r.saved))continue;
   if([r.live,r.saved,r.repeat].some(pt=>pt!=null&&candidate(r.model,pt)!==site))continue;
   if(r.live&&r.saved&&!agrees(r.live,r.saved))continue;
   if(r.repeat&&(!r.live||!agrees(r.live,r.repeat)||!time(r.first)||!time(r.second)||r.first===r.second||r.opened!==true))continue;
   records.set(r.id,{id:r.id,model:r.model,x:r.x,y:r.y,z:r.z,live:r.live,saved:r.saved,repeat:r.repeat,
     first:r.first,second:r.second,opened:r.opened===true,conflict:r.conflict===true,disabled:r.disabled===true});
 }
 const confirmed=r=>r?.live&&(r.saved||r.repeat)&&!r.conflict&&!manual.has(r.id);
 function point(id){
   const r=records.get(id);
   if(enabled&&confirmed(r)&&!r.disabled){
     const [x,y,gameZ]=r.live;
     return {x,y,gameZ};
   }
 }
 function observe(events,source,session,preview=false){
   const update=new Map(),moved=[];
   if(!enabled||!['live','save','history'].includes(source))return {count:0,moved};
   for(const a of events){
     if(a?.kind!=='loot'||typeof a.fresh!=='boolean')continue;
     const xyz=[a.x,a.y,a.z],p=candidate(a.model,xyz);
     if(!p)continue;
     const row=update.get(p.id)||records.get(p.id);
     if(row?.conflict||row?.disabled)continue;
     const r=row?{...row}:{id:p.id,x:p.x,y:p.y,z:p.z,model:a.model};
     if([r.live,r.saved,r.repeat].some(pos=>pos&&!agrees(pos,xyz))){
       r.conflict=true;
     }else if(source==='save'){
       if(r.saved)continue;
       r.saved=xyz;
     }else if(!r.live){
       r.live=xyz;
       if(source==='live'&&time(session)){r.first=session;r.opened=a.fresh}
     }else if(source==='live'&&time(session)&&!r.repeat){
       // Repeated log lines from one session are never a second confirmation.
       if(time(r.first)&&session!==r.first&&(a.fresh||r.opened)){
         r.repeat=xyz;r.second=session;r.opened=true;
       }else if(!time(r.first)||a.fresh&&!r.opened){
         r.first=session;r.opened=a.fresh;
       }else continue;
     }else continue;
     update.set(p.id,r);
   }
   for(const [id,r] of update){
     if(Boolean(confirmed(records.get(id)))!==Boolean(confirmed(r)))moved.push(id);
     if(!preview)records.set(id,r);
   }
   return {count:update.size,moved};
 }
 return {
   point,observe,
   active:()=>enabled,
   toggle:on=>{enabled=on===true},
   ids:()=>[...records.keys()],
   reversible:id=>enabled&&!!confirmed(records.get(id)),
   disable:(id,off)=>{
     const r=records.get(id);
     if(!r||r.disabled===off)return false;
     records.set(id,{...r,disabled:off});
     return true;
   },
   snapshot:()=>({enabled,records:[...records.values()]})
 };
}

// A set needs every kit. For alternative independent sources all must be
// disproved. Unreadable keys and one-way action observations never retract.
export function lostEvidence(keys,s,verified,done,kits){
 const missing=h=>verified.has(h)&&!done.has(h);
 if(kits?.length>1&&keys.length&&keys.every(k=>k[0]==='v'&&kits.includes(k.slice(1))))return kits.some(missing);
 return keys.length>0&&keys.every(key=>{
   const h=key.slice(1);
   return key[0]==='r'?s.ramStable&&s.ramValid&&!s.found[h]:key[0]==='v'&&missing(h);
 });
}

// In catalogues through revision 11 the Ahol flags were assigned by list order.
// The raw game flag (r + decimal ID) is stable. Keep manual marks, exclusions,
// imports without a flag and other saves intact. Build all moves before applying
// any of them, since several scans can form a cycle.
// Before catalog 20 these raw flags were assigned by the guide's order.
// Only move an automatic mark when both the old and new bindings are known.
const oldBookSwaps=new Map([
 [0xb3c27fe3,'001'],[0x58004870,'002'],[0x8e1cb498,'006'],[0x6f8f778e,'010'],
 [0x574146e2,'005'],[0x798b8b76,'004'],[0x9cf8524f,'003']
]);
export function reconcileTrackedFlags(disk,found,lookup,available,aliases=new Map()){
 const tracked=disk.trackedV2;
 if(!Array.isArray(tracked?.auto))return false;
 const isArt=id=>typeof id==='string'&&/^og6_ahol-street-art-\d{3}$/.test(id)&&available.has(id);
 const manual=new Set(tracked.manual||[]),excluded=new Set(tracked.excluded||[]);
 let changed=false;
 // A scan corrected while running the old client can have a temporary
 // exclusion. Only release that specific guard once this table can read it.
 const guard=disk.legacyAholGuard;
 if(guard?.id==='og6_ahol-street-art-115'&&guard.key==='r4269505236'&&
    lookup[4269505236]==='og6_ahol-street-art-105'&&lookup[0x2580d40a]===guard.id){
   const latest=disk.activity?.find(e=>e.id===guard.id);
   if((!latest||latest.at<=guard.at||latest.auto)&&excluded.delete(guard.id))tracked.excluded=[...excluded];
   delete disk.legacyAholGuard;
   changed=true;
 }
 const moves=new Map();
 for(const [id,keys] of tracked.auto){
   if(!found.has(id)||manual.has(id)||excluded.has(id)||
      !Array.isArray(keys)||keys.length!==1||!/^r\d+$/.test(keys[0]))continue;
   const target=lookup[keys[0].slice(1)];
   if(isArt(id)&&isArt(target)&&target!==id)moves.set(id,target);
   const oldSwap=oldBookSwaps.get(Number(keys[0].slice(1)));
   if(oldSwap&&id==='og6_book-swap-'+oldSwap&&target!==id&&
      /^og6_book-swap-(?:00[1-6]|010)$/.test(target)&&available.has(id)&&available.has(target)&&
      !excluded.has(target)&&(![target,id].includes('og6_book-swap-010')||
        aliases.get('og6_book-swap-007')==='og6_book-swap-010'))moves.set(id,target);
   // Revision 12 put the station safe's raw flag on the seabed. Only this
   // specific flag can establish a move. A save import or duplicated counter
   // does not distinguish the two, so retain the player's existing marks.
   if(id==='og6_meteorite-327'&&keys[0]==='r'+0x3d3c36d9&&target==='og6_meteorite-092'&&
      available.has(id)&&available.has(target)&&!excluded.has(target))moves.set(id,target);
 }
 if(!moves.size)return changed;
 const kept=tracked.auto.filter(([id])=>!moves.has(id));
 const history=new Map(),duplicates=new Set();
 for(const event of disk.activity||[])if(moves.has(event.id)&&!history.has(event.id))history.set(event.id,event);
 for(const id of moves.keys())found.delete(id);
 for(const row of tracked.auto){
   const [id,keys]=row,target=moves.get(id);
   if(!target)continue;
   const event=history.get(id);
   if(event?.auto&&event.on){
     if(found.has(target)&&manual.has(target))duplicates.add(event);
     else event.id=target;
   }
   if(found.has(target)||manual.has(target)||excluded.has(target))continue;
   found.add(target);
   kept.push([target,keys]);
 }
 tracked.auto=kept;
 if(duplicates.size)disk.activity=disk.activity.filter(event=>!duplicates.has(event));
 return true;
}

// Two catalogue IDs may denote one physical copy. Only collapse aliases
// that the current profile actually merged and whose primary has the same type.
export function readingGroups(tables,aliases){
 const groups={...tables.multi};
 for(const [key,ids] of Object.entries(groups)){
   const distinct=new Set(ids.map(id=>{
     const primary=aliases.get(id),kind=tables.known[id]?.[0];
     return primary&&(kind==='bookswap'||kind==='magazine')&&tables.known[primary]?.[0]===kind?primary:id;
   }));
   if(distinct.size<ids.length)groups[key]=[...distinct];
 }
 return groups;
}

export function readingTables(tables,aliases){
 const lookup={...tables.lookup};
 const multi={...tables.multi};
 // Title counters identify an edition. Use only racks that carry it,
 // even when a different magazine is within the same pickup radius.
 function racks(hash,wrong,...right){
   const ids=multi[hash];
   if(!ids||!right.every(id=>tables.known?.[id]))return;
   multi[hash]=[...new Set([...ids.filter(id=>id!==wrong),...right])];
 }
 racks(0x9bc2e95d,'og6_magazine-130','og6_magazine-010'); // Body Copy
 racks(0x6e69f5f0,null,'og6_magazine-130','og6_magazine-128'); // Remote Strike
 racks(0x1740a366,'og6_magazine-084','og6_magazine-102'); // DriveShaft
 racks(0x05063356,'og6_comics-008','og6_magazine-077'); // Foiled
 racks(0xf23c4e7e,null,'og6_magazine-041'); // Lethal by Design
 racks(0x970debe3,null,'og6_magazine-045','og6_magazine-116'); // ORCA
 racks(0xf117fc1a,null,'og6_magazine-056'); // Passion BC
 racks(0xbddb04f2,null,'og6_magazine-142'); // Help Me Help You
 racks(0x84c90081,'og6_magazine-166','og6_magazine-063','og6_magazine-161'); // Bombazo
 racks(0x5de029f9,'og6_comics-007','og6_magazine-168','og6_magazine-160'); // Ratface
 const johnsons=['og6_comics-004','og6_comics-008','og6_comics-012'];
 if(lookup[0xb62aeacf]==='og6_magazine-077'&&johnsons.every(id=>tables.known?.[id])){
   delete lookup[0xb62aeacf];
   multi[0xb62aeacf]=johnsons;
 }
 // A personal split of the two Killer Prom IDs requires a unique
 // nearby pickup, including on save import.
 const key=0x9cf8524f,copy='og6_book-swap-010',alias='og6_book-swap-007';
 if(lookup[key]===copy&&aliases.get(alias)!==copy){
   delete lookup[key];
   multi[key]=[alias,copy];
 }
 return {lookup,multi:readingGroups({...tables,multi},aliases)};
}

// The bridge confirms positive counters across two revisions. A partial list
// cannot establish a negative or tell us which item was just picked up.
export function viseCounters(s){
 const rows=s.collectibles;
 if(s.ramValid||s.baseline||!Array.isArray(rows)||!rows.length||rows.length>1800)return;
 const keys=new Set();
 for(const h of rows){
   if(typeof h!=='string'||!/^[0-9a-f]{8}$/.test(h)||h==='00000000'||h==='ffffffff')return;
   keys.add(String(parseInt(h,16)));
 }
 if(keys.size===rows.length)return keys;
}

// A player's position cannot replace a known edition or copy ID.
// Check the canonical marker so an old alias cannot bypass the binding.
export function makeCounterGuard(tables,canonical=id=>id){
 const bound=new Set(Object.values(tables.lookup).map(id=>canonical(id)));
 for(const ids of Object.values(tables.multi||{}))for(const id of ids)bound.add(canonical(id));
 return (hash,id)=>{
   const target=canonical(id),direct=tables.lookup[hash],group=tables.multi?.[hash];
   if(direct)return canonical(direct)===target;
   if(group)return group.some(candidate=>canonical(candidate)===target);
   // A merged guide pin can sit outside the 15 m search radius of its
   // corrected position. Only the current pin can locate a pickup there.
   if(target!==id){
     const old=tables.known?.[id],pin=tables.known?.[target];
     if(old&&pin&&old[0]===pin[0]&&Math.hypot(old[1]-pin[1],old[2]-pin[2])>15)return false;
   }
   return !bound.has(target);
 };
}

// The visible set includes manual marks and confirmed tracker entries.
// Only an authoritative negative from the source that supplied a mark can retract it.
export function makeProgressSync(disk,found,canonical,tables,available,collect){
 const saved=disk.trackedV2||{};
 const owned=new Map((saved.auto||[]).map(([k,v])=>[canonical(k),v]));
 const manual=new Set((saved.manual||[]).map(canonical)),excluded=new Set((saved.excluded||[]).map(canonical));
 const sources=new Map();
 function evidence(id,key){
   if(!available.has(id))return;
   const k=canonical(id);if(!sources.has(k))sources.set(k,[]);
   sources.get(k).push(key);
 }
 for(const [h,id] of Object.entries(tables.lookup))evidence(id,'r'+h);
 const allowed=makeCounterGuard(tables,canonical);
 for(const [h,id] of Object.entries(tables.stat))if(!/^og6_(unique-weapon|weapon-spawn)-/.test(id))evidence(id,'v'+Number(h).toString(16).padStart(8,'0'));
 for(const [id,kits] of Object.entries(tables.weapons))for(const h of kits)evidence(id,'v'+h);
 let previous=new Set(found),lastRam=null,seeded=false,previousStats=null;
 function store(){
   disk.trackedV2={auto:[...owned],manual:[...manual],excluded:[...excluded]};
   previous=new Set(found);
 }
 function manualEdit(now){
   for(const id of previous)if(!now.has(id)){manual.delete(id);owned.delete(id);excluded.add(id)}
   for(const id of now)if(!previous.has(id)){manual.add(id);excluded.delete(id);owned.delete(id)}
   store();
 }
 function apply(s){
   const added=new Set(),removed=new Set(),picked=new Set();
   const finish=()=>({added,removed,picked,matched:owned.size,changed:!!(added.size+removed.size)});
   if(!s.playing){lastRam=null;seeded=false;previousStats=null;return finish()}
   const raw=s.ramValid?s.found:{};
   const decreased=s.ramValid&&lastRam&&Object.keys(lastRam).some(h=>(raw[h]||0)<lastRam[h]);
   // A save change can both lower one counter and raise another. The new
   // player's position cannot locate an earlier pickup of a shared item.
   const events=s.ramValid&&!s.baseline&&!decreased?s.events:[];
   const validStats=Array.isArray(s.done);
   const verified=new Set(validStats?s.checked||[]:[]);
   const done=new Set(s.done||[]);
   const observed=collect({...s,found:raw,events:[]},tables,available);
   const current=new Set([...observed].map(canonical));
   const counters=viseCounters(s);
   if(counters)for(const h of counters){
     const id=tables.lookup[h];
     if(available.has(id))current.add(canonical(id));
   }
   // Event-only matches retain their hash so they survive subsequent event-free polls.
   const eventIds=new Map();
   for(const e of events){
     const key=String(e[0]);
     if(!raw[key])continue;
     const hit=collect({playing:true,events:[e],found:{[key]:raw[key]},done:null},tables,available);
     for(const id of hit){
       if(!allowed(key,id))continue;
       const target=canonical(id);
       current.add(target);
       eventIds.set(target,'r'+key);
     }
   }
   for(const [id,keys] of owned){
     if(!available.has(id)||current.has(id))continue;
     // A flight flag formerly attached to a neighbouring passage must not
     // keep that old passage checked after its own stat was read as absent.
     const flight=/^og6_(knife-flight|under-the-bridge)-/.test(id);
     const proof=flight&&keys.length&&keys.every(k=>k[0]==='v')?sources.get(id)||keys:keys;
     const absent=!manual.has(id)&&lostEvidence(proof,s,verified,done,tables.weapons[id]);
     if(absent){owned.delete(id);if(found.delete(id))removed.add(id)}
   }
   if(s.baseline||!s.ramValid||decreased)seeded=false;
   // Only confirmed 0 → 1 transitions in consecutive snapshots can advance a route.
   const statRise=key=>key.startsWith('v')&&previousStats?.missing.has(key.slice(1))&&done.has(key.slice(1));
   const statDrop=validStats&&previousStats&&[...previousStats.done].some(h=>verified.has(h)&&!done.has(h));
   for(const id of current){
     if(manual.has(id)||excluded.has(id))continue;
     const eventKey=eventIds.get(id);
     // Inventory and collectible counters can confirm the same weapon.
     // A packet between VISE sweeps cannot discard the other source.
     const prior=owned.get(id);
     const keys=eventKey?[eventKey]:(sources.get(id)||[]).filter(k=>k[0]==='r'?
        raw[k.slice(1)]||counters?.has(k.slice(1))||(!(s.ramValid&&s.ramStable)&&prior?.includes(k)):
        done.has(k.slice(1))||(!verified.has(k.slice(1))&&prior?.includes(k)));
     if(!keys.length)continue;
     owned.set(id,keys);
     if(!found.has(id)){
       found.add(id);added.add(id);
       if(!s.baseline&&!decreased&&!statDrop&&(
          (seeded&&eventKey&&lastRam&&raw[eventKey.slice(1)]>(lastRam[eventKey.slice(1)]||0))||
          (validStats&&keys.some(statRise))))picked.add(id);
     }
   }
   // VISE reports the Leonida Carrier watch as a taken valuable even if
   // the collection counter is unavailable. Slots vary between saves.
   // Keep the warehouse, weapon and safe independent of the watch.
   if(!s.baseline&&!decreased&&Array.isArray(s.valuables)&&s.valuables.length<=168){
     const rows=s.valuables.filter(row=>Array.isArray(row)&&row.length===3&&row[0]==='5fe3c3ea');
     const slots=new Set(['1a4b1e08','28c1baf5','76fb5767','8544f3fa']);
     const hit=rows.find(([,slot,label])=>slots.has(slot)&&label==='9654ebf3');
     const id='og6_luxury-watch-019';
     if(hit&&rows.every(([,slot,label])=>slot!==hit[1]||label===hit[2])&&
         tables.lookup[0x13495f7d]===id&&available.has(id)&&!manual.has(id)&&!excluded.has(id)){
       if(!found.has(id)){found.add(id);added.add(id)}
       owned.set(id,['a:valuable:5fe3c3ea:9654ebf3']);
     }
   }
   // Action observations are additive. Leaving draw distance is not a negative
   // reading, and rediscovering a looted object must never send a GPS waypoint.
   const actions=s.actions||[],observations=[];
   if(!s.baseline&&!decreased)for(const a of actions){
     if(a?.kind==='loot')observations.push(a);
     const hit=tables.actions?.match(a);
     if(!available.has(hit))continue;
     const id=canonical(hit);
     if(manual.has(id)||excluded.has(id)||found.has(id))continue;
     found.add(id);added.add(id);
     owned.set(id,['a:'+a.kind+':'+a.model]);
     if(seeded&&s.ramValid&&a.kind==='loot'&&a.fresh)picked.add(id);
   }
   if(s.ramStable&&s.ramValid&&!s.baseline)seeded=true;
   if(s.ramValid)lastRam=raw;
   else lastRam=null;
   previousStats=validStats&&!s.baseline&&!decreased?{done,missing:new Set([...verified].filter(h=>!done.has(h)))}:null;
   // A box and its card can be reported together. The route accepts only its current stop.
   if(removed.size||statDrop)picked.clear();
   const before=JSON.stringify(disk.trackedV2);
   store();
   return {...finish(),observations,metadata:before!==JSON.stringify(disk.trackedV2)};
 }
 // Import is a positive observation for this playthrough only. An absent
 // record cannot revoke a find; explicit manual exclusions always win.
 function importSave(ids){
   const added=[];
   for(const raw of ids){
     const id=canonical(raw);
     if(!available.has(id)||excluded.has(id)||found.has(id))continue;
     found.add(id);owned.set(id,['a:save']);added.push(id);
   }
   if(added.length)store();
   return added;
 }
 return {manual:manualEdit,apply,importSave};
}
