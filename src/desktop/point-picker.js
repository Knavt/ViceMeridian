// Use the same camera that rendered the frame, including rotated plan views.
const pickCanvas=renderer.domElement;
const pinButton=document.getElementById('act-marker'),gameButton=document.getElementById('act-waypoint');
const pickHint=document.createElement('button');
pickHint.id='vm-pick-hint';pickHint.hidden=true;
document.body.append(pickHint);
let pickMode=null,pickPointer=null;
function setPickMode(mode){
 pickMode=mode;pickPointer=null;downPos=null;
 pickCanvas.classList.toggle('vm-picking',!!mode);
 pinButton.setAttribute('aria-pressed',mode==='pin');
 gameButton.setAttribute('aria-pressed',mode==='game');
 pickHint.hidden=!mode;
 if(!mode)return;
 hideInfoCard();
 pickHint.textContent=vt('Click on the map|Кликните по карте|点击地图|Haz clic en el mapa')+'  ·  Esc';
}
pinButton.onclick=()=>setPickMode(pickMode==='pin'?null:'pin');
gameButton.onclick=e=>{
 if(e.shiftKey){setPickMode(null);clearGameWaypoint();return}
 setPickMode(pickMode==='game'?null:'game');
};
pickHint.onclick=()=>setPickMode(null);
window.addEventListener('keydown',e=>{
 if(pickMode&&e.key==='Escape'){
   setPickMode(null);e.preventDefault();e.stopImmediatePropagation();
 }
},true);
window.addEventListener('blur',()=>{if(pickMode)setPickMode(null)});
pickCanvas.addEventListener('pointerdown',e=>{
 if(!pickMode)return;
 if(e.button===2){setPickMode(null);e.stopImmediatePropagation();return}
 if(e.button!==0||pickPointer!==null||e.pointerType==='touch'&&!e.isPrimary){
   pickPointer=-1;return;
 }
 pickPointer=e.pointerId;
},true);
pickCanvas.addEventListener('pointermove',e=>{
 if(pickMode&&downPos&&Math.hypot(e.clientX-downPos[0],e.clientY-downPos[1])>5)downPos=null;
},true);
pickCanvas.addEventListener('pointercancel',()=>{pickPointer=null;downPos=null});
function pointOnMap(clientX,clientY){
 const rect=pickCanvas.getBoundingClientRect();
 const u=(clientX-rect.left)/rect.width,v=(clientY-rect.top)/rect.height;
 if(!(u>=0&&u<=1&&v>=0&&v<=1))return;
 const ray=new THREE.Raycaster();
 ray.setFromCamera(new THREE.Vector2(2*u-1,1-2*v),mapProjection);
 // Only test world triangles, never the player, route, labels or GPS beam.
 const groups=bldGroup.visible?[baseGroup,bldGroup]:[baseGroup];
 const point=ray.intersectObjects(groups,true)[0]?.point??
   ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),new THREE.Vector3());
 if(!point||![point.x,point.y,point.z].every(Number.isFinite))return;
 return {x:point.x,y:-point.z,z:point.y};
}
function placePickedPoint(p){
 if(!p||!pickMode)return;
 const {x,y}=p,z=p.gameZ??p.mapZ??p.z??10,mode=pickMode;
 setPickMode(null);
 const street=nearestStreet(x,y,70);
 if(mode==='game'){
   if(p.c==='jump_reference')return;
   if(!showMarkers)btnMarkers.click();
   setGameWaypoint(x,y,z,p.name||street||markInGame());
   return;
 }
 const suggested=p.name||street||vt('Pin|Метка|标记|Marcador')+' '+(customMarkers.length+1);
 const name=window.prompt(vt('Pin name|Название метки|标记名称|Nombre del marcador'),suggested)?.trim();
 if(!name)return;
 if(!showMarkers)btnMarkers.click();
 customMarkers.push({name:name.slice(0,80),x,y,z:p.mapZ??p.z??z});
 saveMarkers();rebuildMarkerDOM();markRenderDirty();
}
