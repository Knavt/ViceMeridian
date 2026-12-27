// Marker order resolves exact distance ties. Keep it stable across grid cells.
export function markerIndex(items,isTracked){
 const tracked=new Map(),references=new Map(),cells=new Map(),size=256;
 function rebuild(){
   cells.clear();tracked.clear();references.clear();
   for(let i=0;i<items.length;i++){
     const p=items[i];
     if(!isTracked(p)){references.set(p.id,p);continue}
     tracked.set(p.id,p);
     const key=Math.floor(p.x/size)+','+Math.floor(p.y/size);
     let ids=cells.get(key);
     if(!ids)cells.set(key,ids=[]);
     ids.push(i);
   }
 }
 rebuild();
 function nearby(x,y,r){
   const result=[];
   if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(r)||r<0||r>512||Math.abs(x)>1e7||Math.abs(y)>1e7)return items;
   for(let col=Math.floor((x-r)/size);col<=Math.floor((x+r)/size);col++){
     for(let row=Math.floor((y-r)/size);row<=Math.floor((y+r)/size);row++){
       const ids=cells.get(col+','+row);
       if(ids)for(const i of ids)result.push(i);
     }
   }
   return result.sort((a,b)=>a-b).map(i=>items[i]);
 }
 function counts(found){
   const catFoundCounts=Object.create(null);
   let trackFound=0;
   for(const id of found){
     // Manual marks on reference locations count in their category, but
     // never increase the overall score or enter the proximity index.
     const goal=tracked.get(id),p=goal||references.get(id);
     if(!p)continue;
     if(goal)trackFound++;
     catFoundCounts[p.c]=(catFoundCounts[p.c]||0)+1;
     if(p.extraCat)catFoundCounts[p.extraCat]=(catFoundCounts[p.extraCat]||0)+1;
   }
   return {trackTotal:tracked.size,trackFound,catFoundCounts};
 }
 return {rebuild,nearby,counts};
}
