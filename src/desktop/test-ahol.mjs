import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {collect} from './collections.mjs';
import {reconcileTrackedFlags,makeProgressSync} from './sync.mjs';
const read=f=>readFileSync(new URL(f,import.meta.url));
const t=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br'))).catalog.tracker;
const id=n=>'og6_ahol-street-art-'+String(n).padStart(3,'0');
const [chair,cone,pallet]=[id(115),id(105),id(67)];
const rows=read('../../docs/ahol-scans.tsv').toString().trim().split(/\r?\n/).slice(1).map(r=>r.split('\t'));
const ids=new Set(rows.map(r=>r[1]));
assert.equal(rows.length,112);
assert.equal(ids.size,112);
assert.equal(new Set(rows.map(r=>r[0])).size,112);
assert.deepEqual(new Set(rows.map(r=>r[2])),ids);
assert.equal(rows.filter(r=>r[1]!==r[2]).length,109);
assert.equal(Object.values(t.lookup).filter(v=>ids.has(v)).length,112);
const packet=hash=>({playing:true,ramStable:true,ramValid:true,found:{[hash]:1},events:[]});
const identity=x=>x;
const legacy=[];
for(const [hex,target,old,x,y] of rows){
 const hash=parseInt(hex,16);
 assert.equal(t.lookup[hash],target);
 const [kind,cx,cy]=t.known[target];
 assert.equal(kind,'streetart');
 assert(Math.hypot(x-cx,y-cy)<.35,target);
 for(const other of ids)if(other!==target){
   const [,ox,oy]=t.known[other];
   assert(Math.hypot(x-ox,y-oy)>33,other);
 }
 assert.deepEqual(collect(packet(hash),t,ids),new Set([target]));
 const disk={},found=new Set(),sync=makeProgressSync(disk,found,identity,t,ids,collect);
 sync.apply({...packet(hash),found:{}});
 sync.apply({...packet(hash),events:[[hash,+x,+y,['streetart']]]});
 assert.deepEqual(found,new Set([target]));
 assert.deepEqual(disk.trackedV2.auto,[[target,['r'+hash]]]);
 legacy.push([old,['r'+hash]]);
}
assert.equal(t.lookup[0xfe7b7ad4],cone);
assert.equal(t.lookup[0x2580d40a],chair);
assert.equal(t.lookup[0xb47a70db],pallet);
assert.equal(t.lookup[0x5403237e],id(86));
{
 const disk={trackedV2:{manual:[id(86)],auto:[[id(38),['r'+0x5403237e]]]},activity:[
   {id:id(86),on:true,auto:false},{id:id(38),on:true,auto:true}
 ]};
 const found=new Set([id(38),id(86)]);
 assert(reconcileTrackedFlags(disk,found,t.lookup,ids));
 assert.deepEqual(found,new Set([id(86)]));
 assert.deepEqual(disk.trackedV2.manual,[id(86)]);
 assert.deepEqual(disk.trackedV2.auto,[]);
 assert.deepEqual(disk.activity,[{id:id(86),on:true,auto:false}]);
}
const scan='r'+0xfe7b7ad4;
const migrate=(disk,found)=>reconcileTrackedFlags(disk,found,t.lookup,ids);
// All four permutation cycles at once, including a second start.
{
 const disk={trackedV2:{auto:legacy}},found=new Set(ids);
 assert(migrate(disk,found));
 assert.deepEqual(found,ids);
 for(const [target,[key]] of disk.trackedV2.auto)assert.equal(t.lookup[key.slice(1)],target);
 assert(!migrate(disk,found));
}
for(const state of ['normal','manual','excluded','import','collision','unknown']){
 const tracked={auto:[[chair,[scan]]],manual:[],excluded:[]};
 const disk={trackedV2:tracked,activity:[{id:chair,on:true,auto:true},{id:chair,on:false,auto:false}]},found=new Set([chair]);
 if(state==='manual'){tracked.manual.push(cone);found.add(cone)}
 if(state==='excluded')tracked.excluded.push(cone);
 if(state==='import')tracked.auto[0][1]=['a:save'];
 if(state==='collision'){found.add(cone);tracked.auto.push([cone,['r'+0xb47a70db]])}
 if(state==='unknown')tracked.auto[0][1]=['r1'];
 const unchanged=state==='import'||state==='unknown';
 assert.equal(migrate(disk,found),!unchanged);
 assert.equal(found.has(chair),unchanged);
 assert.equal(found.has(cone),!unchanged&&state!=='excluded');
 assert.equal(found.has(pallet),state==='collision');
 if(state!=='manual')assert.equal(disk.activity[0].id,unchanged?chair:cone);
 assert.equal(disk.activity.at(-1).id,chair);
 if(state==='manual'||state==='excluded')assert.deepEqual(tracked.auto,[]);
 assert(!migrate(disk,found));
}
{
 const disk={trackedV2:{auto:[[cone,[scan]]],excluded:[chair,pallet]},legacyAholGuard:{id:chair,key:scan,at:1}};
 const found=new Set([cone]);
 assert(migrate(disk,found));
 assert.deepEqual(disk.trackedV2.excluded,[pallet]);
 assert(!disk.legacyAholGuard);
 const sync=makeProgressSync(disk,found,identity,t,ids,collect);
 sync.apply(packet(0xfe7b7ad4));
 assert.deepEqual(found,new Set([cone]));
 sync.apply({...packet(0xfe7b7ad4),found:{[0xfe7b7ad4]:1,[0x2580d40a]:1}});
 assert.deepEqual(found,new Set([cone,chair]));
}
console.log('PASS 112 individual Ahol scan flags, 109 corrected mappings, migration cycles, manual marks, exclusions and real chair after cone.');
