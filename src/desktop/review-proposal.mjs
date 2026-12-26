import geometry from './geometry.cjs';
// Maintainer-only tool. No network, no automatic approval, no changes to the source catalog.
import fs from 'node:fs';
import path from 'node:path';
import {merge,applyRevision} from './collections.mjs';
import {previewPack,installPack} from './packs.mjs';
import {surfaceAt} from './heights.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const [file,assets,out]=process.argv.slice(2);
if(!file||fs.statSync(file).size>1500000)throw Error('Use node review-proposal.mjs report.json [data-dir new-file.json]');
const q=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
if(q.schema!==1||q.kind!=='proposal'||!['position','missing','code','duplicate','text','photo'].includes(q.issue)||
 !['en','ru','zh','es'].includes(q.lang)||typeof q.note!=='string'||q.note.length>1200)throw Error('Invalid proposal');
const db=read('../../data/pois.json'),pack=read('../../updates/catalog-v2.json');
const result=merge(db,read('../../data/open-map.json'),read('tracker/weapons.json'));
applyRevision(db,result,read('../../data/revision2.json'));
const index=new Map(db.items.map(p=>[p.id,p]));
for(const id of result.aliases.keys())if(!db.packAliases?.has(id))index.set(id,null);
installPack(db,pack,new Set());
const id=result.aliases.get(q.id)||q.id,p=db.items.find(item=>item.id===id);
if(!p)throw Error('Unknown point');
console.log(JSON.stringify({issue:q.issue,id,title:p.n,note:q.note,lang:q.lang,hasPhoto:!!q.photo,outdated:q.base!==pack.version}));
if(q.issue==='position'&&q.position){
 const {x,y,gameZ}=q.position;
 if(![x,y,gameZ].every(Number.isFinite))throw Error('Bad GPS');
 const meters=Math.hypot(x-p.x,y-p.y);
 console.log({meters,x,y,gameZ});
 if(out&&assets){
   if(q.base!==pack.version||meters>100)throw Error('Review against current data first');
   const m=JSON.parse(fs.readFileSync(path.join(assets,'manifest.json')));
   const z=await surfaceAt(x,y,[...m.base,...m.bld],t=>{
     const b=geometry.decode(fs.readFileSync(path.join(assets,t.file))),n=b.readUInt32LE(4);
     return [new Float32Array(b.buffer,b.byteOffset+16,3*n),new Uint32Array(b.buffer,b.byteOffset+16+24*n,b.readUInt32LE(8))];
   });
   if(!Number.isFinite(z))throw Error('No map surface');
   const next=structuredClone(pack),existing=[...next.moves,...next.add].find(row=>row.id===id);
   if(existing)Object.assign(existing,{x,y,z});else next.moves.push({id,x,y,z});
   next.version++;
   const changes=previewPack(next,pack,index);
   if(!changes.length)throw Error('No change');
   fs.writeFileSync(out,JSON.stringify(next),{flag:'wx'});
   console.log({draft:out,changed:changes.length,mapZ:z});
 }
}else if(out)throw Error('Only GPS corrections can generate marker drafts');
