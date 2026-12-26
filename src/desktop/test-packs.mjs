import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {validatePack,installPack,previewPack,loadPacks,empty} from './packs.mjs';
import {merge,applyRevision} from './collections.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url)));
const db=read('../../data/pois.json'),pack=read('../../updates/catalog-v2.json');
const result=merge(db,read('../../data/open-map.json'),read('tracker/weapons.json'));
applyRevision(db,result,read('../../data/revision2.json'));
const index=new Map(db.items.map(p=>[p.id,{...p}]));
const change=fn=>{const p=structuredClone(pack);fn(p);return p};
assert.equal(previewPack(pack,empty,index).length,pack.moves.length+pack.add.length);
// Recheck both v2.1 -> v2.2 and v2.2 -> v2.3. An existing profile keeps its
// installed overlay until the user accepts the proposed move.
const v22=change(p=>{p.version=2;p.moves=p.moves.slice(0,409)});
Object.assign(v22.add.find(p=>p.id==='og6_scoop-container-417'),{x:1969,y:-1034,z:0.18});
const v21=structuredClone(v22);
v21.version=1;v21.moves=v21.moves.filter(m=>m.id!=='og6_card-right-wing-005');
assert.equal(pack.version,3);
const moved=previewPack(pack,v22,index);
assert.equal(moved.length,1485);
assert(moved.some(({p})=>p.id==='og6_scoop-container-417'));
assert.equal(v21.moves.length,408);
assert.deepEqual(previewPack(v22,v21,index).map(m=>m.p.id),['og6_card-right-wing-005']);
assert.deepEqual(loadPacks(JSON.stringify({active:v21,previous:empty}),pack,index).active,v21);
for(const bad of [
 p=>p.base='old',p=>p.moves[0].x=NaN,p=>p.moves[0].x+=125,
 p=>p.moves.push(p.moves[0]),p=>p.moves[0].id='missing',p=>delete p.moves[0].z,
 p=>p.add[0].id=index.keys().next().value,p=>p.add[0].n='<b>bad</b>',
 p=>p.add[0].c='bogus',p=>p.add[0].gameZ=5,p=>p.add[0].z=-100,
 p=>p.add[0].id='../file',p=>p.extra=true,p=>p.version=-1
])assert.throws(()=>validatePack(change(bad),index));
const next=change(p=>{p.version++;p.moves[1].x+=1});
assert.throws(()=>previewPack(pack,pack,index));
assert.throws(()=>previewPack(change(p=>{p.version++;p.add.pop()}),pack,index));
assert.equal(previewPack(next,pack,index).length,1);
for(const [active,previous] of [[next,pack],[pack,next],[empty,pack]]){
 const saved=JSON.stringify({active,previous});
 assert.deepEqual(loadPacks(saved,pack,index),{active,previous});
 assert(loadPacks(saved.slice(0,-2),pack,index).recovered);
}
const mismatch=new Map(index);
mismatch.delete(pack.moves[0].id);
assert.equal(loadPacks(null,pack,mismatch).active.version,0);
const protectedId=pack.moves[0].id;
const kept=installPack(db,pack,new Set([protectedId]));
assert.equal(kept,1);
assert.deepEqual(db.items.find(p=>p.id===protectedId),index.get(protectedId));
assert.equal(db.total,read('../../data/catalog.lock.json').points);
assert.equal(db.items.filter(p=>p.c==='og6_scoop').length,419);
assert.equal(new Set(db.items.map(p=>p.id)).size,db.total);
for(const c of db.categories)assert.equal(c.count,db.items.filter(i=>i.c===c.id||i.extraCat===c.id).length);
console.log('PASS marker pack, preview, corrupted data, rollback, protected positions',db.total);
