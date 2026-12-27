import {markerIndex} from './map-index.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const db=name=>JSON.parse(readFileSync(new URL('../../data/'+name+'.json',import.meta.url),'utf8'));
const items=[...db('pois').items,...db('open-map').items,...db('revision2').items];
const tracked=p=>p.c!=='lugares';
const index=markerIndex(items,tracked);
const subset=(list,x,y)=>list.filter(p=>tracked(p)&&(p.x-x)**2+(p.y-y)**2<220**2).map(p=>p.id);
for(let i=0;i<items.length;i+=71){
 const {x,y}=items[i];
 assert.deepEqual(subset(index.nearby(x,y,220),x,y),subset(items,x,y));
}
const a={id:'a',c:'one',extraCat:'two',x:.1,y:-.5},b={id:'b',c:'two',x:-.1,y:.5};
const test=markerIndex([a,b,{id:'c',c:'lugares',x:0,y:0}],tracked);
assert.deepEqual(test.nearby(0,0,220),[a,b]);
const result=test.counts(new Set(['a','b','c','old']));
assert.equal(result.trackTotal,2);assert.equal(result.trackFound,2);
assert.deepEqual({...result.catFoundCounts},{one:1,two:2,lugares:1});
b.x=1000;test.rebuild();
assert.deepEqual(test.nearby(0,0,220),[a]);
assert.deepEqual(test.nearby(999,0,220),[b]);
console.log('PASS radar order and range, moved markers, progress and aliases');
