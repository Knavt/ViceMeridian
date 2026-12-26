import {plan} from './road-worker.mjs';
import {roadLinks} from './road-links.mjs';
import {auditRoads} from './audit-roads.mjs';
import {portalStep,routePoint} from './portal.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const point=(x,y)=>({x,y});
const o=point(0,0),road=[[0,0,100,0],[100,0,100,100],[100,100,0,100]];
const result=plan(o,[point(0,100),point(20,0),point(100,50)],road);
assert.deepEqual(result.legs.map(l=>l.index),[1,2,0]);
assert.equal(result.total,300);assert(result.network&&result.exact);
assert.deepEqual(result.legs[0].path,[0,0,20,0]);
assert.deepEqual(plan(o,[point(500,500)],road).legs[0].path,[]);
assert.equal(plan(o,[o,o],road).total,0);
const isolated=plan(o,[point(200,40)],road.concat([[200,0,200,50]]));
assert.deepEqual(isolated.legs[0].path,[]);
assert.throws(()=>plan(o,[]));
assert.throws(()=>plan(null,[]));
assert.throws(()=>plan(null,[point(NaN,0)]));
const pins=[point(0,50),point(100,0),point(20,0)];
const pinned=plan(null,pins,[road[0]]);
assert.deepEqual(pinned.legs.map(l=>l.index),[0,2,1]);
assert.deepEqual(pinned.legs[0],{index:0,origin:true,meters:0,path:[]});
assert.deepEqual(pinned.legs[1].path,[0,0,20,0]);
assert.equal(pinned.total,150);
assert.deepEqual(plan(null,[pins[0]],road).legs,[pinned.legs[0]]);
assert.equal(plan(null,[pins[0]],road).total,0);
assert.equal(plan(point(100,0),pins,[road[0]]).legs[0].index,1);
for(const n of [14,15,119]){
 const list=[point(0,0),...Array.from({length:n},(_,k)=>point(n-k,0))];
 const r=plan(null,list);
 assert.equal(r.exact,n<=14);
 assert.equal(r.legs[0].index,0);
 assert.equal(r.total,n);
 assert.equal(new Set(r.legs.map(l=>l.index)).size,n+1);
}
// The first stop across a gap looks closer, but reaching it requires
// traversing the entire U. Visit the midway stop first in either input order.
for(const list of [[o,point(0,100),point(100,50)],[o,point(100,50),point(0,100)]]){
 const r=plan(null,list,road);
 assert.equal(r.total,300);
 assert.deepEqual(r.legs.map(l=>list[l.index]),[o,point(100,50),point(0,100)]);
}
// Reversing segments alone leaves an avoidable detour on this layout.
const scattered=Array.from({length:16},(_,i)=>point(6*i%31,i*i%27));
const improved=plan(null,scattered);
assert.equal(improved.legs[0].index,0);
assert.equal(new Set(improved.legs.map(l=>l.index)).size,16);
assert(improved.total<104);
function brute(start,a){
 if(!a.length)return 0;
 return Math.min(...a.map((p,i)=>Math.hypot(start.x-p.x,start.y-p.y)+brute(p,a.filter((_,k)=>k!==i))));
}
const small=Array.from({length:7},(_,i)=>point(Math.cos(i*27)*20,i*5));
assert(Math.abs(brute(o,small)-plan(o,small).total)<1e-6);
const read=f=>JSON.parse(fs.readFileSync(new URL('../../data/'+f+'.json',import.meta.url)));
const {segs}=read('streets');
const raw=process.argv[2]||process.env.VM_RAW;
if(raw){
 const source=JSON.parse(fs.readFileSync(raw+'/streets.json'));
 assert.deepEqual(source.segs,segs);
 assert.deepEqual(auditRoads(raw,segs),roadLinks);
 console.log('Verified road links against the terrain:',roadLinks.length);
}
// Exercise both directions of every restored street.
// Two points on the former gap on Scuttlebutt Dr must snap to the road itself.
for(const [x,y,u,v] of roadLinks){
 const a=point(x,y),b=point(u,v);
 const route=plan(null,[a,b],segs);
 assert.deepEqual(route.legs[1].path,[x,y,u,v]);
 assert(Math.abs(route.total-Math.hypot(x-u,y-v))<1e-6);
 assert.deepEqual(plan(b,[a],segs).legs[0].path,[u,v,x,y]);
}
// Ignore a link if the same coordinates belong to unrelated streets.
const different=[[-2250,-5612,-2239,-5604,23,2],[-2231,-5596,-2220,-5588,42,2]];
assert.deepEqual(plan(point(-2239,-5604),[point(-2231,-5596)],different).legs[0].path,[]);
const inside=plan(point(-2234,-5599),[point(-2236,-5601)],segs);
assert.deepEqual(inside.legs[0].path,[-2234,-5599,-2236,-5601]);
assert(Math.abs(inside.total-Math.sqrt(8))<1e-6);
// A nearby dead end on an unrelated street must stay disconnected.
assert.equal(plan(o,[point(12,0)],[[-10,0,0,0,1,2],[12,0,22,0,1,2]]).legs[0].path.length,0);
const layer=read('open-map').items,cards=layer.filter(p=>p.c==='og6_card');
const coast=['card-liberty-city-swingers-005','card-los-santos-corkers-001','card-los-santos-corkers-004',
 'collectible-card-091','card-liberty-city-wrath-007'].map(id=>cards.find(p=>p.id==='og6_'+id));
assert.deepEqual(plan(null,coast,segs).legs.map(l=>l.index),[0,4,1,2,3]);
assert.deepEqual(plan(coast[0],coast.slice(1),segs).legs.map(l=>l.index),[3,0,1,2]);
const stations=read('pois').items.filter(p=>p.c==='portal').map(routePoint);
const steps=Array.from({length:12},(_,i)=>i+1);
const ordered=(start,points,roads=[])=>{
 const r=plan(start,points,roads);
 assert.equal(r.legs.length,points.length);
 assert.equal(new Set(r.legs.map(l=>l.index)).size,points.length);
 return r.legs.map(l=>points[l.index]);
};
const quest=list=>list.map(portalStep).filter(step=>step!==undefined);
const independent={id:'other',x:1,y:0};
const intro={id:'intro',x:500,y:0},end={id:'end',x:2,y:0,requires:['intro']};
for(const start of [null,{x:0,y:0}]){
 const stops=ordered(start,[end,independent,intro].map(routePoint));
 assert(stops.findIndex(p=>p.id==='intro')<stops.findIndex(p=>p.id==='end'));
}
const reversed=stations.slice().reverse();
assert.deepEqual(quest(ordered(null,reversed,segs)),steps);
assert.deepEqual(quest(ordered(stations[11],reversed,segs)),steps);
assert.deepEqual(quest(ordered(null,[reversed[0],reversed[5],reversed[10]])),[2,7,12]);
const alternate=layer.filter(p=>p.id.startsWith('og6_vice-city-portal-')).reverse();
assert.deepEqual(quest(ordered(null,alternate)),[0,...steps,13]);
assert.deepEqual(quest(ordered(null,layer.filter(p=>/^og6_easter-egg-08[12345]$/.test(p.id)).reverse())),[0,1,3,13]);
for(const count of [1,2,3,108,110,590]){
 const mixed=[o,...reversed,...cards.slice(0,count)];
 for(const fix of [null,point(5,10)]){
   const sorted=ordered(fix,mixed);
   if(!fix)assert.equal(sorted[0],o);
   assert.deepEqual(quest(sorted),steps);
 }
}
// Ordinary pins can be inserted between stations. The cheapest valid
// path visits the near ordinary pin first despite the reverse input order.
const marker=(x,step)=>({x,y:0,c:'portal',step});
const mixed=[o,marker(40,2),point(30,0),marker(20,1),point(10,0)];
assert.deepEqual(ordered(null,mixed).map(p=>p.x),[0,10,20,30,40]);
// Two entrances on different roads. Reject a long detour via the nearest
// ramp but do not let an unrelated stop connect two road components.
const ramp=[[0,0,100,0,0],[100,0,100,30,1],[100,30,0,30,2]];
const access=plan(null,[o,point(15,20)],ramp);
assert.deepEqual(access.legs[1].path,[0,0,15,0]);
assert.equal(access.total,35);
assert.equal(plan(null,[o,point(15,30)],ramp).total,215);
assert.equal(plan(null,[o,point(15,30)],[ramp[0],ramp[2]]).legs[1].path.length,0);
// A warehouse lies 63 m from a dead end but only 72 m from the through
// street. Check both scan orders, the extra walking allowance and outer limit.
const yard=[[0,0,500,0,1],[500,0,500,135,2],[500,135,0,135,3]];
for(const roads of [yard,yard.slice().reverse()]){
 const stop=point(30,72);
 assert.deepEqual(plan(o,[stop],roads).legs[0].path,[0,0,30,0]);
 assert.equal(plan(stop,[o],roads).total,102);
 assert.equal(plan(o,[point(30,78)],roads).total,500+135+470+57);
}
const remote=[[0,0,500,0,1],[500,0,500,692,2],[500,692,0,692,3]];
assert.equal(plan(o,[point(30,351)],remote).total,500+692+470+341);
console.log('Portal order, mixed stops and street access OK');
for(const count of [1,14,15,120,cards.length]){
 const r=plan(point(-1000,1500),cards.slice(0,count),segs);
 assert.equal(r.exact,count<=14);
 assert.equal(r.legs.length,count);
 assert.equal(new Set(r.legs.map(l=>l.index)).size,count);
 assert(r.total>0&&Number.isFinite(r.total));
 console.log('route',count,'road legs',r.legs.filter(l=>l.path.length).length);
}
