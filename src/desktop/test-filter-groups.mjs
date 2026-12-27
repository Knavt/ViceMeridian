import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {merge,applyRevision} from './collections.mjs';
import {installPack} from './packs.mjs';
import {groupMarkers,isProgressPoint} from './marker-groups.mjs';
import {addFilterGroups} from './filter-groups.mjs';
import {toggleChoice,migrateAtms,restoreChoices} from './filter-selection.mjs';
import {markerIndex} from './map-index.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url));
const {pois,catalog}=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
const {aliases}=mergeAndInstall();
function mergeAndInstall(){
 const result=merge(pois,catalog.layer,catalog.tracker.weapons);
 applyRevision(pois,result,catalog.revision);
 installPack(pois,catalog.patch,new Set());
 return result;
}
const byId=rows=>new Map(rows.map(p=>[p.id,p]));
const {categories,items}=groupMarkers(pois.categories,pois.items);
const source=byId(categories),tracked=new Map(items.map(p=>[p.id,isProgressPoint(p,source)]));
const original=items.map(p=>[p.id,p.x,p.y,p.mapZ??p.z]);
const dual=items.filter(p=>p.c==='og6_towatm'&&p.extraCat==='atms');
const towIds=new Set(items.filter(p=>p.c==='og6_towatm').map(p=>p.id));
assert.equal(dual.length,8);
assert.equal(towIds.size,121);

addFilterGroups(categories,items);
const cats=byId(categories),points=byId(items);
assert.equal(cats.size,68);
assert(!cats.has('og6_towatm'));
assert.equal(points.size,12220);
assert.deepEqual(items.map(p=>[p.id,p.x,p.y,p.mapZ??p.z]),original);
assert.deepEqual(items.map(p=>isProgressPoint(p,cats)),[...tracked.values()]);
const progress=markerIndex(items,p=>isProgressPoint(p,cats)).counts(new Set());
const cards=items.filter(p=>p.c==='og6_card');
assert.equal(progress.trackTotal-cards.length+cats.get('og6_card').size,11164);
assert.equal(items.length-progress.trackTotal,943);

const sizes=id=>Object.fromEntries(cats.get(id).subfilters.map(s=>[s.id,s.count]));
const old={cats:['og6_towatm']};
migrateAtms(old);migrateAtms(old);
assert.deepEqual(old,{cats:['atms'],sub:[['atms','atm_towable']]});
const both={cats:['atms','og6_towatm'],sub:[]};
migrateAtms(both);assert.deepEqual(both,{cats:['atms'],sub:[]});
const selected=new Set(old.cats),choices=restoreChoices([...old.sub,['guaridas',['unknown']]],cats);
assert.deepEqual([...choices],old.sub);
toggleChoice(selected,choices,'atms','atm_standard');
const snapshot=new Map(choices);
toggleChoice(selected,choices,'atms','atm_towable');
assert.deepEqual(snapshot.get('atms'),['atm_standard','atm_towable']);
assert.equal(choices.get('atms'),'atm_standard');
toggleChoice(selected,choices,'atms','atm_standard');
assert(!selected.has('atms')&&!choices.has('atms'));
assert.deepEqual(sizes('atms'),{atm_standard:352,atm_towable:121});
assert.deepEqual(sizes('guaridas'),{
 gang_king:3,gang_kolt:5,gang_m7:2,gang_polilla:2,gang_final:4,
 gang_s4s:5,gang_ptt:3,gang_guardia:3,gang_criminal:13,gang_other:3
});
for(const id of ['atms','guaridas']){
 const cat=cats.get(id),rows=items.filter(p=>p.c===id);
 assert.equal(cat.count,rows.length);
 assert.equal(cat.subfilters.reduce((n,s)=>n+s.count,0),rows.length);
 for(const s of cat.subfilters){
   assert.equal(s.names.length,4);
   assert(s.names.every(name=>name.trim()));
   assert.equal(s.count,rows.filter(p=>p.sf===s.id).length);
 }
}
assert.equal(cats.get('atms').count,473);
assert.equal(cats.get('guaridas').count,43);
assert(!items.some(p=>p.c==='og6_towatm'||p.extraCat==='og6_towatm'||p.extraCat==='atms'));
for(const p of items.filter(p=>p.c==='atms')){
 assert.equal(p.trackable,tracked.get(p.id));
 assert.equal(p.sf,towIds.has(p.id)?'atm_towable':'atm_standard',p.id);
}
assert(dual.every(p=>p.sf==='atm_towable'&&!p.extraCat));

const [groups,operations]=Function(read('beta-story.js')+';return [vmStoryGroups,vmStoryOperations]')();
assert.equal(operations.length,39);
for(const [,key,,pin] of operations){
 const p=points.get(aliases.get(pin)||pin);
 assert.equal(p.sf,'gang_'+key.toLowerCase(),pin);
 assert.equal(cats.get('guaridas').subfilters.find(s=>s.id===p.sf).names.join('|'),groups[key]);
}
assert.equal(points.get('cmp_cmp_ptty_illegal_goods_store').sf,'gang_ptt');
assert.equal(points.get('v_0x8649cd48_-2951_-6370').trackable,false);
assert.equal(points.get('og6_gang-operation-046').sf,'gang_other');

// Confirm the same faction when a personal edit keeps a source pin separate.
const separate=[...aliases].filter(([id])=>id.startsWith('og6_gang-operation-'))
 .map(([id,primary])=>({id,primary,c:'guaridas'}));
addFilterGroups([{id:'guaridas'}],separate);
for(const p of separate)assert.equal(p.sf,points.get(p.primary).sf,p.id);

const before=JSON.stringify([categories,items]);
addFilterGroups(categories,items);
assert.equal(JSON.stringify([categories,items]),before);
const fixtures=[
 {id:'standard',c:'atms',x:1,y:2},
 {id:'tow',c:'og6_towatm',x:1,y:2},
 {id:'manual',c:'og6_towatm',trackable:false},
 {id:'unknown',c:'guaridas',n:'Kingfishers'}
];
addFilterGroups([{id:'guaridas'},{id:'atms',trackable:false},{id:'og6_towatm',trackable:true}],fixtures);
assert.deepEqual(fixtures.map(p=>p.sf),['atm_standard','atm_towable','atm_towable','gang_other']);
assert.deepEqual(fixtures.slice(0,3).map(p=>p.trackable),[false,true,false]);
console.log('PASS 43 gang locations, 39 operations, 352 regular and 121 towable ATM pins, 11164 goals');
