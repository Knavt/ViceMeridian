import {limit,loadPacks,previewPack,installPack,currentLayers,currentView} from './packs.js';
let markerState,markerIndex,personalIds;
function installMarkers(db,personal,aliases){
 markerIndex=new Map(db.items.map(p=>[p.id,{id:p.id,n:p.n,x:p.x,y:p.y,z:p.mapZ??p.z}]));
 // Reviewed duplicates in the optional pack are still valid additions.
 // installPack hides them after validation, preserving all other additions.
 for(const id of aliases.keys())if(!db.packAliases?.has(id))markerIndex.set(id,null);
 personalIds=personal;
 markerState=loadPacks(savedMarkers,bundle.patch,markerIndex);
 // A downloaded snapshot includes its own matching patch. Keep an explicit
 // rollback/import for this snapshot, but never revive an older map's patch.
 if(savedMarkers&&vmDatabase?.remote&&!markerState.recovered){
   const owner=JSON.parse(savedMarkers).databaseDigest;
   if(owner!==vmDatabase.digest&&(owner||markerState.active.version<=bundle.patch.version)){
     markerState=loadPacks(null,bundle.patch,markerIndex);
   }
 }
 review.patch=markerState.active.version;
 const firstAddition=db.items.length;
 review.protected=installPack(db,markerState.active,personal);
 // A marker-only feed cannot carry translations. Bundled descriptions
 // remain available by stable ID, including the 20 earlier SCOOP additions.
 for(const p of db.items.slice(firstAddition)){
   const i=translations.textIndex[p.id]?.[0];
   if(i!=null)p.d=translations.descriptions[i][0];
 }
}
async function requestPack(){
 try{return await invoke('fetch_markers')}
 catch{
   // Works without gh once the repository is public. Do not send cookies.
   const url='https://raw.githubusercontent.com/Knavt/ViceMeridian/main/updates/catalog-v2.json';
   const res=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
   if(!res.ok)throw Error('offline');
   const reader=res.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
   let n=0,text='';
   for(;;){
     const {value,done}=await reader.read();
     if(done)return text+decoder.decode();
     n+=value.length;
     if(n>limit){await reader.cancel();throw Error('length')}
     text+=decoder.decode(value,{stream:true});
   }
 }
}
function ruMarkerCount(n,added=false){
 const form=new Intl.PluralRules('ru').select(n);
 if(form==='one')return (added?'Добавлена ':'Обновлена ')+n+' метка';
 if(form==='few')return (added?'Добавлены ':'Обновлены ')+n+' метки';
 return (added?'Добавлено ':'Обновлено ')+n+' меток';
}
let checkDatabase;
function markerPanel(){
 const panel=document.getElementById('set-tab-upd');
 panel.replaceChildren();
 const I=window.LEONIDA_I18N;
 const t=(...a)=>a[languageIndex[I.lang]];
 function element(tag,parent=panel){
   const el=document.createElement(tag);parent.append(el);return el;
 }
 const database=element('section'),info=element('div',database);
 database.className='vm-database';
 const heading=element('strong',info),notice=element('div',info);
 notice.id='vm-database-status';notice.setAttribute('role','status');
 const actions=element('div',database),refresh=element('button',actions),activate=element('button',actions);
 actions.className='vm-database-actions';
 refresh.className=activate.className='sm-btn';
 refresh.id='vm-database-check';activate.id='vm-database-apply';
 const manual=element('details'),summary=element('summary',manual);
 manual.className='vm-manual-pack';
 const about=element('p',manual),row=element('div',manual);
 about.className='vm-pack-summary';
 row.className='vm-pack-row';
 const [check,file,undo]=[1,2,3].map(()=>element('button',row));
 check.id='vm-pack-check';
 const input=element('input',manual);input.type='file';input.accept='.json';input.hidden=true;
 const status=element('p',manual);status.setAttribute('role','status');
 const list=element('ol',manual);list.className='vm-changes';
 const apply=element('button',manual);apply.id='vm-pack-apply';
 let busy=false,candidate=null,diff=null,message=null;
 let pending=null,phase='idle',ready=false;
 function databaseText(){
   if(phase==='checking')return t('Checking…','Проверяем…','正在检查…','Comprobando…');
   if(phase==='applying')return t('Applying…','Применяем…','正在应用…','Aplicando…');
   if(phase==='saveFailed')return t('Could not save progress','Не удалось сохранить прогресс','无法保存进度','No se pudo guardar el progreso');
   if(phase==='incompatible')return t('Update the app','Обнови приложение','请更新应用','Actualiza la aplicación');
   if(ready)return t('Ready for next launch','Обновится при следующем запуске','下次启动时更新','Se actualizará al iniciar');
   if(phase==='failed')return t('Check failed','Не удалось проверить','检查失败','No se pudo comprobar');
   if(phase==='current')return t('Up to date','База актуальна','已是最新版本','Al día');
   return '';
 }
 function drawDatabase(){
   const total=vmDatabase.points,number=total.toLocaleString(I.lang);
   const noun={one:'метка',few:'метки',many:'меток'}[new Intl.PluralRules('ru').select(total)];
   heading.textContent=t('Map database · '+number+' markers','База карты · '+number+' '+noun,
     '地图数据 · '+number+' 个标记','Mapa · '+number+' marcadores');
   notice.textContent=databaseText();
   notice.classList.toggle('bad',['incompatible','failed','saveFailed'].includes(phase));
   refresh.textContent=t('Check','Проверить','检查','Comprobar');
   activate.textContent=phase==='incompatible'?t('Download','Скачать','下载','Descargar'):t('Apply','Применить','应用','Aplicar');
   activate.hidden=!ready&&phase!=='incompatible';
   refresh.disabled=activate.disabled=phase==='checking'||phase==='applying'||busy;
 }
 // The native command stages a complete snapshot for the next load. Never
 // reload the map or replace the current session's data in the background.
 checkDatabase=()=>{
   if(pending||busy||phase==='applying')return pending;
   phase='checking';drawDatabase();
   pending=invoke('check_database').then(next=>{
     if(!next?.digest)throw Error('database');
     ready=next.digest!==vmDatabase.digest;
     phase=ready?'ready':'current';
   }).catch(error=>{
     phase=String(error).includes('incompatible')?'incompatible':'failed';
   }).finally(()=>{pending=null;drawDatabase()});
   return pending;
 };
 refresh.onclick=checkDatabase;
 activate.onclick=async()=>{
   if(busy||pending||phase==='applying')return;
   if(phase==='incompatible'){
     return invoke('open_external_url',{url:'https://github.com/Knavt/ViceMeridian/releases/latest'}).catch(vmError);
   }
   if(!ready)return;
   phase='applying';draw();
   try{await flushProgress();location.reload()}
   catch{phase='saveFailed';draw()}
 };
 const invalid=()=>t('Invalid or incompatible package. Nothing changed.','Пакет повреждён или несовместим. Изменений нет.','数据无效或不兼容，未更改地图。','Paquete no válido o incompatible. Sin cambios.');
 function draw(){
   drawDatabase();
   const current=markerState?.active.version;
   const back=markerState?.previous.version;
   summary.textContent=t('Marker pack','Пакет меток','标记包','Paquete de marcadores')+' · v2.'+current;
   const added=markerState.active.add.length,moved=markerState.active.moves.length;
   about.textContent=I.lang==='ru'?ruMarkerCount(added,true)+' · '+ruMarkerCount(moved):
     t('Added','Добавлено','新增','Nuevos')+' '+added+' · '+t('Updated','Обновлено','已更新','Actualizados')+' '+moved;
   about.title=t('Changes since v2.0','Изменения с версии 2.0','自 v2.0 以来的更改','Cambios desde v2.0');
   check.textContent=t('Check pack','Проверить пакет','检查标记包','Comprobar paquete');
   file.textContent=t('Open JSON','Открыть JSON','打开 JSON','Abrir JSON');
   undo.hidden=back===current;
   undo.textContent=(back<current?t('Roll back','Вернуться к','回滚','Volver'):t('Restore','Восстановить','恢复','Restaurar'))+' v2.'+back;
   for(const b of [check,file,undo,apply])b.disabled=busy||phase==='applying';
   list.replaceChildren();list.hidden=apply.hidden=!candidate;
   if(!candidate){
     status.textContent=message?.()||(markerState?.recovered?t('Recovered the bundled map.','Загружена встроенная база после ошибки чтения.','已恢复内置地图。','Se recuperó el mapa incluido.'):'');
     return;
   }
   apply.textContent=t('Apply & reload map','Применить и перезагрузить карту','应用并重新加载地图','Aplicar y recargar el mapa');
   const protectedCount=diff.filter(({p})=>personalIds.has(p.id)).length;
   status.textContent='v2.'+current+' → v2.'+candidate.version+'  ·  '+t('Changes','Изменения —','更改','Cambios')+' '+diff.length+
     (protectedCount?' · '+t('Personal edits kept','Личные правки —','保留个人修改','Cambios personales conservados')+' '+protectedCount:'');
   for(const {p,old,remove} of diff){
     const name=(vmPoints.has(p.id)&&placeTitle(vmPoints.get(p.id)))||catalogName(p)||p.n||markerIndex.get(p.id)?.n||p.id;
     element('li',list).textContent=(personalIds.has(p.id)?'🔒 ':remove?'− ':old?'':'+ ')+name+'   '+(old&&!remove?Math.round(Math.hypot(p.x-old.x,p.y-old.y))+t(' m',' м',' 米',' m'):'');
   }
 }
 function offer(text){
   candidate=null;
   try{
     if(!text||text.length>limit)throw Error();
     const pack=JSON.parse(text),current=markerState.active;
     if(JSON.stringify(pack)===JSON.stringify(current)){
       message=()=>t('Up to date','Метки уже обновлены','已是最新版本','Ya está actualizado');
     }else{
       diff=previewPack(pack,current,markerIndex);
       candidate=pack;message=null;
     }
   }catch{message=invalid}
   draw();
 }
 check.onclick=async()=>{
   if(busy)return;
   candidate=null;busy=true;message=()=>t('Checking…','Проверяем обновления…','正在检查…','Consultando…');draw();
   try{offer(await requestPack())}
   catch{message=()=>t('GitHub unavailable. For private access sign in to GitHub CLI or choose a JSON file.','GitHub недоступен. Попробуй позже или открой файл JSON.','无法访问 GitHub。请登录 GitHub CLI 或使用本地 JSON。','GitHub no disponible. Usa GitHub CLI o abre un JSON local.')}
   finally{busy=false;draw()}
 };
 file.onclick=()=>input.click();
 input.onchange=async()=>{
   const f=input.files[0];input.value='';if(!f||busy)return;
   busy=true;draw();
   try{offer(f.size<=limit?await f.text():'')}catch{offer('')}finally{busy=false;draw()}
 };
 undo.onclick=()=>{
   const {active,previous}=markerState;
   if(active.version===previous.version)return;
   candidate=previous;
   diff=previous.version>active.version?previewPack(previous,active,markerIndex):
     previewPack(active,previous,markerIndex).map(({p,old})=>({p:old||p,old:p,remove:!old}));
   draw();
 };
 apply.onclick=async()=>{
   if(!candidate||busy)return;
   busy=true;draw();
   try{
     await flushProgress();
     await invoke('save_marker_state',{json:JSON.stringify({active:candidate,previous:markerState.active,databaseDigest:vmDatabase.digest})});
     location.reload();
   }catch{
     busy=false;candidate=null;message=()=>t('Write failed. Map unchanged.','Не удалось записать файл. База не изменена.','保存失败，地图未更改。','No se pudo guardar. Sin cambios.');draw();
   }
 };
 I.onChange(draw);draw();
}
