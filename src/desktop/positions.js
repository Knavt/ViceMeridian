import {sample,surfaceAt,place} from './heights.mjs';
const sourcePoints=new Map();
const corrections=new Map(Object.entries(disk.positionEditsV1 || {}));
function registerPositions(list){
  for(const p of list){
    const {x,y,z,mapZ,gameZ,headingRad,measuredAt}=p;
    const base={x,y,z,mapZ,gameZ,headingRad,measuredAt};
    sourcePoints.set(p.id,base);
    place(p,base,corrections.get(p.id));
  }
}
async function loadSurface(tile){
  const geo=chunkState.get(tile.file)?.mesh?.geometry;
  if(geo)return [geo.attributes.position.array,geo.index.array];
  const res=await fetch(DATA_BASE+tile.file);
  if(!res.ok)throw Error(tile.file);
  const bytes=await res.arrayBuffer(), view=new DataView(bytes);
  const count=view.getUint32(4,true);
  return [new Float32Array(bytes,16,count*3),new Uint32Array(bytes,16+24*count,view.getUint32(8,true))];
}
function positionControls(p){
  const capture=document.getElementById('lm-capture');
  const reset=document.getElementById('lm-reset');
  const msg=document.getElementById('lm-position-msg');
  const accept=document.getElementById('lm-accept');
  setPositionControls();
  reset.hidden=!corrections.has(p.id);
  async function apply(edit){
    if(!disk.editPosition||selectedPoi!==p||!capture.isConnected)return;
    const next=new Map(corrections);
    if(edit)next.set(p.id,edit);else next.delete(p.id);
    accept.disabled=reset.disabled=capture.disabled=true;
    const previous=disk.positionEditsV1;
    disk.positionEditsV1=Object.fromEntries(next);
    try {await flushProgress();}
    catch(e){disk.positionEditsV1=previous;msg.textContent=String(e);accept.disabled=reset.disabled=capture.disabled=false;return;}
    if(edit)corrections.set(p.id,edit);else corrections.delete(p.id);
    place(p,sourcePoints.get(p.id),edit);
    refreshCheckSettings();
    if(selectedPoi===p)openPoiCard(p);
    markRenderDirty();
  }
  reset.onclick=()=>apply(null);
  capture.onclick=async()=>{
    if(!disk.editPosition)return;
    capture.disabled=true;accept.hidden=true;
    try{
      const data=sample(await invoke('get_live_state'));
      if(!data){msg.textContent=T('Sin posición GPS actual','No fresh GPS position');return;}
      const mapZ=await surfaceAt(data.x,data.y,manifest.base.concat(manifest.bld),loadSurface);
      if(mapZ===null)throw Error(T('Sin superficie','No map surface'));
      msg.textContent='Δ '+Math.hypot(data.x-p.x,data.y-p.y).toFixed(1)+' m · X '+data.x+' · Y '+data.y+' · mapZ '+mapZ+' · gameZ '+data.gameZ+' · '+(data.headingRad*180/Math.PI).toFixed(1)+'°';
      if(!disk.editPosition||!capture.isConnected||selectedPoi!==p)return;
      accept.hidden=false;
      accept.onclick=async()=>{
        const live=sample(await invoke('get_live_state'));
        if(!live||Date.now()-data.measuredAt>30000||Math.hypot(live.x-data.x,live.y-data.y,live.gameZ-data.gameZ)>2){
          accept.hidden=true;msg.textContent=T('Volvé a tomar la posición','Capture your position again');return;
        }
        await apply({...data,mapZ});
      };
    }catch(err){msg.textContent=String(err)}
    finally{capture.disabled=false}
  };
}
