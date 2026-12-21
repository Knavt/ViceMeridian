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
     const absent=keys.length>0&&keys.every(key=>{
       const h=key.slice(1);
       return key[0]==='r'?s.ramStable&&s.ramValid&&!raw[h]:verified.has(h)&&!done.has(h);
     });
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
   if(s.ramStable&&s.ramValid&&!s.baseline)seeded=true;
   if(s.ramValid)lastRam=raw;
   else lastRam=null;
   if(removed.size||added.size!==1)picked.clear();
   const before=JSON.stringify(disk.trackedV2);
   store();
   return {...finish(),metadata:before!==JSON.stringify(disk.trackedV2)};
 }
 return {manual:manualEdit,apply};
}
