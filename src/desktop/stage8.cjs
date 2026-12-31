const fs=require('node:fs'),path=require('node:path');
module.exports=function stage(html){
 const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replaceAll('\r\n','\n');
 function edit(a,b){if(!html.includes(a))throw Error('Missing '+a);html=html.replace(a,()=>b)}
 const start=html.indexOf('    function paintPin(poiCtx,'),end=html.indexOf('\n    poiCtx.restore();\n  }\n}',start);
 if(start<0||end<0||end-start>4600)throw Error('pin template');
 const gpu=read('batch.js').replace('/* VM_PAINT */',()=>html.slice(start,end));
 edit('function renderPoiCanvas(W,H,dist,now){',gpu+`
 let flatActive=false;
 function renderPoiCanvas(W,H,dist,now){
   batchOn=false;
   if(poiItems.length&&dist>2600&&(camera.position.y-controls.target.y)>dist*.993&&drawBatch(W,H,dist,now)){
     frameKey='';return;
   }`);
 edit('function drawPins(W,H,dist,now,poiCtx){','function drawPins(W,H,dist,now,poiCtx,overlay=false){');
 edit('drawList.sort((a, b) => b.depth - a.depth);',`const topPin=it=>it===selectedPoi?2:it===hoveredPoi?1:0;
  drawList.sort((a,b)=>topPin(a.it)-topPin(b.it)||b.depth-a.depth);
  if(!overlay&&enabledCats.has('atms'))vmOrderAtmPins(drawList,selectedPoi,hoveredPoi);`);
 edit("|| it.c === 'atms';","|| (it.c === 'atms' && it.sf !== 'atm_towable');");
 edit(`  const drawList = [];
  for (let i = 0; i < poiItems.length; i++) {
    const it = poiItems[i];`,`  const drawList = [];
  const drawn=overlay?(selectedPoi===hoveredPoi?[selectedPoi]:[hoveredPoi,selectedPoi]).filter(Boolean):poiItems;
  for (let i = 0; i < drawn.length; i++) {
    const it = drawn[i];`);
 edit('function hitTestPoi(mx, my) {','function hitTestPoi(mx, my) { if(batchOn)return pickBatch(mx,my);');
 edit('const py = it.mapZ ?? it.z ?? 1.5;', 'const py = flatActive?0:(it.mapZ ?? it.z ?? 1.5);');
 edit('projV.set(bx, bz || 8, -by)','projV.set(bx,flatActive?0:(bz||8),-by)');
 edit('projV.set(m.x, 12, -m.y)','projV.set(m.x,flatActive?0:12,-m.y)');
 edit('projV.set(p[0], Math.max(2, p[2]) + 1.5, -p[1])','projV.set(p[0],flatActive?0:Math.max(2,p[2])+1.5,-p[1])');
 edit('const py = Math.max(2, player.dispZ);','const py = flatActive?-2:Math.max(2,player.dispZ);');
 edit('projV.copy(l.pos3).project(camera);','projV.copy(l.pos3);if(flatActive)projV.y=0;projV.project(camera);');
 edit('projV.set(p.x, (p.mapZ ?? p.z ?? 2) + 1.5, -p.y)','projV.set(p.x,flatActive?0:(p.mapZ??p.z??2)+1.5,-p.y)');
 edit('if(poiItems.length&&dist>2600','if(poiItems.length&&(dist>2600||flatActive)');
 edit('player.z = Math.max(1.5, d.z || 2);','player.z = Number.isFinite(d.z)?d.z:2;');
 let worker=read('road-worker.mjs');
 for(const name of ['portal','road-links']){
   fs.copyFileSync(path.join(__dirname,name+'.mjs'),path.join(__dirname,'ui',name+'.js'));
   worker=worker.replace('./'+name+'.mjs','./'+name+'.js');
 }
 fs.writeFileSync(path.join(__dirname,'ui/road-worker.js'),worker);
 edit('</head>','<style>'+read('trip.css')+'</style></head>');
 edit('function initStreets(data) {',read('trip.js')+'\nfunction initStreets(data) { routeRoads=data.segs;');
 edit(' catalogSettings();',' catalogSettings();initTrips();');
 edit('function updateProgressUI() { pinVersion++;', 'function updateProgressUI() { pinVersion++;tripUi?.progress();if(vmReady&&selectedPoi)showMissionHint(selectedPoi);');
 edit('function saveMarkers() {','function saveMarkers() { tripUi?.custom();');
 edit('place(p,sourcePoints.get(p.id),edit);','place(p,sourcePoints.get(p.id),edit);tripUi?.edited();');
 edit('<button class="ic-btn" id="lm-capture">','<button class="ic-btn" id="vm-add-trip"></button><div id="vm-gps-tools" hidden><button class="ic-btn" id="lm-capture">');
 edit("T('Guardar posición','Save position')}</button>", "T('Guardar posición','Save position')}</button></div>");
 edit("T('Usar posición del jugador','Use player position')","tripText('Move pin to my position','Перенести метку к игроку','移至玩家位置','Mover a mi posición')");
 edit('  positionControls(poi);','  positionControls(poi);tripCard(poi);');
 edit('function renderLivePlayer(W, H, dist, now) {',read('draw-trip.js')+'\nfunction renderLivePlayer(W, H, dist, now) {');
 edit('  renderLivePlayer(W, H, dist, now);','  drawTrip(W,H);\n  renderLivePlayer(W, H, dist, now);');
 edit("  if (hit) {\n    openPoiCard(hit.poi);",`  if(!hit&&trip){
    const h=tripHotspots.find(t=>(t.x-e.clientX)**2+(t.y+12-e.clientY)**2<144);
    if(h)tripUi.visit(h.stop);
  }
  if (hit) {
    openPoiCard(hit.poi);`);
 const wp=html.indexOf('async function setGameWaypoint('),sync=html.indexOf('  // 3) Sync GTA VI in-game clock',wp);
 if(wp<0||sync<0||sync-wp>4000)throw Error('Waypoint template');
 html=html.slice(0,wp)+read('waypoint.js')+'\n'+html.slice(sync);
 html=require('./polish.cjs')(html,read);
 html=require('./release.cjs')(html,read);
 html=require('./vector.cjs')(html,read);
 const marker=html.indexOf("document.getElementById('act-marker').onclick =");
 const sidebar=html.indexOf('// Sidebar toggles',marker);
 if(marker<0||sidebar<marker||sidebar-marker>1800)throw Error('Marker buttons template');
 html=html.slice(0,marker)+read('point-picker.js')+'\n'+html.slice(sidebar);
 // Keep the same split for the controller, album and map picker.
 edit('setGameWaypoint(p.x,p.y,p.gameZ??p.mapZ??p.z??10,placeTitle(p))',
      'setGameWaypoint(p.x,p.y,p.gameZ??p.mapZ??p.z??10,placeTitle(p),false,p.mapZ??p.z,p.id)');
 edit('setGameWaypoint(p.x,p.y,p.gameZ??z,row.name)',
      'setGameWaypoint(p.x,p.y,p.gameZ??z,row.name,false,p.mapZ??p.z,p.id)');
 edit('setGameWaypoint(x,y,z,p.name||street||markInGame())',
      'setGameWaypoint(x,y,z,p.name||street||markInGame(),false,p.id?(p.mapZ??p.z):undefined,p.id)');
 edit('tripName(p),true,p.id?(p.mapZ??p.z):undefined)','tripName(p),true,p.id?(p.mapZ??p.z):undefined,p.id)');
 html=html.replaceAll('placeTitle(poi), false, poi.mapZ ?? poi.z)','placeTitle(poi), false, poi.mapZ ?? poi.z, poi.id)');
 // The initial label, live updates and action must agree about the active pin.
 for(const pin of ['poi','selectedPoi']){
   const near='waypoint && Math.hypot(waypoint.x - '+pin+'.x, waypoint.y - '+pin+'.y) < 18';
   edit('!!('+near+')','waypointMatches('+pin+')');
   if(pin==='poi')edit('if ('+near+')','if (waypointMatches(poi))');
 }
 html=html.replace(/<!-- Center Crosshair -->\s*<svg id="reticle"[\s\S]*?<\/svg>/,'')
          .replace(/  #reticle \{[^}]*\}/,'');
 edit("  if (e.button !== 0 || !downPos) return;",`  if(e.button!==0)return;
  if(pickMode){
    const valid=pickPointer===e.pointerId;
    pickPointer=null;
    if(!valid){downPos=null;return}
  }
  if(!downPos)return;`);
 edit('  if(!hit&&trip){',`  if(pickMode){
    const p=hit?.poi;
    placePickedPoint(p?{...p,name:placeTitle(p)}:pointOnMap(e.clientX,e.clientY));
    return;
  }
  if(!hit&&trip){`);
 edit('      showInfoCard(m.name,',`      if(pickMode){placePickedPoint(m);return}
      showInfoCard(m.name,`);
 edit('waypoint = null; wpGroup.visible = false; rebuildMarkerDOM(); hideInfoCard();','clearGameWaypoint(); hideInfoCard();');
 edit('if (e.shiftKey) clearGameWaypoint();','if (e.shiftKey) { setPickMode(null);clearGameWaypoint(); }');
 edit('projV.set(m.x,flatActive?0:12,-m.y)','projV.set(m.x,flatActive?0:(m.z??12),-m.y)');
 if(process.env.VM_DRIVE_TEST==='1'){
   edit(" readyToSave=true;",read('test-drive.inc')+'\n readyToSave=true;');
 }
 return html;
};
