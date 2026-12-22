import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {merge,applyRevision,collect,resolveFound} from './collections.mjs';
import {place} from './heights.mjs';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const rev=json('../../data/revision2.json'),weapons=json('tracker/weapons.json'),layer=json('../../data/open-map.json');
const {descriptions,textIndex}=json('../../data/descriptions.json');
function load(version,personal=new Set()){
 const db=json('../../data/pois.json');
 const result=merge(db,layer,weapons,personal);
 if(version===2)applyRevision(db,result,rev,personal);
 return {...result,db,byId:new Map(db.items.map(i=>[i.id,i]))};
}
const old=load(1),now=load(2);
assert.equal(now.byId.size,13481);
assert.equal(now.byId.size,now.db.total);
assert.equal(old.byId.size,13526);
assert.equal(now.aliases.size,1088);
assert.equal(rev.audit.length,1062);
assert.equal(now.ambiguous.length,878);
for(const [a,b,,,,reason] of rev.audit){
 assert(old.ambiguous.some(x=>x[0]===a&&x[1]===b));
 assert(now.byId.has(a)&&now.byId.has(now.aliases.get(b)||b));
 if(reason.startsWith('weapon_')){
   assert.deepEqual(weapons[a],weapons[b]);
   assert.equal(now.byId.get(a).x,rev.positions[a].x);
 }
}
for(const [k,v] of old.aliases)assert.equal(now.aliases.get(k),v);
const same=now.merged.filter(t=>t[3]==='identical');
assert.equal(same.length,75);
const kept=load(2,new Set(same.map(t=>t[1])));
for(const [,id] of same)assert(kept.byId.has(id));
const protectedIds=new Set([...Object.keys(rev.positions),...Object.keys(rev.links)]);
const edited=load(2,protectedIds);
for(const id of protectedIds)assert.equal(edited.byId.get(id).x,old.byId.get(id).x);
const pos={x:1,y:2,mapZ:3,gameZ:4,headingRad:0,measuredAt:1},p={};
place(p,now.byId.get(Object.keys(rev.positions)[0]),pos);assert.deepEqual(p,pos);
const tables=json('tracker/ids.json');tables.weapons=weapons;
for(const k of Object.keys(rev.lookup))assert(!tables.lookup[k]);
Object.assign(tables.lookup,rev.lookup);
const ids=new Set([...now.byId.keys(),...now.aliases.keys()]);
const run=(found,done=[])=>resolveFound(collect({playing:true,events:[],found,done},tables,ids),now.aliases);
assert.equal(run(Object.fromEntries(Object.keys(rev.lookup).map(k=>[k,1]))).size,37);
assert.equal(run(Object.fromEntries(Object.keys(tables.lookup).map(k=>[k,1])),[...Object.keys(tables.stat).map(h=>(+h).toString(16).padStart(8,'0')),...Object.values(weapons).flat()]).size,1992);
for(const c of now.db.categories)assert.equal(c.count,now.db.items.filter(i=>i.c===c.id||i.extraCat===c.id).length);
for(const item of rev.items)assert([item.x,item.y,item.z].every(Number.isFinite)&&!item.estimated);
for(const item of [...json('../../data/pois.json').items,...layer.items,...rev.items])if(item.d)assert(descriptions[textIndex[item.id][0]]);
for(const row of descriptions)assert(row.length===4&&row.every(s=>s.trim()&&!/[<>]/.test(s)));
console.log('PASS v1/v2, 1062 decisions, protected edits, category counts, 1992 direct checks, 4 languages');
