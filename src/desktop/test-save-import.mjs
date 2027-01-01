import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {merge,applyRevision,collect} from './collections.mjs';
import {makeActionIndex} from './sync.mjs';
import {installPack} from './packs.mjs';
import {previewSaveImport} from './save-import.mjs';
import bundleJournal from './beta-journal.cjs';

const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const db=json('../../data/pois.json'),rev=json('../../data/revision2.json');
const tables=json('tracker/ids.json');
tables.weapons=json('tracker/weapons.json');
const merged=merge(db,json('../../data/open-map.json'),tables.weapons);
applyRevision(db,merged,rev);
installPack(db,json('../../updates/catalog-v2.json'),new Set());
Object.assign(tables.lookup,rev.lookup);
Object.assign(tables.weapons,json('tracker/inventory.json'));
tables.actions=makeActionIndex(db.items,rev.scoopObjects);
const canonical=id=>merged.aliases.get(id)||id;
const run=(data,opts={})=>previewSaveImport(data,{items:db.items,tables,canonical,collect,...opts});
const scoop='og6_scoop-container-049',box='safe_-5423_-6308',card='og6_collectible-card-101';
const xyz=id=>{const {x,y,gameZ,mapZ,z}=db.items.find(p=>p.id===id);return [x,y,gameZ??mapZ??z]};
const a=xyz(scoop),b=xyz(box);
const object=(type,[x,y,z])=>({'$0x00e97e62':{$data:type},'$0x0c928991':{$x:x,$y:y,$z:z}});
const typeA='0x30c4edff75b22870',typeB='0x1beed6bac0323ac3';
const cleared=[object(typeA,a),object(typeB,b),object(typeA,a),object(typeB,a),
 object(typeA,xyz('og6_scoop-container-085')),object('0xdeadbeef75b22870',b),object(typeB,[0,0,0])];
assert(tables.actions.blocked.has('og6_scoop-container-085'));
assert(!tables.actions.blocked.has('og6_scoop-container-226'));
const doc={'$0x7a47cb05':{
 '$0x5399d3f4':{'$0x1abb83d2':cleared},
 '$0xe4fcc5fa':{'$0xbc515b02':{'$0x2c99b768':{$data:[0x69818e68,0xd0a624a5|0,0xe23e1294|0]},
   '$0xcab27d5f':{$data:[5,7,0]}}},
 '$0x0635cbd9':{
   '$0x50983a95':{$data:[0x9164bfef|0,0x3cc7fbb1,0x7b9f9321]},
   '$0x592f1d24':{$data:[18800783,0x0179139d,0,27475364]},
   '$0xe93457ea':{$data:[0x5b5eeffe,4408463]},
   '$0x085ee24c':{'$0x92f37a48':[0,1,2,0,0,1],'$0x4d20ff5b':[0,1,2,3,3,3],
     '$0x46be9d78':[0,0,1,1,0,0],'$0x450ce2f0':[1,1,1,1,0,1]}
 }
}};
const raw=JSON.stringify(doc);
const result=run('\uFEFF'+raw);
assert.equal(result.format,'open-save');
assert.deepEqual(result.counts,{scoop:1,loot:1,collectibles:2,stats:3,weapons:0});
assert.deepEqual(new Set(result.ids),new Set([scoop,box,card,'og6_card-vice-city-club-de-futbol-026',
 'og6_stunt-jump-117','og6_smash-n-grab-022','og6_gang-operation-003'].map(canonical)));
const found=new Set([scoop]),excluded=new Set(['og6_yellow-loot-box-008']);
const filtered=run(doc,{found,excluded});
assert.equal(filtered.existing,1);
assert.equal(filtered.excluded,1);
assert(!filtered.ids.includes(scoop)&&!filtered.ids.includes(box));
assert.deepEqual([...found],[scoop]);
assert.equal(JSON.stringify(doc),raw);
assert.deepEqual(run(doc,{found:result.ids}).ids,[]);
const blocks={CodeSaveBlocks:[{Name:'5399d3f4',Data:{ClearData:cleared}},
 {Name:'e4fcc5fa',Data:{bc515b02:{keys:['0x00f01fa2'],stateFlags:[1],foundCounts:[1]}}}]};
assert.deepEqual(run(blocks).ids,[scoop,box,'og6_card-los-santos-panic-002']);
const fromRows={savedContainers:[{subcat:'scoops',x:a[0],y:a[1],z:a[2]},
 {subcat:'yellow-loot-boxes',x:b[0],y:b[1],z:b[2],model:0xc0323ac3},
 {subcat:'scoops',x:a[0],y:a[1],z:a[2],model:0xc0323ac3}]};
assert.deepEqual(run(fromRows).ids,[scoop,box]);
const surface=db.items.find(p=>p.id===scoop).mapZ;
assert(Math.abs(surface-a[2])>2);
assert.deepEqual(run({savedContainers:[{...fromRows.savedContainers[0],z:surface}]}).ids,[]);
assert.equal(run(fromRows).skipped,1);
assert.equal(run({savedContainers:[{...fromRows.savedContainers[0],collected:false},
 {...fromRows.savedContainers[0],observationOnly:true},{...fromRows.savedContainers[0],z:null}]}).ids.length,0);

const row=(item_hash,slotId,source='save_parser')=>({item_hash,slotId,source,category:'collectibles',collected:true});
const track={schema:'vodka-gta6-tracker-v1',progress:[row('18aqg32','one'),row('18aqg32','one'),
 row('yellow-loot-box-008','two'),row('69818e68','one'),row('e23e1294','one','manual'),
 row('d0a624a5','two','backup'),row('00f01fa2',null)]};
const places={scoops:{'18aqg32':['scoop_00b44a1b',...a]},boxes:{'yellow-loot-box-008':['yellow_box_70321a97',...b]}};
const files=[JSON.stringify(places),JSON.stringify(track)];
assert.deepEqual(run(files).slots,['one','two']);
assert.deepEqual(run(files).ids,[]);
assert.deepEqual(run(files,{slotId:'one'}).ids,[scoop,card]);
assert.deepEqual(run(files,{slotId:'two'}).ids,[box]);
assert(run(track,{slotId:'one'}).needsPlaces);
for(const [id,source] of [['card-123','yellow_box_01234567'],['yellow-loot-box-001','yellow_phone_12345678']]){
 assert.deepEqual(run([{schema:track.schema,progress:[row(id,'one')]},{boxes:{[id]:[source,...b]}}]).ids,[]);
}
const items=[{...row('18aqg32',null),pinId:'18aqg32',itemType:'saved_container',subcat:'scoops'},
 {...row('0094be96',null,'runtime_hook'),category:'weapons'},
 {...row('026f10c5',null,'weapon_owned'),category:'weapons'},
 {...row('0179139d',null),category:'robberies'}];
const progress={appVersion:'1.7.0',slotId:'main',items};
const overlay={ok:true,pins:[{id:'18aqg32',c:'scoops',wx:a[0],wy:a[1],wz:a[2],f:0}]};
const expected=[scoop,canonical('og6_smash-n-grab-022'),canonical('og6_unique-weapon-066')];
assert.deepEqual(run([progress,overlay]).ids,expected);
assert.deepEqual(run(progress,{places:{pts:{scoops:{id:['18aqg32'],p:a}}}}).ids,expected);
assert(!run({...progress,extendedProgress:{inventoryUnavailable:true,weapons:['0094be96']}}).ids.includes('uw_shop_bigshots'));
assert(run({...progress,extendedProgress:{weapons:['0094be96']}}).ids.includes('uw_shop_bigshots'));
assert(!run(progress,{places:{ok:true,pins:[...overlay.pins,...overlay.pins]}}).ids.includes(scoop));
assert(!run({...progress,items:[{...items[0],subcat:'yellow-loot-boxes'}]},{places:overlay}).ids.includes(scoop));

const {x:wx,y:wy}=json('../../data/open-map.json').items.find(p=>p.id==='og6_standout-vehicle-208');
const car={id:'standout-vehicle-208',c:'standouts',gameHash:'ef1d450a',wx,wy};
const deck={id:'collectible-card-101',c:'cardset:sample',gameHash:'69818e68'};
const active={appVersion:'1.7.0',slotId:'main',items:[
 {category:'collectibles',pinId:deck.id,source:'save_parser',collected:true},
 row('e23e1294','other'),
 {...row('ef1d450a','main'),category:'vehicles'}
 ],extendedProgress:{standouts:['ef1d450a']},checklist:{counts:{vehicles:250,weapons:17,stunts:5,story:1,
   hoops:30,cat_playlists:6,narcotics:0,animals:-1,gangs:12.5},checklist:{lines:[{key:'story',pct:95},{key:'meditation',count:3}]}}};
const paired=run([active,{ok:true,pins:[car,deck]}],{goals:{33:22}});
assert.deepEqual(paired.ids,[canonical('og6_standout-vehicle-208'),card]);
assert.equal(paired.counts.vehicles,1);
assert.deepEqual(paired.goals,{17:3,29:5,32:200});
assert.deepEqual(paired.slots,['main']);
assert.throws(()=>run(active,{slotId:'other'}),e=>e.code==='INVALID_SLOT');
for(const other of [{...car,id:'standout-vehicle-097'},{...car,gameHash:'badbad00'}]){
 assert.deepEqual(run([active,{ok:true,pins:[car,other,deck]}]).ids,[card]);
}
assert.equal(run([active,{ok:true,pins:[{...car,wx:wx+20}]}]).ids.length,0);
assert.deepEqual(run({feature:'checklist',lines:[{key:'story',percent:100},
 {key:'hoops',value:24,source:'counter',of:90},{key:'weapons',value:23,of:50,source:'percent'}]}).goals,{0:1,27:24});
const stat={CodeSaveBlock:{Stats:{
 UniqueBaseIds:[0x7afe7032,0xd3526971,0x44c9b543],UniqueScopes:[0x5b5eeffe,12],
 UniqueItemIds:[0x2b12592f,0x8dc8c123,0xae6e9c22,0x0a1a8fe7],
 IntData:{baseIds:[0,0,2,0],itemIds:[0,1,3,1],scopes:[0,0,0,1],DataValues:[32,21,136,48]},
 FloatData:{baseIds:[1],itemIds:[2],scopes:[0],DataValues:[100]}
}}};
assert.deepEqual(run(stat).goals,{0:1,29:136,32:32,33:21});
assert.deepEqual(run(stat,{goals:{0:1,29:180,32:32,33:40}}).goals,{});
assert.equal(run(stat).ids.length,0);
const targets=bundleJournal(readFileSync(new URL('journal.js',import.meta.url),'utf8')).split('const vmTargets=[')[1].split('];')[0];
const caps=[...targets.matchAll(/\[(\d+),'/g)].map(m=>Number(m[1]));
const labels='story optionaltasks gangs bankjobs paydayloans smashngrabs stickups narcotics jewelry markedbills vaults vehiclesfenced kenton cardsets waink underwater magazines meditation flamingos playlists styles races racechallenges shootingranges videogames pool minigolf hoops drones stunts challenges bret vehicles weapons animals'.split(' ');
assert.equal(caps.length,35);
const goals=run({appVersion:'1.7.0',items:[],checklist:{counts:Object.fromEntries(labels.map(k=>[k,999999])),
 checklist:{lines:[{key:'story',pct:100}]}}}).goals;
assert.equal(Object.keys(goals).length,34);
for(const [i,cap] of caps.entries())assert.equal(goals[i],i===27?undefined:cap);

const done=['a8151ff9','95ce7b6c','a9d4522f','0179139d'];
const vise={done_json:JSON.stringify(done),verified_json:JSON.stringify([done,done])};
const checkedGoals={...vise,goals_json:'{"0":1,"1":15,"13":1,"27":1,"29":301,"34":91}',goals_rev:'20'};
assert.deepEqual(run(checkedGoals).goals,{0:1,1:15,34:91});
assert.deepEqual(run({...checkedGoals,goals_rev:'0'}).goals,{});
assert.deepEqual(run({...checkedGoals,verified_json:undefined}).goals,{});
assert.deepEqual(run(checkedGoals,{goals:{0:1,1:28,34:100}}).goals,{});
assert(run(vise).ids.includes('og6_weapon-spawn-066'));
assert(!run({done_json:'["a8151ff9"]'}).ids.includes('og6_weapon-spawn-066'));
const live={playing:true,found:{[0x69818e68]:1},ramValid:true,done,events:[],actions:[{kind:'randy',model:'tempesta'}]};
{
 const ids=['og6_card-ed-comics-026','og6_card-los-santos-pounders-026'].map(canonical);
 const pair=['6ba59690','18c5df20'];
 const snapshot={done_json:'[]',collectibles_json:JSON.stringify([12,pair])};
 const packet={playing:true,ramValid:false,found:{},events:[],collectibles:pair};
 for(const input of [snapshot,packet]){
   assert.deepEqual(new Set(run(input).ids),new Set(ids));
   const manual=run(input,{found:ids.slice(0,1),excluded:ids.slice(1)});
   assert.deepEqual([manual.ids,manual.existing,manual.excluded],[[],1,1]);
 }
 for(const raw of ['[]','[0,["18c5df20"]]','[1,["6ba59690","6ba59690"]]','[1,["18c5df20","123"]]','[1,["ffffffff"]]']){
   assert.deepEqual(run({...snapshot,collectibles_json:raw}).ids,[]);
 }
 for(const flags of [{ramValid:true},{baseline:true}])assert.deepEqual(run({...packet,...flags}).ids,[]);
 const event=(h,x,y)=>({playing:true,ramValid:true,found:{[h]:1},events:[[h,x,y,['magazine']]]});
 const atBook=event(0x01832c64,341.668,4437.179);
 assert.deepEqual(run(atBook).ids,['og6_magazine-114']);
 assert.deepEqual(run({...atBook,baseline:true}).ids,[]);
 assert.deepEqual(run(event(0xdeadbeef,341.668,4437.179)).ids,[]);
}
assert.deepEqual(run({playing:true,found:{},events:[],actions:Array(4096).fill(live.actions[0])}).ids,['og6_vehicle-request-002']);
assert(run(live).ids.includes(card)&&run(live).ids.includes('og6_vehicle-request-002'));
assert(!run({...live,ramValid:false}).ids.includes(card));
assert(!run({...live,baseline:true}).ids.includes('og6_vehicle-request-002'));
const all={playing:true,ramValid:true,found:Object.fromEntries(Object.keys(tables.lookup).map(k=>[k,1])),events:[],
 done:[...Object.keys(tables.stat).filter(k=>!/^og6_(unique-weapon|weapon-spawn)-/.test(tables.stat[k]))
 .map(k=>(+k).toString(16).padStart(8,'0')),...Object.values(tables.weapons).flat()]};
assert.equal(run(all).ids.length,2066);
// The duplicate entry can be set on either row in InfiniteCollectibles.
const burg=(keys,stateFlags,foundCounts)=>run({CodeSaveBlock:{Collectibles_2:{
 InfiniteCollectibles:{keys,stateFlags,foundCounts}
}}}).ids;
const duplicate=0xbb37d528;
for(const states of [[5,0],[0,5],[5,5],[0,0]]){
 assert.deepEqual(burg([duplicate,duplicate],states,[1,0]),[]);
 assert.deepEqual(burg([duplicate,duplicate],states,[0,1]),[]);
}
assert.deepEqual(burg([0x3d3c36d9,duplicate],[5,7],[0,1]),['og6_meteorite-092']);
assert.deepEqual(burg([0x95e98a8c],[7],[1]),['og6_meteorite-326']);
for(const [input,code] of [['{','INVALID_JSON'],[{},'UNSUPPORTED'],[[track,track],'UNSUPPORTED'],
 [{...vise,verified_json:'[]'},'UNSUPPORTED'],[{CodeSaveBlock:{Collectibles_2:{UniqueCollectibles:{keys:[2],stateFlags:[]}}}},'UNSUPPORTED']]){
 assert.throws(()=>run(input),e=>e.code===code);
}
assert.throws(()=>run(track,{slotId:'invalid'}),e=>e.code==='INVALID_SLOT');
console.log('PASS local JSON import, slot isolation, aliases, exclusions, ambiguity, kits, stats and live coverage',run(all).counts);

// Optional replay with the public coordinate snapshot used by audit-sources.
// All positives are synthetic. No user's progress or game data is read.
if(process.argv[2]){
 const ref=JSON.parse(readFileSync(process.argv[2],'utf8'));
 const observed=[],progress=[],pins=[];
 for(const [group,c,model] of [['scoops','scoops',typeA],['observedScoops','scoops',typeA],
   ['boxes','yellow-loot-boxes',typeB],['additional','yellow-loot-boxes',typeB]]){
   for(const [id,record] of Object.entries(ref[group])){
     if(id.startsWith('yellow_phone_')||String(record[0]).startsWith('yellow_phone_'))continue;
     const xyz=record.slice(-3),[wx,wy,wz]=xyz;
     observed.push(object(model,xyz));
     progress.push(row(/^[a-f0-9]{1,8}$/.test(id)?id.padStart(8,'0'):id,'a'));
     pins.push({id,c,wx,wy,wz});
   }
 }
 const check=run({CodeSaveBlock:{Persistence:{ClearData:observed}}});
 const sample={schema:track.schema,progress};
 for(const reference of [ref,{ok:true,pins}]){
   const viaTracker=run([sample,reference]);
   assert.deepEqual(new Set(viaTracker.ids),new Set(check.ids));
 }
 console.log('PASS public control set, matching raw and both paired formats',observed.length,check.counts);
}
