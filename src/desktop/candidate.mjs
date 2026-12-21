import geometry from './geometry.cjs';
// Generate a candidate for editorial review from audit-map.mjs output. Never publishes.
import fs from 'node:fs';
import {surfaceAt} from './heights.mjs';
const [dir,data]=process.argv.slice(2);
const report=JSON.parse(fs.readFileSync(dir+'/report.json'));
const t=JSON.parse(fs.readFileSync(data+'/manifest.json')),cache=new Map();
function load(tile){
 if(!cache.has(tile.file)){
   const b=geometry.decode(fs.readFileSync(data+'/'+tile.file)),n=b.readUInt32LE(4);
   cache.set(tile.file,[new Float32Array(b.buffer,b.byteOffset+16,n*3),new Uint32Array(b.buffer,b.byteOffset+16+n*24,b.readUInt32LE(8))]);
 }
 return cache.get(tile.file);
}
const pack={base:'vm-2.0.0-1',version:1,moves:[],add:[]};
for(const {id,x,y,d} of [...report.cards,...report.byName]){
 if(d<=1||d>40)continue;
 const z=await surfaceAt(x,y,[...t.base,...t.bld],load);
 if(z!==null)pack.moves.push({id,x,y,z});
}
// These two buildings already have named pins in the primary layer.
for(const {id,n,x,y,z,c} of report.missing){
 if(['og6_landmark-071','og6_landmark-073'].includes(id)||z===null)continue;
 pack.add.push({id,n,x,y,z,c});
}
for(const a of [pack.moves,pack.add])a.sort((a,b)=>a.id.localeCompare(b.id,'en'));
fs.writeFileSync(dir+'/candidate.json',JSON.stringify(pack,null,2)+'\n');
console.log(pack.moves.length,pack.add.length);
