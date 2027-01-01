// Embedded in the map module by lan-mobile.cjs. This browser has no Tauri
// permissions. Use only the paired origin, never a saved host or cloud URL.
let lanBaseline=null;
const lanPrefs='vice_lan_view_v1';
async function lanSnapshot(path,body){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),8000);
 try{
   const options={credentials:'same-origin',mode:'same-origin',cache:'no-store',redirect:'error',signal:ctrl.signal};
   if(body)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   const r=await fetch(path,options);
   if(r.status===409)throw Error(await r.text());
   if(!r.ok)throw Error('HTTP '+r.status);
   return await r.json();
 }finally{clearTimeout(timer)}
}
function lanValues(p){
 return {
   run:p.run,
   found:Array.isArray(p.found)?p.found:[],
   markers:Array.isArray(p.markers)?p.markers:[],
   notes:p.notes&&typeof p.notes==='object'&&!Array.isArray(p.notes)?p.notes:{}
 };
}
async function invoke(command,args){
 switch(command){
   case 'load_progress':{
     let prefs={};
     try{prefs=JSON.parse(localStorage.getItem(lanPrefs))||{}}catch{}
     try{lanBaseline=lanValues(await lanSnapshot('/api/progress'))}catch{}
     const lang=localStorage.getItem('leonida_lang')||navigator.language.split('-')[0];
     return JSON.stringify({...prefs,lang,onboarded:true,...(lanBaseline||lanValues({}))});
   }
   case 'save_progress':{
     // Saving filters or changing language must never submit a PC save.
     const {favorites,focusV1,views,tripList,entrances,betaV1}=JSON.parse(args.json);
     localStorage.setItem(lanPrefs,JSON.stringify({favorites,focusV1,views,tripList,entrances,betaV1:{subFilters:betaV1?.subFilters}}));
     return;
   }
   case 'list_poi_photos':return [];
   case 'export_settings':{
     const download=document.createElement('a');
     download.href=URL.createObjectURL(new Blob([args.json],{type:'application/json'}));
     download.download='ViceMeridian-filters.json';
     document.body.append(download);download.click();download.remove();
     setTimeout(()=>URL.revokeObjectURL(download.href),30000);
     return true;
   }
   case 'marker_state':case 'read_component':case 'preview_status':return null;
   case 'get_live_state':return lanSnapshot('/api/pos');
   case 'set_waypoint':return {live:player.live,...await lanSnapshot('/api/waypoint',args)};
   default:throw Error('Desktop only: '+command);
 }
}
function vmLanStart(){
 const tab=document.getElementById('set-tab-host');
 const mode=document.getElementById('sm-perf-mode')?.closest('label');
 if(mode)document.getElementById('set-tab-lang').append(mode);
 const panel=vx(null,'section','','sm-body');tab.replaceChildren(panel);
 vx(panel,'b',location.host).id='vm-lan-source';
 const explain=vx(panel,'span');
 const button=vx(panel,'button','','sm-btn teal');
 button.type='button';button.id='vm-lan-sync';
 const status=vx(panel,'div','','sm-log');status.id='vm-sync-result';status.setAttribute('role','status');
 const words=()=>{
   button.textContent=vt('Sync with PC|Синхронизировать с ПК|与电脑同步|Sincronizar con PC');
   explain.textContent=vt('Sync new finds, notes and pins before closing. Remove finds on the PC.|Перед закрытием отправьте находки, заметки и метки на ПК. Снимать отметки нужно на ПК.|关闭前同步发现、笔记和标记。请在电脑上取消标记。|Sincroniza hallazgos, notas y marcadores antes de cerrar. Desmárcalos en el PC.');
 };
 vmI.onChange(words);words();
 function message(fail,reason){
   status.classList.toggle('err',fail);
   if(reason==='profile'){
     status.textContent=vt('Different PC profile. Switch back before syncing.|На ПК другое прохождение. Вернитесь на прежнее перед синхронизацией.|电脑已切换存档。请切回原存档再同步。|El PC cambió de partida. Vuelve a la anterior antes de sincronizar.');
     return;
   }
   if(reason==='notes'){
     status.textContent=vt('Note conflict. Copy your text before reloading.|Заметка изменилась на ПК. Скопируйте свой текст перед обновлением страницы.|笔记冲突。请在刷新前复制文字。|La nota cambió en el PC. Copia tu texto antes de recargar.');
     return;
   }
   status.textContent=fail?vt('No connection to PC|Нет связи с ПК|电脑未连接|Sin conexión al PC'):
    vt('Progress synced|Прогресс синхронизирован|进度已同步|Progreso sincronizado');
 }
 function current(){return JSON.stringify([[...foundSet],userNotes,customMarkers])}
 let previous=current(),busy=false;
 function apply(remote){
   const p=lanValues(remote);
   if(previous===current()&&JSON.stringify(p)===JSON.stringify(lanBaseline))return;
   const found=resolveFound(p.found,aliasMap);
   foundSet.clear();
   for(const id of found)foundSet.add(id);
   for(const key of Object.keys(userNotes))delete userNotes[key];
   for(const [key,value] of Object.entries(p.notes))if(typeof value==='string'&&availableIds.has(key))userNotes[canonical(key)]=value;
   customMarkers.length=0;
   for(const pin of p.markers)customMarkers.push(pin);
   saveFound(true);saveNotes();saveMarkers();rebuildMarkerDOM();
   updateProgressUI();markRenderDirty();
   if(selectedPoi&&hideFound&&(foundSet.has(selectedPoi.id)||vmCardDone(selectedPoi)))hideInfoCard();
   lanBaseline=p;previous=current();
 }
 async function refresh(manual){
   if(busy||(!manual&&(document.hidden||previous!==current()||document.activeElement?.id==='ic-note-input')))return;
   busy=true;
   const started=current();
   button.disabled=true;
   try{
     let remote;
     if(manual&&started!==previous){
       if(!lanBaseline?.run)throw Error('profile');
       // Only additions and edited notes go to the merge endpoint. Reposting
       // unchanged legacy pins without IDs would duplicate the PC markers.
       const [initial,notes,pins]=JSON.parse(previous);
       const prior=new Set(initial),known=new Set(pins.map(p=>JSON.stringify(p)));
       const keys=[...new Set([...Object.keys(notes),...Object.keys(userNotes)])].filter(id=>userNotes[id]!==notes[id]);
       const payload={
         run:lanBaseline.run,
         found:[...foundSet].filter(id=>!prior.has(id)),
         prior:Object.fromEntries(keys.map(id=>[id,notes[id]??null])),
         notes:Object.fromEntries(keys.map(id=>[id,userNotes[id]??null])),
         markers:customMarkers.filter(p=>!known.has(JSON.stringify(p)))
       };
       remote=await lanSnapshot('/api/progress',payload);
       if(!remote.ok)throw Error('Sync failed');
     }else remote=await lanSnapshot('/api/progress');
     if(lanBaseline&&remote.run!==lanBaseline.run)throw Error('profile');
     if(current()===started&&document.activeElement?.id!=='ic-note-input')apply(remote);
     else if(manual&&started!==previous){
       // Retain edits made while awaiting the response and compare them to
       // the submitted text on the next sync, not to the older baseline.
       previous=started;lanBaseline=lanValues(remote);
     }
     if(manual||status.classList.contains('err'))message(false);
   }catch(e){message(true,e?.message)}
   finally{busy=false;button.disabled=false}
 }
 button.onclick=()=>refresh(true);
 if(!lanBaseline)message(true);
 setInterval(()=>refresh(false),6000);
 connectLiveFeed();
}
