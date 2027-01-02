import {portalOrder,portalStep,routePoint} from './portal.js';

// The user's planned stops, custom map pins and collection progress are separate.
let routeRoads=[],tripUi=null,trip=null,tripWorker=null,tripRev=0;
// Monotonic across map reloads as well as quick changes to a single trip.
let routeTicket=Date.now()*1000;
const tripPins=new Set();
const tripText=(...words)=>words[languageIndex[window.LEONIDA_I18N.lang]];
function tripName(p){return p.id?placeTitle(p):p.name}
function tripCard(p){
 const button=document.getElementById('vm-add-trip');
 const render=()=>{
   const added=tripPins.has(p.id);
   button.setAttribute('aria-pressed',String(added));
   button.textContent=added?
     tripText('Remove from route','Убрать из маршрута','从路线移除','Quitar de la ruta'):
     tripText('Add to route','Добавить в маршрут','添加到路线','Añadir a la ruta');
 };
 button.onclick=()=>{
   if(!tripPins.delete(p.id))tripPins.add(p.id);
   disk.tripList=[...tripPins];writeProgress();render();tripUi?.listChanged();
 };
 render();
}
function freshStart(forPlanning=false){
 const {x,y,z,updatedAt}=player,age=Date.now()-updatedAt;
 if(player.hasPos&&((player.live&&age>=0&&age<=2500)||(forPlanning&&holdFix(player,vmGameSession)))&&Number.isFinite(x)&&Number.isFinite(y)){
   return {x,y,z:Number.isFinite(z)?z:0,gps:true};
 }
 return {gps:false};
}
function initWindowPin(){
 const sound=document.getElementById('vm-sound').parentElement;
 const row=sound.cloneNode(false),box=document.createElement('input'),label=document.createElement('span');
 box.type='checkbox';box.id='vm-on-top';box.checked=disk.pinWindow===true;
 row.append(box,label);sound.after(row);
 const translate=()=>label.textContent=tripText('Always on top','Поверх других окон','窗口置顶','Siempre visible');
 window.LEONIDA_I18N.onChange(translate);translate();
 box.onchange=async()=>{
   box.disabled=true;
   try{
     box.checked=disk.pinWindow=await invoke('set_always_on_top',{on:box.checked});
     writeProgress();
   }catch(e){box.checked=disk.pinWindow===true;console.error(e)}
   finally{box.disabled=false}
 };
 if(box.checked)box.onchange();
}
let tripPaint=0;
function initTrips(){
 initWindowPin();
 for(const id of Array.isArray(disk.tripList)?disk.tripList:[])tripPins.add(canonical(id));
 const t=tripText,byId=new Map(poiItems.map(p=>[p.id,p]));
 const panel=document.createElement('aside'),toggle=document.createElement('button');
 panel.id='vm-trip';panel.hidden=true;
 toggle.id='vm-route';toggle.type='button';toggle.setAttribute('aria-controls',panel.id);
 const search=document.querySelector('#topbar .search-wrap'),actions=document.createElement('div');
 actions.className='vm-actions';search.before(actions);actions.append(toggle,search);
 document.body.append(panel);
 panel.innerHTML=`
   <header><strong></strong><button id="vm-close-trip" type="button">×</button></header>
   <div class="vm-trip-tabs"><button id="vm-map"></button><button id="vm-mine"></button></div>
   <label id="vm-personal"><input type="checkbox" id="vm-with-pins"><span></span></label>
   <label><input id="vm-unfound" type="checkbox"><span></span></label>
   <label><input id="vm-from-player" type="checkbox"><span></span></label>
   <label><input id="vm-auto-wp" type="checkbox"><span></span></label>
   <p id="vm-route-tip"></p>
   <div class="vm-trip-tools"><button id="vm-plan"></button><button id="vm-stop"></button></div>
   <p role="status" id="vm-trip-info"></p>
   <div id="vm-next"><button id="vm-leg"></button><button id="vm-skip-leg"></button></div>
   <div id="vm-itinerary"></div>`;
 const ui=id=>panel.querySelector('#vm-'+id);
 const build=ui('plan'),reset=ui('stop'),only=ui('unfound'),withPins=ui('with-pins'),auto=ui('auto-wp');
 const info=ui('trip-info'),next=ui('leg'),items=ui('itinerary'),skip=ui('skip-leg');
 let mine=false,busy=false,running=false,message='',generation=0,paintTicket=0,prior=[],lastSource='';
 const skipped=new Set(),fromPlayer=ui('from-player');
 fromPlayer.checked=disk.tripFromPlayer!==false;
 auto.checked=disk.tripAutoNext!==false;
 let itinerary=[];
 const nextLeg=()=>trip?.legs[trip.legs[0].origin?1:0];
 only.checked=auto.checked||disk.tripUnfound!==false;withPins.checked=disk.tripCustom!==false;
 function entries(){
   if(!mine)return poiItems.filter(filterAllows);
   const list=[...tripPins].map(id=>byId.get(id)).filter(Boolean);
   if(withPins.checked)for(const p of customMarkers)if(Number.isFinite(p.x)&&Number.isFinite(p.y))list.push(p);
   return list;
 }
 function eligible(){return entries().filter(p=>!p.id||!(only.checked||(!mine&&hideFound))||!foundSet.has(p.id))}
 function visit(p){
   if(!p)return;
   setFollow(false);force2D=true;flyTo(p.x,p.y,950,0,0,520);
   if(p.id)openPoiCard(p);
 }
 function invalidateGPS(){paintTicket++}
 function cancel(){
   generation++;tripWorker?.terminate();tripWorker=null;busy=false;
   trip=null;tripRev++;message='';markRenderDirty();
 }
 function stop(){
   cancel();invalidateGPS();skipped.clear();running=false;itinerary=[];prior=[];
 }
 function renderList(list){
   items.replaceChildren();
   let index=0;
   const page=()=>{
     const frag=document.createDocumentFragment(),end=Math.min(index+70,list.length);
     for(;index<end;index++){
       const p=list[index],row=document.createElement('div'),b=document.createElement('button');
       const origin=index===0&&trip?.legs[0].origin;
       b.textContent=(index+1)+'. '+(origin?t('Start','Старт','起点','Inicio')+' · ':'')+tripName(p);b.onclick=()=>visit(p);
       row.append(b);
       if(mine&&p.id){
         const remove=document.createElement('button');remove.textContent='×';
         remove.setAttribute('aria-label',t('Remove','Убрать','移除','Quitar')+' '+tripName(p));
         remove.onclick=()=>{tripPins.delete(p.id);disk.tripList=[...tripPins];writeProgress();tripUi.listChanged()};
         row.append(remove);
       }
       frag.append(row);
     }
     if(index<list.length){
       const more=document.createElement('button');
       more.textContent=t('Show more','Показать ещё','显示更多','Ver más')+' · '+(list.length-index);
       more.onclick=()=>{more.remove();page()};frag.append(more);
     }
     items.append(frag);
   };
   page();items.scrollTop=0;
 }
 function update(){
   const title=t('Route','Маршрут','路线','Ruta');
   toggle.textContent=title+(trip?' · '+trip.legs.length:'');
   toggle.setAttribute('aria-expanded',String(!panel.hidden));
   if(panel.hidden)return;
   const pending=eligible();
   panel.querySelector('strong').textContent=title;
   ui('close-trip').setAttribute('aria-label',t('Close','Закрыть','关闭','Cerrar'));
   ui('map').textContent=t('On the map','На карте','地图上','En el mapa');
   ui('mine').textContent=t('My route','Мой маршрут','我的路线','Mi ruta');
   for(const [id,on] of [['map',!mine],['mine',mine]])ui(id).setAttribute('aria-pressed',String(on));
   ui('personal').hidden=!mine;
   withPins.nextElementSibling.textContent=t('Include personal pins','Добавить свои метки','包含个人标记','Incluir mis marcadores')+' [M] · '+customMarkers.length;
   only.nextElementSibling.textContent=t('Unfound only','Только ненайденные','仅未找到的地点','Solo pendientes');
   only.disabled=auto.checked||(!mine&&hideFound);
   only.checked=only.disabled||disk.tripUnfound!==false;
   fromPlayer.nextElementSibling.textContent=t('Start at player when GPS is available','Старт от игрока при наличии GPS','有定位时从玩家位置出发','Salir del jugador si hay GPS');
   auto.nextElementSibling.textContent=t('Set route waypoint in game','Ставить метку маршрута в игре','在游戏中设置路线目标点','Marcar el destino en el juego');
   ui('route-tip').textContent=auto.checked?
     t('On plan, rebuild and pickup.','При построении, перестроении и после подбора.','规划、重新规划和拾取后发送。','Al calcular, recalcular y recoger.'):
     mine?t('Add places from their cards.','Добавляйте точки из карточек.','在地点卡片中添加。','Añade lugares desde sus fichas.'):
     t('Uses active filters and subfilters.','Учитываются включённые категории и подфильтры.','使用已启用的类别和筛选条件。','Usa las categorías y los filtros activos.');
   if(pending.some(p=>portalStep(p)!==undefined)){
     ui('route-tip').textContent+='\n'+t('Vice Portal stations follow quest order.','Станции Vice Portal идут по порядку задания.','Vice Portal 电站按任务顺序排列。','Las estaciones de Vice Portal siguen el orden de la misión.');
   }
   build.textContent=busy?t('Calculating…','Расчёт…','计算中…','Calculando…'):
     (trip?t('Rebuild','Перестроить','重新规划','Recalcular'):t('Plan route','Построить','规划路线','Calcular'))+' · '+pending.length;
   build.disabled=busy||!pending.length;
   reset.hidden=!running;reset.textContent=t('Stop','Сбросить','停止','Detener');
   const gps=trip?trip.start.gps:fromPlayer.checked&&freshStart(true).gps;
   const source=trip?.start.previous?t('From previous stop','От предыдущей точки','从上一站出发','Desde la parada anterior'):gps?t('Player GPS','От игрока · GPS','玩家定位','GPS del jugador'):
     t('Start at the first pin','Старт с первой метки','从第一个标记出发','Salida desde la primera marca');
   const first=nextLeg();
   info.textContent=message||source;
   ui('next').hidden=!first;
   if(trip&&!first){
     info.textContent+='\n'+t('Add another stop.','Добавьте ещё одну метку.','再添加一个站点。','Añade otra parada.');
   }
   if(first){
     const exact=trip.legs.every(l=>portalStep(l.stop)!==undefined)?
       t('Quest order','Порядок задания','任务顺序','Orden de misión'):trip.exact?t('Shortest','Кратчайший','最短','Más corta'):t('Optimized','Оптимизирован','优化','Optimizada');
     const distance=trip.total<1000?Math.round(trip.total)+t(' m',' м',' 米',' m'):
       (trip.total/1000).toFixed(1)+t(' km',' км',' 公里',' km');
     info.textContent=source+' · '+exact+' · '+distance+
       '\n'+t('Dashed = off road','Пунктир — вне дорог','虚线为非道路路段','Discontinua = sin carretera');
     next.textContent=(trip.legs[0].origin?'② ':'① ')+tripName(first.stop)+' · '+Math.round(first.meters)+t(' m',' м',' 米',' m');
     skip.textContent=t('Skip','Пропустить','跳过','Omitir');
   }
   renderList(trip?trip.legs.map(l=>l.stop):mine?portalOrder(entries()):[]);
 }
 function setMode(personal){
   stop();mine=personal;only.checked=auto.checked||(!mine&&hideFound)||disk.tripUnfound!==false;update();
 }
 function show(){
   if(infoCard.style.display==='block'){hideInfoCard();panel.hidden=false}
   else panel.hidden=!panel.hidden;update();
 }
 function planTrip(stops,permit=null,requested=null){
   cancel();running=true;prior=stops;lastSource=sourceKey();
   if(permit){const left=new Set(stops);stops=itinerary.filter(p=>left.has(p))}
   itinerary=stops;
   if(!stops.length){message=t('Route complete','Маршрут завершён','路线完成','Ruta terminada');update();return}
   const fix=fromPlayer.checked?freshStart(true):null;
   // When continuing a pinned route the completed stop is the origin.
   // The next uncollected stop must not become a second origin.
   const previous=permit&&byId.get(permit.id);
   const departure=fix?.gps?fix:previous?{x:previous.x,y:previous.y,z:previous.mapZ??previous.z,gps:false,previous:true}:null;
   busy=true;update();
   const id=generation;
   const fail=()=>{if(id!==generation)return;stop();message=t('Route unavailable','Ошибка расчёта','路线不可用','Ruta no disponible');update()};
   const input={start:departure,stops:stops.map(routePoint),ordered:!!permit};
   function complete(data){
     if(id!==generation)return;
     tripWorker=null;busy=false;
     for(const leg of data.legs)leg.stop=stops[leg.index];
     const origin=data.legs[0].stop;
     const start=departure||{x:origin.x,y:origin.y,z:origin.mapZ??origin.z,gps:false};
     itinerary=data.legs.map(l=>l.stop);
     trip={...data,start};tripRev++;update();markRenderDirty();
     if(permit||requested)sendTarget(permit||requested,id).catch(console.error);
   }
   // Paired phones and a map whose exact street snapshot has since been
   // replaced on disk can always route against the roads already in memory.
   function browserRoute(){
     if(id!==generation)return;
     try{
       const worker=tripWorker=new Worker('./road-worker.js',{type:'module'});
       worker.onmessage=({data})=>{
         if(worker!==tripWorker||id!==generation)return;
         if(data.error)return fail();
         worker.terminate();complete(data);
       };
       worker.onerror=fail;
       worker.postMessage({...input,roads:routeRoads});
     }catch{fail()}
   }
   if(window.vmLan||!window.__TAURI__?.core?.invoke)return browserRoute();
   const ticket=++routeTicket;
   tripWorker={terminate(){invoke('cancel_route',{ticket}).catch(()=>{})}};
   databaseInfo.then(({remote,digest})=>{
     if(id!==generation)return;
     return invoke('plan_route',{ticket,...input,snapshot:remote?digest:null});
   }).then(data=>{
     if(id!==generation)return;
     if(!Array.isArray(data?.legs)||data.legs.length!==stops.length||
        !data.legs.every(leg=>Number.isInteger(leg.index)&&stops[leg.index]))return browserRoute();
     complete(data);
   },browserRoute);
 }
 function gpsTicket(){return {ticket:++paintTicket,wp:wpRequest,session:vmGameSession}}
 async function sendTarget(proof,id){
   if(proof.saved)await proof.saved;
   // A minimized WebView may have no paint frames. Commit and GPS freshness are independent.
   const current=()=>id===generation&&proof.ticket===paintTicket&&trip&&auto.checked&&
     wpRequest===proof.wp&&(!proof.session||vmGameSession===proof.session)&&
     (!proof.id||(foundSet.has(proof.id)&&!trip.legs.some(l=>l.stop.id===proof.id)));
   for(let i=0;current()&&i<=360;i++){
     if(freshStart().gps){
       const p=(nextLeg()||trip.legs[0]).stop;
       if(p.c!=='jump_reference'&&(!p.id||!foundSet.has(p.id)))await setGameWaypoint(p.x,p.y,p.gameZ??p.mapZ??p.z??10,tripName(p),true,p.id?(p.mapZ??p.z):undefined);
       return;
     }
     await new Promise(resolve=>setTimeout(resolve,250));
   }
 }
 function found(ids,saved){
   // The game can award this edition from a second location. Keep personal stops literal.
   const match=p=>p?.id&&ids.has(p.id)?p.id:
     !mine&&p?.cardKey&&[...ids].find(k=>byId.get(k)?.cardKey===p.cardKey);
   // With a pinned start the active destination is the second stop.
   const nextProof=trip?.legs[0]?.origin&&match(nextLeg()?.stop);
   const proof=match(itinerary[0])||nextProof;
   if(running&&auto.checked&&proof&&foundSet.has(proof)){
     if(proof===nextProof)skipped.add(trip.legs[0].stop);
     const commit=saved||Promise.resolve().then(()=>flushProgress());
     commit.catch(console.error);
     progress({id:proof,saved:commit,...gpsTicket()});
   }else progress();
 }
 function sourceKey(){return mine?'mine':JSON.stringify([[...enabledCats].sort(),[...activeSubFilters],hideFound])}
 function progress(permit=null){
   only.checked=auto.checked||(!mine&&hideFound)||disk.tripUnfound!==false;
   if(running){
     const stops=eligible().filter(p=>!skipped.has(p));
     const filtersChanged=lastSource!==sourceKey();
     if(filtersChanged||prior.length!==stops.length||stops.some((p,i)=>p!==prior[i])){
       if(permit){const order=new Set(itinerary);if(stops.some(p=>!order.has(p)))permit=null}
       if(filtersChanged)invalidateGPS();
       planTrip(stops,filtersChanged?null:permit);return;
     }
   }
   if(!panel.hidden)update();
 }
 toggle.onclick=show;ui('close-trip').onclick=show;
 ui('map').onclick=()=>{if(mine)setMode(false)};
 ui('mine').onclick=()=>{if(!mine)setMode(true)};
 withPins.onchange=()=>{disk.tripCustom=withPins.checked;writeProgress();progress()};
 only.onchange=()=>{disk.tripUnfound=only.checked;writeProgress();if(!only.checked){auto.checked=false;invalidateGPS()}progress()};
 fromPlayer.onchange=()=>{
   invalidateGPS();disk.tripFromPlayer=fromPlayer.checked;writeProgress();
   if(running)planTrip(eligible().filter(p=>!skipped.has(p)));
   else update();
 };
 auto.onchange=()=>{invalidateGPS();disk.tripAutoNext=auto.checked;writeProgress();progress()};
 build.onclick=()=>{
   skipped.clear();
   // Only the explicit button can send a new first target. Background
   // recalculations (filters, edits and undo) must not overwrite manual GPS.
   const requested=auto.checked&&(player.live||vmGameSession)?gpsTicket():null;
   planTrip(eligible(),null,requested);
 };
 reset.onclick=()=>{stop();update()};
 next.onclick=()=>visit(nextLeg()?.stop);
 skip.onclick=()=>{
   const leg=nextLeg();
   if(leg){invalidateGPS();skipped.add(leg.stop);progress()}
 };
 tripUi={visit,toggle:show,invalidateGPS,
   manual(id){found(new Set([id]))},
   pickup(result,saved){found(result.picked,saved)},
   listChanged(){if(!running&&!mine&&tripPins.size)setMode(true);else progress()},
   progress,custom(){if(mine)progress()},edited(){if(running)planTrip(eligible().filter(p=>!skipped.has(p)))}
 };
 window.LEONIDA_I18N.onChange(update);update();
}
