// Coordinates used to draw a pin are independent of its measured world position.
export function sample(d, now = Date.now()) {
  if (!d?.live || !d.hasPos || ![d.x,d.y,d.z,d.headingRad,d.updatedAt].every(Number.isFinite)
      || now - d.updatedAt > 2500 || now < d.updatedAt) return null;
  return {x:d.x, y:d.y, gameZ:d.z, headingRad:d.headingRad, measuredAt:d.updatedAt};
}
export function heightOnMesh(position,index,x,y) {
  let highest = -Infinity;
  for(let n=0;n<index.length;n+=3){
    const a=3*index[n], b=3*index[n+1], c=3*index[n+2];
    const dx=x-position[a], dy=-y-position[a+2];
    const u=position[b]-position[a], v=position[b+2]-position[a+2];
    const s=position[c]-position[a], t=position[c+2]-position[a+2];
    const det=u*t-v*s;
    if(Math.abs(det)<1e-8)continue;
    const k=(dx*t-dy*s)/det, l=(dy*u-dx*v)/det;
    if(k>=-1e-7 && l>=-1e-7 && k+l<=1.0000001)
      highest=Math.max(highest,position[a+1]*(1-k-l)+position[b+1]*k+position[c+1]*l);
  }
  return highest;
}
export async function surfaceAt(x,y,tiles,load){
  const meshes=await Promise.all(tiles.filter(t=>x>=t.min[0]-.06&&x<=t.max[0]+.06
    && -y>=t.min[2]-.06&&-y<=t.max[2]+.06).map(load));
  const at=(x,y)=>Math.max(...meshes.map(([p,i])=>heightOnMesh(p,i,x,y)));
  let h=at(x,y);
  if(!Number.isFinite(h)){
    const near=[-.05,.05].flatMap(a=>[-.05,.05].map(b=>at(x+a,y+b))).filter(Number.isFinite);
    if(!near.length)return null;
    h=near.reduce((a,b)=>a+b,0)/near.length;
  }
  return Math.round(h*1000)/1000;
}
export function place(p,base,edit){
  const valid=edit && [edit.x,edit.y,edit.mapZ,edit.gameZ,edit.headingRad,edit.measuredAt].every(Number.isFinite);
  const source=valid?edit:base;
  Object.assign(p,{x:source.x,y:source.y,mapZ:source.mapZ??source.z,gameZ:source.gameZ??null,
    headingRad:source.headingRad??null,measuredAt:source.measuredAt??null});
}
