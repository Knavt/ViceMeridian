import geometry from './geometry.cjs';
// Run from the repository root with a local copy of the public sources and the map directory.
import fs from 'node:fs';
import {surfaceAt} from './heights.mjs';
import {merge,applyRevision} from './collections.mjs';
import {validatePack,installPack} from './packs.mjs';
import assert from 'node:assert/strict';
const [dir,data]=process.argv.slice(2);
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const db=read('data/pois.json'),layer=read('data/open-map.json'),rev=read('data/revision2.json');
const tracker=read('src/desktop/tracker/ids.json'),weapons=read('src/desktop/tracker/weapons.json');
const pack=process.argv.includes('--current')?read('updates/catalog-v2.json'):null;
const orig=[...db.items,...layer.items,...rev.items,...(pack?.add||[])].map(p=>({...p}));
const ids=new Map(orig.map(p=>[p.id,p]));
assert.equal(ids.size,orig.length);
const result=merge(db,layer,weapons);applyRevision(db,result,rev);
if(pack){
 validatePack(pack,new Map(db.items.map(p=>[p.id,p])));
 installPack(db,pack,new Set());
}
const lookup={...tracker.lookup,...rev.lookup};
const tiles=read(data+'/manifest.json'), meshes=new Map();
function load(tile){
 if(!meshes.has(tile.file)){
   const b=geometry.decode(fs.readFileSync(data+'/'+tile.file)),n=b.readUInt32LE(4);
   meshes.set(tile.file,[new Float32Array(b.buffer,b.byteOffset+16,n*3),new Uint32Array(b.buffer,b.byteOffset+16+n*24,b.readUInt32LE(8))]);
 }
 return meshes.get(tile.file);
}
const all=[...tiles.base,...tiles.bld],distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const index=new Map(db.items.map(p=>[p.id,p]));
assert.equal(index.size,db.items.length);
for(const [id,parent] of result.aliases)assert(ids.has(id)&&index.has(parent)&&!index.has(id));
const view=id=>index.get(result.aliases.get(id)||id);
const external=read(dir+'/open.json');
const report={packVersion:pack?.version??0,raw:ids.size,markers:index.size,merged:result.aliases.size,pending:result.ambiguous.length,
 sourceRows:external.length,sourceMatches:0,sourceChanges:[],missing:[],cards:[],unmappedCards:[],weapons:[],nearby:[],heights:[],noSurface:[],media:[]};
const types={scoop:'og6_scoop',event:'og6_event',building:'og6_building',vehicle:'og6_special',easteregg:'og6_easteregg',
 card:'og6_card',safe:'og6_safe'};
const externalIds=new Set();
for(const p of external){
 const id='og6_'+p.id,x=+(32*(p.x-512)).toFixed(3),y=+(32*(512-p.y)).toFixed(3),q=ids.get(id);
 assert(!externalIds.has(id)&&[x,y].every(Number.isFinite),id);
 externalIds.add(id);
 if(q){
   if(distance(q,{x,y})>.2)report.sourceChanges.push([id,x,y,q.x,q.y]);
   else report.sourceMatches++;
 }else{
   const c=p.type==='Weapon pickup'?'og6_pickup':types[p.kind],z=await surfaceAt(x,y,all,load);
   const nearby=db.items.filter(t=>distance({x,y},t)<12).map(t=>[t.id,t.n]);
   report.missing.push({id,c,n:p.name,x,y,z,nearby});
 }
}
for(const m of read(dir+'/native-collectible-cards.json').flatMap(g=>g.markers)){
 const hash=String(m.screenshot).match(/card_([0-9a-f]{8})/i)?.[1],id=lookup[parseInt(hash,16)],p=view(id);
 if(!p||p.c!=='og6_card'){report.unmappedCards.push(m.key);continue;}
 report.cards.push({id,d:+distance(p,m).toFixed(2),x:+m.x.toFixed(3),y:+m.y.toFixed(3),n:p.n,key:m.key});
}
const matched=new Set(report.cards.map(p=>p.id));
const plain=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g,'');
const cardRows=db.items.filter(p=>p.c==='og6_card');
report.byName=[];
for(const m of read(dir+'/native-collectible-cards.json').flatMap(g=>g.markers)){
 if(!report.unmappedCards.includes(m.key))continue;
 const local=cardRows.filter(p=>distance(m,p)<25);
 if(local.length!==1||matched.has(local[0].id))continue;
 const p=local[0],name=plain(p.n.split(':').at(-1).split('(')[0]);
 if(name.length<5||!plain(m.key).includes(name))continue;
 report.byName.push({id:p.id,d:+distance(p,m).toFixed(2),x:+m.x.toFixed(3),y:+m.y.toFixed(3),key:m.key});
}
report.byName=report.byName.filter(p=>report.byName.filter(q=>q.id===p.id).length===1);
const arsenal=db.items.filter(p=>p.c==='og6_unique'||p.extraCat==='og6_unique'||p.c==='armas_unicas');
for(const m of read(dir+'/native-unique-weapons.json').flatMap(g=>g.markers)){
 const p=arsenal.reduce((a,b)=>distance(m,a)<distance(m,b)?a:b);
 report.weapons.push({key:m.key,nearest:p.id,d:+distance(m,p).toFixed(2),x:m.x,y:m.y});
}
const cats=new Set(db.categories.map(c=>c.id)),cells=new Map();
for(const p of index.values()){
 assert(cats.has(p.c)&&(!p.extraCat||cats.has(p.extraCat))&&p.n&&[p.x,p.y,p.z].every(Number.isFinite),p.id);
 const x=Math.floor(p.x/5),y=Math.floor(p.y/5);
 for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
   for(const q of cells.get([p.c,i,j].join())||[]){
     if(distance(p,q)<5)report.nearby.push([q.id,p.id,+distance(p,q).toFixed(2),p.n===q.n]);
   }
 }
 const k=[p.c,x,y].join();if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);
 if(p.img&&!fs.existsSync(data+'/refs/'+p.img))report.media.push(p.id);
 const z=await surfaceAt(p.x,p.y,all,load);
 if(z==null)report.noSurface.push(p.id);
 else if(Math.abs(z-(p.mapZ??p.z))>5)report.heights.push([p.id,p.z,z]);
}
fs.writeFileSync(dir+'/report.json',JSON.stringify(report));
console.log(Object.fromEntries(Object.entries(report).map(([k,v])=>[k,v.length??v])));
