import nativeIcons from './native-icons.js';
import {assignSymbols,symbolCanvas,symbolColor,displaySymbol} from './symbols.js';
const REF_BASE=DATA_BASE+'refs/';

let symbolSources;
const iconCache=new Map();
function pinIcon(item,cat,found=foundSet.has(item.id)){
  return displaySymbol(item.ic||cat?.icon,found);
}
function pinFillForItem(item,fallback){
  return symbolColor(pinIcon(item,catById.get(item.c)),item.fill||fallback);
}
function getIconEntry(file){
  return iconCache.get(file);
}
function vmDesktopSymbols(categories,items){
  // The desktop combines ATM filters, but the two original tints still need
  // separate atlas entries. Request both from the shared HUD palette.
  const tow={id:'og6_towatm'};
  const sources=assignSymbols({categories:[...categories,tow],items},nativeIcons);
  const atm=categories.find(c=>c.id==='atms');
  for(const option of atm?.subfilters||[])option.icon=option.id==='atm_towable'?tow.icon:atm.icon;
  for(const p of items)if(p.c==='atms'&&p.sf==='atm_towable'){
    p.ic=tow.icon;
    p.fill=tow.color;
  }
  return sources;
}
function vmOrderAtmPins(rows,selected,hovered){
  // Stable partition in ATM slots only. Leave other layers, clusters and
  // active pins in their original draw order, with no changes to the POIs.
  let slots,towing,next=0;
  for(let i=0;i<rows.length;i++){
    const row=rows[i],p=row.it||row.poi;
    if(p.c!=='atms'||row.group||p===selected||p===hovered)continue;
    if(p.sf==='atm_towable')(towing??=[]).push(row);
    if(!towing)continue;
    (slots??=[]).push(i);
    if(p.sf!=='atm_towable')rows[slots[next++]]=row;
  }
  if(towing)for(const row of towing)rows[slots[next++]]=row;
}
async function preloadIcons(categories,items){
  symbolSources=vmDesktopSymbols(categories,items);
  await Promise.all(Object.entries(symbolSources).map(async ([file,url])=>{
    const img=new Image();
    img.src=url;
    await img.decode();
    const canvas=symbolCanvas(img,file);
    if(file.endsWith('.png'))symbolSources[file]=canvas.toDataURL();
    iconCache.set(file,{canvas,hasDarkOutline:true});
  }));
  pinVersion++;
}

// The same paint function is used by the instanced overview and the 3D canvas.
function drawSymbol(ctx,x,y,size,file,fill,step,active,found){
  const full=size>=14;
  function disc(cx,cy,r,bg,stroke='#101626',line=1.5){
    ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);
    ctx.fillStyle=bg;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();
  }
  if(active)disc(x,y,size*.56,'#10162690','#fff',1.8);
  if(step){
    disc(x,y,size*.44,fill);
    ctx.fillStyle='#101626';ctx.font='900 '+Math.round(size*.54)+'px "Segoe UI", sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(step,x,y+.5);
  }else if(full&&iconCache.has(file)){
    ctx.drawImage(iconCache.get(file).canvas,x-size/2,y-size/2,size,size);
  }else disc(x,y,size*.38,symbolColor(file,fill),'#101626',1.1);
  if(found&&full){
    const cx=x+size*.37,cy=y-size*.37,r=Math.max(4.5,size*.21);
    disc(cx,cy,r,'#101626','#edfffb',1.1);
    ctx.strokeStyle='#49e2a8';ctx.lineWidth=1.7;
    ctx.beginPath();ctx.moveTo(cx-r*.48,cy);ctx.lineTo(cx-r*.12,cy+r*.39);
    ctx.lineTo(cx+r*.53,cy-r*.38);ctx.stroke();
  }
}
