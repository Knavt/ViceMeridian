import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {brotliDecompressSync} from 'node:zlib';
import {merge,applyRevision} from './collections.mjs';
import {installPack} from './packs.mjs';

const read=name=>fs.readFileSync(new URL(name,import.meta.url));
const loader=read('./database.js').toString('utf8');
const manifest=JSON.parse(read('../../updates/map-db.json'));
const db=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
if(manifest.revision>=10){
 const {titles,layer}=db.catalog;
 const ru=id=>titles.pool[titles.ids[id]][1];
 assert.match(ru('og6_under-the-bridge-039'),/Западный.*Сапутка/);
 assert.notEqual(ru('og6_under-the-bridge-039'),ru('og6_under-the-bridge-044'));
 assert.match(ru('og6_under-the-bridge-057'),/Северный.*восточной/);
 assert.match(ru('og6_under-the-bridge-077'),/Южный.*восточной/);
 assert.match(ru('og6_under-the-bridge-163'),/Западный.*Мариана/);
 for(const id of ['og6_parking-garage-006','og6_stunt-jump-094'])assert.match(ru(id),/центре Вайс-Сити/);
 for(const id of ['og6_parking-garage-009','og6_stunt-jump-075'])assert.match(ru(id),/Оушен-Бич/);
 assert.equal(layer.items.find(p=>p.id==='og6_card-los-santos-corkers-002').r,'Hamlet');
}
const keys=['catalog','pois','descriptions','labels_es','county_borders','i18n_en','streets'];
const older={...manifest,revision:manifest.revision-1,digest:'0'.repeat(64)};
async function session(reply,embedded=older){
 const urls=[];
 const ctx=vm.createContext({vmBuiltin:embedded,DATA_BASE:'/data/',fetch:async url=>{
   urls.push(url);
   if(url==='/data/catalog/current.json')return reply();
   return {ok:true,json:async()=>url};
 }});
 const result=await vm.runInContext(loader+'\nPromise.all([databaseInfo,...'+JSON.stringify(keys)+'.map(vmData)])',ctx);
 assert.equal(urls.filter(u=>u==='/data/catalog/current.json').length,1);
 return {info:result[0],tables:Array.from(result.slice(1)),urls};
}
const response=d=>()=>({status:200,json:async()=>d});
const remote=await session(response(db));
assert.deepEqual(remote.urls,['/data/catalog/current.json']);
assert.equal(remote.info.digest,manifest.digest);
assert.equal(remote.info.remote,true);
for(const [i,k] of keys.entries())assert.equal(remote.tables[i],db[k]);
for(const [reply,base] of [
 [()=>({status:204})],[()=>{throw Error('offline')}],
 [()=>({status:200,json:()=>JSON.parse('bad')})],
 [response({...db,compat:'incompatible'})],[response({...db,streets:null})],
 [response({...db,schema:2})],[response(db),manifest],
 [response(db),{...manifest,revision:manifest.revision+1}]
]){
 const local=await session(reply,base);
 assert.equal(local.info.remote,false);
 assert.equal(local.info.digest,(base||older).digest);
 assert.deepEqual(local.tables,keys.map(k=>'./'+k+'.json'));
}
// An offline build must render exactly the same data as its published snapshot.
for(const key of keys)assert.equal(read('./ui/'+key+'.json').toString(),JSON.stringify(db[key]),key);
const review20=manifest.revision>=20?read('../../docs/coordinates-20.tsv').toString().trimEnd().split(/\r?\n/).slice(1).map(s=>s.split('\t')):[];
const mergedBoxes=new Map(review20.filter(r=>r[1]==='merge'&&r[2].startsWith('safe_')).map(r=>[r[2],r[3]]));
if(manifest.revision>=8){
 const audit=read('../../docs/heights-8.tsv').toString().trim().split(/\r?\n/).slice(1).map(line=>line.split('\t'));
 const keys=new Set(audit.map(([id])=>id));
 assert.equal(keys.size,4621);
 assert.equal(audit.length,keys.size);
 assert.equal(audit.filter(row=>row[4]!==row[5]).length,32);
 if(manifest.revision>=9){
   const changes=read('../../docs/heights-9.tsv').toString().trim().split(/\r?\n/).slice(1);
   const byId=new Map(audit.map(row=>[row[0],row]));
   assert.equal(changes.length,5);
   for(const line of changes){
     const [id,x,y,z,previous,next,source]=line.split('\t'),row=byId.get(id);
     assert(row&&source,id);
     assert.deepEqual([row[1],row[2],row[3],row[5]],[x,y,z,previous],id);
     row[5]=next;
   }
 }
 for(const personal of [new Set(),keys]){
   const {pois,catalog:b}=structuredClone(db);
   const result=merge(pois,b.layer,b.tracker.weapons,personal);
   applyRevision(pois,result,b.revision,personal);
   installPack(pois,b.patch,personal);
   const pins=new Map(pois.items.map(p=>[p.id,p]));
   for(const [id,x,y,z,,surface,ref] of audit){
     // The same native chest can have a second, named guide pin.
     if(manifest.revision>=17&&!personal.has(id)&&
        (mergedBoxes.has(id)||['safe_-2088_720','safe_-2090_779','safe_-2449_6455'].includes(id))){
       const q=pins.get(result.aliases.get(id));
       assert(q&&q.sf==='yellow'&&Math.hypot(q.x-x,q.y-y)<.2,id);
       assert.equal(q.gameZ,+z,id);
       continue;
     }
     const p=pins.get(id);
     assert(p&&ref,id);
     if(personal.has(id))assert.equal(p.gameZ,undefined,id);
     else assert.deepEqual([p.x,p.y,p.gameZ,p.mapZ??p.z],[+x,+y,+z,+surface],id);
   }
 }
}
if(manifest.revision>=11){
 const changes=read('../../docs/heights-11.tsv').toString().trimEnd().split(/\r?\n/).slice(1).map(row=>row.split('\t'));
 const heights=new Set(changes.map(([id])=>id));
 assert.equal(changes.length,39);
 assert.equal(heights.size,changes.length);
 const golf='v_0xa89e2559_-279_3736';
 assert.deepEqual(changes.filter(row=>row[4]!==row[5]).map(row=>row[0]),[golf]);
 const pairs=[
   ['og6_vehicle-spawn-029','og6_standout-vehicle-290'],
   ['og6_cocaine-flamingo-022','og6_cocaine-flamingo-020']
 ];
 for(const personal of [new Set(),new Set([...heights,...pairs.flat()])]){
   const {pois,catalog:b}=structuredClone(db);
   const result=merge(pois,b.layer,b.tracker.weapons,personal);
   applyRevision(pois,result,b.revision,personal);
   installPack(pois,b.patch,personal);
   const pins=new Map(pois.items.map(p=>[p.id,p]));
   for(const [id,x,y,gameZ,prev,mapZ,sources,surface,,gx,gy,lx,ly,lz] of changes){
     const p=pins.get(id);
     assert(p&&sources.includes('GTAVIMap/')&&sources.includes('Leonida Map 3.1.1/'),id);
     assert([x,y,gameZ,prev,mapZ,gx,gy,lx,ly,lz].every(v=>v.trim()&&Number.isFinite(+v)),id);
     assert(Math.hypot(gx-x,gy-y)<=.25&&Math.hypot(lx-gx,ly-gy)<=.075&&Math.abs(gameZ-lz)<=.050001,id);
     if(personal.has(id))assert.equal(p.gameZ,undefined,id);
     else assert.deepEqual([p.x,p.y,p.gameZ,p.mapZ??p.z],[+x,+y,+gameZ,+mapZ],id);
     if(id===golf){
       assert.deepEqual([+prev,+mapZ,+gameZ],[19.2,7.639,8.729999542236328]);
       assert(surface.includes('bld/c_-1_-2.bin'));
       if(personal.has(id))assert.equal(p.mapZ??p.z,+prev);
     }
   }
   for(const [from,to] of pairs){
     assert(pins.has(to));
     assert.equal(pins.has(from),personal.has(from));
     assert.equal(result.aliases.get(from),personal.has(from)?undefined:to);
   }
   // Possible card locations are not confirmed editions, even after a source withdraws them.
   for(const id of ['og6_card-legends-of-ratface-011','og6_card-liberty-city-wrath-008']){
     assert.equal(pins.get(id).sf,'unassigned');
     assert(!pins.get(id).cardKey&&!result.aliases.has(id));
   }
 }
}
if(manifest.revision>=19){
 const rows=read('../../docs/coordinates-19.tsv').toString().trimEnd().split(/\r?\n/).slice(1).map(s=>s.split('\t'));
 const ids=new Set(rows.map(row=>row[0]));
 assert.equal(ids.size,415);
 assert.equal(rows.length,ids.size);
 assert.deepEqual(['XYZ','Z','alias','text'].map(action=>rows.filter(r=>r[1]===action).length),[78,228,6,103]);
 for(const personal of [new Set(),ids]){
   const {pois,catalog:b}=structuredClone(db);
   const result=merge(pois,b.layer,b.tracker.weapons,personal);
   applyRevision(pois,result,b.revision,personal);
   installPack(pois,b.patch,personal);
   const pins=new Map(pois.items.map(p=>[p.id,p]));
   for(const [id,kind,primary,oldX,oldY,oldMapZ,oldGameZ,x,y,z,g,delta,evidence] of rows){
     assert(evidence&&id&&primary,id);
     if(kind==='alias'){
       assert.equal(result.aliases.get(id),personal.has(id)?undefined:primary,id);
       assert.equal(pins.has(id),personal.has(id),id);
       assert(pins.has(primary),primary);
       continue;
     }
     if(kind==='text')continue;
     if(mergedBoxes.has(id)&&!personal.has(id)){
       const target=mergedBoxes.get(id),q=pins.get(target);
       assert.equal(result.aliases.get(id),target);
       assert(q&&q.gameZ===+g&&Math.hypot(q.x-x,q.y-y)<.075,id);
       continue;
     }
     assert.equal(oldGameZ,'',id);
     assert.equal(Math.round(Math.hypot(x-oldX,y-oldY)*1000)/1000,+delta,id);
     if(kind==='Z')assert.deepEqual([x,y,z],[oldX,oldY,oldMapZ],id);
     const p=pins.get(id);
     assert(p,id);
     if(personal.has(id))assert.equal(p.gameZ,undefined,id);
     else assert.deepEqual([p.x,p.y,p.mapZ,p.gameZ],[+x,+y,+z,+g],id);
   }
 }
}
if(manifest.revision===20){
 assert.equal(review20.length,143);
 assert.equal(new Set(review20.map(r=>r[0])).size,143);
 assert.equal(mergedBoxes.size,49);
 assert.deepEqual(['keep','move','merge','remap'].map(a=>review20.filter(r=>r[1]===a).length),[54,32,50,7]);
 const {pois,catalog:b}=structuredClone(db);
 const result=merge(pois,b.layer,b.tracker.weapons);
 applyRevision(pois,result,b.revision);
 installPack(pois,b.patch,new Set());
 const pins=new Map(pois.items.map(p=>[p.id,p]));
 for(const [id,action,removed,target,,,,,x,y,mapZ,gameZ,ref,reason] of review20){
   const p=pins.get(target);
   assert(p&&ref&&reason,id);
   if(action==='merge'){
     assert(!pins.has(removed),removed);
     assert.equal(result.aliases.get(removed),target,removed);
   }
   if(action==='keep')continue; // Includes UI-specific positioning and separate GPS corrections.
   assert.deepEqual([p.x,p.y,p.mapZ??p.z,p.gameZ],[+x,+y,+mapZ,+gameZ],id);
 }
}
console.log('Verified one source per session, offline fallback and all seven embedded tables.');
