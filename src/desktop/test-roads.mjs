import {plan} from './road-worker.mjs';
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
function brute(start,a){
 if(!a.length)return 0;
 return Math.min(...a.map((p,i)=>Math.hypot(start.x-p.x,start.y-p.y)+brute(p,a.filter((_,k)=>k!==i))));
}
const small=Array.from({length:7},(_,i)=>point(Math.cos(i*27)*20,i*5));
assert(Math.abs(brute(o,small)-plan(o,small).total)<1e-6);
const read=f=>JSON.parse(fs.readFileSync(new URL('../../data/'+f+'.json',import.meta.url)));
const {segs}=read('streets');
const cards=read('open-map').items.filter(p=>p.c==='og6_card');
for(const count of [1,14,15,120,cards.length]){
 const r=plan(point(-1000,1500),cards.slice(0,count),segs);
 assert.equal(r.exact,count<=14);
 assert.equal(r.legs.length,count);
 assert.equal(new Set(r.legs.map(l=>l.index)).size,count);
 assert(r.total>0&&Number.isFinite(r.total));
 console.log('route',count,'road legs',r.legs.filter(l=>l.path.length).length);
}
