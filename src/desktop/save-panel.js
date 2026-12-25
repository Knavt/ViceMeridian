import {previewSaveImport} from './save-import.js';
const saveText={
 files:'Choose JSON files|Выбрать JSON|选择 JSON 文件|Elegir archivos JSON',
 tracker:'Read local tracker|Прочитать локальный трекер|读取本机追踪器|Leer rastreador local',
 slot:'Save slot|Слот сохранения|存档槽位|Ranura',
 apply:'Add to this playthrough|Добавить в это прохождение|添加到此存档|Añadir a esta partida',
 invalid:'Unsupported data. Choose an open JSON export.|Нужна поддерживаемая выгрузка JSON. Проверь формат файла.|请选择支持的 JSON 导出。|Elige una exportación JSON compatible.',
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
async function vmAcceptSave({ids,goals={}}){
 if(vmSwitching||!progressSync||!readyToSave||!await vmCheckpoint()||vmSwitching)throw Error('backup');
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
let vmPulling=false,vmSaveNote='';
async function vmAutoSave(){
 const link=disk.saveLink;
 if(!link||vmPulling||vmSwitching||vmHold||vmPause||vmDlg.open||!useRevision2||!link.slotId)return;
 vmPulling=true;
 try{
   const inputs=await invoke('tracker_export',{port:link.port});
   if(disk.saveLink!==link||vmSwitching||vmHold||vmPause||vmDlg.open)return;
   const preview=vmPreview(inputs,link.slotId);
   if(preview.slotId!==link.slotId||preview.format!=='progress')throw Error('invalid');
   const count=vmHasFinds(preview)?await vmAcceptSave(preview):0;
   vmSaveNote=new Date().toLocaleTimeString()+' · '+sv('added')+' +'+count;
   if(count)showWpToast(vmSaveNote);
 }catch(e){vmSaveNote=e?.code?sv('invalid'):sv('offline')}
 finally{vmPulling=false}
}
function vmStartSaveImport(){
 if(disk.saveLink)setTimeout(vmAutoSave,4800);
 setInterval(vmAutoSave,60000);
}
function vmImports(main){
 const info=vx(main,'section','','vm-cloud');
 vx(info,'strong',(disk.runName||vt('Default|Основной|默认|Principal'))+'  ·  '+foundSet.size);
 vx(info,'small',vt('Open JSON from a save, VISE or LootGoblin Tracker. Select the tracker export and map_coordinates.json together for its map IDs. Encrypted ASAV files are not read.|Открой JSON сохранения, VISE или LootGoblin Tracker. Для ID трекера выбери его экспорт вместе с map_coordinates.json. Зашифрованный ASAV напрямую не читается.|支持存档、VISE 或 LootGoblin 的 JSON。追踪器导出请同时选择 map_coordinates.json。不直接读取加密 ASAV。|Usa JSON de una partida, VISE o LootGoblin Tracker. Para sus ID elige también map_coordinates.json. No se lee ASAV cifrado.'));
 vx(info,'small',vt('Preview locally. Only confirmed finds are added after backup. Linked accounts sync the new marks.|Сверка на ПК. Перед добавлением подтверждённых находок создаётся копия. При привязке к аккаунту новые отметки попадут на сайт.|本机预览，备份后只添加确认项。关联账号将同步标记。|Vista previa local y copia antes de añadir. Las marcas se sincronizan si has vinculado una cuenta.'));
 if(!useRevision2){vx(info,'p',vt('Select map v2 first.|Сначала включи карту v2.|请先启用地图 v2。|Activa el mapa v2.'));return}
 const file=vx(info,'input');file.type='file';file.multiple=true;file.accept='.json,application/json';file.hidden=true;
 vb(info,sv('files'),()=>file.click(),'accent');
 vb(info,vt('Preview last VISE snapshot|Проверить последние данные VISE|查看最近的 VISE 快照|Ver últimos datos de VISE'),()=>load(()=>invoke('last_vise_stats')));
 const live=vx(main,'section');vx(live,'strong','LootGoblin Tracker · Full');
 const row=vr(live);vx(row,'span','127.0.0.1');
 const port=vmSelect(row,vt('Port|Порт|端口|Puerto'),Array.from({length:10},(_,i)=>[8080+i,8080+i]),disk.saveLink?.port||8080);
 const out=vx(main,'div','','vm-cloud-body');
 let ticket=0;
 async function load(source,portNo){
   const n=++ticket;out.replaceChildren();vx(out,'small',cw('loading'));
   try{
     const input=await source();
     if(n!==ticket||!main.isConnected)return;
     preview(input,portNo);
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
 if(disk.saveLink){
   vx(live,'small',sv('slot')+' · '+disk.saveLink.slotId+'  '+vmSaveNote);
   vb(live,vt('Stop importing every minute|Отключить импорт раз в минуту|停止每分钟导入|Detener la importación cada minuto'),async()=>{
     disk.saveLink=null;await flushProgress();vmOpen('imports');
   });
 }
 function preview(input,portNo,slotId){
   const result=vmPreview(input,slotId);
   out.replaceChildren();
   if(result.slots.length>1){
     const picker=vmSelect(out,sv('slot'),[['','—'],...result.slots.map(id=>[id,id])],result.slotId||'');
     picker.onchange=()=>preview(input,portNo,picker.value||undefined);
     if(!result.slotId)return;
   }
   const box=vx(out,'section');
   if(result.format==='vise')vx(box,'small',vt('VISE does not identify the save slot. Check your current playthrough.|У снимка VISE нет номера сейва. Перед добавлением проверь прохождение.|VISE 快照不含存档槽位，请确认当前档案。|VISE no indica la ranura. Comprueba la partida.'));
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
   if(portNo&&result.slotId&&result.format==='progress'){
     vb(box,vt('Sync this slot every minute|Синхронизировать этот слот раз в минуту|每分钟同步此槽位|Sincronizar esta ranura cada minuto'),async()=>{
       if(!confirm('LootGoblin Tracker · '+sv('slot')+' '+result.slotId+' → '+(disk.runName||'PC')+'?'))return;
       if(vmHasFinds(result))await vmAcceptSave(result);
       disk.saveLink={port:portNo,slotId:result.slotId};vmSaveNote='';await flushProgress();vmOpen('imports');
     });
   }
 }
}
