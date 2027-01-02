'use strict';
// Offline contract test. Runs the real trip UI, journal changes and path planner.
// Only the WebView, GPS clock, profile writes and game bridge are simulated.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const {plan}=require('./road-worker.mjs');
const portal=require('./portal.mjs');
const {cardStops,selectedCardKeys}=require('./collections.mjs');
const {holdFix}=require('./session.mjs');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const source=read('trip.js').replace(/^import .*?;\s*/,'').replace(' initWindowPin();','');
const log=require('./beta-journal.cjs')(read('journal.js')).split('function vmStats(')[0];
const settled=()=>new Promise(r=>setImmediate(r));
const configs=[];
function check(name,fn){configs.push([name,fn])}
async function route({fromPlayer=true,auto=true,hideFound=false,points,personal=false,offline=false,native,remote=false,lan=false}={}){
 const stops=points||['A','B','C','D'].map((id,i)=>({id,x:(i+1)*100,y:0,gameZ:i+2,c:'shop'}));
 let now=10000,pending=[],saved=Promise.resolve(),errors=[],workers=[];
 const sent=[],elements=new Map();
 function node(){
   return {nextElementSibling:{},style:{},setAttribute(){},before(){},append(){},replaceChildren(){},
     querySelector:id=>get(id.startsWith('#vm-')?id.slice(4):id)};
 }
 function get(id){
   if(!elements.has(id))elements.set(id,node());
   return elements.get(id);
 }
 class Worker{
   terminate(){}
   postMessage({start,stops,roads,ordered}){
     workers.push({start,stops,ordered});
     queueMicrotask(()=>this.onmessage({data:plan(start,stops,roads,ordered)}));
   }
 }
 const c=vm.createContext({...portal,holdFix,Worker,Date:{now:()=>now},setTimeout(fn,ms){pending.push([now+ms,fn])},
   console:{error:e=>errors.push(e)},window:{LEONIDA_I18N:{lang:'ru',onChange(){}}},languageIndex:{ru:1},
   document:{createElement:node,createDocumentFragment:node,querySelector:get,body:node()},infoCard:node(),
   player:{live:true,hasPos:true,x:0,y:0,z:0,updatedAt:now},vmGameSession:1,enabledCats:new Set(['shop']),
   activeSubFilters:new Map(),customMarkers:[],filterAllows:p=>c.enabledCats.has(p.c)&&(!c.hideFound||!c.foundSet.has(p.id)),
   disk:{tripFromPlayer:fromPlayer,tripAutoNext:auto,tripList:stops.map(p=>p.id)},poiItems:stops,
   hideFound,foundSet:new Set(),wpRequest:0,placeTitle:p=>p.id,canonical:s=>s,
   setGameWaypoint(x,y,z,label,liveOnly){sent.push({x,y,z,label,liveOnly});c.wpRequest++},
   flushProgress:()=>saved,writeProgress(){},vmBetaFound(){},markRenderDirty(){}});
 if(native){
   c.invoke=native;
   c.window.__TAURI__={core:{invoke:native}};
   c.window.vmLan=lan;
   c.databaseInfo=Promise.resolve({remote,digest:'active'});
 }
 const ui=vm.runInContext(source+'\n'+log+'\ninitTrips();vmPrevious=new Set(foundSet);tripUi;',c);
 const current=()=>vm.runInContext('trip',c);
 if(stops.some(p=>p.cardKey)){
   // Mirror the release filter: one uncollected stop per card edition.
   c.filterAllows=p=>cardStops(stops,selectedCardKeys(stops,c.foundSet),'all',stops[0]).includes(p);
 }
 ui.toggle();if(personal)get('mine').onclick();
 if(offline){c.player.live=false;c.player.hasPos=false;c.vmGameSession=null}
 get('plan').onclick();await settled();
 assert.ok(current());
 const target=current().legs[current().legs[0].origin&&current().legs.length>1?1:0].stop;
 assert.deepEqual(sent,auto&&!offline?[{x:target.x,y:target.y,z:target.gameZ,label:target.id,liveOnly:true}]:[]);
 sent.length=0;
 function find(id,{automatic=false,advance=true}={}){
   c.foundSet.add(id);c.vmLog(automatic,advance);
   if(automatic)ui.pickup({picked:new Set([id])},saved);
   ui.progress();
 }
 function live(value){c.player.live=value;if(value)c.player.updatedAt=now}
 async function tick(ms=250){
   now+=ms;const tasks=pending;pending=[];
   for(const [at,fn] of tasks)if(at<=now)fn();else pending.push([at,fn]);
   await settled();
 }
 function hold(){
   let resolve,reject;saved=new Promise((ok,fail)=>{resolve=ok;reject=fail});
   return {resolve,reject};
 }
 return {c,get,current,ui,find,live,hold,tick,sent,errors,workers};
}
for(const automatic of [false,true])for(const hideFound of [true,false])for(const personal of [false,true]){
 check('commit + next '+JSON.stringify({automatic,hideFound,personal}),async()=>{
   const r=await route({hideFound,personal});
   const save=r.hold();r.find('A',{automatic});await settled();
   assert.equal(r.sent.length,0);assert.equal(r.workers.at(-1).ordered,true);
   assert.equal(r.current().legs[0].stop.id,'B');
   save.resolve();await settled();
   assert.deepEqual(r.sent,[{label:'B',x:200,y:0,z:3,liveOnly:true}]);
   r.ui.progress();await settled();assert.equal(r.sent.length,1);
   r.find('B',{automatic});await settled();assert.equal(r.sent[1].label,'C');
   r.find('C',{automatic});await settled();assert.equal(r.sent[2].label,'D');
   r.find('D',{automatic});await settled();assert.equal(r.sent.length,3);assert.equal(r.current(),null);
 });
}
check('pause and resume',async()=>{
 const r=await route();r.live(false);r.find('A');await settled();await r.tick(10000);
 assert.equal(r.sent.length,0);r.live(true);await r.tick();assert.equal(r.sent[0].label,'B');
});
// Run the incoming VISE handler as well as the outgoing route logic.
function connectGame(r){
 const {c}=r,template=read('../../data/mobile_ui.html');
 const start=template.indexOf('// 3) Sync GTA VI in-game clock'),end=template.indexOf('let _liveEs =',start);
 assert.ok(start>=0&&end>start);
 Object.assign(c,{
   waypoint:{x:100,y:0,z:30},lastLocalWpSendAt:c.Date.now(),pendingWpAck:null,
   applyLocalWaypoint(wp,mapZ){c.waypoint=wp?{...wp,z:mapZ??wp.z}:null},
   clearTimeout(){},showWpToast(){},pushTrailPoint(){},updateLiveUI(){},updateClock(){},checkProximityRadar(){},
   async invoke(cmd,args){assert.equal(cmd,'set_waypoint');r.sent.push(args);return {ok:true,live:false,seq:'gps'}}
 });
 vm.runInContext(read('waypoint.js')+'\n'+template.slice(start,end),c);
 return (x,fields={})=>c.onLiveData({hasPos:true,live:true,updatedAt:c.Date.now(),x:1,y:0,z:0,
   waypoint:x===null?null:{x,y:0,z:5},...fields});
}
for(const personal of [false,true])for(const x of [760,null,103,100]){
 check('game waypoint on resume '+JSON.stringify({personal,x}),async()=>{
   const r=await route({personal}),frame=connectGame(r);
   r.live(false);r.find('A',{automatic:true});await settled();await r.tick(5000);
   assert.equal(r.sent.length,0);
   frame(x);frame(x);
   assert.equal(r.c.waypoint?.x??null,x);
   if(x===100)assert.equal(r.c.waypoint.z,30);
   await r.tick();
   assert.deepEqual(r.sent.map(p=>p.name),x===100?['B']:[]);
   assert.equal(r.c.waypoint?.x??null,x===100?200:x);
 });
}
for(const clear of [false,true])for(const ackFirst of [false,true]){
 check('delayed ack preserves queued GPS '+JSON.stringify({clear,ackFirst}),async()=>{
   const r=await route(),frame=connectGame(r),c=r.c;
   r.live(false);
   if(clear)await c.clearGameWaypoint();else await c.setGameWaypoint(300,0,21,'new',false,0,'new');
   await r.tick(10000);
   if(!ackFirst){
     frame(100);
     assert.equal(c.waypoint?.x??null,clear?null:300);
     assert.equal(c.pendingWpAck?.seq,'gps');
   }
   frame(100,{wpAckSeq:'gps',wpAckMode:clear?'CLEAR':'SET'});
   assert.equal(c.waypoint?.x??null,clear?null:300);
   assert.equal(c.pendingWpAck,null);
   frame(clear?null:300);
   if(!clear)assert.equal(c.waypoint.z,0);
   frame(510);assert.equal(c.waypoint.x,510);
 });
}
check('delayed first GPS echo cannot cancel a second destination',async()=>{
 const r=await route(),frame=connectGame(r),c=r.c;
 const send=c.invoke;
 let seq=0;
 c.invoke=async(...args)=>({...await send(...args),seq:String(++seq)});
 await c.setGameWaypoint(210,0,21,'one');
 await c.setGameWaypoint(300,0,23,'two');
 frame(100);
 frame(210,{wpAckSeq:'1',wpAckMode:'SET'});
 assert.equal(c.waypoint.x,300);
 assert.equal(c.pendingWpAck?.seq,'2');
 frame(300,{wpAckSeq:'2',wpAckMode:'SET'});assert.equal(c.pendingWpAck,null);
});
for(const clear of [false,true])check('old GPS echo during three rapid changes / clear='+clear,async()=>{
 const r=await route(),frame=connectGame(r),c=r.c,send=c.invoke;
 let seq=0;
 c.invoke=async(...args)=>({...await send(...args),seq:String(++seq)});
 if(clear)await c.clearGameWaypoint();else await c.setGameWaypoint(210,0,21,'one');
 await c.setGameWaypoint(300,0,22,'two');
 await c.setGameWaypoint(400,0,23,'three',false,11,'last');
 frame(clear?null:210,{wpAckSeq:'1',wpAckMode:clear?'CLEAR':'SET'});
 frame(300,{wpAckSeq:'2',wpAckMode:'SET'});
 assert.equal(c.waypoint.x,400);
 assert.equal(c.pendingWpAck?.seq,'3');
 frame(400,{wpAckSeq:'3',wpAckMode:'SET'});
 assert.equal(c.waypoint.z,11);
 assert.equal(c.pendingWpAck,null);
 frame(210);assert.equal(c.waypoint.x,210);
});
check('manual destination on resume supersedes a queued GPS command',async()=>{
 const r=await route(),frame=connectGame(r),c=r.c;
 r.live(false);await c.setGameWaypoint(300,0,21,'new');
 await r.tick(10000);
 frame(100);
 frame(510);
 assert.equal(c.waypoint.x,510);
 assert.equal(c.pendingWpAck,null);
 frame(510,{wpAckSeq:'gps',wpAckMode:'ERR'});
 assert.equal(c.waypoint.x,510);
});
check('resumed GPS guard expires without an ACK',async()=>{
 const r=await route(),frame=connectGame(r),c=r.c;
 r.live(false);await c.clearGameWaypoint();
 await r.tick(10000);
 frame(100);assert.equal(c.waypoint,null);
 await r.tick(2000);
 frame(100);assert.equal(c.waypoint.x,100);assert.equal(c.pendingWpAck,null);
});
check('stale game samples and echoes preserve the local target',async()=>{
 const r=await route(),frame=connectGame(r);
 frame(750);assert.equal(r.c.waypoint.x,100);
 await r.tick(2500);
 frame(505,{live:false});frame(505,{updatedAt:0});frame(null,{hasPos:false});
 frame(102);assert.equal(r.c.waypoint.x,100);assert.equal(r.c.waypoint.z,30);
 frame(103);assert.equal(r.c.waypoint.x,103);
 await r.tick(10000);frame(103);assert.equal(r.c.waypoint.x,103);
 assert.equal(r.sent.length,0);
});
check('manual choice after echo during a pending progress write',async()=>{
 const r=await route(),frame=connectGame(r),save=r.hold();
 r.find('A');await settled();frame(100);frame(103);
 save.resolve();await settled();assert.equal(r.sent.length,0);assert.equal(r.c.waypoint.x,103);
});
for(const failure of ['rejected','throw','ERR'])check('GPS failure restores prior target / '+failure,async()=>{
 const r=await route(),frame=connectGame(r),c=r.c,send=c.invoke;
 // A confirmed marker has different terrain and game heights.
 await c.setGameWaypoint(110,0,5,'Previous',false,0,'old');
 frame(110,{wpAckSeq:'gps',wpAckMode:'SET'});
 if(failure==='throw')c.invoke=async()=>{throw Error('io')};
 if(failure==='rejected')c.invoke=async()=>({ok:false,error:'GPS offline'});
 await c.setGameWaypoint(130,0,5,'Next',false,4,'new');
 if(failure==='ERR')frame(110,{wpAckSeq:'gps',wpAckMode:'ERR'});
 assert.equal(c.waypoint.x,110);assert.equal(c.waypoint.z,0);
 assert.ok(c.waypointMatches({id:'old',x:110,y:0}));
 assert.ok(!c.waypointMatches({id:'new',x:130,y:0}));
 await c.clearGameWaypoint();
 if(failure==='ERR')frame(110,{wpAckSeq:'gps',wpAckMode:'ERR'});
 assert.equal(c.waypoint.x,110);assert.equal(c.waypoint.z,0);
 c.invoke=send;await c.setGameWaypoint(130,0,5,'Next',false,4,'new');
 assert.equal(r.sent.at(-1).clear,false);
 assert.equal(r.sent.at(-1).x,130);
});
check('late GPS rejection cannot undo a newer target',async()=>{
 const r=await route(),c=r.c;connectGame(r);
 const send=c.invoke;let reject;
 c.invoke=()=>new Promise((_,bad)=>{reject=bad});
 const pending=c.setGameWaypoint(300,0);
 c.invoke=send;await c.setGameWaypoint(400,0);reject(Error('io'));await pending;
 assert.equal(c.waypoint.x,400);
});
check('pause timeout',async()=>{
 const r=await route();r.live(false);r.find('A');await settled();
 for(let i=0;i<365;i++)await r.tick();
 r.live(true);await r.tick();assert.equal(r.sent.length,0);
});
for(const [key,cancel] of Object.entries({
 stop:r=>r.get('stop').onclick(),rollback:r=>{r.c.foundSet.delete('A');r.ui.progress()},
 invalidate:r=>r.ui.invalidateGPS(),superseded:r=>r.c.wpRequest++,session:r=>r.c.vmGameSession++,
 off:r=>{r.get('auto-wp').checked=false;r.get('auto-wp').onchange()},
 filters:r=>{r.c.enabledCats.clear();r.ui.progress()}
}))check('cancel during pause / '+key,async()=>{
 const r=await route();r.live(false);r.find('A',{automatic:true});await settled();cancel(r);
 r.live(true);await r.tick();assert.equal(r.sent.length,0);
});
check('storage failure',async()=>{
 const r=await route(),save=r.hold();r.find('A');await settled();save.reject(Error('disk'));await settled();
 assert.ok(r.errors.length);assert.equal(r.sent.length,0);
});
check('ignore unrelated marker and undo',async()=>{
 const r=await route();r.find('C');await settled();r.find('A',{advance:false});await settled();
 assert.equal(r.sent.length,0);
});
check('auto switch off',async()=>{
 const r=await route({auto:false});r.find('A');await settled();assert.equal(r.sent.length,0);
});
check('two rapid picks',async()=>{
 const r=await route();r.find('A');r.find('B');await settled();assert.deepEqual(r.sent.map(p=>p.label),['C']);
});
check('preserve remaining itinerary after driving elsewhere',async()=>{
 const r=await route();r.c.player.x=700;r.find('A');await settled();assert.equal(r.sent[0].label,'B');
});
check('no GPS start, origin found',async()=>{
 const r=await route({fromPlayer:false});r.find('A');await settled();assert.equal(r.sent[0]?.label,'B');
});
check('no GPS start, next stop found',async()=>{
 const r=await route({fromPlayer:false});assert.equal(r.current().legs[0].origin,true);
 r.find('B');await settled();assert.equal(r.sent[0]?.label,'C');
 assert(!r.current().legs[0].origin);assert.match(r.get('leg').textContent,/① C/);
});
for(const automatic of [false,true])check('pinned start, next card collected at another location / auto='+automatic,async()=>{
 const cardKey='card_pounders_bingo_johnson_standard';
 const pin=(id,x,c='shop')=>({id,x,y:0,gameZ:3,c,...(c==='og6_card'?{cardKey}:{})});
 const points=[pin('A',100),pin('og6_card-los-santos-pounders-006',200,'og6_card'),pin('C',300),pin('og6_collectible-card-116',500,'og6_card')];
 const r=await route({fromPlayer:false,points});
 assert.equal(r.current().legs[1].stop.id,points[1].id);
 r.find(points[3].id,{automatic});await settled();
 assert.deepEqual(r.sent.map(p=>p.label),['C']);
 assert.equal(r.current().legs.length,1);
 assert.equal(r.current().legs[0].stop.id,'C');
 const personal=await route({fromPlayer:false,points,personal:true});
 personal.find(points[3].id,{automatic});await settled();
 assert.equal(personal.sent.length,0);
 assert.equal(personal.current().legs[1].stop.id,points[1].id);
});
for(const personal of [true,false])check('rebuild after driving / personal='+personal,async()=>{
 const r=await route({personal});r.c.player.x=430;r.get('plan').onclick();await settled();
 assert.deepEqual(r.sent,[{label:'D',x:400,y:0,z:5,liveOnly:true}]);
 r.get('skip-leg').onclick();await settled();assert.equal(r.sent.length,1);
 r.c.enabledCats.clear();r.ui.progress();await settled();assert.equal(r.sent.length,1);
});
check('rebuild replaces pending pickup, waits for fresh GPS',async()=>{
 const r=await route();r.live(false);r.find('A');await settled();
 r.c.player.x=430;r.get('plan').onclick();await settled();
 assert.equal(r.sent.length,0);r.live(true);await r.tick();
 assert.deepEqual(r.sent.map(p=>p.label),['D']);
});
check('Windows routes use the session graph and do not resend streets',async()=>{
 for(const remote of [true,false]){
   const calls=[];
   const r=await route({remote,native:async(cmd,args)=>{
     calls.push([cmd,args]);
     return plan(args.start,args.stops,[],args.ordered);
   }});
   r.find('A');await settled();
   assert.equal(r.workers.length,0);
   assert.deepEqual(calls.map(([cmd])=>cmd),['plan_route','plan_route']);
   assert(calls[1][1].ticket>calls[0][1].ticket);
   assert.equal(calls[1][1].snapshot,remote?'active':null);
   assert(!('roads' in calls[0][1]));
   assert.equal(calls[1][1].ordered,true);
   assert.deepEqual(r.sent.map(p=>p.label),['B']);
 }
});
check('only latest Rust result can change the GPS or route',async()=>{
 const cancelled=[],jobs=[];
 const r=await route({native:async(cmd,args)=>{
   if(cmd==='cancel_route'){cancelled.push(args.ticket);return}
   const result=plan(args.start,args.stops,[],args.ordered);
   if(!jobs.length){jobs.push(args);return result}
   return new Promise(resolve=>jobs.push({...args,finish:()=>resolve(result)}));
 }});
 r.get('plan').onclick();await settled();
 r.c.player.x=430;r.get('plan').onclick();await settled();
 assert.deepEqual(cancelled,[jobs[1].ticket]);
 jobs[2].finish();await settled();
 jobs[1].finish();await settled();
 assert.equal(r.current().legs[0].stop.id,'D');
 assert.deepEqual(r.sent.map(p=>p.label),['D']);
 assert.equal(r.workers.length,0);
 r.get('plan').onclick();await settled();r.get('stop').onclick();jobs[3].finish();await settled();
 assert.equal(r.current(),null);
 assert.deepEqual(cancelled,[jobs[1].ticket,jobs[3].ticket]);
 assert.equal(r.sent.length,1);
});
check('phone and changed street files use browser roads',async()=>{
 for(const lan of [true,false]){
   let calls=0;
   const r=await route({lan,remote:true,native:async()=>{calls++;throw Error('snapshot changed')}});
   assert.equal(calls,lan?0:1);
   assert.equal(r.workers.length,1);
   assert.equal(r.current().legs[0].stop.id,'A');
 }
});
check('new manual GPS wins before a worker returns',async()=>{
 const r=await route();r.get('plan').onclick();r.c.wpRequest++;await settled();
 assert.equal(r.sent.length,0);
});
check('no waypoint when disabled or game offline',async()=>{
 for(const options of [{auto:false},{offline:true}]){
   const r=await route(options);r.get('plan').onclick();await settled();
   r.live(true);r.c.vmGameSession=2;await r.tick();assert.equal(r.sent.length,0);
 }
});
(async()=>{
 let passed=0;
 for(const [name,fn] of configs){
   try{await fn();passed++}
   catch(e){console.error(name,e.message);process.exitCode=1}
 }
 console.log('Route scenarios passed',passed,'of',configs.length);
})();
