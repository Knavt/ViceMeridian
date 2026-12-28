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
     const p=pins.get(id);
     assert(p&&ref,id);
     if(personal.has(id))assert.equal(p.gameZ,undefined,id);
     else assert.deepEqual([p.x,p.y,p.gameZ,p.mapZ??p.z],[+x,+y,+z,+surface],id);
   }
 }
}
console.log('Verified one source per session, offline fallback and all seven embedded tables.');
