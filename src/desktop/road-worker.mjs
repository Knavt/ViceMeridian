import {portalOrder,portalStep,prerequisiteOrder} from './portal.mjs';
import {roadLinks} from './road-links.mjs';

// Shortest open path from a fixed start. Roads are undirected in streets.json.
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function orderStops(n,cost,chain=[]){
 // Nodes are 1-based, with 0 reserved for the fixed start. Each station
 // becomes eligible only after the preceding selected station.
 const previous=new Int32Array(n+1);
 for(let i=1;i<chain.length;i++)previous[chain[i]]=chain[i-1];
 // Held-Karp over subsets with no return leg.
 if(n<=14){
   const full=(1<<n)-1,d=new Float64Array((full+1)*n).fill(Infinity),prev=new Int8Array(d.length).fill(-1);
   for(let j=0;j<n;j++)if(!previous[j+1])d[(1<<j)*n+j]=cost(0,j+1);
   for(let mask=1;mask<full;mask++){
     for(let j=0;j<n;j++)if(mask&(1<<j)){
       const v=d[mask*n+j];
       if(v===Infinity)continue;
       for(let k=0;k<n;k++)if(!(mask&(1<<k))){
         const required=previous[k+1];
         if(required&&!(mask&(1<<(required-1))))continue;
         const x=(mask|(1<<k))*n+k,c=v+cost(j+1,k+1);
         if(c<d[x]){d[x]=c;prev[x]=j}
       }
     }
   }
   let end=0;
   for(let j=1;j<n;j++)if(d[full*n+j]<d[full*n+end])end=j;
   const path=[];
   for(let m=full;m;){
     path.push(end+1);
     const last=end;
     end=prev[m*n+last];m^=1<<last;
   }
   return path.reverse();
 }
 // Nearest neighbour then reverse crossed or wasteful subpaths.
 const path=[0],left=new Set(Array.from({length:n},(_,i)=>i+1));
 while(left.size){
   let best=Infinity,at=-1;
   const last=path.at(-1);
   for(const i of left){
     if(previous[i]&&left.has(previous[i]))continue;
     const d=cost(last,i);
     if(d<best){at=i;best=d}
   }
   left.delete(at);path.push(at);
 }
 const locked=new Uint8Array(n+1);
 for(const i of chain)locked[i]=1;
 for(let pass=0;pass<(n>600?4:14);pass++){
   let changed=false;
   for(let i=1;i<n;i++){
     // A reversal containing two stations would invert their order.
     let stations=locked[path[i]];
     for(let j=i+1;j<=n;j++){
       stations+=locked[path[j]];
       if(stations>1)break;
       const a=path[i-1],b=path[i],c=path[j],e=path[j+1];
       if(cost(a,c)+(e?cost(b,e):0)+.001>=cost(a,b)+(e?cost(c,e):0))continue;
       for(let k=i,l=j;k<l;k++,l--)[path[k],path[l]]=[path[l],path[k]];
       changed=true;
     }
   }
   if(changed)continue;
   // A single misplaced stop can survive every segment reversal. Try moving
   // it into a cheaper gap, including the open end. Never move the origin.
   if(n>600||!relocate(path,cost,locked))break;
 }
 return path.slice(1);
}
function relocate(path,cost,locked){
 let from=0,after=0,best=.001;
 const link=(a,b)=>b===undefined?0:cost(a,b);
 for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],c=path[i+1];
   if(locked[b])continue;
   const saved=cost(a,b)+link(b,c)-link(a,c);
   for(let j=0;j<path.length;j++){
     if(j===i||j===i-1)continue;
     const u=path[j],v=path[j+1];
     const gain=saved+link(u,v)-cost(u,b)-link(b,v);
     if(gain>best){best=gain;from=i;after=j}
   }
 }
 if(!from)return false;
 const [stop]=path.splice(from,1);
 path.splice(after<from?after+1:after,0,stop);
 return true;
}
// Include audited gaps before projecting pins, so a player or stop on a
// restored stretch can use the road at its exact position. Keep input immutable.
const linkColumns=new Set(roadLinks.flatMap(([x,,u])=>[x,u]));
function connectedRoads(segs){
 const ends=new Map(),extra=[];
 function record(x,y,seg){
   if(!linkColumns.has(x))return;
   const key=x+','+y;
   if(!ends.has(key))ends.set(key,[]);
   ends.get(key).push(seg);
 }
 for(const s of segs){
   record(s[0],s[1],s);
   record(s[2],s[3],s);
 }
 for(const [x,y,u,v] of roadLinks){
   const from=ends.get(x+','+y),to=ends.get(u+','+v);
   if(from?.length!==1||!to||to.includes(from[0]))continue;
   const [,,,,street,type]=from[0];
   if(to.some(s=>s[4]===street&&s[5]===type))extra.push([x,y,u,v,street,type]);
 }
 return extra.length?segs.concat(extra):segs;
}
function makeRoads(segs,points){
 const graph=[],lookup=new Map(),cuts=new Map();
 function vertex(x,y){
   const k=x+','+y;
   if(!lookup.has(k)){lookup.set(k,graph.length);graph.push({x,y,edges:[]})}
   return lookup.get(k);
 }
 function edge(a,b){
   if(a===b)return;
   const w=gap(graph[a],graph[b]);
   graph[a].edges.push([b,w]);graph[b].edges.push([a,w]);
 }
 // A warehouse or park pin may be far from every street. Compare each
 // approach to the shortest walk, even when that walk is already long.
 const links=points.map(p=>{
   let limit=350**2,nearest;
   const nearby=[];
   for(let i=0;i<segs.length;i++){
     const s=segs[i],dx=s[2]-s[0],dy=s[3]-s[1],a=p.x-s[0],b=p.y-s[1];
     const t=Math.max(0,Math.min(1,(a*dx+b*dy)/(dx*dx+dy*dy||1)));
     const d=(a-t*dx)**2+(b-t*dy)**2;
     if(d>limit)continue;
     const option={d,index:i,street:s[4]??i,f:t,x:s[0]+t*dx,y:s[1]+t*dy};
     if(!nearest||d<nearest.d){
       nearest=option;
       // This bound only shrinks. It never exceeds the 350 m search radius.
       limit=Math.min(limit,(Math.sqrt(d)+20)**2);
     }
     nearby.push(option);
   }
   if(!nearest)return null;
   // Preserve exact road positions. Otherwise keep one projection per street.
   const streets=new Set(),access=[];
   const options=nearest.d<1?[nearest]:nearby.sort((a,b)=>a.d-b.d);
   for(const {d,index,street,f,x,y} of options){
     if(d>limit)break;
     if(streets.has(street))continue;
     streets.add(street);
     const id=vertex(x,y);
     if(!cuts.has(index))cuts.set(index,[]);
     cuts.get(index).push({f,id});
     access.push({id,walk:Math.sqrt(d)});
   }
   return access;
 });
 segs.forEach(([x,y,u,v],i)=>{
   let a=vertex(x,y);
   if(cuts.has(i))for(const cut of cuts.get(i).sort((a,b)=>a.f-b.f)){edge(a,cut.id);a=cut.id}
   edge(a,vertex(u,v));
 });
 // Flatten the adjacency lists once. The distance matrix visits these
 // edges for each stop, so keep the inner loop sequential and allocation-free.
 const offsets=new Uint32Array(graph.length+1);
 for(let i=0;i<graph.length;i++)offsets[i+1]=offsets[i]+graph[i].edges.length;
 const targets=new Uint32Array(offsets[graph.length]),weights=new Float64Array(targets.length);
 let cursor=0;
 for(const vertex of graph){
   for(const [to,weight] of vertex.edges){targets[cursor]=to;weights[cursor++]=weight}
   vertex.edges=null;
 }
 const dist=new Float64Array(graph.length),prev=new Int32Array(graph.length);
 const heap=new Int32Array(graph.length),place=new Int32Array(graph.length);
 const finish=new Float64Array(graph.length).fill(Infinity);
 function search(starts,ends){
   dist.fill(Infinity);place.fill(-1);
   let size=0,limit=Infinity;
   function up(id){
     let i=place[id]<0?size++:place[id];
     while(i){
       const j=(i-1)>>1;
       if(dist[heap[j]]<=dist[id])break;
       heap[i]=heap[j];place[heap[i]]=i;i=j;
     }
     place[id]=i;heap[i]=id;
   }
   // Seed one search with all access distances. Stops never become
   // shortcuts connecting otherwise separate roads in the graph.
   for(const {id,walk} of starts)if(walk<dist[id]){
     dist[id]=walk;prev[id]=-1;up(id);
   }
   if(ends)for(const {id,walk} of ends)finish[id]=walk;
   while(size){
     const u=heap[0];
     if(ends){
       if(dist[u]>=limit)break;
       limit=Math.min(limit,dist[u]+finish[u]);
     }
     const last=heap[--size];place[u]=-1;
     if(size){
       let i=0;
       while(i*2+1<size){
         let j=i*2+1;
         if(j+1<size&&dist[heap[j+1]]<dist[heap[j]])j++;
         if(dist[last]<=dist[heap[j]])break;
         heap[i]=heap[j];place[heap[i]]=i;i=j;
       }
       heap[i]=last;place[last]=i;
     }
     for(let j=offsets[u];j<offsets[u+1];j++){
       const v=targets[j],d=dist[u]+weights[j];
       if(d<dist[v]){prev[v]=u;dist[v]=d;up(v)}
     }
   }
   if(ends)for(const {id} of ends)finish[id]=Infinity;
 }
 function arrival(ends){
   let meters=Infinity,last=-1;
   for(const {id,walk} of ends){
     const d=dist[id]+walk;
     if(d<meters){last=id;meters=d}
   }
   return {last,meters};
 }
 return {prev,links,graph,search,arrival};
}
export function plan(start,stops,segs=[],ordered=false){
 // A null start reserves stop 0 as the origin. Keep its number in the UI
 // without routing from the pin to its nearest street and back.
 const pinned=start===null;
 const indices=portalOrder(stops.map((_,i)=>i),i=>stops[i]);
 const points=indices.map(i=>stops[i]);
 if(!pinned)points.unshift(start);
 const n=points.length-1;
 if(!stops.length||!points.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p.y)))throw Error('Missing coordinates');
 const legs=pinned?[{index:indices[0],origin:true,meters:0,path:[]}]:[];
 if(!n)return {legs,total:0,exact:true,network:false};
 const chain=[];
 for(let i=1;i<=n;i++)if(portalStep(points[i])!==undefined)chain.push(i);
 const fixed=chain.length===n;
 const roads=segs.length?makeRoads(connectedRoads(segs),points):null;
 const network=n<=120&&!!roads;
 // Cache repeated comparisons in the local search, capped at 2.9 MB.
 const matrix=!ordered&&!fixed&&n<=600?Array.from(points,()=>new Float64Array(n+1)):null;
 const cost=(a,b)=>matrix?matrix[a][b]:gap(points[a],points[b]);
 if(matrix)for(let i=0;i<n;i++){
   const a=network&&roads.links[i];
   if(a)roads.search(a);
   for(let j=i+1;j<=n;j++){
     const b=network&&roads.links[j];
     const d=a&&b?roads.arrival(b).meters:Infinity;
     matrix[i][j]=matrix[j][i]=Number.isFinite(d)?d:gap(points[i],points[j]);
   }
 }
 const proposed=ordered?Array.from({length:n},(_,i)=>i+1):fixed?chain:orderStops(n,cost,chain);
 const order=prerequisiteOrder(proposed,i=>points[i]);
 let from=0,total=0;
 for(const i of order){
   const a=roads?.links[from],b=roads?.links[i];
   let meters=gap(points[from],points[i]),path=[];
   if(a&&b){
     roads.search(a,b);
     const end=roads.arrival(b);
     if(end.last!==-1){
       meters=end.meters;
       for(let u=end.last;u!==-1;u=roads.prev[u]){
         path.push(roads.graph[u].y,roads.graph[u].x);
       }
       path.reverse();
     }
   }
   total+=meters;
   legs.push({index:indices[pinned?i:i-1],meters,path});from=i;
 }
 return {legs,total,exact:(fixed||(!ordered&&n<=14))&&order.every((v,i)=>v===proposed[i]),network};
}
if(typeof self!=='undefined'&&typeof document==='undefined'){
 self.onmessage=({data:{start,stops,roads,ordered}})=>{
   try{self.postMessage(plan(start,stops,roads,ordered))}catch(e){self.postMessage({error:String(e)})}
 };
}
