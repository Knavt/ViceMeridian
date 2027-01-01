import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {merge,applyRevision} from './collections.mjs';
import {installPack} from './packs.mjs';
import {reviewMapPositions} from './filter-groups.mjs';
import {reviewedText,reviewedIds} from './marker-notes.mjs';
import {surfaceAt} from './heights.mjs';
import geometry from './geometry.cjs';

const read=file=>readFileSync(new URL(file,import.meta.url));
const {pois,catalog:b}=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
const result=applyRevision(pois,merge(pois,b.layer,b.tracker.weapons),b.revision);
installPack(pois,b.patch,new Set());
const known={...b.tracker.known,...b.revision.known};
const pins=new Map(pois.items.map(p=>[p.id,p]));
const values=p=>[p.x,p.y,p.mapZ??p.z,p.gameZ??null];
const rows=read('../../docs/marker-review-2.2.18.tsv').toString().trim().split(/\r?\n/).slice(1).map(line=>{
 const [scope,id,...cells]=line.split('\t');
 const ref=cells.pop();
 assert(ref&&pins.has(id)&&!result.aliases.has(id),id);
 const coords=cells.map(v=>v===''?null:Number(v));
 assert.equal(coords.length,8);
 return {scope,id,old:coords.slice(0,4),next:coords.slice(4)};
});
const reviewed=rows.filter(r=>r.scope==='review');
assert.equal(reviewed.length,46);
assert.equal(new Set(rows.map(r=>r.id)).size,50);
assert.equal(reviewed.filter(r=>r.old.some((v,i)=>r.next[i]!==v)).length,37);
assert.equal(reviewed.filter(r=>r.old[0]!==r.next[0]||r.old[1]!==r.next[1]).length,3);
const verify=()=>{for(const {id,next} of rows)assert.deepEqual(values(pins.get(id)),next,id)};
reviewMapPositions(pois.items,known);
verify();
reviewMapPositions(pois.items,known);
verify();
for(const {id,old} of rows){
 const [x,y,mapZ,gameZ]=old;
 const p={id,x:x+5,y,z:mapZ,mapZ,gameZ};
 const copy={...p};
 reviewMapPositions([p],{});
 assert.deepEqual(p,copy,id);
}
for(const [code,safe,shop,digits] of [
 ['code_icegem_2532','og6_safe-149','v_0xb349f375_-622_-183','2532'],
 ['code_covgari_0502','og6_safe-156','v_0x89602855_-307_2308','0502']
]){
 assert.equal(pins.get(code).code,digits);
 assert.deepEqual(values(pins.get(code)),values(pins.get(safe)));
 assert.notEqual(pins.get(code).x,pins.get(shop).x);
 assert.deepEqual(known[safe].slice(1),values(pins.get(code)).slice(0,2));
 assert(!pins.get(safe).code);
}
let links=0;
for(const id of reviewedIds()){
 const edges=reviewedText(id).links||[];
 assert.equal(new Set(edges.map(e=>e[0])).size,edges.length);
 for(const [to,label] of edges){
   assert(id!==to&&pins.has(to)&&reviewedText(to)?.links?.some(([other])=>other===id),id);
   assert.equal(label.split('|').filter(Boolean).length,4,id);
   links++;
 }
}
assert(links>=34);
assert(!reviewedText('ec_snapmatic_mural_sb_1_1451_1338').hints[1].includes('1010 художественных головоломок'));
// Optional mesh pass for a local unpacked or packaged map.
const dir=process.argv[2];
if(dir){
 const m=JSON.parse(readFileSync(dir+'/manifest.json'));
 for(const {id,next:[x,y,z]} of rows){
   const actual=await surfaceAt(x,y,[...m.base,...m.bld],t=>{
     const raw=geometry.decode(readFileSync(dir+'/'+t.file)),n=raw.readUInt32LE(4);
     return [new Float32Array(raw.buffer,raw.byteOffset+16,3*n),
       new Uint32Array(raw.buffer,raw.byteOffset+16+24*n,raw.readUInt32LE(8))];
   });
   assert.equal(actual,z,id);
 }
}
console.log('PASS 46 reviewed locations, 4 linked markers,',links/2,'two-way links and original marker IDs');
