module.exports=function(html){
 function edit(a,b){
   if(!html.includes(a))throw Error(a);
   html=html.replace(a,()=>b);
 }
 const start=html.indexOf('const RADAR_PRIORITY_CATS'),end=html.indexOf('function playSoftPing',start);
 if(start<0||end<0)throw Error('radar');
 html=html.slice(0,start)+html.slice(end);
 edit('let best = null, bestD2 = RADAR_RADIUS_M * RADAR_RADIUS_M;\n  for (const it of poiItems)', 'let best = null, bestD2 = RADAR_RADIUS_M * RADAR_RADIUS_M;\n  for (const it of spatial.nearby(player.x,player.y,RADAR_RADIUS_M))');
 edit('let radarMuted = false;', 'let radarMuted = disk.radarMuted !== false;');
 edit('radarMuted = !radarMuted;', 'setRadarMuted(!radarMuted);');
 edit('if (!RADAR_PRIORITY_CATS.has(it.c) && !visibleInGroup(it)) continue;', 'if (!filterAllows(it)) continue;');
 edit('function checkProximityRadar',`function filterAllows(p){
   const sf=activeSubFilters.get(p.c);
   return visibleInGroup(p)&&(enabledCats.has(p.extraCat)||viewSubfilter(p,sf));
 }
 function setRadarMuted(value){
   disk.radarMuted=radarMuted=value;
   document.getElementById('vm-sound').checked=!value;
   writeProgress();
 }
 function checkProximityRadar`);
 edit('</head>',`<style>#set-tab-lang .fd-mini-btn{padding:6px 10px;font-size:12px}.side-btn::after,body:has(#info-card[style*="display: block"]) #bottom-right{display:none!important}</style></head>`);
 html=html.replaceAll('VISTA 2D','2D').replaceAll('VISTA 3D','3D');
 edit("const keysDown = new Set();",`const keysDown = new Set();
 const mapKey=e=>/^Key[A-Z]$/.test(e.code)?e.code.slice(3).toLowerCase():e.key.toLowerCase();
 window.addEventListener('blur',()=>keysDown.clear());`);
 edit('const k = e.key.toLowerCase();',`if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.defaultPrevented||
   document.activeElement.matches('textarea,input,select,[contenteditable]')||photoLightbox.classList.contains('open'))return;
   if(e.code==='Comma'){document.getElementById('btn-settings').click();return;}
   if(document.querySelector('#settings-modal-bg.open,#help-modal-bg.open'))return;
   const k = mapKey(e);`);
 edit('keysDown.delete(e.key.toLowerCase())','keysDown.delete(mapKey(e))');
 edit("e.key === '?' || (e.key === '/' && e.shiftKey)", "(!e.repeat && (e.code==='Slash' && e.shiftKey || !e.code && e.key==='?'))");
 html=html.replaceAll('T_POI(poi.ch)','chapterText(poi.ch)').replaceAll('T_POI(poi.sub)','chapterText(poi.sub)');
 edit('function filterAllows(p)',`function chapterText(value){
   if(window.LEONIDA_I18N.lang!=='ru'||!value)return T_POI(value);
   return T_POI(value).replace(/(?:Cap|Ch)\\.\\s*(\\d+)/gi,'Глава $1').replace(/Arma Única|Unique Weapon/gi,'Уникальное оружие');
 }
 function filterAllows(p)`);

 edit("const poiCtx = poiCanvas.getContext('2d');",`const poiCtx = poiCanvas.getContext('2d');
 const staticPins=document.createElement('canvas'),pinLayer=staticPins.getContext('2d');
 const sprites=new Map();
 let frameKey='',pinVersion=0;`);
 edit('const ptrH = isFullPin ? Math.round(sz * 0.24) : 0;', 'const ptrH = 0;');
 edit('function updateProgressUI() {', 'function updateProgressUI() { pinVersion++; if(readyToSave && lastRadarPoiId)checkProximityRadar(true);');
 edit('place(p,sourcePoints.get(p.id),edit);','place(p,sourcePoints.get(p.id),edit); spatial.rebuild(); pinVersion++;');
 edit('function renderCountyBorders(W, H, dist)', 'function renderCountyBorders(W, H, dist, poiCtx)');
 edit('renderCountyBorders(W, H, dist);','renderCountyBorders(W, H, dist, poiCtx);');
 edit('function renderPoiCanvas(W, H, dist, now) {',`function renderPoiCanvas(W,H,dist,now){
   // The live player and guidance are separate overlays. Static 3D pins
   // can be reused at street level too while the camera is stationary.
   const key=[W,H,poiCanvas.width,poiCanvas.height,dist,flatActive,...camera.matrixWorldInverse.elements,
     ...camera.projectionMatrix.elements,showBorders,!!countyData,curDay>.5,selectedPoi?.id,hoveredPoi?.id,
     poiItems.length,pinVersion,hideFound,foundSet.size,...enabledCats,...activeSubFilters].join('|');
   if(key!==frameKey){
     if(staticPins.width!==poiCanvas.width||staticPins.height!==poiCanvas.height){
       staticPins.width=poiCanvas.width;staticPins.height=poiCanvas.height;
     }
     pinLayer.setTransform(poiCtx.getTransform());
     drawPins(W,H,dist,0,pinLayer);
     frameKey=key;
   }
   poiCtx.save();poiCtx.resetTransform();
   poiCtx.clearRect(0,0,staticPins.width,staticPins.height);
   poiCtx.drawImage(staticPins,0,0);poiCtx.restore();
 }
 function drawPins(W,H,dist,now,poiCtx){`);
 edit('const dCam = Math.hypot(it.x - camX, py - camY, -it.y - camZ);','const dCam = Math.sqrt((it.x-camX)**2+(py-camY)**2+(it.y+camZ)**2);');
 const a=html.indexOf('    if (!isFullPin) {',html.indexOf('function drawPins('));
 const b=html.indexOf('    poiCtx.restore();\n  }\n}',a);
 if(a<0||b<0||b-a>5000)throw Error('sprite');
 const body='      drawSymbol(poiCtx,sx,cy,sz,it.ic||cat?.icon,fill,isPortal&&it.step,isSel||isHov,isFound);';
 html=html.slice(0,a)+`    // Reuse pre-rendered icons while panning. A missing icon is never cached.
    if(mediumZoom&&!isSel&&!isHov&&!isPortal){
      const icon=it.ic||cat?.icon;
      const key=[sz,fill,icon,isFound].join('|');
      let sprite=sprites.get(key);
      if(!sprite){
        sprite=document.createElement('canvas');
        sprite.width=sprite.height=96;
        const ctx=sprite.getContext('2d');
        ctx.scale(2,2);
        paintPin(ctx,24,36,36,cy-sy+36);
        if(!isFullPin||!icon||getIconEntry(icon)?.canvas){
          if(sprites.size>=1024)sprites.clear();
          sprites.set(key,sprite);
        }
      }
      poiCtx.drawImage(sprite,sx-24,sy-36,48,48);
    }else paintPin(poiCtx,sx,sy,tipY,cy);
    function paintPin(poiCtx,sx,sy,tipY,cy){
`+body+`
    }
`+html.slice(b);
 edit("if(e.key==='+'||e.key==='=')","if(e.code==='Equal'||e.code==='NumpadAdd'||e.key==='+'||e.key==='=')");
 edit("if(e.key==='-')","if(e.code==='Minus'||e.code==='NumpadSubtract'||e.key==='-')");
 edit("if(e.key==='0')","if(e.code==='Digit0'||e.code==='Numpad0'||e.key==='0')");
 return html;
};
