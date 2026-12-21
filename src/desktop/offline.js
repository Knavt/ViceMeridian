// The Open GTA 6 Map archive covers a 32768 m game square centred on tile (3,3) at z3.
// A resident overview fills the gaps as higher-detail tiles stream in from disk.
const flatScene=new THREE.Scene(),tilePlane=new THREE.PlaneGeometry(1,1);
const tilesByKey=new Map(),tileLoader=new THREE.TextureLoader();
let localAtlas=null,flatWanted=disk.offlineAtlas!==false,flatPending=0,flatSerial=0,flatControl;
const atlasOrigin=114688,flatColors={day:0x47b9ce,night:0x151f38};
function ensureTile(theme,z,x,y){
 const key=theme+'/'+z+'/'+x+'/'+y;
 if(tilesByKey.has(key))return tilesByKey.get(key);
 const span=262144/(1<<z),range=localAtlas[theme]?.[z+'/'+x+'/'+y];
 if(!range||flatPending>=4)return;
 const t={last:flatSerial,z};
 tilesByKey.set(key,t);flatPending++;
 tileLoader.load(DATA_BASE+'tile/'+theme+'/'+range[0]+'/'+range[1]+'.webp',texture=>{
   flatPending--;
   if(tilesByKey.get(key)!==t){texture.dispose();return}
   texture.colorSpace=THREE.SRGBColorSpace;
   texture.minFilter=THREE.LinearFilter;texture.generateMipmaps=false;
   const mat=new THREE.MeshBasicMaterial({map:texture,depthTest:false,depthWrite:false,toneMapped:false});
   const mesh=new THREE.Mesh(tilePlane,mat);
   mesh.rotation.x=-Math.PI/2;
   mesh.position.set((x+.5)*span-atlasOrigin,0,(y+.5)*span-atlasOrigin);
   mesh.scale.set(span+.003,span+.003,1);
   mesh.renderOrder=z;mesh.visible=false;
   flatScene.add(mesh);t.mesh=mesh;
   if(z===3){
     const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
     c.drawImage(texture.image,0,0);
     const [r,g,b]=c.getImageData(0,0,1,1).data;
     flatColors[theme]=(r<<16)|(g<<8)|b;
   }
   markRenderDirty();
 },undefined,()=>{flatPending--;t.failed=true;markRenderDirty()});
 return t;
}
function chooseAtlas(dist,day,W,H){
 if(!localAtlas||!flatWanted||uniforms.uShowRoutes.value<.5||
    (camera.position.y-controls.target.y)<dist*.9999)return false;
 const theme=day?'day':'night';
 const root=ensureTile(theme,3,3,3);
 if(!root?.mesh)return false;
 flatSerial++;
 for(const t of tilesByKey.values())if(t.mesh)t.mesh.visible=false;
 root.mesh.visible=true;
 const height=2*dist*Math.tan(camera.fov*Math.PI/360);
 const level=Math.max(4,Math.min(10,Math.round(Math.log2(262144*H/(height*530)))));
 const span=262144/(1<<level);
 const cx=(controls.target.x+atlasOrigin)/span,cy=(controls.target.z+atlasOrigin)/span;
 const r=height*.55/span;
 // In top-down mode heading can be rotated manually. Include the rotated viewport.
 const a=Math.abs(camera.matrixWorld.elements[0]),b=Math.abs(camera.matrixWorld.elements[2]);
 const dx=r*(a*W/H+b),dy=r*(b*W/H+a);
 for(let y=Math.floor(cy-dy);y<=cy+dy;y++)for(let x=Math.floor(cx-dx);x<=cx+dx;x++){
   const t=ensureTile(theme,level,x,y);
   if(t){
     t.last=flatSerial;
     if(t.mesh)t.mesh.visible=true;
   }
 }
 if(tilesByKey.size>30){
   const cold=Array.from(tilesByKey).filter(([,t])=>t.z>3&&t.mesh&&t.last!==flatSerial).sort((a,b)=>a[1].last-b[1].last);
   for(const [key,t] of cold){
     if(tilesByKey.size<=30)break;
     flatScene.remove(t.mesh);t.mesh.material.map.dispose();t.mesh.material.dispose();
     tilesByKey.delete(key);
   }
 }
 if(!flatScene.background)flatScene.background=new THREE.Color();
 flatScene.background.setHex(flatColors[theme]);
 return true;
}
async function initAtlas(){
 try{
   const r=await fetch(DATA_BASE+'atlas/tiles.json');if(!r.ok)return;
   localAtlas=await r.json();
   if(!localAtlas.day?.['3/3/3']||!localAtlas.night?.['3/3/3']){localAtlas=null;return}
 }catch{return}
 const panel=document.getElementById('lm-layers');
 const row=document.createElement('button');
 row.type='button';row.className='lm-lay';row.id='vm-flat';
 const label=document.createElement('span'),toggle=document.createElement('i');
 toggle.className='lm-toggle';toggle.classList.toggle('on',flatWanted);const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
 icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
 icon.innerHTML='<path d="M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zm8 12 4 2V7l-4-2zm-6 2 4-2V5L4 7zm12 0 4-2V5l-4 2z"/>';
 row.append(icon,label,toggle);
 const I=window.LEONIDA_I18N;
 const sync=()=>{
   label.textContent=['Offline 2D map','Офлайн-карта 2D','离线二维地图','Mapa 2D sin conexión'][languageIndex[I.lang]];
   row.setAttribute('aria-pressed',String(flatWanted));
   toggle.classList.toggle('on',flatWanted);
 };
 row.onclick=e=>{e.stopPropagation();disk.offlineAtlas=flatWanted=!flatWanted;sync();writeProgress();markRenderDirty()};
 panel.append(row);I.onChange(sync);sync();

 if(flatWanted){ensureTile('night',3,3,3);ensureTile('day',3,3,3)}
}
