import {mergeProfile,projection,updateWeb,linkedIndex,pinId,markerNotes} from './cloud.js';
const vmCloud={
 busy:false,online:true,timer:null,message:'',error:'',
 api:(mode,body=null)=>invoke('cloud_request',{mode,body})
};
const cloudWords={
 login:'Sign in|Войти|登录|Iniciar sesión',
 register:'Create account|Создать аккаунт|注册|Crear cuenta',
 username:'Username|Логин|用户名|Usuario',
 password:'Password|Пароль|密码|Contraseña',
 change:'Change password|Сменить пароль|更改密码|Cambiar contraseña',
 savePassword:'Save password|Сохранить пароль|保存密码|Guardar contraseña',
 current:'Current password|Текущий пароль|当前密码|Contraseña actual',
 next:'New password|Новый пароль|新密码|Nueva contraseña',
 confirm:'Repeat password|Повтори пароль|确认密码|Repite la contraseña',
 logout:'Sign out|Выйти|退出|Cerrar sesión',
 account:'This playthrough is linked to another account.|Прохождение связано с другим аккаунтом.|此存档已关联其他账号。|Esta partida está vinculada a otra cuenta.',
 linkedElsewhere:'Already linked to another local playthrough.|Этот профиль сайта уже связан с другим прохождением на ПК.|已关联其他本地档案。|Vinculado a otra partida local.',
 collision:'Conflicting edits. Pick which version of the conflicting fields to keep.|Один и тот же текст, маршрут или счётчик изменён на обоих устройствах. Выбери, чьи правки оставить.|有冲突。请选择要保留的更改。|Ediciones en conflicto. Elige qué versión conservar.',
 credentials:'Invalid username or password.|Неверный логин или пароль.|账号或密码错误。|Usuario o contraseña incorrectos.',
 mismatch:'Passwords differ.|Пароли не совпадают.|密码不一致。|Las contraseñas no coinciden.',
 conflict:'Profile changed. Refresh and retry.|Профиль изменился. Обнови и повтори.|档案已更改，请刷新。|Perfil cambiado. Actualiza.',
 invalid:'Check username, password and profile limits.|Проверь логин, пароль и ограничения профиля.|请检查账号、密码和档案限制。|Revisa los datos y los límites del perfil.',
 size:'Profile too large. Check pins, notes and route.|Превышен размер профиля. Проверь метки, заметки и маршрут.|档案过大。|Perfil demasiado grande.',
 taken:'Username taken.|Логин занят.|用户名已被占用。|Nombre de usuario no disponible.',
 blocked:'Account blocked.|Аккаунт заблокирован.|账号已封禁。|Cuenta bloqueada.',
 network:'ViceNav unavailable. Local progress is kept.|Нет связи с ViceNav. Прогресс сохранён на ПК.|无法连接，进度保留在本地。|Sin conexión. El progreso se guarda en el PC.',
 vault:'Windows could not save the session.|Windows не удалось сохранить сеанс.|Windows 无法保存会话。|Windows no pudo guardar la sesión.',
 rate_limit:'Too many attempts. Try later.|Слишком много попыток. Попробуй позже.|尝试次数过多，请稍后重试。|Demasiados intentos. Espera.',
 unauthorized:'Sign in again.|Войди заново.|请重新登录。|Vuelve a iniciar sesión.',
 unlinked:'Cloud profile not found. Relink it.|Облачный профиль не найден. Повтори привязку.|云端档案不存在。|Perfil no encontrado. Vuelve a vincularlo.',
 loading:'Connecting…|Подключение…|正在连接…|Conectando…',
 sync:'Sync now|Синхронизировать|立即同步|Sincronizar',
 linked:'Synced|Синхронизировано|同步成功|Sincronizado',
 disconnect:'Unlink this playthrough|Отвязать прохождение|解除关联|Desvincular partida',
 create:'Create a separate cloud profile|Создать отдельный профиль на сайте|创建新云端档案|Crear otro perfil en la nube',
 link:'Link and merge|Связать и объединить|关联并合并|Vincular y combinar',
 retry:'Refresh|Обновить|刷新|Actualizar'
};
const cw=k=>vt(cloudWords[k]||cloudWords.network);
const cloudSame=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function vmImportPin(pins,m){
 if(!m||![m.x,m.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=32768))return false;
 const name=typeof m.name==='string'&&m.name?m.name:'Marcador';
 const cloudId=pinId(m.cloudId)?m.cloudId:null;
 const height=Number.isFinite(m.z)&&Math.abs(m.z)<2048;
 // An existing cloud binding always wins. Never transplant an old height
 // onto a pin moved by another device or overwrite a local edit.
 const same=cloudId&&pins.find(q=>q.cloudId===cloudId);
 const prior=same||pins.find(q=>Math.hypot(q.x-m.x,q.y-m.y)<3&&q.name===name&&
   !(cloudId&&pinId(q.cloudId)&&q.cloudId!==cloudId));
 if(prior){
   if(prior.x===m.x&&prior.y===m.y){
     if(height&&!Number.isFinite(prior.z))prior.z=m.z;
     if(cloudId&&!pinId(prior.cloudId))prior.cloudId=cloudId;
   }
   return false;
 }
 const pin={name,x:m.x,y:m.y};
 if(height)pin.z=m.z;
 if(cloudId)pin.cloudId=cloudId;
 pins.push(pin);
 return true;
}
function vmSnapshot(){
 // Trip planner treats any local "id" as a catalog point.
 const pins=customMarkers.map(m=>{
   if(!pinId(m.cloudId))m.cloudId='pin-'+crypto.randomUUID();
   return {id:m.cloudId,name:m.name,x:m.x,y:m.y};
 });
 return projection({found:[...foundSet],favorites:[...vmFav],route:[...tripPins],pins,
    notes:userNotes,goals:disk.goals||{}},vmPoints,canonical);
}
function vmApplyCloud(next,before){
 const assign=(set,items)=>{set.clear();for(const id of items)set.add(id)};
 if(!cloudSame(next.found,before.found)){
   for(const id of before.found)foundSet.delete(id);
   for(const id of next.found)foundSet.add(id);
   saveFound(false,false);
 }
 if(!cloudSame(next.favorites,before.favorites)){
   assign(vmFav,next.favorites);disk.favorites=[...vmFav];
 }
 if(!cloudSame(next.notes,before.notes)){
   for(const id of Object.keys(before.notes))delete userNotes[id];
   Object.assign(userNotes,next.notes);saveNotes();
 }
 if(!cloudSame(next.route,before.route)){
   assign(tripPins,next.route);disk.tripList=[...tripPins];tripUi?.listChanged();
 }
 if(!cloudSame(next.pins,before.pins)){
   const local=new Map(customMarkers.map(m=>[m.cloudId,m]));
   customMarkers=next.pins.map(({id,x,y,name})=>{
     const old=local.get(id);
     return {cloudId:id,x,y,name,z:old?.x===x&&old?.y===y?old.z:undefined};
   });saveMarkers();rebuildMarkerDOM();
 }
 if(!cloudSame(next.goals,before.goals))disk.goals=next.goals;
 if(!cloudSame(next,before)){
   if(selectedPoi)hideInfoCard();
   vmRefresh();
 }
}
function vmCloudStatus(error=''){
 vmCloud.error=error;
 vmCloud.message=error?cw(error):cw('linked')+' · '+new Date().toLocaleTimeString();
 const status=document.getElementById('vm-cloud-status');
 if(status){status.textContent=vmCloud.message;status.classList.toggle('bad',!!error)}
}
function vmQueueCloud(){
 if(!disk.cloudLink||!vmCloud.online||vmCloud.busy||vmSwitching||vmHold||vmPause)return;
 clearTimeout(vmCloud.timer);
 vmCloud.timer=setTimeout(()=>{if(!vmHold&&!vmPause&&!vmDlg.open&&!document.querySelector('#ic-note-input:focus'))vmExchange()},4000);
}
async function vmExchange(first=null,choice=null){
 const link=disk.cloudLink;
 if(vmCloud.busy||vmSwitching||!readyToSave||(!first&&!link))return;
 vmCloud.busy=true;
 clearTimeout(vmCloud.timer);
 try{
   const session=await vmCloud.api('state');
   if(vmSwitching||disk.cloudLink!==link)return;
   const {user,revision}=session;
   if(!user||!Number.isSafeInteger(user.id))throw Error('unauthorized');
   if(first&&(first.revision!==revision||first.userId!==user.id))throw Error('conflict');
   const state=session.state||{lang:languageIndex[vmI.lang],active:0,profiles:[]};
   const list=state.profiles;
   let i;
   if(first){
     if(link)throw Error('conflict');
     i=first.index;
     if(i===-1){
       if(list.length>=8)throw Error('size');
       i=list.length;
       list.push({name:disk.runName||vt('Default|Основной|默认|Principal'),found:[],favorites:[],route:[],notes:{},goals:{},pins:[],
         enabled:[...enabledCats].slice(0,150),history:[],filters:{},views:[]});
     }
     if(!list[i])throw Error('conflict');
   }else i=linkedIndex(state,link,user);
   const profile=list[i],remote=projection(profile,vmPoints,canonical);
   const local=vmSnapshot();
   const base=link?.base?projection(link.base,vmPoints,canonical):null;
   const next=mergeProfile(base,local,remote,choice);
   const updated=updateWeb(profile,next,vmPoints,canonical);
   updated.syncId=profile.syncId||crypto.randomUUID();
   if(Object.values(disk.otherRuns||{}).some(run=>run.data?.cloudLink?.syncId===updated.syncId&&run.data.cloudLink.owner===user.id))throw Error('linkedElsewhere');
   list[i]=updated;
   if(first||!cloudSame(local,next)){
     await flushProgress();await invoke('checkpoint');
   }
   if(vmSwitching||disk.cloudLink!==link)return;
   // Compare the projected fields, not MySQL's key order. Never overwrite a concurrent revision.
   if(first||!cloudSame(next,remote))await vmCloud.api('state',{revision,state,userId:user.id});
   if(vmSwitching||disk.cloudLink!==link)return;
   const now=vmSnapshot();
   // Edits made while awaiting MySQL remain pending for the next exchange.
   const merged=mergeProfile(local,now,next);
   vmApplyCloud(merged,now);
   const record={syncId:updated.syncId,owner:user.id,username:user.username,name:updated.name,base:next};
   if(!cloudSame(link,record)||!cloudSame(merged,now)){
     disk.cloudLink=record;await flushProgress();
   }
   vmCloud.online=true;vmCloudStatus();
   if(!cloudSame(merged,next))vmCloud.timer=setTimeout(()=>vmExchange(),4000);
 }catch(e){
   const code=e?.message||String(e);
   if(['account','unauthorized','collision','unlinked','blocked','linkedElsewhere'].includes(code))vmCloud.online=false;
   vmCloudStatus(code);
   if(first||choice)throw e;
 }finally{vmCloud.busy=false}
}
function vmStartAccount(){
 if(disk.cloudLink)setTimeout(()=>vmExchange(),1400);
 setInterval(()=>{
   if(disk.cloudLink&&vmCloud.online&&!vmSwitching&&!vmPause&&!vmHold&&!vmDlg.open&&!document.querySelector('#ic-note-input:focus'))vmExchange();
 },45000);
}
function vmAccountField(host,key,type='password'){
 const label=vx(host,'label',cw(key),'grow'),field=vx(label,'input');
 field.type=type;field.name=key;field.maxLength=type==='text'?32:72;
 field.autocomplete=type==='text'?'username':key==='current'||key==='password'?'current-password':'new-password';
 field.required=true;return field;
}
async function vmAccount(main){
 const head=vx(main,'section','','vm-cloud');
 const top=vr(head);vx(top,'strong','ViceNav','grow');
 const status=vx(head,'small',cw('loading'));status.id='vm-cloud-status';status.setAttribute('role','status');
 const panel=vx(main,'div','','vm-cloud-body');
 let pending=false;
 async function run(action){
   if(pending||vmCloud.busy)return;
   pending=true;panel.inert=true;status.classList.remove('bad');status.textContent=cw('loading');
   try{await action();if(main.isConnected&&vmDlg.open)vmOpen('account')}
   catch(e){
     const code=e?.message||String(e);status.textContent=cw(code);status.classList.add('bad');
     if(code==='collision')conflict();
   }finally{pending=false;panel.inert=false}
 }
 let retry;
 function conflict(){
   if(!retry||head.querySelector('.resolve'))return;
   const r=vr(head);r.classList.add('resolve');
   for(const [side,title] of [['local','Keep PC edits|Оставить правки ПК|保留电脑更改|Conservar PC'],['remote','Keep web edits|Оставить правки сайта|保留网页更改|Conservar web']]){
     vb(r,vt(title),()=>run(()=>retry(side)));
   }
 }
 const submit=(form,key,action)=>{
   const button=vb(form,cw(key),()=>{},'accent');button.type='submit';button.onclick=null;
   form.onsubmit=e=>{e.preventDefault();run(action)};
 };
 const unlink=()=>vb(panel,cw('disconnect'),()=>run(async()=>{
   if(!confirm(cw('disconnect')+'?'))return;
   await invoke('checkpoint');disk.cloudLink=null;vmCloud.online=false;vmCloud.message='';await flushProgress();
 }));
 function auth(create,username=''){
   status.classList.remove('bad');
   status.textContent=vt('Progress stays on this PC until you link a profile.|До привязки профиля прогресс хранится на ПК.|关联档案前，进度仅保存在本机。|El progreso se guarda en el PC hasta que vincules un perfil.');
   panel.replaceChildren();
   const form=vx(panel,'form','','vm-cloud-form');
   const fields=vr(form),name=vmAccountField(fields,'username','text'),pass=vmAccountField(fields,'password');
   name.value=username;
   name.pattern='[A-Za-z0-9_.\\-]{3,32}';pass.minLength=8;
   const again=create?vmAccountField(form,'confirm'):null;
   if(create)pass.autocomplete='new-password';
   if(create)vx(form,'small',vt('Username 3–32 · A–Z, 0–9, . _ - · Password 8–72 bytes|Логин 3–32 · латиница, цифры, . _ - · Пароль 8–72 байта|账号 3–32 · 英文、数字、. _ - · 密码 8–72 字节|Usuario 3–32 · A–Z, 0–9, . _ - · Contraseña 8–72 bytes'));
   submit(form,create?'register':'login',async()=>{
     if(again&&pass.value!==again.value)throw Error('mismatch');
     await vmCloud.api(create?'register':'login',{username:name.value.trim(),password:pass.value});
     pass.value='';if(again)again.value='';
     vmCloud.online=true;vmCloud.message='';
   });
   vb(form,cw(create?'login':'register'),()=>auth(!create,name.value));
   if(disk.cloudLink)unlink();
 }
 const refresh=()=>vb(top,cw('retry'),()=>vmOpen('account'));
 let session;
 try{session=await vmCloud.api('state');if(!session.user)throw Error('unauthorized')}
 catch(e){
   if(!main.isConnected)return;
   const code=e?.message||String(e);
   if(code==='unauthorized')return auth(false);
   status.textContent=cw(code);refresh();
   vb(panel,vt('Sign out on this PC|Выйти на этом ПК|在本机退出|Cerrar sesión en este PC'),()=>run(()=>vmCloud.api('forget')));
   return;
 }
 if(!main.isConnected)return;
 const {user,state,revision}=session;
 vx(top,'b',user.username);
 refresh();
 status.textContent=vmCloud.message||vt('Signed in|Вход выполнен|已登录|Sesión iniciada');
 const link=disk.cloudLink,box=vx(panel,'section');
 vx(box,'strong','PC  ·  '+(disk.runName||vt('Default|Основной|默认|Principal'))+'  ·  '+foundSet.size);
 vx(box,'small',vt('Automatic two-way sync of finds, favorites, pins, notes, route and goals. No saves, GPS or photos are uploaded.|В обе стороны синхронизируются находки, избранное, свои метки, заметки, маршрут и цели. Сейвы, GPS и фото не отправляются.|双向同步进度、收藏、标记、笔记、路线及目标。不上传存档、位置和照片。|Sincronización de hallazgos, favoritos, marcas, notas, ruta y objetivos. No se envían partidas, GPS ni fotos.'));
 if(link){
   vx(box,'b','↔  '+link.username+'  /  '+link.name);
   if(link.owner===user.id){
     retry=side=>vmExchange(null,side);
     vb(box,cw('sync'),()=>run(async()=>{await vmExchange();if(vmCloud.error)throw Error(vmCloud.error)}),'accent');
     if(vmCloud.error==='collision')conflict();
   }else vx(box,'p',cw('account'),'bad');
   unlink();
 }else{
   const options=(state?.profiles||[]).map((p,i)=>[i,p.name+' · '+p.found.length]);
   if(options.length<8)options.unshift([-1,cw('create')]);
   const select=vmSelect(box,'ViceNav',options,options[0][0]);
   vb(box,cw('link'),()=>run(async()=>{
     const first={index:Number(select.value),revision,userId:user.id};
     if(!confirm(cw('link')+' · '+select.selectedOptions[0].textContent+'?'))return;
     retry=side=>vmExchange(first,side);
     await vmExchange(first);
   }),'accent');
 }
 const more=vx(panel,'details');vx(more,'summary',cw('change'));
 const form=vx(more,'form','','vm-cloud-form'),current=vmAccountField(form,'current'),next=vmAccountField(form,'next'),again=vmAccountField(form,'confirm');
 next.minLength=8;
 submit(form,'savePassword',async()=>{
   if(next.value!==again.value)throw Error('mismatch');
   await vmCloud.api('password',{currentPassword:current.value,newPassword:next.value,userId:user.id});
 });
 vb(panel,cw('logout'),()=>run(async()=>{await vmCloud.api('logout',{userId:user.id});vmCloud.online=false;vmCloud.message=''}));
}
