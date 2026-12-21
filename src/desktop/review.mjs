import geometry from './geometry.cjs';
import fs from 'node:fs';
import {surfaceAt} from './heights.mjs';
import {merge,applyRevision} from './collections.mjs';
import {validatePack,installPack} from './packs.mjs';
import assert from 'node:assert/strict';
const [dir,data]=process.argv.slice(2);
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const db=read('data/pois.json'),layer=read('data/open-map.json'),rev=read('data/revision2.json');
const pack=read('updates/catalog-v2.json'),report=read(dir+'/report.json');
const result=merge(db,layer,read('src/desktop/tracker/weapons.json'));
applyRevision(db,result,rev);
validatePack(pack,new Map(db.items.map(i=>[i.id,i])));
installPack(db,pack,new Set());
const tiles=read(data+'/manifest.json'),cache=new Map();
function load(tile){
 if(!cache.has(tile.file)){
   const b=geometry.decode(fs.readFileSync(data+'/'+tile.file)),n=b.readUInt32LE(4);
   cache.set(tile.file,[new Float32Array(b.buffer,b.byteOffset+16,n*3),new Uint32Array(b.buffer,b.byteOffset+16+n*24,b.readUInt32LE(8))]);
 }
 return cache.get(tile.file);
}
const rows=[['reason','id','other','distance_m','pin_z','surface_z']];
for(const [id,z,h] of report.heights)rows.push(['height',id,'','',z,h]);
for(const id of report.unmappedCards)if(!report.byName.some(i=>i.key===id))rows.push(['card',id,'','','','']);
for(const {key,nearest,d} of report.weapons)if(d>30)rows.push(['weapon',key,nearest,d,'','']);
const changed=new Set([...pack.add,...pack.moves].map(i=>i.id));
for(const p of db.items)if(changed.has(p.id)){
 const z=await surfaceAt(p.x,p.y,[...tiles.base,...tiles.bld],load);
 assert(z!==null&&p.z===z,p.id);
 assert(!report.heights.some(a=>a[0]===p.id));
}
const groups=Map.groupBy(db.items,p=>p.c);
for(const points of groups.values()){
 points.sort((a,b)=>a.x-b.x);
 for(let i=0;i<points.length;i++){
   const p=points[i];
   for(let j=i+1;j<points.length&&points[j].x-p.x<5;j++){
     const q=points[j],d=Math.hypot(p.x-q.x,p.y-q.y);
     if(d<5)rows.push(['near',p.id,q.id,+d.toFixed(2),'','']);
   }
 }
}
assert.equal(new Set(db.items.map(p=>p.id)).size,db.total);
fs.writeFileSync('docs/marker-review.tsv',rows.map(line=>line.map(v=>v===''?'-':v).join('\t')).join('\n')+'\n');
console.log(db.total,changed.size,Object.fromEntries([...Map.groupBy(rows.slice(1),r=>r[0])].map(([k,v])=>[k,v.length])));
