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
     if(Math.hypot(a.x-p.x,a.y-p.y)>radius)continue;
     if(Number.isFinite(p.gameZ)&&Math.abs(p.gameZ-a.z)>2)continue;
     const ref=bindings.get(p);
     if(hit||exactOnly.has(p.id)||(ref&&aligned(p,ref)&&Math.abs(ref[2]-a.z)>2))return null;
     hit=p.id;
   }
   return hit;
 }
 return {containers,blocked,deliveries,match,isContainer:id=>containers.has(id)||aliases.has(id)};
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
 for(const [h,id] of Object.entries(tables.stat))if(!/^og6_(unique-weapon|weapon-spawn)-/.test(id))evidence(id,'v'+Number(h).toString(16).padStart(8,'0'));
 for(const [id,kits] of Object.entries(tables.weapons))for(const h of kits)evidence(id,'v'+h);
 let previous=new Set(found),lastRam=null,seeded=false;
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
   if(!s.playing){lastRam=null;seeded=false;return finish()}
   const raw=s.ramValid?s.found:{};
   const validStats=Array.isArray(s.done);
   const verified=new Set(validStats?s.checked||[]:[]);
   const done=new Set(s.done||[]);
   const observed=collect({...s,found:raw},tables,available);
   const current=new Set([...observed].map(canonical));
   // Event-only matches retain their hash so they survive subsequent event-free polls.
   const eventIds=new Map();
   if(s.ramValid)for(const e of s.events){
     const key=String(e[0]);
     if(!raw[key])continue;
     const hit=collect({playing:true,events:[e],found:{[key]:raw[key]},done:null},tables,available);
     for(const id of hit)eventIds.set(canonical(id),'r'+key);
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
   const decreased=lastRam&&Object.keys(lastRam).some(h=>(raw[h]||0)<lastRam[h]);
   if(s.baseline||!s.ramValid||decreased)seeded=false;
   for(const id of current){
     if(manual.has(id)||excluded.has(id))continue;
     const eventKey=eventIds.get(id);
     const keys=eventKey?[eventKey]:(sources.get(id)||[]).filter(k=>k[0]==='r'?raw[k.slice(1)]:done.has(k.slice(1)));
     if(!keys.length)continue;
     owned.set(id,keys);
     if(!found.has(id)){
       found.add(id);added.add(id);
       if(eventKey&&lastRam&&seeded&&!decreased&&!s.baseline&&s.events.length===1&&
          raw[eventKey.slice(1)]>(lastRam[eventKey.slice(1)]||0))picked.add(id);
     }
   }
   // Action observations are additive. Leaving draw distance is not a negative
   // reading, and rediscovering a looted object must never send a GPS waypoint.
   const actions=s.actions||[];
   if(!s.baseline&&!decreased)for(const a of actions){
     const hit=tables.actions?.match(a);
     if(!available.has(hit))continue;
     const id=canonical(hit);
     if(manual.has(id)||excluded.has(id)||found.has(id))continue;
     found.add(id);added.add(id);
     owned.set(id,['a:'+a.kind+':'+a.model]);
     if(a.kind==='loot'&&a.fresh&&actions.length===1&&s.events.length===0&&seeded&&s.ramValid)picked.add(id);
   }
   if(s.ramStable&&s.ramValid&&!s.baseline)seeded=true;
   if(s.ramValid)lastRam=raw;
   else lastRam=null;
   if(removed.size||added.size!==1)picked.clear();
   const before=JSON.stringify(disk.trackedV2);
   store();
   return {...finish(),metadata:before!==JSON.stringify(disk.trackedV2)};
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
