// Optional data is inert. Imported strings cannot contain markup, file paths are never used as URLs.
const vmPacksState={},vmTextById=new Map(),vmPhotoById=new Map();
const vmTypes={app:'Application|Приложение|应用程序|Aplicación',translations:'Translations|Переводы|翻译|Traducciones',photos:'Reference photos|Фотографии|参考图片|Fotos de referencia'};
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
// Send only pixels from the selected file. Neither the path nor image metadata
// (including EXIF location) are part of the outgoing JPEG.
async function vmReportPhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size)throw Error('invalid_photo');
 if(file.size>20*1024*1024)throw Error('too_large');
 const image=await createImageBitmap(file);
 try{
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
   const edge=Math.max(image.width,image.height);
   if(!edge||image.width*image.height>40000000)throw Error('too_large');
   for(let size=Math.min(2048,edge);;size=Math.floor(size*.75)){
     canvas.width=Math.max(1,Math.round(image.width*size/edge));
     canvas.height=Math.max(1,Math.round(image.height*size/edge));
     ctx.drawImage(image,0,0,canvas.width,canvas.height);
     for(const quality of [.88,.68]){
       const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
       if(!blob||blob.type!=='image/jpeg')throw Error('invalid_photo');
       if(blob.size>512*1024)continue;
       return await new Promise((ok,no)=>{
         const reader=new FileReader();
         reader.onload=()=>ok(reader.result);reader.onerror=reader.onabort=()=>no(Error('invalid_photo'));
         reader.readAsDataURL(blob);
       });
     }
     if(size<=640)throw Error('too_large');
   }
 }finally{image.close()}
}
function vmReportError(error){
 switch(error?.code||error?.message||error){
 case 'limited':case 'rate_limit':return vt('Try again later|Слишком часто. Повтори позже|请求过多，请稍后再试|Demasiados envíos. Inténtalo más tarde');
 case 'network':return vt('Check your connection and retry|Проверь интернет и повтори|请检查网络后重试|Revisa la conexión e inténtalo de nuevo');
 case 'photo_unavailable':return vt('Remove the photo and retry|Фото недоступны. Убери фото и повтори|请移除照片后重试|Quita la foto y vuelve a intentarlo');
 case 'invalid':return vt('Check the report|Проверь данные|请检查内容|Revisa los datos');
 case 'unknown_marker':return vt('Update the marker database|Обнови базу меток|请更新标记库|Actualiza los marcadores');
 case 'invalid_photo':return vt('Choose another image|Выбери другое фото|请选择其他图片|Elige otra foto');
 case 'too_large':return vt('Choose a smaller image|Выбери фото поменьше|请选择更小的图片|Elige una foto más pequeña');
 case 'duplicate':return vt('Already submitted|Уже отправлено|已提交|Ya se ha enviado');
 case 'unavailable':return vt('Service unavailable. Try later|Сервис недоступен. Повтори позже|服务不可用，请稍后重试|Servicio no disponible. Inténtalo más tarde');
 default:return vt('Could not send. Try again|Не удалось отправить. Повтори|发送失败，请重试|No se pudo enviar. Inténtalo de nuevo');
 }
}
function vmReport(p){
 const main=vmOpen('report',vt('Suggest a correction|Предложить исправление|提交更正|Proponer corrección'));
 vx(main,'strong',placeTitle(p));
 const kind=vmSelect(main,vt('Issue|Проблема|问题|Problema'),[
   ['position','Wrong location|Неверное место|位置错误|Lugar incorrecto'],['missing','Missing object|Объекта нет|物品不存在|No se encuentra'],
   ['duplicate','Duplicate|Дубликат|重复|Duplicado'],['code','Safe code|Код сейфа|保险箱密码|Código de la caja fuerte'],
   ['text','Text|Текст|文字|Texto'],['other','Other|Другое|其他|Otro']
 ].map(([k,v])=>[k,vt(v)]),currentCheck(p)===false?'missing':'position');
 const note=vx(main,'textarea');note.maxLength=1200;note.rows=3;
 kind.onchange=()=>{
   note.required=kind.value==='other';
   note.ariaLabel=note.placeholder=vt(note.required?'What needs fixing?|Что исправить?|需要修改什么？|¿Qué hay que corregir?':'Comment (optional)|Комментарий по желанию|备注（可选）|Comentario opcional');
 };
 kind.onchange();
 let gps,photo,previous,busy=false;
 const attachments=vr(main);
 const gpsLabel=vt('Attach game GPS|Добавить GPS из игры|附加游戏 GPS|Añadir GPS del juego');
 const at=vb(attachments,gpsLabel,async()=>{
   if(busy)return;
   if(gps){gps=undefined;at.textContent=gpsLabel;status('');return}
   lock(true);status(vt('Reading GPS…|Получаю GPS…|正在读取 GPS…|Leyendo GPS…'));
   try{
     const s=sample(await invoke('get_live_state'));
     if(!s||![s.x,s.y,s.gameZ].every(v=>Number.isFinite(v)&&Math.abs(v)<=32768))throw Error();
     gps={x:s.x,y:s.y,z:s.gameZ};
     at.textContent=vt('Remove GPS|Убрать GPS|删除 GPS|Quitar GPS');
     status('');
   }catch{status(vt('No current game GPS|Нет свежих координат из игры|暂无游戏坐标|Sin GPS del juego'),true)}
   finally{lock(false)}
 });
 const file=vx(main,'input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;
 const photoLabel=vt('Add photo|Добавить фото|添加图片|Añadir foto')+' · Ctrl+V';
 const attach=vb(attachments,photoLabel,()=>{
   if(busy)return;
   if(!photo)return file.click();
   photo=undefined;preview.removeAttribute('src');preview.hidden=true;attach.textContent=photoLabel;status('');
 });
 const preview=vx(main,'img');preview.alt=vt('Attached photo|Прикреплённое фото|附图|Foto adjunta');
 preview.hidden=true;preview.style.cssText='max-height:160px;max-width:100%;object-fit:contain;align-self:flex-start';
 async function prepare(file){
   if(!file||busy)return;
   lock(true);status(vt('Preparing photo…|Готовлю фото…|正在处理图片…|Preparando la foto…'));
   try{
     photo=await vmReportPhoto(file);
     preview.src=photo;preview.hidden=false;attach.textContent=vt('Remove photo|Убрать фото|删除图片|Quitar foto');status('');
   }catch(e){status(vmReportError(e.message==='too_large'?'too_large':'invalid_photo'),true)}
   finally{lock(false)}
 }
 file.onchange=()=>{const selected=file.files?.[0];file.value='';return prepare(selected)};
 // The map has a separate global paste handler for personal pin photos.
 const paste=e=>{
   if(!vmDlg.open||!main.isConnected)return;
   e.stopPropagation();
   const f=e.clipboardData?.files?.[0];
   if(!busy&&f?.type.startsWith('image/')){e.preventDefault();prepare(f)}
 };
 vmDlg.addEventListener('paste',paste);
 vmDlg.addEventListener('close',()=>vmDlg.removeEventListener('paste',paste),{once:true});
 vx(main,'small',vt('The site admins will receive your report. Check the photo for personal details.|Отчёт получат администраторы сайта. Проверь, нет ли на фото личных данных.|网站管理员会收到反馈。请检查照片中是否有个人信息。|El informe llegará a los administradores del sitio. Revisa si la foto contiene datos personales.'));
 const result=vx(main,'p');result.role='status';result.setAttribute('aria-live','polite');
 function status(text,bad=false){result.textContent=text;result.classList.toggle('bad',bad);result.hidden=!text}
 function lock(on){busy=on;for(const el of [kind,note,at,file,attach,send])el.disabled=on}
 status('');
 const send=vb(main,vt('Send to admins|Отправить администраторам|提交给管理员|Enviar a los administradores'),async()=>{
   if(busy)return;
   const comment=note.value.trim();
   if(kind.value==='other'&&!comment){
     status(vt('Describe the issue|Опиши проблему|请描述问题|Describe el problema'),true);note.focus();return;
   }
   if(comment.length>1200){status(vmReportError('invalid'),true);return}
   // Retry the same request after a timeout. Changed content is a new submission.
   const body={markerId:String(p.id),kind:kind.value,comment,...(gps?{gps}:{}),...(photo?{photo}:{})};
   if(!previous||previous.kind!==body.kind||previous.comment!==comment||previous.photo!==photo||
      ['x','y','z'].some(k=>previous.gps?.[k]!==gps?.[k]))previous={clientId:vmBetaId(16),...body};
   const report=previous;
   lock(true);status(vt('Sending…|Отправляю…|正在发送…|Enviando…'));
   try{
     const response=await invoke('submit_marker_report',{report});
     if(response?.ok!==true||!Number.isSafeInteger(response.id)||response.id<=0)throw Error('fail');
     const message=vt('Sent to admins|Отправлено администраторам|已提交给管理员|Enviado a los administradores')+' · №'+response.id;
     if(!main.isConnected||!vmDlg.open)return showWpToast(message,'ok');
     main.replaceChildren();vx(main,'strong',message);
     vb(main,vt('Close|Закрыть|关闭|Cerrar'),()=>vmDlg.close(),'accent');
   }catch(e){
     lock(false);status(vmReportError(e),true);
     if(!main.isConnected||!vmDlg.open)showWpToast(result.textContent,'err');
   }
 },'accent');
}
async function vmSetup(main){
 if(window.vmLan)return;
 const top=vx(main,'div');
 if(!disk.onboarded){
   const row=vr(top);
   for(const [id,title] of [['en','English'],['ru','Русский'],['zh','简体中文'],['es','Español']])vb(row,title,()=>vmI.setLang(id),vmI.lang===id?'accent':'');
 }
 const levels=vb(top,'',()=>{disk.levelsOff=!disk.levelsOff;writeProgress();vmOpen('setup')});
 levels.textContent=(disk.levelsOff?'○ ':'✓ ')+vt('Height hints|Подсказки о высоте|高度提示 · ≈ 地形|Altura · ≈ terreno');
 const info=vx(main,'section');
 vmBetaGame(main);
 main.append(top);
 if(!disk.onboarded)vb(vr(main),vt('Open map|Открыть карту|打开地图|Abrir mapa'),()=>{disk.onboarded=true;writeProgress();vmDlg.close();document.getElementById('lm-splash')?.dispatchEvent(new PointerEvent('pointerdown'))},'accent');
 let detached=false,unlisten,request=0;
 const active=()=>!detached&&vmDlg.open&&info.isConnected;
 vmRestorePanel=()=>{detached=true;unlisten?.()};
 async function refresh(command='get_mod_status'){
   if(!active())return;
   const id=++request;
   try{
     const s=await invoke(command);
     if(active()&&id===request)show(s);
   }catch(e){if(active()&&id===request)vmError(e)}
 }
 const show=s=>{
   info.replaceChildren();
   const heading=vr(info);
   vx(heading,'strong',s.viseLoader?'VISE ✓':vt('VISE not found|VISE не найден|未找到 VISE|No se encontró VISE'));
   vx(heading,'span',s.runner||vt('Game not detected|Игра не обнаружена|未检测到游戏|Juego no detectado'));
   if(s.viseDir)vx(info,'small',s.viseDir);
   vx(info,'small',vt('The map automatically detects a running game with VISE. If it is missing, select the game .exe.|Карта автоматически находит запущенную игру с VISE. Если игра не найдена, укажи её .exe.|地图会自动检测正在运行且已安装 VISE 的游戏。若未检测到，请选择游戏的 .exe 文件。|El mapa detecta automáticamente el juego en ejecución con VISE. Si no aparece, elige el .exe del juego.'));
   const status=vr(info);
   for(const [name,ok] of [['GPS',s.gpsCurrent],[vt('Statistics|Статистика|统计|Estadísticas'),s.statsCurrent],
     [vt('Safe codes|Коды сейфов|保险箱密码|Códigos de cajas fuertes'),s.safesCurrent],
     [vt('Script reload|Автообновление скриптов|脚本重载|Recarga de scripts'),s.watchEnabled],
     [vt('Live data|Данные из игры|实时数据|Datos en directo'),s.live]])vx(status,'b',(ok?'✓ ':'○ ')+name,ok?'':'bad');
   const actions=vr(info);
   vb(actions,vt('Choose VISE folder|Указать папку VISE|选择 VISE 文件夹|Carpeta de VISE'),()=>refresh('pick_vise_folder'));
   vb(actions,vt('Choose game .exe|Указать .exe игры|选择游戏 .exe|Elegir .exe del juego'),()=>refresh('pick_game_exe'));
   vb(actions,vt('Check again|Проверить|重新检查|Comprobar'),()=>refresh());
   if(s.viseDir&&s.viseLoader&&(!s.modUpToDate||!s.watchEnabled)){
     const msg=vt('Update GPS, statistics and safe codes and enable Luau watch? Backup in ViceMeridian-backups.|Обновить GPS, статистику и подсказки для сейфов и включить автообновление скриптов? Копия в ViceMeridian-backups.|更新 GPS、统计和保险箱密码提示并启用 Luau 监视？备份位于 ViceMeridian-backups。|¿Actualizar el GPS, las estadísticas y los códigos de cajas fuertes y activar Luau watch? Copia en ViceMeridian-backups.');
     const install=vb(actions,vt('Install / repair|Установить или исправить|安装或修复|Instalar o reparar'),async()=>{
       if(!confirm(msg+'\n\n'+s.viseDir))return;
       install.disabled=true;
       const id=++request;
       try{
         const result=await invoke('install_mod',{expectedDir:s.viseDir});
         if(active()&&id===request)show(result);
       }catch(e){
         await refresh();
         if(active())vmError(e==='launcher_changed'?vt('VISE folder changed. Check the path and retry.|Папка VISE изменилась. Проверь путь и повтори установку.|VISE 文件夹已更改。请检查路径并重试。|La carpeta de VISE cambió. Revisa la ruta e inténtalo de nuevo.'):e);
       }finally{install.disabled=false}
     },'accent');
   }
 };
 try{unlisten=await listen('vm-launcher-changed',()=>refresh())}catch{/* Manual refresh remains available. */}
 if(detached){unlisten?.();return}
 await refresh();
}
