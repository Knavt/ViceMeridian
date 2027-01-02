import {loadPacks,installPack,currentLayers,currentView} from './packs.js';
let markerState;
function installMarkers(db,personal,aliases){
 // A note, entrance or photo keeps the original ID available through merge.
 // Its base position must still match the current catalog. registerPositions
 // applies the user's own coordinates last and uses this base for Reset.
 if(personal.size)for(const p of db.items){
   if(!personal.has(p.id))continue;
   const coord=bundle.revision.positions[p.id];
   if(coord)Object.assign(p,coord,{mapZ:coord.z});
 }
 const markerIndex=new Map(db.items.map(p=>[p.id,{id:p.id,n:p.n,x:p.x,y:p.y,z:p.mapZ??p.z}]));
 // Reviewed duplicates in the optional pack are still valid additions.
 // installPack hides them after validation, preserving all other additions.
 for(const id of aliases.keys())if(!db.packAliases?.has(id))markerIndex.set(id,null);
 markerState=loadPacks(savedMarkers,bundle.patch,markerIndex);
 // A downloaded snapshot includes its own matching patch. Keep an explicit
 // rollback/import for this snapshot, but never revive an older map's patch.
 if(savedMarkers&&!markerState.recovered){
   const owner=JSON.parse(savedMarkers).databaseDigest;
   if(owner?owner!==vmDatabase.digest:vmDatabase.remote&&markerState.active.version<=bundle.patch.version){
     markerState=loadPacks(null,bundle.patch,markerIndex);
   }
 }
 review.patch=markerState.active.version;
 const firstAddition=db.items.length;
 review.protected=installPack(db,markerState.active,new Set());
 // A legacy rollback can point at different XY. Never attach an object's
 // height from the current release to a different location.
 if(markerState.active!==bundle.patch){
   const active=new Map(db.items.map(p=>[p.id,p]));
   const targets=new Map(bundle.patch.moves.map(m=>[m.id,m]));
   for(const m of markerState.active.moves)if(!targets.has(m.id))targets.set(m.id,bundle.revision.positions[m.id]??m);
   for(const [id,m] of targets){
     const p=active.get(id);
     if(p&&Number.isFinite(p.gameZ)&&(p.x!==m.x||p.y!==m.y))delete p.gameZ;
   }
 }
 // A marker-only feed cannot carry translations. Bundled descriptions
 // remain available by stable ID, including the 20 earlier SCOOP additions.
 for(const p of db.items.slice(firstAddition)){
   const i=translations.textIndex[p.id]?.[0];
   if(i!=null)p.d=translations.descriptions[i][0];
 }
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
 const app=element('section'),appInfo=element('div',app);
 app.className='vm-database';
 const appHeading=element('strong',appInfo),appStatus=element('div',appInfo);
 appStatus.id='vm-app-status';appStatus.setAttribute('role','status');
 const appActions=element('div',app);
 appActions.className='vm-database-actions';
 const appCheck=element('button',appActions),appGet=element('button',appActions),appApply=element('button',appActions);
 appCheck.id='vm-app-check';appGet.id='vm-app-get';appApply.id='vm-app-apply';
 for(const button of [appCheck,appGet,appApply,refresh,activate]){button.type='button';button.className='sm-btn'}
 let appPhase='',available=null,extras=[],failed=[];
 let pending=null,phase='idle',ready=false;
 const busy=()=>['applying','downloading','saving','restarting'].includes(appPhase)||phase==='applying';
 function databaseText(){
   if(phase==='checking')return t('Checking…','Проверяем…','正在检查…','Comprobando…');
   if(phase==='applying')return t('Applying…','Применяем…','正在应用…','Aplicando…');
   if(phase==='saveFailed')return t('Could not save progress','Не удалось сохранить прогресс','无法保存进度','No se pudo guardar el progreso');
   if(phase==='incompatible')return t('Update the app','Обнови приложение','请更新应用','Actualiza la aplicación');
   if(phase==='failed')return t('Check failed','Не удалось проверить','检查失败','No se pudo comprobar');
   if(ready)return t('Ready for next launch','Обновится при следующем запуске','下次启动时更新','Se actualizará al iniciar');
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
   refresh.textContent=t('Check database','Проверить базу','检查数据库','Comprobar base de datos');
   refresh.setAttribute('aria-label',refresh.textContent);
   activate.textContent=t('Apply','Применить','应用','Aplicar');
   activate.hidden=!ready||phase==='incompatible';
   refresh.disabled=phase==='checking'||busy();
   activate.disabled=refresh.disabled||appPhase==='checking';
 }
 // The native command stages a complete snapshot for the next load. Never
 // reload the map or replace the current session's data in the background.
 checkDatabase=()=>{
   if(pending||busy())return pending;
   phase='checking';draw();
   pending=invoke('check_database').then(next=>{
     if(!next?.digest)throw Error('database');
     ready=next.digest!==vmDatabase.digest;
     phase=ready?'ready':'current';
   }).catch(error=>{
     phase=String(error).includes('incompatible')?'incompatible':'failed';
   }).finally(()=>{pending=null;draw()});
   return pending;
 };
 refresh.onclick=checkDatabase;
 activate.onclick=async()=>{
   if(activate.disabled||activate.hidden||pending)return;
   phase='applying';draw();
   try{await flushProgress();location.reload()}
   catch{phase='saveFailed';draw()}
 };
 function draw(){
   drawDatabase();
   appHeading.textContent=vt(vmTypes.app)+' · '+vmApp.release;
   appCheck.textContent=t('Check application','Проверить приложение','检查应用','Comprobar aplicación');
   appCheck.setAttribute('aria-label',appCheck.textContent);
   appGet.textContent=t('Update and restart','Обновить и перезапустить','更新并重启','Actualizar y reiniciar');
   appApply.textContent=t('Apply','Применить','应用','Aplicar');
   appGet.hidden=!available;appApply.hidden=!extras.length;
   appCheck.disabled=appPhase==='checking'||busy();
   appApply.disabled=appGet.disabled=appCheck.disabled||phase==='checking';
   const statuses=[];
   if(appPhase==='checking')statuses.push(t('Checking…','Проверяем…','正在检查…','Comprobando…'));
   else if(appPhase==='saving')statuses.push(t('Saving progress…','Сохраняем прогресс…','正在保存进度…','Guardando el progreso…'));
   else if(appPhase==='downloading')statuses.push(t('Downloading and verifying…','Загружаем и проверяем…','正在下载并验证…','Descargando y verificando…'));
   else if(appPhase==='restarting')statuses.push(t('Restarting…','Перезапускаем…','正在重启…','Reiniciando…'));
   else if(appPhase==='saveFailed')statuses.push(t('Could not save progress','Не удалось сохранить прогресс','无法保存进度','No se pudo guardar el progreso'));
   else if(appPhase==='write')statuses.push(t('Check write access to the app folder and free space.','Проверь права на запись в папку приложения и место на диске.','请检查应用文件夹的写入权限和可用空间。','Comprueba los permisos de escritura y el espacio libre.'));
   else if(appPhase==='verify')statuses.push(t('Update verification failed.','Файл обновления не прошёл проверку.','更新文件未通过验证。','No se pudo verificar la actualización.'));
   else if(appPhase==='stale')statuses.push(t('Release changed. Check again.','Версия изменилась. Повтори проверку.','版本已变更，请重新检查。','La versión ha cambiado. Vuelve a comprobar.'));
   else if(appPhase==='installFailed')statuses.push(t('Update failed. Check again.','Обновить не удалось. Повтори проверку.','更新失败，请重新检查。','Error al actualizar. Vuelve a comprobar.'));
   else if(appPhase==='applying')statuses.push(t('Applying…','Применяем…','正在应用…','Aplicando…'));
   else if(appPhase==='error')statuses.push(t('Could not apply','Не удалось применить','无法应用','No se pudo aplicar'));
   else if(appPhase==='done'){
     if(available)statuses.push(t('Available','Доступна','可用','Disponible')+' '+available.release);
     if(extras.length)statuses.push(extras.map(pack=>vt(vmTypes[pack.kind])).join(', '));
     if(failed.length){
       const error=t('Check failed','Не удалось проверить','检查失败','No se pudo comprobar');
       statuses.push(failed.length===3?error:error+' · '+failed.map(kind=>vt(vmTypes[kind])).join(', '));
     }
     if(!statuses.length)statuses.push(t('Up to date','Приложение актуально','已是最新版本','Al día'));
   }
   appStatus.textContent=statuses.join(' · ');
   appStatus.classList.toggle('bad',['error','saveFailed','installFailed','write','verify','stale'].includes(appPhase)||(appPhase==='done'&&failed.length>0));
 }
 appGet.onclick=async()=>{
   if(!available||appGet.disabled)return;
   const version=available.version;
   appPhase='downloading';draw();
   try{
     await invoke('prepare_app_update',{version});
     // Include progress made during the download before handing off to Windows.
     appPhase='saving';draw();
     await flushProgress();
     appPhase='restarting';draw();
     await invoke('install_app_update',{version});
   }catch(error){
     appPhase=appPhase==='saving'?'saveFailed':['write','verify','stale'].includes(error)?error:'installFailed';
     if(appPhase==='stale')available=null;
     draw();
   }
 };
 appCheck.onclick=async()=>{
   if(appCheck.disabled)return;
   appPhase='checking';available=null;extras=[];failed=[];draw();
   const kinds=['app','translations','photos'];
   const checks=await Promise.allSettled(kinds.map(async kind=>{
     const item=vmValidate(await invoke('fetch_component',{kind}),kind,vmPoints);
     const version=kind==='app'?vmApp.version:vmPacksState[kind].active.version;
     if(item.version<=version)return null;
     if(kind==='photos')await vmCheckPhotos(item);
     return item;
   }));
   checks.forEach(({status,value},i)=>{
     if(status==='rejected')failed.push(kinds[i]);
     else if(value?.kind==='app')available=value;
     else if(value)extras.push(value);
   });
   appPhase='done';draw();
 };
 appApply.onclick=async()=>{
   if(!extras.length||appApply.disabled)return;
   appPhase='applying';draw();
   try{
     await flushProgress();
     for(const active of extras){
       const kind=active.kind,previous=vmPacksState[kind].active;
       await invoke('write_component',{kind,json:JSON.stringify({active,previous})});
     }
     location.reload();
   }catch{appPhase='error';draw()}
 };
 I.onChange(draw);draw();
}
