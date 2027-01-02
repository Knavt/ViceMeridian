import {sample,surfaceAt,place} from './heights.mjs';
const sourcePoints=new Map();
const corrections=new Map(Object.entries(disk.positionEditsV1 || {}));
let vmCalibration=null;
function registerPositions(list){
  if(!window.vmLan)vmCalibration=makeCalibration(list,tables.actions,revision.scoopObjects,vmBetaRead('positions',{}),corrections);
  for(const p of list){
    const {x,y,z,mapZ,gameZ,headingRad,measuredAt}=p;
    const base={x,y,z,mapZ,gameZ,headingRad,measuredAt};
    sourcePoints.set(p.id,base);
    place(p,base,corrections.get(p.id));
    const measured=vmCalibration?.point(p.id);
    if(measured)Object.assign(p,measured);
  }
}
// mapZ belongs to the terrain renderer. Only gameZ comes from the object.
function vmReposition(ids){
  const changed=new Set();
  for(const id of ids){
    const p=vmPoints.get(id);
    if(!p||corrections.has(id))continue;
    const base=sourcePoints.get(id),to=vmCalibration.point(id)||base;
    if(p.x===to.x&&p.y===to.y&&p.gameZ===(to.gameZ??null))continue;
    place(p,base,null);
    if(to!==base)Object.assign(p,to);
    changed.add(id);
    vmToolsRegions.delete(p);
  }
  if(!changed.size)return;
  vmToolsRegionIndex=null;
  spatial.rebuild();pinVersion++;markRenderDirty();
  if(trip?.legs?.some(({stop})=>changed.has(stop.id)&&!foundSet.has(stop.id)))tripUi?.edited();
  if(changed.has(selectedPoi?.id)){
    const label=document.querySelector('#vm-gps-tools .vm-pin-coordinates');
    if(label)label.textContent=positionDetails(selectedPoi);
    vmMeasurementButton(selectedPoi);
  }
  refreshCheckSettings();
}
function vmMeasureObjects(rows,source,session){
  if(!vmCalibration||vmSwitching)return 0;
  const {count,moved}=vmCalibration.observe(rows,source,session);
  if(count){
    vmBetaSave('positions',vmCalibration.snapshot());
    if(moved.length)vmReposition(moved);
  }
  return count;
}
function vmMeasurementButton(p){
  const tools=document.getElementById('vm-gps-tools');
  document.getElementById('vm-undo-position')?.remove();
  if(!tools||!vmCalibration?.reversible(p.id))return;
  const on=!!vmCalibration.point(p.id);
  const label=on?'Game coordinates · Undo|Координаты из игры · Отменить|游戏坐标 · 撤销|Coordenadas del juego · Deshacer':
    'Use game coordinates|Взять координаты из игры|使用游戏坐标|Usar coordenadas del juego';
  const button=vb(tools.parentElement,vt(label),()=>{
    if(vmSwitching||!vmCalibration.reversible(p.id))return;
    vmCalibration.disable(p.id,on);
    vmBetaSave('positions',vmCalibration.snapshot());
    vmReposition([p.id]);
  },'ic-btn');
  button.id='vm-undo-position';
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
function positionDetails(p){
  const fmt=n=>n.toLocaleString(vmI.lang,{maximumFractionDigits:1,useGrouping:false});
  const units=vt(' m| м| 米| m'),parts=['X '+fmt(p.x),'Y '+fmt(p.y)];
  const surface=p.mapZ??p.z;
  if(Number.isFinite(surface))parts.push(vt('Map height|Высота на карте|地图高度|Altura del mapa')+' '+fmt(surface)+units);
  if(Number.isFinite(p.gameZ))parts.push(vt('Game height|Высота в игре|游戏高度|Altura en el juego')+' '+fmt(p.gameZ)+units);
  return parts.join(' · ');
}
function positionControls(p){
  const capture=document.getElementById('lm-capture');
  const reset=document.getElementById('lm-reset');
  const msg=document.getElementById('lm-position-msg');
  const accept=document.getElementById('lm-accept');
  const tools=document.getElementById('vm-gps-tools');
  tools.prepend(vx(null,'small',positionDetails(p),'vm-pin-coordinates'));
  vmMeasurementButton(p);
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
    if(!edit&&vmCalibration?.disable(p.id,true)){
      vmBetaSave('positions',vmCalibration.snapshot());
    }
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
      const mapZ=window.vmLan
        ? await surfaceAt(data.x,data.y,manifest.base.concat(manifest.bld),loadSurface)
        : await invoke('surface_height',{x:data.x,y:data.y});
      if(!Number.isFinite(mapZ))throw Error(T('Sin superficie','No map surface'));
      msg.textContent=positionDetails({...data,mapZ});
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
