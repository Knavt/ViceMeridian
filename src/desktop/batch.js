// One instanced quad draw per overview frame. All markers stay independently pickable.
const batchScene=new THREE.Scene(),batchVP=new THREE.Matrix4();
const batchAtlas=document.createElement('canvas'),cell=64,columns=32;
// Allocate only four rows initially. Keep the original cell resolution and
// grow the texture on demand when more marker variants become visible.
const atlasGrid=new THREE.Vector2(columns,4);
batchAtlas.width=cell*columns;batchAtlas.height=cell*atlasGrid.y;
const batchTex=new THREE.CanvasTexture(batchAtlas);
batchTex.flipY=false;batchTex.generateMipmaps=false;batchTex.minFilter=THREE.LinearFilter;
const batchMat=new THREE.ShaderMaterial({
 uniforms:{atlas:{value:batchTex},grid:{value:atlasGrid},viewport:{value:new THREE.Vector2()}},
 transparent:true,depthTest:false,depthWrite:false,
 vertexShader:`
  uniform vec2 viewport;
  uniform vec2 grid;
  attribute vec4 pin;
  varying vec2 tex;
  varying float opacity;
  void main(){
    vec2 corner=vec2(position.x,-position.y);
    vec2 pixel=pin.xy+corner*40.;
    gl_Position=vec4(pixel/viewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
    tex=(vec2(mod(pin.z,grid.x),floor(pin.z/grid.x)) + corner+.5)/grid;
    opacity=pin.w;
  }`,
 fragmentShader:`
  uniform sampler2D atlas;
  varying vec2 tex;
  varying float opacity;
  void main(){
    vec4 c=texture2D(atlas,tex);
    gl_FragColor=vec4(c.rgb,c.a*opacity);
  }`
});
const batchQuad=new THREE.PlaneGeometry(1,1);
const batchGeo=new THREE.InstancedBufferGeometry();
batchGeo.setAttribute('position',batchQuad.attributes.position);batchGeo.setIndex(batchQuad.index);
const pinMesh=new THREE.Mesh(batchGeo,batchMat);
pinMesh.frustumCulled=false;batchScene.add(pinMesh);
let batchData,batchKey='',batchList=[],batchFull=false,hitGrid=new Map(),batchOn=false;
const batchHits=[];
const slots=new Map(),lastProjection=new THREE.Matrix4();
let atlasLevel=-1,lastPins=null,lastWidth=0,lastHeight=0,lastFlat=false,lastSelected,lastHovered;
function buildBatch(dist,reset=false){
 const level=dist>6200?2:dist>2600?1:0;
 const key=[level,poiItems.length,pinVersion,hideFound,foundSet.size,...enabledCats,...activeSubFilters].join('|');
 if(!reset&&key===batchKey)return;
 batchKey=key;batchFull=false;batchList=[];
 if(!batchData||batchData.count<poiItems.length){
   batchData=new THREE.InstancedBufferAttribute(new Float32Array((poiItems.length+64)*4),4);
   batchData.setUsage(THREE.DynamicDrawUsage);batchGeo.setAttribute('pin',batchData);
 }
 // Keep the same texture when a category is hidden or a found pin disappears.
 // Late icon loads get their own key. Drop old slots before falling back.
 const ctx=batchAtlas.getContext('2d');
 if(reset||level!==atlasLevel){
   atlasLevel=level;slots.clear();ctx.clearRect(0,0,batchAtlas.width,batchAtlas.height);
 }
 const initialSize=slots.size;
 for(const it of poiItems){
   if(!filterAllows(it))continue;
   const isFound=foundSet.has(it.id);
   if(hideFound&&(isFound||vmCardDone(it)))continue;
   const cat=catById.get(it.c),isPortal=it.c==='portal';
   const dense=it.c==='og6_loot'||it.c==='cajas_fuertes'||it.c==='lugares'||it.c==='bares_comida'||(it.c==='atms'&&it.sf!=='atm_towable');
   const sz=isPortal?(level===2?20:25):level===2?(dense?8:16):level?(dense?16:21):25;
   const icon=pinIcon(it,cat,isFound);
   const fill=symbolColor(icon,it.fill||cat?.color);
   const loaded=sz>=14&&icon&&getIconEntry(icon)?.canvas;
   const art=loaded&&!isPortal?icon:fill;
   const id=[sz,art,isFound,isPortal?it.step:''].join('|');
   const offset=sz>=14?sz*.5:0;
   if(!slots.has(id)){
     const slot=slots.size;
     if(slot>=columns*atlasGrid.y){
       if(initialSize)return buildBatch(dist,true);
       if(atlasGrid.y>=columns){batchFull=true;return}
       batchTex.dispose();
       atlasGrid.y*=2;
       batchAtlas.height=cell*atlasGrid.y;
       return buildBatch(dist,true);
     }
     slots.set(id,slot);
     const isHov=false,isSel=false;
     ctx.save();ctx.translate(slot%columns*cell,Math.floor(slot/columns)*cell);
     ctx.beginPath();ctx.rect(0,0,cell,cell);ctx.clip();ctx.scale(cell/40,cell/40);
     paintPin(ctx,20,20+offset,20+offset,20);ctx.restore();
     /* VM_PAINT */
   }
   batchList.push({poi:it,sx:0,sy:0,r:Math.max(sz*.62,11),offset,slot:slots.get(id),opacity:isFound?.62:1});
 }
 if(enabledCats.has('atms'))vmOrderAtmPins(batchList);
 if(slots.size!==initialSize)batchTex.needsUpdate=true;
}
function drawBatch(W,H,dist,now){
 buildBatch(dist);
 if(batchFull)return false;
 batchOn=true;
 batchVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 // A live player, a GPS trail or a waypoint can animate over a stationary
 // map. Reuse projected pins and their hit grid until the view changes.
 if(lastHovered===hoveredPoi&&lastSelected===selectedPoi&&batchList===lastPins&&
    W===lastWidth&&H===lastHeight&&lastFlat===flatActive&&lastProjection.equals(batchVP)){
   if(batchGeo.instanceCount)renderPinMesh();
   drawPins(W,H,dist,now,poiCtx,true);visibleScreenPois=batchHits;
   return true;
 }
 lastPins=batchList;lastHovered=hoveredPoi;lastSelected=selectedPoi;
 lastWidth=W;lastHeight=H;lastFlat=flatActive;lastProjection.copy(batchVP);
 const m=batchVP.elements,data=batchData.array;
 hitGrid.clear();batchHits.length=0;
 let count=0;
 for(let i=0;i<batchList.length;i++){
   const h=batchList[i],it=h.poi;
   if(it===selectedPoi||it===hoveredPoi)continue;
   const x=it.x,y=flatActive?0:(it.mapZ??it.z??1.5),z=-it.y;
   const w=m[3]*x+m[7]*y+m[11]*z+m[15];
   if(w<=0)continue;
   const nx=(m[0]*x+m[4]*y+m[8]*z+m[12])/w;
   const ny=(m[1]*x+m[5]*y+m[9]*z+m[13])/w;
   if(nx < -1.06||nx>1.06||ny < -1.06||ny>1.06)continue;
   const sx=(nx+1)*W*.5,sy=(1-ny)*H*.5-h.offset;
   h.sx=sx;h.sy=sy;
   data[count++]=sx;data[count++]=sy;data[count++]=h.slot;data[count++]=h.opacity;
   batchHits.push(h);
 }
 batchGeo.instanceCount=count/4;
 if(count){
   batchData.clearUpdateRanges();batchData.addUpdateRange(0,count);
   batchData.needsUpdate=true;batchMat.uniforms.viewport.value.set(W,H);
   renderPinMesh();
 }
 drawPins(W,H,dist,now,poiCtx,true);
 batchHits.push(...visibleScreenPois);visibleScreenPois=batchHits;
 for(let i=0;i<batchHits.length;i++){
   const hit=batchHits[i],k=(hit.sx>>5)+4096*(hit.sy>>5);
   hit.next=hitGrid.get(k);hitGrid.set(k,hit);
 }
 return true;
}
function renderPinMesh(){
 const previous=renderer.autoClear;
 renderer.autoClear=false;
 try{renderer.render(batchScene,camera)}finally{renderer.autoClear=previous}
}
function pickBatch(mx,my){
 let best=null,dd=Infinity;
 for(let i=(mx>>5)-1;i<=(mx>>5)+1;i++)for(let j=(my>>5)-1;j<=(my>>5)+1;j++){
   for(let h=hitGrid.get(i+j*4096);h;h=h.next){
     const d=(mx-h.sx)**2+(my-h.sy)**2;
     if(d<=h.r*h.r&&d<dd){best=h;dd=d}
   }
 }
 return best;
}
