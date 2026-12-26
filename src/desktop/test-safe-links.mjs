import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {merge,applyRevision,resolveFound,inSubfilter} from './collections.mjs';

const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const db=json('../../data/pois.json');
const originals=new Map(db.items.map(p=>[p.id,{...p}]));
const result=merge(db,json('../../data/open-map.json'),json('tracker/weapons.json'));
const revision=json('../../data/revision2.json');
for(const p of db.items.filter(p=>p.safeLabel)){
 const raw=originals.get(p.id);
 assert.equal(p.mapZ,raw.mapZ??raw.z);
}
applyRevision(db,result,revision);
const pairs=result.merged.filter(m=>m[3]==='safe-code');
assert.equal(pairs.length,14);
const points=new Map(db.items.map(p=>[p.id,p]));
for(const [id,key] of pairs){
 const a=originals.get(id),b=originals.get(key),p=points.get(id);
 assert.deepEqual([a.x,a.y,a.code],[b.x,b.y,b.code]);
 assert.equal(p.safeLabel.id,key);
 assert.equal(p.mapZ,revision.positions[id]?.z??a.mapZ??a.z);
 assert.ok(!points.has(key)&&p.code===a.code&&p.n===b.n);
 assert.ok(inSubfilter(p,'claves')&&inSubfilter(p,'grandes')&&inSubfilter(p,'all'));
 assert.ok(!inSubfilter(p,'cofres'));
 for(const ids of [[key],[id],[id,key]])assert.deepEqual(resolveFound(ids,result.aliases),new Set([id]));
}
const safes=db.items.filter(p=>p.c==='cajas_fuertes');
const cat=db.categories.find(c=>c.id==='cajas_fuertes');
assert.equal(cat.count,safes.length);
for(const sf of cat.subfilters)assert.equal(sf.count,safes.filter(p=>inSubfilter(p,sf.id)).length);
for(const [id,target] of [['039','safe_-3476_-4564'],['336','safe_-8779_-6756']]){
 const source='og6_safe-'+id,p=points.get(target);
 assert.equal(result.aliases.get(source),target);
 assert.ok(p.alt.d.includes(p.code)&&p.extraCat==='og6_safe');
}
assert.ok(points.has('safe_-289_2214')&&points.has('og6_safe-140'));
function fixture(delta,personal=[],ambiguous=false){
 const a={id:'a',x:10,y:15,z:12,code:'0123',c:'cajas_fuertes',sf:'grandes'};
 const b={...a,id:'b',sf:'claves',z:1,...delta};
 const test={categories:[{id:a.c}],groups:[],items:[a,b]};
 if(ambiguous)test.items.push({...b,id:'c'});
 return merge(test,{categories:[],groups:[],items:[]},{},new Set(personal)).aliases;
}
assert.equal(fixture({}).get('b'),'a');
assert.equal(fixture({},['b']).get('a'),'b');
assert.equal(fixture({},['a','b']).size,0);
assert.equal(fixture({code:'123'}).size,0);
assert.equal(fixture({x:10.1}).size,0);
assert.equal(fixture({},[],true).size,0);
console.log('PASS safe aliases, filter counts, heights, progress, conflicts and personal edits');
