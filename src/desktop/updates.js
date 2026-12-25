import {limit,loadPacks,previewPack,installPack} from './packs.js';
let markerState,markerIndex,personalIds;
function installMarkers(db,personal,aliases){
 markerIndex=new Map(db.items.map(p=>[p.id,{id:p.id,n:p.n,x:p.x,y:p.y,z:p.mapZ??p.z}]));
 for(const id of aliases.keys())markerIndex.set(id,null);
 personalIds=personal;
 markerState=loadPacks(savedMarkers,bundle.patch,markerIndex);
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
const savedMarkers=useRevision2?await invoke('marker_state'):null;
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
function markerPanel(){
 const panel=document.getElementById('set-tab-upd');
 panel.replaceChildren();
 const I=window.LEONIDA_I18N;
 const t=(...a)=>a[languageIndex[I.lang]];
 function element(tag,parent=panel){
   const el=document.createElement(tag);parent.append(el);return el;
 }
 const title=element('strong'),about=element('p'),row=element('div');
 row.className='vm-pack-row';
 const [check,file,undo]=[1,2,3].map(()=>element('button',row));
 check.id='vm-pack-check';
 const input=element('input');input.type='file';input.accept='.json';input.hidden=true;
 const status=element('p');status.setAttribute('role','status');
 const list=element('ol');list.className='vm-changes';
 const apply=element('button');apply.id='vm-pack-apply';
 let busy=false,candidate=null,diff=null,message=null;
 const invalid=()=>t('Invalid or incompatible package. Nothing changed.','Пакет повреждён или несовместим. Изменений нет.','数据无效或不兼容，未更改地图。','Paquete no válido o incompatible. Sin cambios.');
 function draw(){
   const current=markerState?.active.version;
   const back=markerState?.previous.version;
   title.textContent=t('Map markers','Метки карты','地图标记','Marcadores')+(useRevision2?' · v2.'+current:' · v1');
   if(useRevision2)title.textContent+='  ·  '+t('New','Новых','新增','Nuevos')+' '+markerState.active.add.length+'  ·  '+t('Moved','Уточнено','修正','Ajustados')+' '+markerState.active.moves.length;
   about.textContent=useRevision2?t('Only checks GitHub when requested. Your progress and personal edits stay on this device.','Запрос к GitHub выполняется по кнопке. Прогресс и личные правки остаются на устройстве.','仅在点击时检查 GitHub。进度和个人修改保存在本机。','Solo se consulta GitHub al pulsar el botón. El progreso y tus cambios se guardan en este equipo.'):
     t('Select v2 under Language to use marker packs.','Выберите базу v2 на вкладке «Язык», чтобы обновлять метки.','请在语言选项卡下启用 v2。','Activa v2 en Idioma para usar paquetes.');
   check.textContent=t('Check GitHub','Проверить на GitHub','检查 GitHub','Consultar GitHub');
   file.textContent=t('Open JSON','Открыть JSON','打开 JSON','Abrir JSON');
   undo.hidden=back===current;
   undo.textContent=(back<current?t('Roll back','Откатить','回滚','Volver'):t('Restore','Вернуть','恢复','Restaurar'))+' · v2.'+back;
   row.hidden=!useRevision2;
   for(const b of [check,file,undo,apply])b.disabled=busy;
   list.replaceChildren();list.hidden=apply.hidden=!candidate;
   if(!candidate){
     status.textContent=message?.()||(markerState?.recovered?t('Recovered the bundled map.','Загружена встроенная база после ошибки чтения.','已恢复内置地图。','Se recuperó el mapa incluido.'):'');
     return;
   }
   apply.textContent=t('Apply & reload map','Применить и перезагрузить карту','应用并重新加载地图','Aplicar y recargar el mapa');
   const protectedCount=diff.filter(({p})=>personalIds.has(p.id)).length;
   status.textContent='v2.'+current+' → v2.'+candidate.version+'  ·  '+t('Changes','Изменений','更改','Cambios')+' '+diff.length+
     (protectedCount?' · '+t('Personal edits kept','Сохранено личных правок','保留个人修改','Cambios personales conservados')+' '+protectedCount:'');
   for(const {p,old,remove} of diff){
     const name=p.n||markerIndex.get(p.id)?.n||p.id;
     element('li',list).textContent=(personalIds.has(p.id)?'🔒 ':remove?'− ':old?'':'+ ')+name+'   '+(old&&!remove?Math.round(Math.hypot(p.x-old.x,p.y-old.y))+' m':'')+'   ['+p.x+', '+p.y+']';
   }
 }
 function offer(text){
   candidate=null;
   try{
     if(!text||text.length>limit)throw Error();
     const pack=JSON.parse(text),current=markerState.active;
     if(JSON.stringify(pack)===JSON.stringify(current)){
       message=()=>t('Up to date','Установлена последняя версия из этого пакета','已是最新版本','Ya está actualizado');
     }else{
       diff=previewPack(pack,current,markerIndex);
       candidate=pack;message=null;
     }
   }catch{message=invalid}
   draw();
 }
 check.onclick=async()=>{
   if(busy)return;
   candidate=null;busy=true;message=()=>t('Checking…','Проверяю…','正在检查…','Consultando…');draw();
   try{offer(await requestPack())}
   catch{message=()=>t('GitHub unavailable. For private access sign in to GitHub CLI or choose a JSON file.','GitHub недоступен. Для приватного репозитория нужен вход в GitHub CLI. Можно открыть JSON с диска.','无法访问 GitHub。请登录 GitHub CLI 或使用本地 JSON。','GitHub no disponible. Usa GitHub CLI o abre un JSON local.')}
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
     await invoke('save_marker_state',{json:JSON.stringify({active:candidate,previous:markerState.active})});
     location.reload();
   }catch{
     busy=false;candidate=null;message=()=>t('Write failed. Map unchanged.','Не удалось записать файл. База не изменена.','保存失败，地图未更改。','No se pudo guardar. Sin cambios.');draw();
   }
 };
 I.onChange(draw);draw();
}
