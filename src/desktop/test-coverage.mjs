import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {collect,merge,resolveFound,applyRevision} from './collections.mjs';
import {makeActionIndex} from './sync.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const json=p=>JSON.parse(read(p));
const db=json('../../data/pois.json'),layer=json('../../data/open-map.json');
const t=json('tracker/ids.json');
t.weapons=json('tracker/weapons.json');
const lua=read('../../mod/leonida_stats.luau');
const watched=new Set([...lua.split('local WATCH:')[0].matchAll(/0x[\dA-F]{8}/gi)].map(m=>Number(m[0])));
for(const h of Object.keys(t.stat))assert(watched.has(+h),h);
for(const h of Object.values(t.weapons).flat())assert(watched.has(parseInt(h,16)),h);
const rev=json('../../data/revision2.json');
Object.assign(t.lookup,rev.lookup);
const items=[...db.items,...layer.items,...rev.items],available=new Set(items.map(p=>p.id));
const {aliases}=applyRevision(db,merge(db,layer,t.weapons),rev);
const inventoryOnly=json('tracker/inventory.json');
for(const [id,kits] of Object.entries(inventoryOnly)){
 assert(available.has(id)&&!t.weapons[id],id);
 for(const kit of kits)assert(watched.has(parseInt(kit,16)),kit);
}
Object.assign(t.weapons,inventoryOnly);
t.actions=makeActionIndex(db.items);
assert.equal(t.actions.deliveries.size,19);
for(const m of lua.match(/for _, name in \{ "tempesta"[^}]+/)[0].matchAll(/"([\w]+)"/g)){
 const id=t.actions.match({kind:'randy',model:m[1]});
 assert(id&&items.find(p=>p.id===id)?.n.includes('Randy'),m[1]);
}
const run=(found,done)=>collect({playing:true,events:[],found,done},t,available);
for(const [hex,id] of [['69818e68','collectible-card-101'],['d0a624a5','card-vice-city-club-de-futbol-026'],['e23e1294','card-vice-city-club-de-futbol-025']]){
 assert.deepEqual([...run({[parseInt(hex,16)]:1},[])],['og6_'+id]);
}
const flags=run(Object.fromEntries(Object.keys(t.lookup).map(k=>[k,1])),[]);
const inventory=run({},Object.values(t.weapons).flat());
const stats=run({},Object.keys(t.stat).map(h=>(+h).toString(16).padStart(8,'0')).filter(h=>!Object.values(t.weapons).flat().includes(h)));
const all=resolveFound([...flags,...stats,...inventory],aliases);
assert.equal(all.size,2066);
assert.deepEqual([...run({[0x3d3c36d9]:1},[])],['og6_meteorite-092']);
assert.deepEqual([...run({[0x95e98a8c]:1},[])],['og6_meteorite-326']);
assert.deepEqual([...run({[0xbb37d528]:1},[])],[]);
assert(!all.has('og6_meteorite-327'));
assert.deepEqual(t.known['og6_meteorite-327'],['meteorite',-8796.01,-6758.852]);
assert.equal(collect({playing:true,found:{[0xbb37d528]:1},events:[
 [0xbb37d528,-8774.167,-6755.377,['meteorite']]
]},t,available).size,0);
for(const [key,id] of Object.entries({
 1948671635:'og6_treasure-046',3997556639:'og6_treasure-047',2733656589:'og6_treasure-048',
 3754494715:'og6_waink-landmark-017',1501662632:'og6_mural-003',2618750160:'og6_mural-004',2925468000:'og6_mural-002'
}))assert.deepEqual([...run({[key]:1},[])],[id]);
// The pickup flag and inventory kit both identify the same Crabshack VF5.
assert.equal(t.lookup[parseInt('9da186b7',16)],'og6_weapon-spawn-024');
assert.deepEqual(t.weapons.uw_sec_smg_blood,['9da186b7']);
assert.deepEqual([...resolveFound(run({[parseInt('9da186b7',16)]:1},['9da186b7']),aliases)],['uw_sec_smg_blood']);
assert(!run({},['a8151ff9']).has('og6_weapon-spawn-066'));
assert(run({},['a8151ff9','95ce7b6c']).has('og6_weapon-spawn-066'));
assert.deepEqual([...run({},['a9d4522f'])],['og6_unique-weapon-097']);
console.log('Live object candidates:',t.actions.containers.size-t.actions.blocked.size,'Randy:',t.actions.deliveries.size);
console.log('Source category | collection | activity | inventory');
for(const c of db.categories){
 const group=items.filter(p=>p.c===c.id);
 const counts=[flags,stats,inventory].map(set=>group.filter(p=>set.has(p.id)).length);
 if(counts.some(Boolean))console.log(c.id,counts.join(' | '));
}
console.log('Unique markers with a direct mapping:',all.size);
