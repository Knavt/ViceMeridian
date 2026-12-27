import {previewSaveImport} from './save-import.js';
import {readOpenJsav} from './open-jsav.js';
const saveText={
 files:'Choose JSON files|Выбрать JSON|选择 JSON 文件|Elegir archivos JSON',
 choose:'Choose a JSAV or JSON file|Выбрать файл JSAV или JSON|选择 JSAV 或 JSON 文件|Elegir archivo JSAV o JSON',
 folder:'Add folder|Добавить папку|添加文件夹|Añadir carpeta',
 refresh:'Rescan|Обновить список|重新扫描|Buscar de nuevo',
 noSlots:'No story slots found. Add a launcher or saves folder.|Сюжетные слоты не найдены. Добавь папку лаунчера или saves.|未找到故事存档。请添加启动器或 saves 文件夹。|No hay partidas. Añade una carpeta del lanzador o de partidas.',
 badFolder:'Choose a local launcher, data, 7952987A or saves folder with saved games.|Выбери локальную папку лаунчера, data, 7952987A или saves с сохранениями.|请选择本地启动器、data、7952987A 或 saves 存档文件夹。|Elige una carpeta local del lanzador, data, 7952987A o saves con partidas.',
 limit:'Up to 24 folders. Remove an extra one first.|Можно добавить до 24 папок. Сначала убери лишнюю.|最多 24 个文件夹。请先移除一个。|Máximo de 24 carpetas. Quita una primero.',
 forget:'Forget folder|Убрать из списка|忘记文件夹|Olvidar carpeta',
 pinned:'Added folders|Добавленные папки|已添加的文件夹|Carpetas añadidas',
 watch:'Sync changes automatically|Следить за изменениями|自动同步更改|Sincronizar cambios',
 append:'Add slot|Добавить слот|添加存档位|Añadir ranura',
 replace:'Replace linked slots|Заменить привязку|替换关联存档|Sustituir las ranuras',
 combine:'Combine finds from these slots in this playthrough?|Объединить находки из этих слотов в одном прохождении?|将这些存档的发现合并到此档案？|¿Combinar los hallazgos de estas ranuras en esta partida?',
 unlink:'Unlink|Отвязать|取消关联|Desvincular',
 pause:'Stop watching|Остановить автоимпорт|停止自动导入|Detener importación',
 lost:'Linked file unavailable or changed. Check the slot.|Файл недоступен или изменился. Проверь привязку слота.|文件不可用或已更改，请检查槽位。|Archivo no disponible o modificado. Revisa la ranura.',
 protected:'Protected ASAV. Launch the game for live sync.|Защищённый ASAV. Для синхронизации загрузи сейв в игре.|ASAV 受保护。请载入游戏进行同步。|ASAV protegido. Carga la partida en el juego.',
 history:'Review searches and deliveries in the VISE log|Проверить обыски и доставки в журнале VISE|查看 VISE 搜索和交付记录|Revisar búsquedas y entregas de VISE',
 tracker:'Read local tracker|Прочитать локальный трекер|读取本机追踪器|Leer rastreador local',
 slot:'Save slot|Слот сохранения|存档槽位|Ranura',
 apply:'Add to this playthrough|Добавить в это прохождение|添加到此存档|Añadir a esta partida',
 invalid:'No supported progress found in this file.|В файле нет доступных записей поддерживаемого формата.|未找到受支持的进度。|No hay datos de progreso compatibles.',
 offline:'No response from the local tracker.|Локальный трекер не отвечает. Проверь порт.|本地追踪器无响应。|No responde el rastreador local.',
 added:'Added|Добавлено|已添加|Añadido',
 existing:'Already marked|Уже найдено|已标记|Ya marcado',
 excluded:'Removed manually|Снято вручную|手动移除|Quitado manualmente',
 skipped:'Unmatched or other slots|Без привязки или другой слот|未匹配或其他槽位|Sin coincidencia u otra ranura',
 collectibles:'Collectibles|Коллекции|收藏品|Colecciones',
 stats:'Activities and deliveries|Задания и доставки|活动和交付|Actividades y entregas',
 weapons:'Weapon sets|Комплекты оружия|武器套装|Conjuntos de armas',
 vehicles:'Special vehicles|Особый транспорт|特殊载具|Vehículos especiales',
 loot:'Yellow boxes|Жёлтые ящики|黄色箱子|Cajas amarillas',
 scoop:'SCOOP|SCOOP|SCOOP|SCOOP'
};
const sv=k=>vt(saveText[k]);
function vmPreview(input,slotId,history=false){
 const measurements=[];
 const result=previewSaveImport(input,{items:poiItems,tables,canonical,collect,slotId,found:foundSet,excluded:disk.trackedV2?.excluded||[],goals:disk.goals||{},measurements,
   optionalTasks:disk.betaV1?.optionalTasks||{},
   story:typeof vmStoryImport==='function'?vmStoryImport:null,
   pendingVehicles:typeof vmAlbumPendingVehicles==='function'?vmAlbumPendingVehicles:null});
 // History is only set by the local VISE log button. Never treat an imported
 // JSON document that looks like a live frame as a second source.
 const rows=history?input.actions:measurements,source=history?'history':'save';
 if(rows?.length&&typeof vmCalibration!=='undefined'&&vmCalibration){
   const {count}=vmCalibration.observe(rows,source,null,true);
   if(count)result.positions={source,rows,count};
 }
 return result;
}
const vmHasFinds=result=>result.ids.length||Object.keys(result.goals||{}).length||result.story?.count||result.variants?.length||result.positions?.count;
async function vmAcceptSave({ids,goals={},story,variants,positions},link){
 if(vmSwitching||!progressSync||!readyToSave||!await vmCheckpoint()||vmSwitching)throw Error('backup');
 if(link&&(link!==disk.saveLink||vmHold||vmPause||vmDlg.open||vmCloud.busy))throw Error('source');
 const added=progressSync.importSave(ids);
 const checked=story?vmStoryApply(story):0;
 const cars=variants?.length?vmAlbumApplyVehicles(variants):0;
 const measured=positions?vmMeasureObjects(positions.rows,positions.source):0;
 const raised=Object.keys(goals).filter(i=>i!=='1'&&vmTargets[i]&&goals[i]>(disk.goals?.[i]||0));
 if(goals[1]&&!disk.betaV1?.optionalTasks?.manual&&raiseGoals(disk.goals??={},{1:goals[1]},vmTargets,vmOptionalTasks()))raised.push('1');
 if(raised.length){
   disk.goals??={};
   for(const i of raised)disk.goals[i]=Math.min(vmTargets[i][0],goals[i]);
 }
 if(added.length||raised.length||checked||cars||measured){
   if(added.length)saveFound(true);
   vmRefresh();
   if(selectedPoi&&foundSet.has(selectedPoi.id))openPoiCard(selectedPoi);
   await flushProgress();
 }
 return added.length+raised.length+checked+cars;
}
let vmPulling=false,vmSaveNote='';
const vmWatchState=new WeakMap();
function vmLocalLinks(){
 const root=disk.saveLink;
 return root?.fileId?[root,...(Array.isArray(root.otherSlots)?root.otherSlots:[])].filter(s=>s?.fileId):[];
}
function vmSetLocalLinks(slots){
 const [first,...rest]=slots.map(({otherSlots,...flat})=>flat);
 disk.saveLink=first?(rest.length?{...first,otherSlots:rest}:first):null;
 vmSaveNote='';
}
async function vmReadSource(source){
 const {id,stamp,format}=source;
 if(!['jsav','json'].includes(format))throw Error('unsupported');
 const data=await invoke('read_open_save',{id,stamp});
 const bytes=data instanceof ArrayBuffer?new Uint8Array(data):Uint8Array.from(data);
 return format==='jsav'?readOpenJsav(bytes):new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
function vmCanWatch(binding){
 return binding===disk.saveLink&&!vmSwitching&&!vmHold&&!vmPause&&!vmDlg.open&&!vmCloud.busy;
}
async function vmWatchOne(binding,link){
 // Each explicit source has its own stable-stamp check. A missing file
 // neither takes over another profile nor suppresses the other sources.
 const status=vmWatchState.get(link)||{stamp:'',note:''};
 vmWatchState.set(link,status);
 try{
   const source=await invoke('watched_save',{id:link.fileId});
   if(!vmCanWatch(binding))return;
   if(!source||source.id!==link.fileId||!source.stamp||link.format!==source.format||!['jsav','json'].includes(source.format))throw Error('unavailable');
   if(source.stamp===link.stamp){status.stamp='';if(saveText.lost.split('|').includes(status.note))status.note='';return}
   // Wait for the same size and timestamp on two polls. Native code also
   // validates the selected slot and stamp before and after the read.
   const stamp=source.id+'|'+source.stamp;
   if(status.stamp!==stamp){status.stamp=stamp;return}
   const result=vmPreview(await vmReadSource(source),link.slotId);
   if(result.slotId!==link.slotId||result.format!==link.kind||result.needsPlaces)throw Error('slot');
   if(!vmCanWatch(binding))return;
   const count=vmHasFinds(result)?await vmAcceptSave(result,binding):0;
   if(disk.saveLink!==binding||vmSwitching)return;
   status.note=new Date().toLocaleTimeString()+' · '+sv('added')+' +'+count;
   if(count)showWpToast(status.note);
   link.stamp=source.stamp;link.label=source.label;status.stamp='';await flushProgress();
 }catch{status.stamp='';status.note=sv('lost')}
}
async function vmWatchSlot(){
 const root=disk.saveLink;
 if(!root?.fileId||vmPulling||!vmCanWatch(root))return;
 vmPulling=true;
 try{
   for(const slot of vmLocalLinks()){
     if(!vmCanWatch(root))break;
     await vmWatchOne(root,slot);
   }
 }finally{vmPulling=false}
}
async function vmAutoSave(){
 const link=disk.saveLink;
 if(!link||link.fileId||vmPulling||vmSwitching||vmHold||vmPause||vmDlg.open||!link.slotId)return;
 vmPulling=true;
 try{
   const inputs=await invoke('tracker_export',{port:link.port});
   if(disk.saveLink!==link||vmSwitching||vmHold||vmPause||vmDlg.open)return;
   const preview=vmPreview(inputs,link.slotId);
   if(preview.slotId!==link.slotId||preview.format!=='progress')throw Error('invalid');
   const count=vmHasFinds(preview)?await vmAcceptSave(preview,link):0;
   vmSaveNote=new Date().toLocaleTimeString()+' · '+sv('added')+' +'+count;
   if(count)showWpToast(vmSaveNote);
 }catch(e){vmSaveNote=e?.code?sv('invalid'):sv('offline')}
 finally{vmPulling=false}
}
function vmStartSaveImport(){
 if(disk.saveLink?.fileId)vmWatchSlot();
 setInterval(vmWatchSlot,5000);
 if(disk.saveLink)setTimeout(vmAutoSave,4800);
 setInterval(vmAutoSave,60000);
}
function vmImports(main){
 const info=vx(main,'section','','vm-cloud');
 vx(info,'strong',(disk.runName||vt('Default|Основной|默认|Principal'))+'  ·  '+foundSet.size);
 vx(info,'small',vt('Live progress is read while you play. Open JSAV v3 and JSON can also sync directly from disk.|Прогресс поступает из запущенной игры. Открытые JSAV v3 и JSON можно синхронизировать прямо с диска.|游玩时读取实时进度。也可直接同步本地开放的 JSAV v3 和 JSON。|Durante la partida se lee el progreso. También se sincronizan JSAV v3 abiertos y JSON desde el disco.'));
 vx(info,'small',vt('Preview locally. Only confirmed finds are added after backup. Linked accounts sync the new marks.|Сверка на ПК. Перед добавлением подтверждённых находок создаётся копия. При привязке к аккаунту новые отметки попадут на сайт.|本机预览，备份后只添加确认项。关联账号将同步标记。|Vista previa local y copia antes de añadir. Las marcas se sincronizan si has vinculado una cuenta.'));
 const buttons=vr(info);
 vb(buttons,vt('Preview last VISE snapshot|Проверить последние данные VISE|查看最近的 VISE 快照|Ver últimos datos de VISE'),()=>load(()=>invoke('last_vise_stats')),'accent');
 vb(buttons,sv('history'),()=>load(async()=>({playing:true,found:{},events:[],actions:await invoke('vise_history')}),null,null,true));
 const sources=vx(main,'section');
 const head=vr(sources);vx(head,'strong',vt('Local saves|Локальные сохранения|本地存档|Partidas locales'),'grow');
 const refresh=vb(head,sv('refresh'),()=>reload());
 vb(head,sv('folder'),async()=>{
   try{
     if(await invoke('choose_save_folder')&&main.isConnected)await reload();
   }catch(e){message.textContent=sv(e==='limit'?'limit':e==='folder'?'badFolder':'lost')}
 });
 vb(head,sv('choose'),async()=>{
   try{
     const source=await invoke('choose_open_save');
     if(source&&main.isConnected)showSource(source);
   }catch(e){out.replaceChildren();vx(out,'p',e==='asav'?sv('protected'):sv('invalid'),'bad')}
 });
 const message=vx(sources,'small'),slots=vx(sources,'div','','vm-cloud-body');
 const pinned=vx(sources,'details');
 function showSource(source){
   if(source.format==='asav'){out.replaceChildren();vx(out,'p',sv('protected'));return}
   load(()=>vmReadSource(source),null,source);
 }
 let scanId=0;
 async function reload(){
   const request=++scanId;refresh.disabled=true;
   message.textContent=cw('loading');slots.replaceChildren();pinned.hidden=true;
   ++ticket;out.replaceChildren();
   try{
     const [list,folders]=await Promise.all([invoke('save_sources'),invoke('save_folders')]);
     if(!main.isConnected||request!==scanId)return;
     message.textContent=list.length?vt('Newest first. Check the source before linking a slot.|Сначала свежие сохранения. Перед привязкой проверь источник слота.|按修改时间降序。绑定前请确认来源。|Más recientes primero. Comprueba el origen antes de vincular.'):sv('noSlots');
     for(const source of list){
       const line=vr(slots),desc=vx(line,'span');
       vx(desc,vmLocalLinks().some(s=>s.fileId===source.id)?'b':'span',source.label);
       vx(desc,'br');
       vx(desc,'small',new Date(source.modified).toLocaleString()+'  ·  '+source.format.toUpperCase());
       if(['jsav','json'].includes(source.format))vb(line,vt('Review|Проверить|预览|Revisar'),()=>showSource(source));
     }
     if(list.some(s=>s.format==='asav'))vx(slots,'small',sv('protected'));
     pinned.replaceChildren();pinned.hidden=!folders.length;
     vx(pinned,'summary',sv('pinned')+' · '+folders.length);
     for(const folder of folders){
       const line=vr(pinned);vx(line,'span',folder.label);
       vb(line,sv('forget'),async()=>{
         const current=disk.saveLink;
         const slots=vmLocalLinks();
         const keep=slots.filter(link=>link.folder!==folder.id&&!list.some(s=>s.id===link.fileId&&s.folder===folder.id));
         const linked=keep.length<slots.length;
         if(linked&&!confirm(sv('pause')+' · '+current.label+'?'))return;
         await invoke('forget_save_folder',{id:folder.id});
         if(linked&&current===disk.saveLink){
           vmSetLocalLinks(keep);await flushProgress();
           if(main.isConnected)vmOpen('imports');
           return;
         }
         await reload();
       });
     }
   }catch{if(request===scanId)message.textContent=sv('lost')}
   finally{if(request===scanId)refresh.disabled=false}
 }
 for(const slot of vmLocalLinks()){
   const line=vr(sources),desc=vx(line,'span');
   vx(desc,'strong','↻  '+slot.label+(slot.slotId?' · '+slot.slotId:''));
   vx(desc,'br');
   vx(desc,'small',vmWatchState.get(slot)?.note||vt('Checking every 5 seconds|Проверка каждые 5 секунд|每 5 秒检查|Comprobar cada 5 segundos'));
   vb(line,sv('unlink'),async()=>{
     vmSetLocalLinks(vmLocalLinks().filter(s=>s!==slot));await flushProgress();vmOpen('imports');
   });
 }
 const more=vx(main,'details');more.open=!!disk.saveLink?.port;vx(more,'summary',vt('Other sources|Другие источники|其他来源|Otras fuentes'));
 const live=vx(more,'section');vx(live,'strong','LootGoblin Tracker · Full');
 const file=vx(live,'input');file.type='file';file.multiple=true;file.accept='.json,application/json';file.hidden=true;
 vb(live,sv('files'),()=>file.click());
 vx(live,'small',vt('For map IDs select the export and map_coordinates.json together.|Для ID трекера выбери экспорт вместе с map_coordinates.json.|导出请同时选择 map_coordinates.json。|Elige el archivo exportado y map_coordinates.json.'));
 const row=vr(live);vx(row,'span','127.0.0.1');
 const port=vmSelect(row,vt('Port|Порт|端口|Puerto'),Array.from({length:10},(_,i)=>[8080+i,8080+i]),disk.saveLink?.port||8080);
 const out=vx(main,'div','','vm-cloud-body');
 let ticket=0;
 reload();
 async function load(source,portNo,local=null,history=false){
   const n=++ticket;out.replaceChildren();vx(out,'small',cw('loading'));
   try{
     const input=await source();
     if(n!==ticket||!main.isConnected)return;
     preview(input,portNo,undefined,local,history);
   }catch(e){if(n!==ticket||!main.isConnected)return;out.replaceChildren();vx(out,'p',e==='missing'?vt('No VISE data yet.|Данных VISE пока нет.|暂无 VISE 数据。|Aún no hay datos VISE.'):portNo&&!e?.code?sv('offline'):sv('invalid'),'bad')}
 }
 file.onchange=()=>{
   const files=[...file.files];file.value='';
   if(files.length)load(()=>{
     if(files.length>2||files.some(f=>f.size>64*1024*1024))throw Error('large');
     return Promise.all(files.map(f=>f.text()));
   });
 };
 vb(row,sv('tracker'),()=>{const n=Number(port.value);return load(()=>invoke('tracker_export',{port:n}),n)});
 if(disk.saveLink?.port){
   vx(live,'small',sv('slot')+' · '+disk.saveLink.slotId+'  '+vmSaveNote);
   vb(live,vt('Stop importing every minute|Отключить импорт раз в минуту|停止每分钟导入|Detener la importación cada minuto'),async()=>{
     disk.saveLink=null;await flushProgress();vmOpen('imports');
   });
 }
 function preview(input,portNo,slotId,local,history){
   const result=vmPreview(input,slotId,history);
   out.replaceChildren();
   if(result.slots.length>1){
     const picker=vmSelect(out,sv('slot'),[['','—'],...result.slots.map(id=>[id,id])],result.slotId||'');
     picker.onchange=()=>preview(input,portNo,picker.value||undefined,local);
     if(!result.slotId)return;
   }
   const box=vx(out,'section');
   if(['live','vise'].includes(result.format))vx(box,'small',vt('VISE does not identify the save slot. Check your current playthrough.|У VISE нет номера сейва. Проверь прохождение и список перед добавлением.|VISE 不含存档槽位，请确认当前档案。|VISE no indica la ranura. Comprueba la partida.'));
   if(local)vx(box,'b',local.label);
   vx(box,'strong',result.format+(result.slotId?'  ·  '+result.slotId:'')+'   /   +'+(result.ids.length+Object.keys(result.goals||{}).length+(result.story?.count||0)+(result.variants?.length||0)));
   const grid=vx(box,'div','','grid');
   for(const [key,n] of Object.entries(result.counts))vx(grid,'span',sv(key)+'  +'+n);
   if(result.story)vmStoryPreview(box,result.story);
   if(result.positions)vx(box,'span',vt('Object measurements|Замеры объектов|物体测量|Mediciones de objetos')+' · '+result.positions.count);
   if(result.variants?.length)vx(box,'span',vt('Album variants|Варианты в альбоме|图鉴车型|Variantes del álbum')+'  +'+result.variants.length);
   vx(box,'small',['existing','excluded','skipped'].map(k=>sv(k)+' '+result[k]).join('   ·   '));
   if(result.needsPlaces)vx(box,'p',vt('For containers add map_coordinates.json.|Для контейнеров добавь map_coordinates.json.|容器需要 map_coordinates.json。|Para contenedores añade map_coordinates.json.'),'bad');
   for(const [i,n] of Object.entries(result.goals||{}))vx(box,'span',vt(vmTargets[i][1])+'  ·  '+(disk.goals?.[i]||0)+' → '+n);
   if(vmHasFinds(result)){
     const details=vx(box,'details');details.hidden=!result.ids.length;vx(details,'summary',vt('Show finds|Показать находки|查看结果|Ver hallazgos'));
     const list=vx(details,'ol','','vm-import-list');
     for(const id of result.ids)vx(list,'li',placeTitle(vmPoints.get(id))+' · '+id);
     const apply=vb(box,sv('apply'),async()=>{
       apply.disabled=true;
       try{
         const count=await vmAcceptSave(result);
         apply.textContent=count?sv('added')+' +'+count:vt('Saved|Сохранено|已保存|Guardado');
       }catch(e){apply.disabled=false;throw e}
     },'accent');
   }
   if(local&&!result.needsPlaces&&(['open-save','containers','checklist'].includes(result.format)||
       result.slotId&&['progress','tracker'].includes(result.format))){
     const previous=disk.saveLink,slots=vmLocalLinks();
     const selected=slots.find(s=>s.fileId===local.id&&s.slotId===result.slotId);
     const entry={fileId:local.id,folder:local.folder,format:local.format,label:local.label,stamp:local.stamp,slotId:result.slotId,kind:result.format};
     const link=async append=>{
       const action=append?sv('combine'):previous&&!selected?sv('replace')+'?':sv('watch')+'?';
       if(!confirm(action+'\n'+local.label+(result.slotId?' · '+result.slotId:'')+' → '+(disk.runName||'PC')))return;
       const current=await invoke('watched_save',{id:local.id});
       if(!main.isConnected||disk.saveLink!==previous||vmSwitching)return;
       if(current?.id!==local.id||current.stamp!==local.stamp||current.format!==local.format){message.textContent=sv('lost');return}
       if(vmHasFinds(result))await vmAcceptSave(result);
       if(!main.isConnected||disk.saveLink!==previous||vmSwitching)return;
       vmSetLocalLinks(selected?slots.map(s=>s===selected?entry:s):append?[...slots,entry]:[entry]);
       await flushProgress();vmOpen('imports');
     };
     const controls=vr(box);
     if(slots.length&&!selected)vb(controls,sv('append'),()=>link(true),'accent');
     vb(controls,sv(previous&&!selected?'replace':'watch'),()=>link(false));
   }
   if(portNo&&result.slotId&&result.format==='progress'){
     vb(box,vt('Sync this slot every minute|Синхронизировать этот слот раз в минуту|每分钟同步此槽位|Sincronizar esta ranura cada minuto'),async()=>{
       if(!confirm('LootGoblin Tracker · '+sv('slot')+' '+result.slotId+' → '+(disk.runName||'PC')+'?'))return;
       if(vmHasFinds(result))await vmAcceptSave(result);
       disk.saveLink={port:portNo,slotId:result.slotId};vmSaveNote='';await flushProgress();vmOpen('imports');
     });
   }
 }
}
