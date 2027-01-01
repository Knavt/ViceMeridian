import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {collect,merge,applyRevision} from './collections.mjs';
import {installPack} from './packs.mjs';
import {makeProgressSync,readingTables} from './sync.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url));
const {pois,catalog}=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
const {tracker,revision}=catalog;
const merged=applyRevision(pois,merge(pois,catalog.layer,tracker.weapons),revision);
installPack(pois,catalog.patch,new Set());
const available=new Set([...pois.items.map(p=>p.id),...merged.aliases.keys()]);
Object.assign(tracker.lookup,revision.lookup);
Object.assign(tracker.known,revision.known);
const tables={...tracker,...readingTables(tracker,merged.aliases)};
const canonical=id=>merged.aliases.get(id)||id;
function profile(disk={},found=new Set(),ids=available,resolve=canonical){
 const sync=makeProgressSync(disk,found,resolve,tables,ids,collect);
 const send=(collectibles,extra={})=>sync.apply({playing:true,ramValid:false,baseline:false,
   events:[],found:{},done:null,collectibles,...extra});
 return {disk,found,send,sync};
}

// Independent edition list, including cards whose pins were merged with another marker.
const rows=read('../../docs/card-collections.tsv').toString().trim().split(/\r?\n/).slice(1).map(line=>line.split('\t'));
const hashes=rows.map(([, ,flag])=>flag.slice(2));
assert.equal(new Set(hashes).size,480);
const all=profile();
const batch=all.send(hashes);
assert.equal(batch.added.size,480);
assert.equal(batch.picked.size,0);
const evidence=new Map(all.disk.trackedV2.auto);
for(const [,edition,flag,id] of rows){
 assert.equal(revision.cards.keys[id],edition);
 assert(batch.added.has(canonical(id)),edition);
 assert.deepEqual(evidence.get(canonical(id)),['r'+Number(flag)],edition);
}
assert.equal(all.send(hashes).metadata,false);
for(const missing of [undefined,null,[],['6ba59690']]){
 const result=all.send(missing,{ramStable:true});
 assert.equal(result.changed,false);
 assert.equal(result.matched,480);
}

const funny='6ba59690',rider='18c5df20';
const blue=canonical('og6_card-ed-comics-026'),bronze=canonical('og6_card-los-santos-pounders-026');
const a=profile(),b=profile();
for(const flags of [{playing:false},{baseline:true},{ramValid:true}])assert.equal(a.send([funny],flags).changed,false);
for(const bad of [funny,{},[funny,funny],[funny,0],[funny,null],[funny,'00000000'],[funny,'ffffffff'],
  [funny,'18C5DF20'],[funny,'18c5df20x'],[funny,'018c5df2 '],[funny,'18c5df2'],
  [funny,...Array.from({length:1800},(_,i)=>(i+1).toString(16).padStart(8,'0'))]]){
 assert.equal(a.send(bad).changed,false);
}
// Shared counters and nearby events cannot resolve a location without RAM.
assert.equal(a.send(['01832c64'],{events:[[0x01832c64,341.668,4437.179,['magazine']]],found:{[0x01832c64]:1}}).changed,false);
assert.equal(profile({},new Set(),new Set()).send([funny]).changed,false);
assert.deepEqual(a.send([funny]).added,new Set([blue]));
assert.deepEqual(b.send([rider]).added,new Set([bronze]));
assert.deepEqual(a.found,new Set([blue]));
a.found.delete(blue);
a.found.add(bronze);
a.sync.manual(a.found);
const resumed=profile(structuredClone(a.disk),new Set(a.found));
assert.equal(resumed.send([funny,rider]).changed,false);
assert.deepEqual(resumed.found,new Set([bronze]));
assert.deepEqual(resumed.disk.trackedV2,{auto:[],manual:[bronze],excluded:[blue]});
assert.deepEqual(b.send([funny,rider]).added,new Set([blue]));
assert.deepEqual(b.send([funny],{ramValid:true,ramStable:true,found:{[0x18c5df20]:1}}).removed,new Set([blue]));
const alias=profile({},new Set(),available,id=>id==='og6_card-ed-comics-026'?'primary':id);
assert.deepEqual(alias.send([funny]).added,new Set(['primary']));
assert.deepEqual(alias.disk.trackedV2.auto,[['primary',['r'+0x6ba59690]]]);
// The Crabshack VF5 SMG is tracked by both its counter and inventory.
// Intermediate packets can report either source without the other.
{
 const gun='9da186b7',id=canonical(tables.lookup[0x9da186b7]),p=profile();
 assert.equal(id,'uw_sec_smg_blood');
 assert.deepEqual(p.send([gun],{done:[gun]}).added,new Set([id]));
 assert.equal(p.send(null,{done:[gun]}).metadata,false);
 assert.equal(p.send([gun],{done:null}).metadata,false);
 assert.equal(p.send(null,{done:[],checked:[gun]}).changed,false);
 assert(p.found.has(id));
 assert.deepEqual(p.send(null,{ramValid:true,ramStable:true,done:[],checked:[gun]}).removed,new Set([id]));
}
console.log('PASS 480 VISE card editions, exact evidence, packet validation, RAM priority, profiles and manual edits');
