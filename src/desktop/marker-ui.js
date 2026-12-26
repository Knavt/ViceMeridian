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
async function preloadIcons(categories,items){
  symbolSources=assignSymbols({categories,items},nativeIcons);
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
