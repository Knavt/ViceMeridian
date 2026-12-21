// Orthographic plan view uses the same local triangles as the perspective
// view. Keep the orbit camera for input and animation. Only the renderer and
// world-to-screen transforms (including the POI hit grid) use this projection.
const planCamera=new THREE.OrthographicCamera(-1,1,1,-1,.1,4096);
const planNight=new THREE.Color(0x0b1529),planDay=new THREE.Color(0x338fb2);
let mapProjection=camera;
function renderMap(dist){
 flatActive=camera.position.y-controls.target.y>=dist*.9999;
 mapProjection=camera;
 if(flatActive){
   const half=dist*Math.tan(camera.fov*Math.PI/360)/camera.zoom;
   planCamera.top=half;planCamera.bottom=-half;
   planCamera.right=half*camera.aspect;planCamera.left=-planCamera.right;
   planCamera.updateProjectionMatrix();
   planCamera.position.set(controls.target.x,2048,controls.target.z);
   planCamera.up.setFromMatrixColumn(camera.matrixWorld,1);
   planCamera.up.y=0;planCamera.up.normalize();
   planCamera.lookAt(controls.target.x,0,controls.target.z);
   planCamera.updateMatrixWorld();
   mapProjection=planCamera;
   scene.background.copy(planNight).lerp(planDay,curDay);
   seaPlane.material.color.copy(scene.background);
 }
 uniforms.uPlan.value=flatActive?1:0;
 if(labelsLayer.classList.contains('plan')!==flatActive)labelsLayer.classList.toggle('plan',flatActive);
 if(flatActive){
   const labelSize=Math.round(Math.max(12,Math.min(22,13*Math.sqrt(2400/dist))))+'px';
   if(labelsLayer.style.getPropertyValue('--district-size')!==labelSize)labelsLayer.style.setProperty('--district-size',labelSize);
 }
 renderer.render(scene,mapProjection);
}
