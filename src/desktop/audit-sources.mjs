// Read-only comparison of public snapshots against the complete, clean-profile
// catalog. No private save, telemetry, live installation or network is used.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {merge,applyRevision} from './collections.mjs';
import {validatePack,installPack} from './packs.mjs';
import {makeActionIndex} from './sync.mjs';

const dir=process.argv[2];
if(!dir)throw Error('Provide a folder with snapshots as described in docs/marker-updates.md');
const read=f=>JSON.parse(readFileSync(f,'utf8'));
const hashes={};
function source(name){
 const bytes=readFileSync(join(dir,name+'.json'));
 hashes[name]=createHash('sha256').update(bytes).digest('hex');
 return JSON.parse(bytes);
}
const open=source('open'),withdrawals=source('removed'),loot=source('loot');
const db=read('data/pois.json'),layer=read('data/open-map.json'),revision=read('data/revision2.json');
const pack=read('updates/catalog-v2.json'),titles=read('data/game-names.json');
const raw=[...db.items,...layer.items,...revision.items,...pack.add];
const original=new Map(raw.map(({id,c,x,y})=>[id,{c,x,y}]));
assert.equal(raw.length,original.size);
const reconciled=merge(db,layer,read('src/desktop/tracker/weapons.json'));
applyRevision(db,reconciled,revision);
validatePack(pack,new Map(db.items.map(p=>[p.id,p])));
installPack(db,pack,new Set());
const index=new Map(db.items.map(p=>[p.id,p]));
assert.equal(db.total,index.size);
const canonical=id=>reconciled.aliases.get(id)||id;
for(const p of raw){
 assert(Number.isInteger(titles.ids[p.id])&&titles.pool[titles.ids[p.id]],p.id);
 assert(index.has(canonical(p.id))||revision.withdrawn[p.id]===null,p.id);
}
for(const c of db.categories){
 assert.equal(c.count,db.items.filter(p=>p.c===c.id||p.extraCat===c.id).length,c.id);
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const external=new Set(),issues=[],differentCategory=[],differentXY=[],projected=[];
const byType={'Vehicle spawn':'og6_spawn','Standout vehicle':'og6_special','Vehicle request':'og6_request',
 'Unique Weapon':'og6_unique','Weapon pickup':'og6_pickup'};
for(const row of open){
 const id='og6_'+row.id,p=original.get(id);
 assert(!external.has(id)&&row.name&&[row.x,row.y].every(Number.isFinite),id);
 external.add(id);
 if(!p){issues.push(id);continue}
 if(p.c!==(byType[row.type]||'og6_'+row.kind))differentCategory.push([id,row.type,p.c]);
 const xy={x:(row.x-512)*32,y:(512-row.y)*32};
 if(dist(xy,p)>0.2)differentXY.push([id,xy.x,xy.y]);
 const rendered=index.get(canonical(id));
 if(rendered&&dist(xy,rendered)>0.2)projected.push([id,rendered.id,+dist(xy,rendered).toFixed(2)]);
}
const removed=new Map(withdrawals.map(row=>['og6_'+row.id,row.reason]));
const noLongerListed=raw.filter(p=>p.id.startsWith('og6_')&&!p.id.startsWith('og6_native-card-')&&!external.has(p.id))
 .map(p=>[p.id,removed.get(p.id)||'Review',index.has(canonical(p.id))?canonical(p.id):null]);
// Coordinate agreement measures coverage only. No event or progress is created.
// Compare both ways: several objects may be grouped under a single map marker.
const actions=makeActionIndex(db.items,revision.scoopObjects);
function containers(category,model,rows){
 const markers=db.items.filter(p=>actions.containers.has(p.id)&&(p.c===category||p.extraCat===category));
 const objects=rows.map(v=>{
   const [x,y,z]=v.slice(-3);
   assert([x,y,z].every(Number.isFinite));
   return {x,y,z,model,kind:'loot'};
 });
 const coverage={};
 for(const radius of [4,8,15]){
   const count=marker=>objects.reduce((n,p)=>n+Number(dist(marker,p)<=radius),0);
   const matches=markers.map(count);
   coverage[radius]={alone:matches.filter(n=>n===1).length,cluster:matches.filter(n=>n>1).length,none:matches.filter(n=>!n).length};
 }
 const replay={};
 for(const fresh of [false,true]){
   const ids=objects.map(p=>actions.match({...p,fresh})).filter(Boolean);
   replay[fresh?'opened':'seen']={accepted:ids.length,distinctPins:new Set(ids).size};
 }
 return {pins:markers.length,objects:objects.length,coverage,replay};
}
const summary={
 markers:index.size,categories:db.categories.length,aliases:reconciled.aliases.size,
 open:{rows:external.size,matched:external.size-issues.length,issues,differentCategory,differentXY,noLongerListed,
   displayedElsewhere:projected.length},
 scoop:containers('og6_scoop','30c4edff75b22870',[...Object.values(loot.scoops),...Object.values(loot.observedScoops)]),
 boxes:containers('og6_loot','1beed6bac0323ac3',[...Object.values(loot.boxes).filter(v=>!String(v[0]).startsWith('yellow_phone_')),
   ...Object.entries(loot.additional).filter(([id])=>id.startsWith('yellow_box_')).map(([,v])=>v)]),
 hashes
};
writeFileSync(join(dir,'comparison.json'),JSON.stringify({...summary,projected},null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
