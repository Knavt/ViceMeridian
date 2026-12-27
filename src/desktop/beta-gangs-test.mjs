// In-memory tests. No VISE or player profile is accessed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {collect,merge,applyRevision} from './collections.mjs';
import {installPack} from './packs.mjs';
import {makeProgressSync} from './sync.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url));
const {pois,catalog}=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
const tables=catalog.tracker;
const merged=merge(pois,catalog.layer,tables.weapons);
applyRevision(pois,merged,catalog.revision);
installPack(pois,catalog.patch,new Set());
const canonical=id=>merged.aliases.get(id)||id;
const points=new Map(pois.items.map(p=>[p.id,p]));
const available=new Set([...points.keys(),...merged.aliases.keys()]);
const ops=Function(read('beta-story.js')+';return vmStoryOperations')();
const ui=read('collection-ui.js').toString();
const create=Function('makeProgressSync',ui.slice(ui.indexOf('function vmGangSync('),
 ui.indexOf('async function watchCollections('))+';return vmGangSync')(makeProgressSync);
const snapshot=(done,checked=done)=>({playing:true,found:{},events:[],done,checked,ramValid:true,ramStable:true});
const start=(disk={},found=new Set(),items=pois.items,source=tables)=>
 create(disk,found,canonical,source,available,collect,items,ops);
const original=structuredClone(tables.stat);
const existing=[],extra=[];
for(const [owner,,,pin,loot] of ops){
 const target=canonical(pin),p=points.get(target);
 assert.equal(p?.c,'guaridas',owner);
 assert(Object.values(loot).some(key=>{
   const anchor=points.get(canonical(key));
   return anchor&&anchor!==p&&Math.hypot(p.x-anchor.x,p.y-anchor.y)<=60;
 }),owner+' has no matching location');
 const shared=tables.stat[parseInt(owner,16)];
 if(shared)assert.equal(canonical(shared),target);
 (shared?existing:extra).push(owner);
 const disk={},found=new Set(),sync=start(disk,found);
 const result=sync.apply(snapshot([owner]));
 assert.deepEqual([...found],[target],owner);
 assert.deepEqual([...result.added],[target]);
 assert.deepEqual([...result.picked],[]);
 assert.deepEqual(disk.trackedV2.auto,[[target,['v'+owner]]]);
 assert.equal(sync.apply(snapshot([],null)).removed.size,0);
 assert.deepEqual([...sync.apply(snapshot([],[owner])).removed],[target]);
}
assert.equal(new Set(ops.map(r=>r[0])).size,39);
assert.equal(new Set(ops.map(r=>canonical(r[3]))).size,39);
const owners=ops.map(r=>r[0]);
const rescued=['4a01380e','06f093e8','f7cab3c1'];
const fixture=[...existing.slice(0,14),...rescued];
assert.equal(start().apply(snapshot(fixture)).added.size,17);
assert.equal(start().apply(snapshot(owners)).added.size,39);
for(const s of [snapshot(extra,null),snapshot(extra,[]),{...snapshot(extra),baseline:true},
                {...snapshot(extra),playing:false},{...snapshot([]),goals:{2:39}}]){
 assert.equal(start().apply(s).added.size,0);
}
const [key]=rescued,pin=canonical(ops.find(r=>r[0]===key)[3]);
for(const fake of [{c:'og6_card'},{x:NaN},{y:Infinity}]){
 const wrong=pois.items.map(p=>p.id===pin?{...p,...fake}:p);
 assert.equal(start({},new Set(),wrong).apply(snapshot([key])).added.size,0);
}
// Check proximity against the catalogue above. A personal coordinate edit
// must not break a valid owner binding in the player's copy of the map.
const adjusted=pois.items.map(p=>p.id===pin?{...p,x:p.x+95}:p);
assert.deepEqual([...start({},new Set(),adjusted).apply(snapshot([key])).added],[pin]);
const disk={},found=new Set(),sync=start(disk,found);
sync.apply(snapshot([key]));
found.delete(pin);sync.manual(found);
assert.equal(start(disk,found).apply(snapshot([key])).added.size,0);
assert.deepEqual(start(disk,found).importSave([pin]),[]);
assert.deepEqual(start().importSave([pin]),[pin]);
assert.deepEqual(tables.stat,original);
assert(read('release.cjs').toString().includes('if(vmGuard(s,status))return;const result=progressSync.apply(s);'));
assert(ui.includes('const result=progressSync.apply(s);'));
console.log('PASS gangs: 39 distinct operations, '+extra.length+' supplemental bindings, verification, manual veto, 17/39 fixture, isolated import');
