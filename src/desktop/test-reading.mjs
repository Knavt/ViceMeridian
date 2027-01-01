// Real site fixtures. For shared editions the event and position are both required.
// A null expectation forbids assigning a different magazine nearby.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {collect,applyRevision,merge} from './collections.mjs';
import {makeProgressSync,readingTables,reconcileTrackedFlags} from './sync.mjs';
import {installPack} from './packs.mjs';
import {reviewMapPositions} from './filter-groups.mjs';
import {previewSaveImport} from './save-import.mjs';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const db=json('../../data/pois.json'),revision=json('../../data/revision2.json');
const merged=applyRevision(db,merge(db,json('../../data/open-map.json'),json('tracker/weapons.json')),revision);
installPack(db,json('../../updates/catalog-v2.json'),new Set());
const available=new Set([...db.items.map(p=>p.id),...merged.aliases.keys()]);
const tables=json('tracker/ids.json');
Object.assign(tables.lookup,revision.lookup);
Object.assign(tables.known,revision.known);
tables.weapons={};
reviewMapPositions(db.items,tables.known);
Object.assign(tables,readingTables(tables,merged.aliases));
const books=[
 ["9bc2e95d",1428.371,1746.726,"og6_magazine-010"],
 ["9bc2e95d",-2350.699,-5517.653,"og6_magazine-026"],
 ["9bc2e95d",-2218,-3186.8,"og6_magazine-166"],
 ["1740a366",-1415.881,2520.262,"og6_magazine-102"],
 ["8bfd8fef",-1415.049,2520.427,"og6_magazine-084"],
 ["05063356",-5284,3584,"og6_magazine-077"],
 ["b62aeacf",-5287.39,3586.594,"og6_comics-008"],
 ["b62aeacf",-723,1145,"og6_comics-004"],
 ["b62aeacf",-887.3,886.8,"og6_comics-012"],
 ["84c90081",-2210,-3186,"og6_magazine-063"],
 ["84c90081",-1047.21,218.38,"og6_magazine-161"],
 ["5de029f9",-1047.21,218.38,"og6_magazine-160"],
 ["5de029f9",-628.318,1919.517,"og6_magazine-168"],
 ["4354f2a1",-628.318,1919.517,"og6_comics-007"],
 ["01832c64",341.668,4437.179,"og6_magazine-114"],
 ["01832c64",-874.192,1569.578,"og6_magazine-081"],
 ["01832c64",-6245.949,3473.515,"og6_magazine-112"],
 ["01832c64",-3022.811,3874.083,"og6_magazine-106"],
 ["01832c64",-5300.379,1089.218,"og6_magazine-075"],
 ["01832c64",-2354.166,-5533.322,"og6_magazine-040"],
 ["366ba856",-5622.369,6299.511,"og6_magazine-054"],
 ["366ba856",-4235.779,7348.847,"og6_magazine-067"],
 ["366ba856",-1106.847,6489.034,"og6_magazine-069"],
 ["366ba856",-1950.746,7047.129,"og6_magazine-107"],
 ["366ba856",-2550.926,-5861.588,"og6_magazine-030"],
 ["71722012",1815.641,37.787,"og6_magazine-137"],
 ["71722012",-1038.987,110.076,"og6_magazine-115"],
 ["71722012",-1518.662,-641.765,"og6_magazine-100"],
 ["71722012",-6757.958,3810.27,"og6_magazine-039"],
 ["71722012",-2945.464,-6524.108,"og6_magazine-090"],
 ["bddb04f2",1992.937,1574.403,"og6_magazine-142"],
 ["bddb04f2",1668.885,1863.533,"og6_magazine-174"],
 ["bddb04f2",-1659.647,-2049.7,"og6_magazine-153"],
 ["bddb04f2",-5342.308,3508.69,null],
 ["bddb04f2",-6798.055,3736.83,"og6_magazine-122"],
 ["bddb04f2",-1416.23,2991.935,"og6_magazine-165"],
 ["bddb04f2",-1394.001,2793.151,"og6_magazine-176"],
 ["bddb04f2",-5126.099,-3074.874,"og6_magazine-177"],
 ["73cf7b3a",1839.604,1878.195,"og6_magazine-173"],
 ["73cf7b3a",-2695.468,-3175.609,"og6_magazine-065"],
 ["f23c4e7e",-892.72,313.553,"og6_magazine-170"],
 ["f23c4e7e",1911.493,1578.734,"og6_magazine-129"],
 ["f23c4e7e",1503.111,1174.239,"og6_magazine-126"],
 ["f23c4e7e",1679.588,1129.802,"og6_magazine-146"],
 ["f23c4e7e",-2348.922,-5526.094,"og6_magazine-041"],
 ["5ff750e5",-6.407,-939.302,"og6_magazine-169"],
 ["5ff750e5",-1249.186,-1606.485,"og6_magazine-140"],
 ["5ff750e5",-2723.818,477.698,"og6_magazine-108"],
 ["5ff750e5",-470.836,1801.81,"og6_magazine-061"],
 ["5ff750e5",-677.14,1201.856,"og6_magazine-172"],
 ["5ff750e5",-362.43,-2633.299,"og6_magazine-079"],
 ["4b05caad",-2348.543,-5521.203,"og6_magazine-027"],
 ["970debe3",-9.148,-920.047,"og6_magazine-116"],
 ["970debe3",-888.205,-133.798,"og6_magazine-171"],
 ["970debe3",120.117,5014.354,"og6_magazine-119"],
 ["970debe3",-2346.911,-5527.895,"og6_magazine-045"],
 ["f117fc1a",-476.947,1236.336,"og6_magazine-056"],
 ["f117fc1a",-1125.67,239.501,"og6_magazine-097"],
 ["f117fc1a",648.439,1152.311,"og6_magazine-092"],
 ["f117fc1a",-2474.537,-5653.359,"og6_magazine-058"],
 ["6e69f5f0",-15.34,-962.157,"og6_magazine-128"],
 ["6e69f5f0",-1716.608,420.017,"og6_magazine-046"],
 ["6e69f5f0",1430.024,1746.55,"og6_magazine-130"],
 ["6e69f5f0",-1904.948,7059.774,"og6_magazine-076"],
 ["dcda07aa",-1418.877,-1956.289,"og6_magazine-134"],
 ["dcda07aa",-167.7,2183.635,"og6_magazine-149"],
 ["dcda07aa",-469.313,1242.196,"og6_magazine-057"],
 ["dcda07aa",-7426.064,546.768,"og6_magazine-095"],
 ["b472752c",-384.896,1819.197,"og6_comics-006"],
 ["b472752c",-576.275,1103.836,"og6_comics-005"],
 ["b472752c",-1300.125,-766.805,"og6_magazine-175"],
 ["b472752c",-5328.915,3444.889,"og6_book-swap-009"]
];
const additions=[
 ["d8c87bda","og6_easter-egg-024"],
 ["8f4e68f3","og6_easter-egg-015"],
 ["6e98a788","og6_easter-egg-023"],
 ["248d26bf","og6_easter-egg-053"],
 ["07b16638","ec_kentonwreck_loc4_-2578_-6808"],
 ["dbd99451","ec_kentonwreck2_loc6_-1872_-7023"],
 ["66972aea","og6_underwater-024"],
 ["c4b7e72a","og6_underwater-005"],
 ["40ac5bb2","og6_underwater-009"],
 ["e47a0599","og6_underwater-013"],
 ["1889000f","og6_waink-curiosity-063"],
 ["998181d6","og6_waink-curiosity-062"],
 ["47795b72","og6_waink-noflusher-001"],
 ["1da807d0","og6_waink-curiosity-056"],
 ["9091e11e","og6_waink-noflusher-002"],
 ["793b3ef5","og6_waink-curiosity-049"],
 ["65a7fbfb","og6_treasure-059"]
];
const seen=new Set();
for(const [key,x,y,id] of books){
 const flag=parseInt(key,16);
 const packet={found:{[flag]:1},events:[[flag,x,y,['magazine']]],playing:true,ramValid:true,ramStable:true,done:[]};
 const expected=id?[id]:[];
 assert.deepEqual([...collect(packet,tables,available)],expected,key);
 assert.deepEqual([...collect({...packet,events:[]},tables,available)],[],key);
 assert.deepEqual([...collect({...packet,found:{}},tables,available)],[],key);
 if(!id)continue;
 assert(!seen.has(id));seen.add(id);
 for(const skip of [false,true]){
   const disk={trackedV2:{excluded:skip?[id]:[]}},found=new Set();
   const tracker=makeProgressSync(disk,found,x=>x,tables,available,collect);
   tracker.apply({...packet,events:[],found:{}});
   tracker.apply(packet);
   tracker.apply({...packet,events:[]});
   assert.deepEqual([...found],skip?[]:[id],key);
 }
}
assert.equal(books.length,72);
assert.equal(seen.size,71);
assert.equal(additions.length,17);
for(const [key,id] of additions){
 const flag=parseInt(key,16);
 assert.deepEqual([...collect({found:{[flag]:1},events:[],playing:true},tables,available)],[id],key);
 assert(!seen.has(id));seen.add(id);
}
assert.equal(seen.size,88);
// Order of the native shelf positions, independent of the guide's numbering.
const swaps=[
 [0xb3c27fe3,'001','005',-1965.158,-2015.445],
 [0x58004870,'002','003',571.728,1248.291],
 [0x8e1cb498,'006','001',-2681.209,4403.026],
 [0x6f8f778e,'010','004',-6658.106,56.936],
 [0x574146e2,'005','006',-5030.328,-3156.919],
 [0x798b8b76,'004','002',62.559,3687.852],
 [0x9cf8524f,'003','010',-1941.569,-5485.911]
];
const shelf=n=>'og6_book-swap-'+n;
const importShelf=(flag,opts={})=>previewSaveImport({
 '$0x7a47cb05':{'$0xe4fcc5fa':{'$0xbc515b02':{
   '$0x2c99b768':{$data:[flag|0]},'$0xcab27d5f':{$data:[5]}
 }}}
},{items:db.items,tables,canonical:k=>merged.aliases.get(k)||k,collect,...opts}).ids;
assert.deepEqual(importShelf(0xb62aeacf),[]);
for(const [flag,old,n,x,y] of swaps){
 const target=shelf(n),previous=shelf(old);
 const pos=db.items.find(p=>p.id===target);
 assert.deepEqual([pos.x,pos.y],[x,y]);
 assert.equal(tables.lookup[flag],target);
 assert(!tables.multi[flag]);
 assert.deepEqual(importShelf(flag),[target]);
 const packet={playing:true,found:{[flag]:1},events:[]};
 assert.deepEqual([...collect(packet,tables,available)],[target]);
 assert.deepEqual([...collect({...packet,events:[[flag,x,y,['bookswap']]]},tables,available)],[target]);
 for(const mode of ['auto','manual','excluded','save']){
   const keys=[mode==='save'?'a:save':'r'+flag];
   const trackedV2={auto:[[previous,keys]],manual:mode==='manual'?[previous]:[],excluded:mode==='excluded'?[target]:[]};
   const disk={trackedV2,activity:[{id:previous,auto:true,on:true}]},found=new Set([previous]);
   const apply=()=>reconcileTrackedFlags(disk,found,tables.lookup,available,merged.aliases);
   assert.equal(apply(),mode==='auto',n);
   const want=mode==='auto'?target:previous;
   assert.deepEqual([...found],[want]);
   assert.deepEqual(trackedV2.auto,[[want,keys]]);
   assert.equal(disk.activity[0].id,want);
   assert(!apply());
 }
}
const full={trackedV2:{auto:swaps.map(([h,old])=>[shelf(old),['r'+h]])}};
const allShelves=new Set(full.trackedV2.auto.map(a=>a[0]));
assert(reconcileTrackedFlags(full,allShelves,tables.lookup,available,merged.aliases));
assert.equal(allShelves.size,7);
assert.deepEqual(full.trackedV2.auto,swaps.map(([h,,n])=>[shelf(n),['r'+h]]));
// A personal split of two old IDs still requires a unique match.
const swap=0x9cf8524f,copy=shelf('010'),alias=shelf('007');
assert.equal(merged.aliases.get(alias),copy);
const change={playing:true,events:[[swap,-1941.569,-5485.911,['bookswap']]],found:{[swap]:1}};
for(const [aliases,expected] of [[merged.aliases,[copy]],[new Map(),[]]]){
 const effective={...tables,...readingTables(tables,aliases)};
 assert.deepEqual(importShelf(swap,{tables:effective}),expected);
 assert.deepEqual([...collect(change,effective,available)],expected);
 assert.deepEqual([...collect({...change,events:[]},effective,available)],expected);
}
assert.equal(tables.lookup[swap],copy);
assert(!tables.multi[swap]);
// Two distinct magazines share the same rack at RON in Little Cuba.
// GPS measured the player's height. The mesh supplies the height of the map pin.
const rack=['og6_magazine-160','og6_magazine-161'];
const x=-1047.21,y=218.38;
for(const id of rack){
 const matches=db.items.filter(p=>p.id===id);
 assert.equal(matches.length,1,id);
 assert(!merged.aliases.has(id),id);
 const [p]=matches;
 assert.deepEqual([p.x,p.y,p.mapZ,p.gameZ],[x,y,8.094,3.17],id);
 assert.deepEqual(tables.known[id],['magazine',x,y],id);
 assert.equal(p.img,id+'.webp',id);
}
const atm=db.items.find(p=>p.id==='atm_-1047_220');
assert.deepEqual([atm.x,atm.y,atm.mapZ,atm.gameZ],[-1047.4,219.5,2.9,2.23]);
const unknown=0xfeedc0de;
assert(!tables.lookup[unknown]&&!tables.multi[unknown]);
const ambiguous={playing:true,found:{[unknown]:1},events:[[unknown,x,y,['magazine']]]};
assert.deepEqual([...collect(ambiguous,tables,available)],[]);
console.log('PASS 72 reading cases, all 7 shelf flags and save imports, personal splits, exclusions and both RON magazines');
