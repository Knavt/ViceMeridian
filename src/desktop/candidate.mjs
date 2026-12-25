import geometry from './geometry.cjs';
// Generate a candidate for editorial review from audit-map.mjs output. Never publishes.
import fs from 'node:fs';
import {surfaceAt} from './heights.mjs';
const [dir,data]=process.argv.slice(2);
const report=JSON.parse(fs.readFileSync(dir+'/report.json'));
if(report.packVersion)throw Error('Use an audit of the base without --current to generate an overlay');
const t=JSON.parse(fs.readFileSync(data+'/manifest.json')),cache=new Map();
function load(tile){
 if(!cache.has(tile.file)){
   const b=geometry.decode(fs.readFileSync(data+'/'+tile.file)),n=b.readUInt32LE(4);
   cache.set(tile.file,[new Float32Array(b.buffer,b.byteOffset+16,n*3),new Uint32Array(b.buffer,b.byteOffset+16+n*24,b.readUInt32LE(8))]);
 }
 return cache.get(tile.file);
}
const pack={base:'vm-2.0.0-1',version:2,moves:[],add:[]};
const cards=[...report.cards,...report.byName];
// The first overlay moved the neighbouring Narcos card 45 m west.
// A second pass left this exact name as the only card within 25 m.
const reviewed='og6_card-right-wing-005';
if(!cards.some(p=>p.id===reviewed)){
 const native=JSON.parse(fs.readFileSync(dir+'/native-collectible-cards.json')).flatMap(g=>g.markers);
 const pin=native.find(p=>p.key==='card_americas_hero_red_white_boom_white');
 const old=JSON.parse(fs.readFileSync('data/open-map.json')).items.find(p=>p.id===reviewed);
 if(pin&&old?.n.includes('Red White')&&Math.hypot(old.x-pin.x,old.y-pin.y)<5){
   cards.push({id:reviewed,x:+pin.x.toFixed(3),y:+pin.y.toFixed(3),d:Math.hypot(old.x-pin.x,old.y-pin.y)});
 }
}
for(const {id,x,y,d} of cards){
 if(d<=1||d>40)continue;
 const z=await surfaceAt(x,y,[...t.base,...t.bld],load);
 if(z!==null)pack.moves.push({id,x,y,z});
}
// These buildings, weapon and Easter egg already have named pins.
for(const {id,n,x,y,z,c} of report.missing){
 if(!c||['og6_landmark-071','og6_landmark-073','og6_weapon-spawn-292','og6_easter-egg-310'].includes(id)||z===null)continue;
 pack.add.push({id,n,x,y,z,c});
}
for(const a of [pack.moves,pack.add])a.sort((a,b)=>a.id.localeCompare(b.id,'en'));
fs.writeFileSync(dir+'/candidate.json',JSON.stringify(pack,null,2)+'\n');
console.log(pack.moves.length,pack.add.length);
