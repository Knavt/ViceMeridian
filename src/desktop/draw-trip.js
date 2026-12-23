const tripLayer=document.createElement('canvas'),tripCtx=tripLayer.getContext('2d');
tripLayer.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:11';
poiCanvas.before(tripLayer);
let lastTripFrame='',tripHotspots=[];
function drawTrip(W,H){
 if(!trip){
   if(lastTripFrame){tripCtx.clearRect(0,0,tripLayer.width,tripLayer.height);lastTripFrame='';tripHotspots=[]}
   return;
 }
 const frame=[tripRev,flatActive,poiCanvas.width,poiCanvas.height,...camera.matrixWorldInverse.elements,...camera.projectionMatrix.elements].join();
 if(frame===lastTripFrame)return;
 lastTripFrame=frame;
 if(tripLayer.width!==poiCanvas.width||tripLayer.height!==poiCanvas.height){
   tripLayer.width=poiCanvas.width;tripLayer.height=poiCanvas.height;
   tripCtx.setTransform(poiCtx.getTransform());
 }
 const ctx=tripCtx,m=batchVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
 ctx.clearRect(0,0,W,H);ctx.lineJoin='round';ctx.lineCap='round';
 const main=new Path2D(),foot=new Path2D(),first=new Path2D(),badges=[];
 let lastX=NaN,lastY=NaN;
 function point(path,x,y,z,move=false,force=false){
   const h=flatActive?0:(z??0);
   const w=m[3]*x+m[7]*h-m[11]*y+m[15];
   if(w<=camera.near*.9){lastX=NaN;return}
   const sx=(1+(m[0]*x+m[4]*h-m[8]*y+m[12])/w)*W*.5;
   const sy=(1-(m[1]*x+m[5]*h-m[9]*y+m[13])/w)*H*.5;
   if(move||!Number.isFinite(lastX))path.moveTo(sx,sy);
   else if(force||(sx-lastX)**2+(sy-lastY)**2>5)path.lineTo(sx,sy);
   else return;
   lastX=sx;lastY=sy;
 }
 const firstRoad=trip.legs[0].origin?1:0;
 let at=trip.start;
 for(let i=0;i<trip.legs.length;i++){
   const {stop:p,path,origin}=trip.legs[i],road=i===firstRoad?first:main;
   if(!origin)point(foot,at.x,at.y,at.mapZ??at.z,true);
   if(path.length){
     point(foot,path[0],path[1],0,false,true);
     for(let k=0;k<path.length;k+=2)point(road,path[k],path[k+1],0,k===0,k===path.length-2);
     point(foot,path.at(-2),path.at(-1),0,true);
   }
   point(foot,p.x,p.y,p.mapZ??p.z,!!origin,true);
   if(lastX>=0&&lastX<=W&&lastY>=0&&lastY<=H)badges.push([lastX,lastY,i+1]);
   at=p;
 }
 function stroke(path,color,width){
   ctx.strokeStyle='#19112acc';ctx.lineWidth=width+2;ctx.stroke(path);
   ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path);
 }
 stroke(main,'#c991ff',2.6);stroke(first,'#71ffe2',4);
 ctx.setLineDash([4,5]);stroke(foot,'#f8e98d',2);ctx.setLineDash([]);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 11px Segoe UI,sans-serif';
 // Space number labels independently of the markers and path geometry.
 tripHotspots=[];
 const dist=camera.position.distanceTo(controls.target);
 const separation=trip.legs.length<=14?26:Math.min(110,Math.max(34,dist*.008));
 const cells=new Set();
 for(const [x,y,n] of badges){
   const gx=Math.floor(x/separation),gy=Math.floor(y/(separation*.56));
   const k=gx+4096*gy;
   if(cells.has(k)||tripHotspots.some(t=>(t.x-x)**2+(t.y-y)**2<Math.min(58,separation)**2)){
     ctx.fillStyle='#ffefd2';ctx.fillRect(x-1.6,y-1.6,3.2,3.2);continue;
   }
   cells.add(k);tripHotspots.push({x,y,stop:trip.legs[n-1].stop});
   const r=n>999?16:n>99?13:10;
   ctx.beginPath();ctx.arc(x,y+r+1,r,0,Math.PI*2);ctx.fillStyle=n===1?'#67fbe1':'#261a3a';ctx.fill();
   ctx.lineWidth=1.5;ctx.strokeStyle='#f1dfff';ctx.stroke();
   ctx.fillStyle=n===1?'#141b2a':'white';ctx.fillText(String(n),x,y+r+1);
 }
}
