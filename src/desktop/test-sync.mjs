import assert from 'node:assert/strict';
import {collect} from './collections.mjs';
import {makeProgressSync,makeActionIndex,makeCalibration,reconcileTrackedFlags} from './sync.mjs';
{
 const safe='og6_meteorite-092',seabed='og6_meteorite-327',flag=0x3d3c36d9;
 const apply=(profile,marks)=>reconcileTrackedFlags(profile,marks,{[flag]:safe},new Set([safe,seabed]));
 for(const mode of ['auto','manual','save','excluded','duplicate','mixed','already']){
   const keys=['r'+flag],marks=new Set([seabed]),manual=[],excluded=[];
   const profile={trackedV2:{auto:[[seabed,keys]],manual,excluded},activity:[{id:seabed,on:true,auto:true}]};
   if(mode==='manual')manual.push(seabed);
   if(mode==='excluded')excluded.push(safe);
   if(mode==='save')keys[0]='a:save';
   if(mode==='mixed')keys.push('a:save');
   if(mode==='duplicate')keys[0]='r'+0xbb37d528;
   if(mode==='already'){marks.add(safe);manual.push(safe)}
   const before=structuredClone(profile),move=mode==='auto'||mode==='already';
   assert.equal(apply(profile,marks),move,mode);
   assert.deepEqual(marks,new Set([move?safe:seabed]),mode);
   if(!move)assert.deepEqual(profile,before,mode);
   if(mode==='auto')assert.deepEqual(profile.trackedV2.auto,[[safe,['r'+flag]]]);
   if(mode==='already')assert.deepEqual(profile.trackedV2.manual,[safe]);
   assert.equal(apply(profile,marks),false,mode);
 }
}
const tables={lookup:{10:'card',11:'book',12:'manual'},stat:{27:'jump'},multi:{},known:{art:['art',50,50]},weapons:{rifle:['00900aaa']}};
const all=new Set(['card','book','manual','jump','rifle','art']);
const disk={},found=new Set(['card']);
let state=makeProgressSync(disk,found,x=>x,tables,all,collect);
const packet=(found,extra={})=>state.apply({playing:true,events:[],found,ramValid:true,done:null,...extra});
const hit=k=>({events:[[k,0,0,[]]]});

// A corrected flight stat only retracts an automatic mark after a verified read.
{
 const old='og6_knife-flight-031',next='og6_knife-flight-028';
 const flags={...tables,stat:{27:next,28:old}},ids=new Set([old,next]);
 for(const mode of ['auto','manual','save']){
   const markers=new Set([old]),profile={trackedV2:{auto:mode==='manual'?[]:[[old,[mode==='save'?'a:save':'v0000001b']]],manual:mode==='manual'?[old]:[]}};
   const sync=makeProgressSync(profile,markers,id=>id,flags,ids,collect);
   const read=checked=>sync.apply({playing:true,events:[],found:{},ramValid:false,done:['0000001b'],checked});
   read([]);assert(markers.has(old)&&markers.has(next));
   read(['0000001b','0000001c']);
   assert.equal(markers.has(old),mode!=='auto');assert(markers.has(next));
 }
}

const stats=['0000001b','00900aaa'];
const initial=packet({10:1},{baseline:true,done:stats});
assert.deepEqual([...initial.picked],[]);
assert(found.has('jump')&&found.has('rifle'));
packet({10:1},{ramStable:true,done:stats});
found.add('manual');state.manual(found);
assert.deepEqual([...packet({10:1,11:1,12:1},hit(11)).picked],['book']);
packet({},{playing:false});
packet({},{ramValid:false,ramStable:true});
assert.equal(found.size,5);
packet({},{baseline:true,done:[]});
assert.equal(found.size,5);
packet({},{ramStable:true,done:[],checked:['0000001b']});
assert.deepEqual([...found].sort(),['manual','rifle']);
packet({},{ramStable:true,done:[],checked:stats});
assert.deepEqual([...found],['manual']);
packet({10:1},{baseline:true});
const afterRestart=makeProgressSync(disk,found,x=>x,tables,all,collect);state=afterRestart;
assert(!packet({11:1},hit(11)).picked.size);
packet({11:1},{ramStable:true});
assert(!found.has('card')&&found.has('book'));
found.delete('book');state.manual(found);packet({11:1},{ramStable:true});
assert(!found.has('book'));
packet({10:1,11:1,45:1},{events:[[10,0,0,[]],[45,50,50,['art']]]});
assert(found.has('art'));
packet({10:1,11:1,45:1},{ramStable:true});assert(found.has('art'));
packet({10:1},{ramStable:true});assert(!found.has('art'));
console.log('PASS load, rollback, event evidence, inventory, offline, manual edits and restart');
const afterLoad=new Set(),again=makeProgressSync({},afterLoad,x=>x,tables,all,collect);
const feed=(raw,flags={})=>again.apply({playing:true,events:[],found:raw,ramValid:true,done:null,...flags});
feed({},{baseline:true});
assert.equal(feed({10:1},hit(10)).picked.size,0);
feed({10:1},{ramStable:true});
assert.deepEqual([...feed({10:1,11:1},hit(11)).picked],['book']);
feed({},{playing:false});
feed({},{baseline:true});
assert.equal(feed({10:1},hit(10)).picked.size,0);
console.log('PASS stable baseline required after load');
{
 const marks=new Set(),sync=makeProgressSync({},marks,x=>x,tables,all,collect);
 const event=[45,50,50,['art']];
 const read=(found,flags)=>sync.apply({playing:true,ramValid:true,found,events:[event],...flags});
 read({10:1},{baseline:true});
 // Save swap without a loading screen. A direct ID is conclusive, the
 // current player position is not evidence for the shared counter.
 assert.deepEqual(read({11:1,45:1}).added,new Set(['book']));
 assert(!marks.has('art'));
 assert(!read({11:1,45:1},{baseline:true}).changed);
 read({11:1},{ramStable:true});
 assert.deepEqual(read({11:1,45:1}).added,new Set(['art']));
}

const scoop={id:'scoop',c:'og6_scoop',x:10,y:20,z:80};
const box={...scoop,id:'box',c:'og6_loot'};
const car={id:'og6_vehicle-request-002',c:'og6_request'};
const loot={kind:'loot',model:'30c4edff75b22870',x:10,y:20,z:2,fresh:true};
const yellow={...loot,model:'1beed6bac0323ac3'};
const delivery={kind:'randy',model:'tempesta'};
const actions=makeActionIndex([scoop,box,car]);
{
 const sync=makeProgressSync({},new Set(),x=>x,{...tables,actions},new Set([...all,'scoop']),collect);
 sync.apply({playing:true,ramValid:true,found:{10:1},events:[]});
 const result=sync.apply({playing:true,ramValid:false,found:{},events:[],actions:[loot]});
 assert.deepEqual(result.added,new Set(['scoop']));
 assert.equal(result.picked.size,0);
}
assert.equal(actions.match(loot),'scoop');
assert.equal(actions.match(yellow),'box');
assert.equal(actions.match({...loot,x:17,fresh:false}),null);
assert.equal(actions.match({...loot,x:19}),null);
assert.equal(actions.match({...loot,z:NaN}),null);
assert.equal(actions.match({...loot,model:'0000000075b22870'}),null);
assert.equal(actions.match({...loot,fresh:undefined}),null);
assert.equal(actions.match(delivery),car.id);
assert.equal(actions.match({...delivery,model:'other'}),null);
assert.equal(makeActionIndex([{...car,c:'og6_special'}]).match(delivery),null);
assert.equal(makeActionIndex([scoop,{...scoop,id:'ambiguous',x:13}]).match(loot),null);
assert.equal(makeActionIndex([{...scoop,gameZ:7}]).match(loot),null);
assert.equal(makeActionIndex([{...scoop,n:'SCOOP Crates (2)'}]).match(loot),null);
const stack={...scoop,id:'og6_scoop-container-392',n:'SCOOP Crates (2)'};
const upper={...scoop,id:'upper',n:'Контейнеры'};
const lowerRef=[10,20,2,'scoop_lower'],upperRef=[10,20,8,'scoop-container-123'];
const stackRefs={[stack.id]:lowerRef,upper:upperRef};
const stacked=makeActionIndex([stack,upper,box],stackRefs);
assert.equal(stacked.match(loot),stack.id);
assert.equal(stacked.match({...loot,fresh:false,z:8}),'upper');
assert.equal(stacked.match(yellow),'box');
assert.equal(stacked.match({...loot,z:2.2}),stack.id);
assert.equal(stacked.match({...loot,x:10.15,y:20.15}),null);
assert.equal(stacked.match({...loot,z:2.201}),null);
assert.equal(stacked.match({...loot,z:5}),null);
assert(!stacked.blocked.has(stack.id));
assert.equal(makeActionIndex([stack],{}).match(loot),null);
assert.equal(makeActionIndex([stack],{[stack.id]:[10,20,NaN,'bad']}).match(loot),null);
assert.equal(makeActionIndex([stack],{[stack.id]:[10,20,2,'']}).match(loot),null);
assert.equal(makeActionIndex([stack],{[stack.id]:[10,20,2]}).match(loot),null);
assert.equal(makeActionIndex([{...stack,x:10.1}],stackRefs).match(loot),stack.id);
assert.equal(makeActionIndex([{...stack,x:10.101}],stackRefs).match(loot),null);
assert.equal(makeActionIndex([{...stack,gameZ:8}],stackRefs).match(loot),null);
assert.equal(makeActionIndex([stack,upper],{...stackRefs,upper:[10,20,2.1,'other']}).match(loot),null);
assert.equal(makeActionIndex([stack,upper],{...stackRefs,upper:[10,20,8,'scoop_lower']}).match(loot),null);
const mutable={...scoop};
const bound=makeActionIndex([mutable,{...scoop,id:'near',x:13}],{scoop:lowerRef});
assert.equal(bound.match(loot),'scoop');
assert.equal(bound.match({...loot,z:7}),null);
mutable.x+=.12;
assert.equal(bound.match(loot),null);
mutable.x=10;mutable.gameZ=8;
assert.equal(bound.match(loot),null);
const plain=makeActionIndex([scoop],{scoop:lowerRef});
assert.equal(plain.match({...loot,x:11,z:2.5}),'scoop');
assert.equal(plain.match({...loot,x:11,z:5}),null);
assert.equal(plain.match(yellow),null);
console.log('PASS precise SCOOP coordinates, stacked objects, ambiguous keys and edited pins');
{
 const id='og6_yellow-loot-box-019';
 const pin={id,c:'og6_loot',sf:'yellow',n:'Yellow loot box',x:-7247.62,y:3417.244,mapZ:5.492};
 const phone={...yellow,x:-7247.6201171875,y:3417.244384765625,z:6.937544822692871};
 const nearby={...yellow,x:-7243.165074577684,y:3418.2864093490934,z:5.8425797815434635};
 for(const p of [pin,{...pin,gameZ:phone.z}]){
   const ix=makeActionIndex([p]);
   for(const fresh of [true,false]){
     assert.equal(ix.match({...nearby,fresh}),null);
     assert.equal(ix.match({...phone,fresh}),id);
   }
   const cal=makeCalibration([p],ix);
   for(const session of [1,2])cal.observe([nearby],'live',session);
   assert.deepEqual(cal.ids(),[]);
   for(const session of [3,4])cal.observe([phone],'live',session);
   assert.deepEqual(cal.point(id),p.gameZ===undefined?{x:phone.x,y:phone.y,gameZ:phone.z}:undefined);
 }
 const other={...pin,id:'other-box'},ix=makeActionIndex([other]);
 assert.equal(ix.match(nearby),other.id);
 assert.equal(ix.match({...nearby,fresh:false}),null);
 const cal=makeCalibration([other],ix);
 for(const session of [1,2])cal.observe([nearby],'live',session);
 assert.equal(cal.point(other.id).gameZ,nearby.z);
}
console.log('PASS phone box 019 opening and calibration ignore the neighbouring yellow box');
const chest={...box,id:'chest',c:'cajas_fuertes',extraCat:'og6_loot',alt:box,sf:'cofres'};
assert.equal(makeActionIndex([chest]).match(yellow),'chest');
assert.equal(makeActionIndex([{...chest,code:'1234'}]).match(yellow),null);
const ids=new Set([scoop.id,box.id,car.id]);
const data={...tables,known:{box:['loot',10,20]},actions};
const log={},checked=new Set();
let bridge=makeProgressSync(log,checked,x=>x,data,ids,collect);
const observe=(actions,flags={})=>bridge.apply({playing:true,events:[],found:{},ramValid:true,ramStable:true,done:[],actions,...flags});
observe([loot],{playing:false});
observe([loot],{baseline:true});
observe([],{found:{555:1},events:[[555,10,20,['card','loot']]]});
assert.equal(checked.size,0);
observe([]);observe([]);
assert.deepEqual([...observe([loot]).picked],['scoop']);
assert.equal(observe([loot]).changed,false);
assert.equal(observe([{...yellow,fresh:false}]).picked.size,0);
assert.equal(observe([delivery]).picked.size,0);
assert.deepEqual(checked,ids);
bridge=makeProgressSync(log,checked,x=>x,data,ids,collect);
observe([],{checked:[':loot:30c4edff75b22870']});
assert.deepEqual(checked,ids);
checked.delete('scoop');bridge.manual(checked);
observe([loot]);
assert(!checked.has('scoop'));
console.log('PASS containers, floors, looting vs proximity, delivery, replay and manual exclusions');
{
 const together=makeProgressSync({},new Set(),x=>x,data,new Set([...ids,...all]),collect);
 const sync=extra=>together.apply({playing:true,events:[],ramStable:true,found:{},ramValid:true,done:[],checked:stats,...extra});
 sync({baseline:true});sync({});
 const both=sync({found:{10:1},...hit(10),actions:[yellow]});
 assert.deepEqual(both.picked,new Set(['card','box']));
 assert.deepEqual(sync({found:{10:1},done:stats}).picked,new Set(['jump','rifle']));
 assert.equal(sync({found:{10:1},done:stats}).picked.size,0);
 sync({playing:false});assert.equal(sync({done:stats}).picked.size,0);
 console.log('PASS combined card and container, stat and inventory transitions, no replay');
}
const pair=new Set(),pistols=makeProgressSync({},pair,x=>x,{...tables,weapons:{pair:['aa','bb']}},new Set(['pair']),collect);
const pending=(done,checked)=>pistols.apply({playing:true,events:[],found:{},done,checked});
pending(['aa','bb'],['aa','bb']);
assert(pair.has('pair'));
pending(['aa'],['aa']);
assert(pair.has('pair'));
pending(['aa'],['aa','bb']);
assert(!pair.has('pair'));
console.log('PASS multi-kit inventory needs every weapon and respects unknown reads');
