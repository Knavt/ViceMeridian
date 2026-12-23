// Optional data is inert. Imported strings cannot contain markup, file paths are never used as URLs.
const vmPacksState={},vmTextById=new Map(),vmPhotoById=new Map();
const vmTypes={app:'Application|Приложение|应用程序|Aplicación',translations:'Translations|Переводы|翻译|Traducciones',photos:'Reference photos|Эталонные фото|参考图片|Fotos de referencia'};
const vmInvalid=()=>Error(vt('Invalid or incompatible package|Пакет повреждён или несовместим|无效或不兼容的数据包|Paquete no válido o incompatible'));
function vmValidate(raw,kind,ids){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>5242880)throw vmInvalid();
 const obj=JSON.parse(raw);
 if(obj.kind!==kind||obj.schema!==1||!Number.isSafeInteger(obj.version)||obj.version<0||typeof obj.notes!=='string'||obj.notes.length>1000)throw vmInvalid();
 if(kind==='app'){
   if(!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(obj.release))throw vmInvalid();
   return obj;
 }
 if(!Array.isArray(obj.items)||obj.items.length>5000)throw vmInvalid();
 const seen=new Set();
 for(const item of obj.items){
   if(!ids.has(item.id)||seen.has(item.id))throw vmInvalid();seen.add(item.id);
   if(kind==='photos'){
     if(typeof item.photo!=='string'||item.photo.length>1300000||!/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(item.photo))throw vmInvalid();
   }else{
     if(!item.title&&!item.description)throw vmInvalid();
     for(const a of [item.title,item.description])if(a!==undefined&&(!Array.isArray(a)||a.length!==4||a.some(s=>typeof s!=='string'||s.length>2400||/[<>\u0000-\u0008]/.test(s))))throw vmInvalid();
   }
 }
 return obj;
}
async function vmLoadComponents(items){
 const ids=new Set(items.map(p=>p.id));
 for(const kind of ['translations','photos']){
   const state=vmPacksState[kind]={active:{kind,version:0,schema:1,items:[],notes:''},previous:null};
   try{
     const raw=await invoke('read_component',{kind});if(!raw)continue;
     const stored=JSON.parse(raw);
     const active=vmValidate(JSON.stringify(stored.active),kind,ids);
     state.active=active;
     for(const item of active.items)(kind==='translations'?vmTextById:vmPhotoById).set(item.id,item);
     state.previous=vmValidate(JSON.stringify(stored.previous),kind,ids);
   }catch{state.problem=true}
 }
 for(const p of items)if(vmPhotoById.has(p.id))p.img='@local';
}
function vmTranslation(p,field){return vmTextById.get(p?.id)?.[field]?.[languageIndex[vmI.lang]]}
function vmImage(p){return vmPhotoById.get(p.id)?.photo||REF_BASE+p.img}
async function vmCheckPhotos(obj){
 for(const item of obj.items){
   const image=new Image();image.src=item.photo;await image.decode();
   if(image.naturalWidth*image.naturalHeight>16000000)throw vmInvalid();
 }
}
async function vmApplyPack(kind,next){
 const state=vmPacksState[kind];
 if(kind==='photos')await vmCheckPhotos(next);
 const json=JSON.stringify({active:next,previous:state.active});
 await flushProgress();await invoke('write_component',{kind,json});location.reload();
}
function vmPacks(main){
 vx(main,'p',vt('Choose a local file or check GitHub. Marker updates are in Settings → Updates.|Выбери файл или проверь GitHub. Метки обновляются в настройках на вкладке «Обновления».|选择本地文件或检查 GitHub。标记更新位于设置 → 更新。|Elige un archivo o consulta GitHub. Marcadores en Ajustes → Actualizaciones.'));
 for(const [kind,label] of Object.entries(vmTypes)){
   const state=vmPacksState[kind],version=kind==='app'?vmApp.version:state.active.version;
   const box=vx(main,'section');vx(box,'strong',vt(label)+' · '+(kind==='app'?vmApp.release:'v'+version));
   if(state?.problem)vx(box,'p',String(vmInvalid()),'bad');
   const row=vr(box),file=vx(box,'input');file.type='file';file.accept='.json';file.hidden=true;
   const detail=vx(box,'div');
   const show=async(raw,back=false)=>{
     detail.replaceChildren();const pack=vmValidate(raw,kind,vmPoints);
     const newer=pack.version>version;
     vx(detail,'b',(kind==='app'?pack.release:'v'+pack.version+' · '+pack.items.length)+'  '+pack.notes);
     if(!newer&&!back)return vx(detail,'p',vt('No newer version|Новой версии нет|已是最新|Sin novedades'));
     if(kind==='app')return vb(detail,vt('View releases|Открыть релизы|查看版本|Ver versiones'),()=>invoke('open_external_url',{url:'https://github.com/Knavt/ViceMeridian/releases/latest'}),'accent');
     if(kind==='photos')await vmCheckPhotos(pack);
     for(const it of pack.items.slice(0,6))vx(detail,'p',placeTitle(vmPoints.get(it.id))+(it.title?' → '+(it.title[languageIndex[vmI.lang]]||'—'):''));
     vb(detail,vt(back?'Roll back and restart|Откатить и перезапустить|回退并重启|Revertir y reiniciar':'Install and restart|Применить и перезапустить|安装并重启|Aplicar y reiniciar'),()=>vmApplyPack(kind,pack),'accent');
   };
   const gh=vb(row,'GitHub',async()=>{
     gh.disabled=true;detail.textContent='…';
     try{await show(await invoke('fetch_component',{kind}))}
     catch{detail.textContent=vt('Check access with GitHub CLI or choose a compatible file.|Проверь доступ GitHub CLI или выбери совместимый файл.|请检查 GitHub CLI 权限或选择兼容文件。|Revisa el acceso a GitHub CLI o elige un archivo compatible.')}
     finally{gh.disabled=false}
   });
   vb(row,vt('Local JSON|Файл JSON|本地 JSON|Archivo JSON'),()=>file.click());
   file.onchange=async()=>{try{const selected=file.files[0];if(!selected)return;if(selected.size>5242880)throw vmInvalid();await show(await selected.text())}catch(e){detail.textContent=String(e)}finally{file.value=''}};
   if(state?.previous)vb(row,vt('Roll back|Откатить|回退|Revertir')+' v'+state.previous.version,()=>show(JSON.stringify(state.previous),true));
   if(kind==='app')vx(box,'small',vt('After an upgrade, previous.exe is in the installation folder. Keep your previous Setup for a full rollback.|После обновления предыдущий EXE лежит рядом как previous.exe. Сохрани прошлый Setup для полного отката.|升级后安装目录包含 previous.exe。完整回退请保留旧安装包。|Tras actualizar, previous.exe queda en la carpeta. Conserva el instalador anterior para una reversión completa.'));
 }
}
function vmReport(p){
 const main=vmOpen('report',vt('Suggest a correction|Предложить исправление|提交更正|Proponer corrección'));
 vx(main,'strong',placeTitle(p)+' · '+p.id);
 const kind=vmSelect(main,vt('Issue|Проблема|问题|Problema'),[
 ['position','Wrong position|Сдвинута точка|位置错误|Posición incorrecta'],['missing','Missing object|Объекта нет|物品不存在|No existe'],['code','Safe code|Код сейфа|保险箱密码|Código'],['duplicate','Duplicate|Дубликат|重复|Duplicado'],['text','Text|Текст|文字|Texto'],['photo','Photo|Фото|照片|Foto']
 ].map(([k,v])=>[k,vt(v)])) ;kind.value=currentCheck(p)===false?'missing':'position';
 const note=vx(main,'textarea');note.placeholder=vt('Suggested correction|Что изменить|修改建议|Cambio sugerido');note.maxLength=1200;note.rows=3;
 const file=vx(main,'input');file.type='file';file.accept='image/jpeg';
 let pos=null;const at=vb(main,vt('Attach current GPS|Приложить координаты GPS|附加 GPS|Añadir GPS'),async()=>{
   pos=sample(await invoke('get_live_state'));
   if(!pos)throw Error(vt('Waiting for GPS|Нет GPS|等待 GPS|Sin GPS'));
   at.textContent='✓ GPS · '+[pos.x,pos.y,pos.gameZ].map(n=>n.toFixed(1)).join(' / ');
 });
 vx(main,'p',vt('Exports ID, issue, text and optional GPS or JPEG. The file stays local. Review photos for personal details.|В файл попадут ID, проблема, текст и по выбору GPS и JPEG. Файл остаётся у тебя. Проверь фото на личные данные.|仅保存到本地，包含编号、问题、说明和可选的 GPS 或 JPEG。请检查隐私。|Exporta ID, problema, texto y GPS o JPEG opcionales. El archivo queda local. Revisa la foto.'));
 vb(main,vt('Export report|Сохранить предложение|导出反馈|Exportar informe'),async()=>{
   let photo;const f=file.files[0];
   if(f){
     if(f.size>950000||f.type!=='image/jpeg')throw Error('JPEG ≤ 950 kB');
     photo=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsDataURL(f)});
     await vmCheckPhotos({items:[{photo}]});
   }
   const report={schema:1,kind:'proposal',base:markerState?.active.version||0,id:p.id,issue:kind.value,lang:vmI.lang,note:note.value.trim(),position:pos,photo};
   if(await invoke('export_feedback',{json:JSON.stringify(report,null,2)}))vmDlg.close();
 },'accent');
}
async function vmSetup(main){
 const top=vx(main,'section');vx(top,'strong',vt('Welcome to ViceMeridian|Добро пожаловать в ViceMeridian|欢迎使用 ViceMeridian|Te damos la bienvenida a ViceMeridian'));
 const row=vr(top);
 for(const [id,title] of [['en','English'],['ru','Русский'],['zh','简体中文'],['es','Español']])vb(row,title,()=>vmI.setLang(id),vmI.lang===id?'accent':'');
 vx(top,'p',vt('The map works offline. Click progress for profiles and the checklist. GPS and stats are optional.|Карта работает офлайн. Нажми на прогресс для профилей и целей. GPS и статистику можно подключить позже.|地图支持离线使用。点击进度可打开档案和清单。GPS 和统计是可选项。|El mapa funciona sin conexión. Pulsa en progreso para ver perfiles y objetivos. GPS y estadísticas son opcionales.'));
 const levels=vb(top,'',()=>{disk.levelsOff=!disk.levelsOff;writeProgress();vmOpen('setup')});
 levels.textContent=(disk.levelsOff?'○ ':'✓ ')+vt('Height hints · ≈ terrain|Высота · ≈ поверхность карты|高度提示 · ≈ 地形|Altura · ≈ terreno');
 const info=vx(main,'section'),go=vr(main);
 vb(go,vt('Open map|Открыть карту|打开地图|Abrir mapa'),()=>{disk.onboarded=true;writeProgress();vmDlg.close();document.getElementById('lm-splash')?.dispatchEvent(new PointerEvent('pointerdown'))},'accent');
 const show=s=>{
   info.replaceChildren();vx(info,'strong','VISE   /   '+(s.viseLoader?'✓':'—'));
   vx(info,'small',s.viseDir||'—');
   const status=vr(info);
   for(const [name,ok] of [['GPS',s.gpsCurrent],[vt('Statistics|Статистика|统计|Estadísticas'),s.statsCurrent],['Luau watch',s.watchEnabled],['Live',s.live]])vx(status,'b',(ok?'✓ ':'○ ')+name,ok?'':'bad');
   const actions=vr(info);
   vb(actions,vt('Choose VISE folder|Указать папку VISE|选择 VISE 文件夹|Carpeta de VISE'),async()=>show(await invoke('pick_vise_folder')));
   vb(actions,vt('Check again|Проверить|重新检查|Comprobar'),async()=>show(await invoke('get_mod_status')));
   if(s.viseLoader&&(!s.modUpToDate||!s.watchEnabled)){
     const msg=vt('Update both scripts and enable Luau watch? Backup in ViceMeridian-backups.|Обновить оба скрипта и включить Luau watch? Копия в ViceMeridian-backups.|更新两个脚本并启用 Luau 监视？备份位于 ViceMeridian-backups。|¿Actualizar ambos scripts y activar Luau watch? Copia en ViceMeridian-backups.');
     vb(actions,vt('Install / repair|Установить или исправить|安装或修复|Instalar o reparar'),async()=>{if(confirm(msg))show(await invoke('install_mod'))},'accent');
   }
 };
 show(await invoke('get_mod_status'));
}
