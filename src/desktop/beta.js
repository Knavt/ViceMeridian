// Keep existing profile keys so imported playthroughs retain their settings.
function vmBetaRead(key,fallback){return disk.betaV1?.[key]??fallback}
function vmBetaSave(key,value){(disk.betaV1??={})[key]=value;writeProgress()}
function vmBetaId(n=8){return [...crypto.getRandomValues(new Uint8Array(n))].map(v=>v.toString(16).padStart(2,'0')).join('')}
let vmBetaSettings={count:16,blips:false,controls:true,alerts:true,routeOnly:false,...disk.betaGameV1};
let vmBetaPaint=null;
let vmPausePin=null;
let vmBetaStatus='',vmBetaSeq='',vmBetaReady=0,vmBetaBusy=false,vmBetaNotice='',vmBetaUntil=0,vmBetaCount=0;
let vmBetaStamp='',vmBetaSent=0,vmBetaStats=null,vmBetaRevision=-1,vmBetaLastTry=0;
const vmBetaFrames=new Map();
function vmBetaNotify({title='',text='',seconds=5}){
 vmBetaNotice=[title,text].filter(Boolean).join(' · ').replace(/[~\x00-\x1f]/g,' ').slice(0,315);
 vmBetaUntil=Date.now()+1000*Math.min(20,Math.max(3,seconds));
}
function vmBetaColor(p){
 // Same per-item overrides and category colours as the desktop map.
 const fill=pinFillForItem(p,catById.get(p.c)?.color||'#f9f9f9');
 return /^#[0-9a-f]{6}$/i.test(fill)?parseInt(fill.slice(1),16):0xf9f9f9;
}
function vmBetaSnapshot(){
 const pos=freshStart(true),x=pos.x??0,y=pos.y??0,live=!!pos.gps;
 const cfg=vmBetaSettings;
 const needPins=cfg.controls||cfg.blips;
 const ownedCards=selectedCardKeys(cardPoints,foundSet),sentCards=new Set();
 const entries=[],limit=Math.min(48,Math.max(1,Number(cfg.count)||16)),seen=new Set();
 function append(p){
   if(p?.c==='jump_reference')return;
   if(!p?.id||foundSet.has(p.id)||ownedCards.has(p.cardKey)||sentCards.has(p.cardKey)||seen.has(p.id)||entries.length>=limit||!Number.isFinite(p.x)||!Number.isFinite(p.y))return;
   if(p.cardKey)sentCards.add(p.cardKey);
   const file=pinIcon(p,catById.get(p.c),false);
   seen.add(p.id);entries.push({id:String(p.id),title:String(placeTitle(p)||'•').replace(/[~\x00-\x1f]/g,' ').slice(0,96),x:p.x,y:p.y,z:p.gameZ??p.mapZ??p.z??10,color:vmBetaColor(p),sprite:vmBetaSprite(p,file),art:vmBetaArtwork(file)});
 }
 if(vmPausePin&&!cfg.routeOnly&&cfg.blips&&cfg.enabled)append(vmPausePin);
 if(needPins&&trip)for(const leg of trip.legs){append(leg.stop);if(entries.length===limit)break}
 if(needPins&&!cfg.routeOnly&&live&&entries.length<limit){
   // Bounded nearest list. No full-catalogue sort on each GPS fix.
   const picks=[],capacity=limit-entries.length;
   let max=Infinity;
   for(const p of poiItems){
     if(p.c==='jump_reference')continue;
     const d=(p.x-x)**2+(p.y-y)**2;
     if(!Number.isFinite(d)||d>=max||foundSet.has(p.id)||seen.has(p.id)||ownedCards.has(p.cardKey)||sentCards.has(p.cardKey)||!filterAllows(p))continue;
     if(isCardReport(p)&&!hasChoice(activeSubFilters.get('og6_card'),'unassigned'))continue;
     // Keep only the nearest location of each edition in the bounded list.
     // Deduplicating after truncation can leave slots empty.
     if(p.cardKey){
       const i=picks.findIndex(row=>row.p.cardKey===p.cardKey);
       if(i>=0){
         if(picks[i].d<=d)continue;
         picks.splice(i,1);
       }
     }
     let j=picks.length;
     while(j>0&&picks[j-1].d>d)j--;
     picks.splice(j,0,{p,d});
     if(picks.length>=capacity){picks.length=capacity;max=picks[capacity-1].d}
   }
   for(const {p} of picks)append(p);
 }
 if(vmBetaRevision!==pinVersion||!vmBetaStats){
   let total=0,found=0;const cards=new Set();
   for(const p of progressItems()){
     if(isTracked(p)){total++;if(foundSet.has(p.id))found++}
     if(p.c==='og6_card'&&p.cardKey&&foundSet.has(p.id))cards.add(p.cardKey);
   }
   vmBetaStats={total,found,cards:cards.size};vmBetaRevision=pinVersion;
 }
 return {...vmBetaStats,seq:vmBetaId(),pins:entries,x,y,live,cars:vmAlbumVehicles().owned.size,
   controls:!!cfg.controls,blips:!!cfg.blips,palette:!!cfg.palette,notice:vmBetaUntil>Date.now()?vmBetaNotice:'',until:vmBetaUntil};
}
function vmBetaUpdateStatus(){
 const el=document.getElementById('vmb-status');
 if(el)el.textContent=vmBetaStatus||(!vmBetaSettings.enabled?vt('Off|Выключено|关闭|Desactivado'):
   !vmBetaSettings.controls&&!vmBetaSettings.blips&&!vmBetaSettings.alerts?vt('Idle|Пауза|空闲|En pausa'):
   Date.now()-vmBetaReady<22000?vt('Connected · pins|В игре · меток|已连接 · 标记|Conectado · puntos')+' '+vmBetaCount:
    vt('Waiting for VISE|Ожидание VISE|等待 VISE|Esperando a VISE'));
 if(el&&vmBetaSettings.enabled&&vmBetaSettings.blips&&Date.now()-vmBetaReady<22000&&vmBetaCount){
   if(!vmBetaPaint)el.textContent+=' · '+vt('Old script|Старый скрипт|旧脚本|Script anterior');
   else{
     const [styles,mods,errors,colors]=vmBetaPaint;
     el.textContent+=' · '+vt('Colours|Цветов|颜色|Colores')+' '+colors;
     if(mods&&!styles)el.textContent+=' · GTA';
     if(errors)el.textContent+=' · '+vt('No colour|Без цвета|未着色|Sin color')+' '+errors;
   }
 }
}
async function vmBetaWrite(frame){
 for(let attempt=0;;attempt++){
   try{return await invoke('beta_feed',{frame})}
   catch(err){
     // VISE may briefly hold a file for reload. Never retry a content conflict.
     if(attempt>=2||!/\(os error 3[23]\)/.test(String(err)))throw err;
     await new Promise(resolve=>setTimeout(resolve,100*(attempt+1)));
   }
 }
}
async function vmBetaPulse(force=false){
 const cfg=vmBetaSettings,now=Date.now();
 if(vmBetaBusy||vmSwitching||!cfg.enabled)return;
 // A toggle still sends the final empty frame to clear any active game markers.
 if(!force&&((!cfg.blips&&!cfg.controls&&!cfg.alerts)||now-vmBetaLastTry<1200))return;
 vmBetaBusy=true;
 try{
   const frame=vmBetaSnapshot();
   if(!cfg.alerts)frame.notice='';
   const stamp=JSON.stringify([frame.controls,frame.blips,frame.palette,frame.pins,frame.notice,frame.notice&&frame.until]);
   if(force||stamp!==vmBetaStamp||now-vmBetaSent>=9500){
     vmBetaLastTry=now;
     vmBetaFrames.set(frame.seq,{frame,at:now});
     while(vmBetaFrames.size>4)vmBetaFrames.delete(vmBetaFrames.keys().next().value);
     try{
       await vmBetaWrite(frame);vmBetaStamp=stamp;vmBetaSent=now;vmBetaSeq=frame.seq;vmBetaStatus='';
     }catch(err){vmBetaFrames.delete(frame.seq);vmBetaStatus=String(err);cfg.enabled=false;vmPauseMap.binding()}
   }
 }finally{vmBetaBusy=false;vmBetaUpdateStatus()}
}
function vmBetaEvent(message){
 if(!vmBetaSettings.enabled||vmSwitching||typeof message!=='string')return;
 const [seq,op,idx,...report]=message.trim().split(/\s+/),packet=vmBetaFrames.get(seq);
 if(!packet||Date.now()-packet.at>21000)return;
 const {frame}=packet;
 if(op==='hello'){vmBetaStamp='';return}
 if(op==='ready'){
   if(seq!==vmBetaSeq&&packet.at<vmBetaSent)return;
   vmBetaReady=Date.now();vmBetaCount=Number(idx)||0;vmBetaPaint=report.length===4&&report.every(n=>/^\d{1,2}$/.test(n))?report.map(Number):null;vmBetaUpdateStatus();return
 }
 if(!vmBetaSettings.controls||!frame.controls||seq!==vmBetaSeq||vmDlg.open||typeof vmBulkDialog!=='undefined'&&vmBulkDialog)return;
 const p=vmPoints.get(frame.pins[Number(idx)-1]?.id);
 if(op==='next'||op==='prev'){
   const name=vmBetaCyclePreset(op==='next'?1:-1);
   vmBetaNotify({title:name||vt('Save a filter preset|Сохраните набор фильтров|保存筛选|Guarda un filtro')});
 }else if(p&&p.c!=='jump_reference'&&!foundSet.has(p.id)){
   if(op==='gps')return setGameWaypoint(p.x,p.y,p.gameZ??p.mapZ??p.z??10,placeTitle(p));
   if(op!=='mark')return;
   foundSet.add(p.id);saveFound();updateProgressUI();markRenderDirty();
   if(selectedPoi===p){if(hideFound)hideInfoCard();else openPoiCard(p)}
 }else return;
 vmBetaStamp='';
}
function vmBetaInit(){
 vmPauseMap.init();
 vmSetupSettings();
 const btn=vb(null,'',()=>vmOpen('album'),'vmx-link');btn.id='vm-beta-hub';
 btn.innerHTML='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/></svg>';
 const caption=()=>btn.ariaLabel=btn.title=vt(vmTabs.album);caption();vmI.onChange(caption);
 document.getElementById('vmx-filter').before(btn);
 listen('vm-beta',({payload})=>vmBetaEvent(payload)).catch(console.error);
 const refresh=()=>vmBetaPulse().catch(console.error);
 setInterval(refresh,650);refresh();
}
async function vmBetaToggle(key,on){
 while(vmBetaBusy)await new Promise(resolve=>setTimeout(resolve,50));
 const cfg=vmBetaSettings;
 if(!on&&key==='enabled'){
   vmBetaBusy=true;
   try{await vmBetaWrite(null)}finally{vmBetaBusy=false}
   vmBetaFrames.clear();vmBetaStatus='';vmBetaReady=0;vmBetaPaint=null;vmBetaStamp='';
 }
 cfg[key]=on;disk.betaGameV1=cfg;writeProgress();
 if(key==='enabled'||key==='controls')vmPauseMap.binding();
 await vmBetaPulse(true);
 if(vmDlg.open&&vmPage==='setup')vmOpen('setup');
}
function vmBetaGame(main){
 const cfg=vmBetaSettings;
 const game=vx(main,'section','','vmb-game'),row=vr(game);
 vx(row,'strong',vt('Game map|Карта в игре|游戏地图|Mapa del juego'),'grow');
 vx(row,'small').id='vmb-status';vmBetaUpdateStatus();
 if(!cfg.enabled)vx(game,'small',vt('Connecting adds two VISE scripts.|При подключении установятся два скрипта VISE.|连接时添加两个 VISE 脚本。|Al conectar se añaden dos scripts de VISE.'));
 function toggle(parent,key,label){
   const b=vb(parent,(cfg[key]?'✓ ':'')+vt(label),async()=>{b.disabled=true;try{await vmBetaToggle(key,!cfg[key])}catch(err){vmError(err)}finally{b.disabled=false}},cfg[key]?'accent':'');
   b.setAttribute('aria-pressed',!!cfg[key]);
 }
 const actions=vr(game);
 toggle(actions,'enabled','VISE connection|Связь с VISE|连接 VISE|Conexión con VISE');
 toggle(actions,'blips','Pins|Метки|标记|Puntos');
 toggle(actions,'controls','Controls|Управление|控制|Controles');
 toggle(actions,'alerts','Alerts|Оповещения|提醒|Avisos');
 toggle(actions,'routeOnly','Route only|Только маршрут|仅路线|Solo ruta');
 if(cfg.blips){
   const pins=vr(game);
   const qty=vmSelect(pins,vt('Pin limit|Лимит меток|标记数量|Límite de puntos'),[8,16,24,32,48].map(n=>[n,n]),cfg.count);
   qty.onchange=()=>vmBetaToggle('count',Number(qty.value)).catch(vmError);
   const colorMode=vmSelect(pins,vt('Pin colours|Цвета меток|标记颜色|Colores de marcadores'),
     [['map',vt('Match ViceMeridian|Как в ViceMeridian|与 ViceMeridian 一致|Como en ViceMeridian')],['gta',vt('GTA palette|Палитра GTA|GTA 调色板|Paleta de GTA')]],cfg.palette?'gta':'map');
   colorMode.onchange=()=>vmBetaToggle('palette',colorMode.value==='gta').catch(vmError);
 }
 vmPauseMap.settings(game);
 if(cfg.controls){
   const help=vx(game,'details','','vm-fold');
   vx(help,'summary',vt('Quick menu shortcuts|Клавиши быстрого меню|快捷菜单按键|Atajos del menú rápido'));
   const keys=vx(help,'div','','vmb-keys');
   for(const [key,label] of [['LB + Y / Alt + N','Menu|Меню|菜单|Menú'],['← →','Choose pin|Выбор метки|选择标记|Elegir punto'],['↑ ↓','Filter preset|Набор фильтров|筛选|Filtros'],['A / Enter','GPS'],['X / F8','Found|Найдено|已找到|Encontrado'],['B / ⌫','Close|Закрыть|关闭|Cerrar']]){
     vx(keys,'kbd',key);vx(keys,'span',vt(label));
   }
 }

}
