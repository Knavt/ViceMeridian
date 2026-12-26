import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {brotliDecompressSync} from 'node:zlib';
import {merge,applyRevision,resolveFound} from './collections.mjs';
import {installPack} from './packs.mjs';
import {makeActionIndex} from './sync.mjs';

// Exercise the published snapshot with its own revision, aliases and overlay.
const bytes=readFileSync(new URL('../../updates/map-db.br',import.meta.url));
const {pois:db,catalog:b}=JSON.parse(brotliDecompressSync(bytes));
const result=merge(db,b.layer,b.tracker.weapons);
applyRevision(db,result,b.revision);
installPack(db,b.patch,new Set());
const {scoopObjects}=b.revision,actions=makeActionIndex(db.items,scoopObjects);
const ids=new Map(db.items.map(p=>[p.id,p]));
const entries=Object.entries(scoopObjects);
assert.equal(entries.length,375);
assert.equal(new Set(entries.map(([,r])=>r[3])).size,entries.length);
for(const [id,[x,y,z]] of entries){
 const p=ids.get(id);
 assert.equal(p.c,'og6_scoop',id);
 assert(Math.hypot(p.x-x,p.y-y)<=.1,id);
 for(const fresh of [true,false]){
   const event={kind:'loot',model:'30c4edff75b22870',x,y,z,fresh};
   assert.equal(actions.match(event),id,id);
 }
}
for(const [old,primary] of [['420','171'],['312','209'],['320','048']]){
 const id='og6_scoop-container-'+old,key='og6_scoop-container-'+primary;
 assert.deepEqual([...resolveFound([id,key],result.aliases)],[key]);
 assert(!ids.has(id)&&ids.has(key));
}
const cars=db.items.filter(p=>p.c==='veh_raros'&&p.requires?.some(id=>ids.get(id)?.c==='og6_scoop'));
assert.equal(cars.length,17);
for(const car of cars){
 const [container]=car.requires;
 assert(ids.get(container).unlocks.includes(car.id));
 assert(!resolveFound([container],result.aliases).has(car.id));
}
console.log('PASS 375 SCOOP objects, 3 aliases and 17 independent vehicle prerequisites');
