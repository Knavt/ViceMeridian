// Offline audit of streets.json against the original GM3D road decks.
// node src/desktop/audit-roads.mjs /path/to/data
// Inspect the proposed links before updating road-links.mjs.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import geometry from './geometry.cjs';

function candidates(segs){
 const vertices=new Map(),streets=new Map();
 function add(x,y,u,v,id,type){
   const key=x+','+y;
   if(!vertices.has(key))vertices.set(key,{x,y,edges:[]});
   const p=vertices.get(key);
   p.edges.push({dx:x-u,dy:y-v,id,type});
   if(!streets.has(id))streets.set(id,new Set());
   streets.get(id).add(p);
 }
 for(const [x,y,u,v,id,type] of segs){
   add(x,y,u,v,id,type);add(u,v,x,y,id,type);
 }
 const aligned=(e,dx,dy)=>e.dx*dx+e.dy*dy>=Math.cos(Math.PI/9)*Math.hypot(e.dx,e.dy);
 const pairs=[];
 for(const p of vertices.values()){
   if(p.edges.length!==1)continue;
   const [a]=p.edges;
   if(a.type===0)continue; // Do not infer motorway connections.
   let nearest;
   for(const q of streets.get(a.id)){
     const d=Math.hypot(q.x-p.x,q.y-p.y);
     if(!d||d>20||(nearest&&d>=nearest.d))continue;
     const dx=(q.x-p.x)/d,dy=(q.y-p.y)/d;
     if(!aligned(a,dx,dy))continue;
     if(!q.edges.some(b=>b.id===a.id&&b.type===a.type&&aligned(b,-dx,-dy)))continue;
     nearest={p,q,d,dx,dy};
   }
   if(nearest)pairs.push(nearest);
 }
 return pairs.sort((a,b)=>a.d-b.d);
}

function roadFaces(bytes){
 const n=bytes.readUInt32LE(4),count=bytes.readUInt32LE(8);
 const xyz=new Float32Array(bytes.buffer,bytes.byteOffset+16,3*n);
 const index=new Uint32Array(bytes.buffer,bytes.byteOffset+16+24*n,count);
 const faces=[];
 for(let i=0;i<count;i+=3){
   const a=index[i],b=index[i+1],c=index[i+2],offset=16+12*n+4*a;
   const layer=bytes[offset+3],material=Math.round(bytes[offset+8*n]/10);
   if(layer<5||layer>=13||material>3)continue;
   const x=xyz[3*a],y=-xyz[3*a+2],z=xyz[3*a+1];
   const u=xyz[3*b]-x,v=-xyz[3*b+2]-y,s=xyz[3*c]-x,t=-xyz[3*c+2]-y;
   const det=u*t-v*s;
   if(Math.abs(det)<1e-7)continue;
   faces.push({x,y,z,u,v,s,t,det,layer,material,dz:xyz[3*b+1]-z,ez:xyz[3*c+1]-z,
     left:x+Math.min(0,u,s),right:x+Math.max(0,u,s),bottom:y+Math.min(0,v,t),top:y+Math.max(0,v,t)});
 }
 return faces;
}

function continuous({p,d,dx,dy},faces){
 // Check the middle and both sides every half metre, including the
 // existing road on either side. Reject stacked decks, breaks and steep steps.
 let previous,deck;
 const steps=Math.ceil((d+4)*2);
 for(let i=0;i<=steps;i++){
   const along=i*(d+4)/steps-2;
   let min=Infinity,max=-Infinity;
   for(const side of [-1.3,0,1.3]){
     const x=p.x+dx*along+dy*side,y=p.y+dy*along-dx*side;
     let covered=false;
     for(const f of faces){
       const a=((x-f.x)*f.t-(y-f.y)*f.s)/f.det;
       const b=((y-f.y)*f.u-(x-f.x)*f.v)/f.det;
       if(a< -1e-7||b< -1e-7||a+b>1.0000001)continue;
       deck??=f.layer;
       if(f.layer!==deck||f.material===0)return false;
       const z=f.z+a*f.dz+b*f.ez;
       min=Math.min(min,z);max=Math.max(max,z);covered=true;
     }
     if(!covered)return false;
   }
   const level=(min+max)/2;
   if(max-min>.5||previous!==undefined&&Math.abs(previous-level)>.25)return false;
   previous=level;
 }
 return true;
}

export function auditRoads(dir,segs){
 const {base}=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
 const cache=new Map(),used=new Set(),links=[];
 for(const gap of candidates(segs)){
   const {p,q}=gap;
   if(used.has(p)||used.has(q))continue;
   const left=Math.min(p.x,q.x)-4,right=Math.max(p.x,q.x)+4;
   const bottom=Math.min(p.y,q.y)-4,top=Math.max(p.y,q.y)+4;
   const faces=[];
   for(const tile of base){
     if(tile.min[0]>right||tile.max[0]<left||-tile.max[2]>top||-tile.min[2]<bottom)continue;
     if(!cache.has(tile))cache.set(tile,roadFaces(geometry.decode(fs.readFileSync(path.join(dir,tile.file)))));
     for(const f of cache.get(tile))if(f.left<=right&&f.right>=left&&f.bottom<=top&&f.top>=bottom)faces.push(f);
   }
   if(!continuous(gap,faces))continue;
   links.push([p.x,p.y,q.x,q.y]);used.add(p);used.add(q);
 }
 return links;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=process.argv[2];
 if(!dir)throw Error('Provide a local map data directory');
 const {segs,names}=JSON.parse(fs.readFileSync(path.join(dir,'streets.json')));
 const links=auditRoads(dir,segs);
 for(const link of links){
   const [x,y]=link;
   const street=segs.find(([a,b,c,d])=>(x===a&&y===b)||(x===c&&y===d));
   console.log(' ['+link.join(',')+'], // '+names[street[4]]);
 }
}
