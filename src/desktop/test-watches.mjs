import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {collect,applyRevision,merge} from './collections.mjs';
import {makeProgressSync} from './sync.mjs';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const db=json('../../data/pois.json'),revision=json('../../data/revision2.json');
const merged=applyRevision(db,merge(db,json('../../data/open-map.json'),json('tracker/weapons.json')),revision);
const points=new Map(db.items.map(p=>[p.id,p])),available=new Set([...points.keys(),...merged.aliases.keys()]);
const t=json('tracker/ids.json');
Object.assign(t.known,revision.known);
Object.assign(t.lookup,revision.lookup);
t.weapons={};
const watch=n=>'og6_luxury-watch-'+n;
const base={playing:true,ramValid:true,ramStable:true,found:{},events:[],done:[]};
const hit=packet=>[...collect({...base,...packet},t,available)];
assert.equal(new Set(Object.values(t.lookup).filter(id=>id.startsWith('og6_luxury-watch-'))).size,29);
for(const [flag,n] of [[0x13495f7d,'019'],[0x5d61cca2,'011'],[0x103f325e,'034'],[0x42fbd06c,'031']])
 assert.deepEqual(hit({found:{[flag]:1}}),[watch(n)]);
const office=points.get(watch('019'));
assert.deepEqual([office.x,office.y,office.mapZ,office.gameZ],[-2313.282,693.126,9.403,4.081724166870117]);
const names=json('../../data/game-names.json');
assert.match(names.pool[names.ids[office.id]][1],/Crowex Octane «Мидас»/);
assert.match(names.notes[office.id][1],/столе/);
for(const n of ['011','019','030','031','034','042','045','048','049']){
 const p=points.get(watch(n));
 assert(Number.isFinite(p.gameZ)&&Number.isFinite(p.mapZ));
 assert.deepEqual(t.known[p.id],['watch',p.x,p.y]);
}
const h=0x567a773d,found={[h]:1};
assert.deepEqual(hit({found}),[]);
for(const n of ['030','043','045','048','049']){
 const {id,x,y}=points.get(watch(n));
 assert.deepEqual(hit({found,events:[[h,x,y,['watch']]]}),[id]);
}
assert.deepEqual(hit({found,events:[[h,2068.83,1976.49,['watch']]]}),[]);
const reward=['5fe3c3ea','8544f3fa','9654ebf3'];
const weapon=['5fe3c3ea','28c1baf5','fd6b9053'];
for(const excluded of [[],[office.id]]){
 const disk={trackedV2:{excluded}},marks=new Set();
 const tracker=makeProgressSync(disk,marks,id=>id,t,available,collect);
 for(const rows of [[weapon],[['5fe3c3ea','8544f3fa','709d847a']],[['00000000',...reward.slice(1)]],
    [['5fe3c3ea','12345678','9654ebf3']],[reward,[reward[0],reward[1],weapon[2]]]]){
   tracker.apply({...base,valuables:rows});assert.equal(marks.size,0);
 }
 tracker.apply({...base,baseline:true,valuables:[reward]});assert.equal(marks.size,0);
 const result=tracker.apply({...base,valuables:[weapon,reward]});
 assert.equal(result.picked.size,0);
 tracker.apply(base);
 assert.deepEqual([...marks],excluded.length?[]:[office.id]);
}
console.log('PASS watch coordinates, direct flags, shared beach locations, warehouse reward and manual exclusions');
