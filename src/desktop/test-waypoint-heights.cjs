// Exercise the desktop template's GPS calls without booting the app or writing a VISE file.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replaceAll('\r\n','\n');
function section(text,start,end){
 const i=text.indexOf(start),j=text.indexOf(end,i+start.length);
 assert(i>=0&&j>i,start);return text.slice(i,j);
}
let html=read('../../data/mobile_ui.html');
function replace(key,to){assert(html.includes(key),key);html=html.replace(key,()=>to)}
const templates=vm.createContext({replace,edit:replace,get html(){return html},set html(value){html=value}});
vm.runInContext(section(read('prepare.cjs'),"replace('best.z",'\n// Distance comes'),templates);
html+=['beta.js','beta-map.js','beta-album.js','point-picker.js','trip.js'].map(read).join('\n');
vm.runInContext(section(read('stage8.cjs')," edit('setGameWaypoint(","\n html=html.replace("),templates);
const calls=html.match(/\bsetGameWaypoint\((?:poi\.x|best\.x|p\.x|x,y,z,p\.name).*?\);/g);
assert.equal(calls.length,8);
let last,beam;
const env=vm.createContext({
  selectedPoi:null,waypoint:null,wpGroup:{position:{set(x,z,y){beam=[x,z,y]}}},
  clearTimeout(){},tripText:t=>t,showWpToast(){},rebuildMarkerDOM(){},
  invoke:async(cmd,args)=>{last={cmd,...args};return {ok:true,live:false}},
  placeTitle:p=>p.name,tripName:p=>p.name,console
});
vm.runInContext(section(html,'function applyLocalWaypoint(','async function setGameWaypoint(')+
 section(read('waypoint.js'),'let wpRequest','function onLiveData('),env);
async function check(p){
 Object.assign(env,{p,poi:p,best:p,row:p,x:p.x,y:p.y,z:p.gameZ??p.mapZ??p.z??10});
 for(const call of calls){
   last=beam=null;
   await vm.runInContext(call,env);
   assert.deepEqual(beam,[p.x,p.mapZ??p.z,-p.y],call);
   assert.equal(env.waypoint.z,p.mapZ??p.z,call);
   assert.deepEqual(last,{cmd:'set_waypoint',x:p.x,y:p.y,z:env.z,name:p.name,clear:false,liveOnly:call.includes('tripName')},call);
 }
}
(async()=>{
 const pin={id:'point',x:12,y:-43,z:41,name:'Pin',n:'Pin'};
 for(const variant of [{gameZ:-50,mapZ:0},{gameZ:0,mapZ:23},{gameZ:156,mapZ:31.5},{gameZ:5},{mapZ:0},{}]){
   await check({...pin,...variant});
 }
 // No map height for a freely chosen coordinate or a waypoint mirrored from the game.
 await env.setGameWaypoint(2,3,-4);
 assert.deepEqual(beam,[2,2,-3]);assert.equal(last.z,-4);assert.equal(env.waypoint.z,-4);
 env.applyLocalWaypoint({x:10,y:12,z:0});
 assert.deepEqual(beam,[10,2,-12]);assert.equal(env.waypoint.z,0);
 await env.clearGameWaypoint();
 assert.equal(env.waypoint,null);assert.equal(env.wpGroup.visible,false);
 assert.deepEqual(last,{cmd:'set_waypoint',clear:true});
 const button={},click=async poi=>{
   env.poi=poi;button.onclick();await new Promise(resolve=>setImmediate(resolve));
 };
 Object.assign(env,{document:{getElementById:()=>button},openPoiCard(){},console:{error(){}}});
 vm.runInContext(section(html,"document.getElementById('ic-set-wp').onclick =","document.getElementById('ic-zoom-3d').onclick"),env);
 const send=env.invoke;
 env.invoke=async()=>({ok:false,error:'GPS offline'});
 await click(pin);assert.equal(env.waypoint,null);
 env.invoke=send;
 await click(pin);assert.equal(last.clear,false);assert.ok(env.waypointMatches(pin));
 const other={...pin,id:'nearby',x:pin.x+10.81};
 assert.ok(!env.waypointMatches(other));
 assert.ok(!env.waypointMatches({...pin,id:'other-floor'}));
 await click(other);assert.equal(last.clear,false);assert.equal(last.x,other.x);
 await click(other);assert.equal(last.clear,true);assert.equal(env.waypoint,null);
 console.log('PASS waypoint heights for',calls.length,'marker actions, manual, mirrored and cleared waypoints');
})().catch(e=>{console.error(e);process.exitCode=1});
