import {previewSaveImport} from './save-import.js';
import {readOpenJsav} from './open-jsav.js';
const saveText={
 files:'Choose JSON files|Выбрать JSON|选择 JSON 文件|Elegir archivos JSON',
 choose:'Choose a JSAV or JSON file|Выбрать файл JSAV или JSON|选择 JSAV 或 JSON 文件|Elegir archivo JSAV o JSON',
 watch:'Sync changes automatically|Следить за изменениями|自动同步更改|Sincronizar cambios',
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
function vmPreview(input,slotId){
 return previewSaveImport(input,{items:poiItems,tables,canonical,collect,slotId,found:foundSet,excluded:disk.trackedV2?.excluded||[],goals:disk.goals||{}});
}
const vmHasFinds=result=>result.ids.length||Object.keys(result.goals||{}).length;
async function vmAcceptSave({ids,goals={}},link){
 if(vmSwitching||!progressSync||!readyToSave||!await vmCheckpoint()||vmSwitching)throw Error('backup');
 if(link&&(link!==disk.saveLink||vmHold||vmPause||vmDlg.open||vmCloud.busy))throw Error('source');
 const added=progressSync.importSave(ids);
 const raised=Object.keys(goals).filter(i=>vmTargets[i]&&goals[i]>(disk.goals?.[i]||0));
 if(raised.length){
   disk.goals??={};
   for(const i of raised)disk.goals[i]=Math.min(vmTargets[i][0],goals[i]);
 }
 if(added.length||raised.length){
   if(added.length)saveFound(true);
   vmRefresh();
   if(selectedPoi&&foundSet.has(selectedPoi.id))openPoiCard(selectedPoi);
   await flushProgress();
 }
 return added.length+raised.length;
}
let vmPulling=false,vmSaveNote='',vmStableStamp='';
async function vmReadSource(source){
 const {id,stamp,format}=source;
 if(!['jsav','json'].includes(format))throw Error('unsupported');
 const data=await invoke('read_open_save',{id,stamp});
 const bytes=data instanceof ArrayBuffer?new Uint8Array(data):Uint8Array.from(data);
 return format==='jsav'?readOpenJsav(bytes):new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
async function vmWatchSlot(){
 const link=disk.saveLink;
 if(!link?.fileId||vmPulling||vmSwitching||vmHold||vmPause||vmDlg.open||!useRevision2||vmCloud.busy)return;
 vmPulling=true;
 try{
   const source=(await invoke('save_sources')).find(s=>s.id===link.fileId);
   if(!source||!source.stamp||link.format!==source.format)throw Error('unavailable');
   if(source.stamp===link.stamp){vmStableStamp='';return}
   // Wait for the same size and timestamp on two polls. Native code also
   // validates the selected slot and stamp before and after the read.
   if(vmStableStamp!==source.stamp){vmStableStamp=source.stamp;return}
   const result=vmPreview(await vmReadSource(source),link.slotId);
   if(result.slotId!==link.slotId||result.format!==link.kind||result.needsPlaces)throw Error('slot');
   if(disk.saveLink!==link||vmSwitching||vmHold||vmPause||vmDlg.open||vmCloud.busy)return;
   const count=vmHasFinds(result)?await vmAcceptSave(result,link):0;
   if(disk.saveLink!==link||vmSwitching)return;
   vmSaveNote=new Date().toLocaleTimeString()+' · '+sv('added')+' +'+count;
   if(count)showWpToast(vmSaveNote);
   link.stamp=source.stamp;vmStableStamp='';await flushProgress();
 }catch{vmSaveNote=sv('lost')}
 finally{vmPulling=false}
}
async function vmAutoSave(){
 const link=disk.saveLink;
 if(!link||link.fileId||vmPulling||vmSwitching||vmHold||vmPause||vmDlg.open||!useRevision2||!link.slotId)return;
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
 if(!useRevision2){vx(info,'p',vt('Select map v2 first.|Сначала включи карту v2.|请先启用地图 v2。|Activa el mapa v2.'));return}
 const buttons=vr(info);
 vb(buttons,vt('Preview last VISE snapshot|Проверить последние данные VISE|查看最近的 VISE 快照|Ver últimos datos de VISE'),()=>load(()=>invoke('last_vise_stats')),'accent');
 vb(buttons,sv('history'),()=>load(async()=>({playing:true,found:{},events:[],actions:await invoke('vise_history')})));
 const sources=vx(main,'section');
 const head=vr(sources);vx(head,'strong',vt('Local saves|Локальные сохранения|本地存档|Partidas locales'),'grow');
 vb(head,sv('choose'),async()=>{
   try{
     const source=await invoke('choose_open_save');
     if(source&&main.isConnected)showSource(source);
   }catch(e){out.replaceChildren();vx(out,'p',e==='asav'?sv('protected'):sv('invalid'),'bad')}
 });
 const slots=vx(sources,'div','','vm-cloud-body');
 function showSource(source){
   if(source.format==='asav'){out.replaceChildren();vx(out,'p',sv('protected'));return}
   load(()=>vmReadSource(source),null,source);
 }
 invoke('save_sources').then(list=>{
   if(!main.isConnected)return;
   for(const source of list){
     const line=vr(slots);
     vx(line,'span',source.label+'  ·  '+source.format.toUpperCase());
     if(source.format==='asav')vx(line,'small',sv('protected'));
     else if(source.format!=='unknown')vb(line,vt('Review|Проверить|预览|Revisar'),()=>showSource(source));
   }
 }).catch(()=>vx(slots,'small',sv('lost')));
 if(disk.saveLink?.fileId){
   vx(sources,'strong','↻  '+disk.saveLink.label);
   vx(sources,'small',vmSaveNote||vt('Checking every 5 seconds|Проверка каждые 5 секунд|每 5 秒检查|Comprobar cada 5 segundos'));
   vb(sources,sv('pause'),async()=>{disk.saveLink=null;vmSaveNote=vmStableStamp='';await flushProgress();vmOpen('imports')});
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
 async function load(source,portNo,local=null){
   const n=++ticket;out.replaceChildren();vx(out,'small',cw('loading'));
   try{
     const input=await source();
     if(n!==ticket||!main.isConnected)return;
     preview(input,portNo,undefined,local);
   }catch(e){out.replaceChildren();vx(out,'p',e==='missing'?vt('No VISE data yet.|Данных VISE пока нет.|暂无 VISE 数据。|Aún no hay datos VISE.'):portNo&&!e?.code?sv('offline'):sv('invalid'),'bad')}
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
 function preview(input,portNo,slotId,local){
   const result=vmPreview(input,slotId);
   out.replaceChildren();
   if(result.slots.length>1){
     const picker=vmSelect(out,sv('slot'),[['','—'],...result.slots.map(id=>[id,id])],result.slotId||'');
     picker.onchange=()=>preview(input,portNo,picker.value||undefined,local);
     if(!result.slotId)return;
   }
   const box=vx(out,'section');
   if(['live','vise'].includes(result.format))vx(box,'small',vt('VISE does not identify the save slot. Check your current playthrough.|У VISE нет номера сейва. Проверь прохождение и список перед добавлением.|VISE 不含存档槽位，请确认当前档案。|VISE no indica la ranura. Comprueba la partida.'));
   if(local)vx(box,'b',local.label);
   vx(box,'strong',result.format+(result.slotId?'  ·  '+result.slotId:'')+'   /   +'+result.ids.length);
   const grid=vx(box,'div','','grid');
   for(const [key,n] of Object.entries(result.counts))vx(grid,'span',sv(key)+'  +'+n);
   vx(box,'small',['existing','excluded','skipped'].map(k=>sv(k)+' '+result[k]).join('   ·   '));
   if(result.needsPlaces)vx(box,'p',vt('For containers add map_coordinates.json.|Для контейнеров добавь map_coordinates.json.|容器需要 map_coordinates.json。|Para contenedores añade map_coordinates.json.'),'bad');
   for(const [i,n] of Object.entries(result.goals||{}))vx(box,'span',vt(vmTargets[i][1])+'  ·  '+(disk.goals?.[i]||0)+' → '+n);
   if(vmHasFinds(result)){
     const details=vx(box,'details');vx(details,'summary',vt('Show finds|Показать находки|查看结果|Ver hallazgos'));
     const list=vx(details,'ol','','vm-import-list');
     for(const id of result.ids)vx(list,'li',placeTitle(vmPoints.get(id))+' · '+id);
     const apply=vb(box,sv('apply'),async()=>{
       apply.disabled=true;
       try{
         const count=await vmAcceptSave(result);
         apply.textContent=sv('added')+' +'+count;
       }catch(e){apply.disabled=false;throw e}
     },'accent');
   }
   if(local&&['open-save','containers','checklist'].includes(result.format)){
     vb(box,sv('watch'),async()=>{
       if(!confirm(sv('watch')+' · '+local.label+' → '+(disk.runName||'PC')+'?'))return;
       if(vmHasFinds(result))await vmAcceptSave(result);
       disk.saveLink={fileId:local.id,format:local.format,label:local.label,stamp:local.stamp,slotId:result.slotId,kind:result.format};
       vmSaveNote=vmStableStamp='';await flushProgress();vmOpen('imports');
     });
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
