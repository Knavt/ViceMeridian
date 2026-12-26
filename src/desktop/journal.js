let vmPrevious=null,vmHold=false,vmPermit=false,vmPause=false;
function vmLog(auto){
 if(!vmPrevious)return;
 const changes=[];
 for(const id of foundSet)if(!vmPrevious.has(id))changes.push({id,on:true});
 for(const id of vmPrevious)if(!foundSet.has(id))changes.push({id,on:false});
 vmPrevious=new Set(foundSet);
 if(changes.length)disk.activity=[...changes.map(c=>({...c,auto,at:Date.now()})),...(disk.activity||[])].slice(0,300);
}
function vmStats(main){
 const owned=new Set((disk.trackedV2?.auto||[]).map(([id])=>canonical(id)));
 const totals=new Map(),areas=new Map(),summary={total:0,found:0,auto:0};
 function count(g,p){g.total++;if(foundSet.has(p.id)){g.found++;if(owned.has(p.id))g.auto++}}
 for(const p of poiItems)if(isTracked(p)){
   count(summary,p);
   for(const [map,id] of [[totals,p.trackable||catById.get(p.c)?.trackable?p.c:p.extraCat],[areas,vmArea(p)]]){
     if(!map.has(id))map.set(id,{total:0,found:0,auto:0});count(map.get(id),p);
   }
 }
 const grid=vx(main,'div','','grid');
 for(const [title,n] of [['Map items|Предметы карты|地图物品|Objetos',summary.found+' / '+summary.total],['Automatic · manual|Авто · вручную|自动 · 手动|Automático · manual',summary.auto+' · '+(summary.found-summary.auto)],['Remaining|Осталось|剩余|Pendientes',summary.total-summary.found]]){
   const el=vx(grid,'section');vx(el,'small',vt(title));vx(el,'b',n,'metric');
 }
 const row=vr(main),list=vx(main,'div');
 const render=(map,key)=>{
   list.replaceChildren();
   for(const [id,g] of [...map].sort((a,b)=>b[1].found-a[1].found||b[1].total-a[1].total)){
     const el=vx(list,'div','','log'),r=vr(el);
     const label=map===areas?vmAreaLabel(id):vmI.catName(catById.get(id));
     const b=vb(r,label,()=>{
       vmCriteria=map===areas?{county:id}:{};
       if(map===totals){enabledCats.clear();enabledCats.add(id);activeSubFilters.delete(id)}
       else for(const [cat] of totals)enabledCats.add(cat);
       buildFilterDrawer();dropHiddenSelection();vmRefresh();vmDlg.close();
     },'grow');
     b.style.textAlign='left';
     vx(r,'strong',g.found+' / '+g.total);vx(r,'small',vt('Auto|Авто|自动|Auto')+' '+g.auto+' · '+vt('Manual|Вручную|手动|Manual')+' '+(g.found-g.auto)+' · '+vt('Left|Осталось|剩余|Faltan')+' '+(g.total-g.found));
     const bar=vx(el,'progress');bar.max=g.total;bar.value=g.found;
   }
   for(const b of row.children)b.classList.toggle('accent',key===b);
 };
 const first=vb(row,vt('Categories|Категории|类别|Categorías'),()=>render(totals,first));
 const second=vb(row,vt('Counties|Округа|县|Condados'),()=>render(areas,second));render(totals,first);
}
function vmHistory(main){
 const seen=new Set();
 vx(main,'p',vt('Latest changes. Undo sets a manual override.|Последние изменения. Отмена закрепляет выбор вручную.|最近更改。撤销后使用手动状态。|Cambios recientes. Deshacer fija el estado manual.'));
 for(const h of disk.activity||[]){
   const p=vmPoints.get(canonical(h.id));if(!p)continue;
   const box=vx(main,'div','','log'),row=vr(box);
   vb(row,(h.on?'✓  ':'−  ')+placeTitle(p),()=>{vmDlg.close();tripUi.visit(p)},'grow');
   if(!seen.has(p.id)&&foundSet.has(p.id)===h.on)vb(row,vt('Undo|Отменить|撤销|Deshacer'),()=>{
     if(foundSet.has(p.id)!==h.on)return vmOpen('history');
     if(h.on)foundSet.delete(p.id);else foundSet.add(p.id);
     saveFound();updateProgressUI();markRenderDirty();if(selectedPoi===p)openPoiCard(p);vmOpen('history');
   });
   seen.add(p.id);
   vx(box,'small',new Date(h.at).toLocaleString(vmI.lang)+'   ·   '+(h.auto?vt('Automatic|Авто|自动|Automático'):vt('Manual|Вручную|手动|Manual')));
 }
 if(!seen.size)vx(main,'strong',vt('No changes yet|Пока нет изменений|暂无变化|Sin cambios aún'));
}
// Independent manual objectives. A pickup is not proof of a set, a win or a gold medal.
const vmTargets=[
 [1,'Story ending|Финал сюжета|完成剧情|Final de la historia'],
 [100,'Optional tasks|Дополнительные задания|可选任务|Tareas opcionales'],
 [39,'Gang operations|Операции банд|帮派行动|Operaciones de bandas'],
 [22,'Banks completed|Банки полностью|银行全部完成|Bancos completados'],
 [7,'Payday lenders completed|Микрозаймы полностью|贷款店全部完成|Prestamistas completados'],
 [34,'Smash and grab jobs|Налёты на витрины|砸抢任务|Alunizajes'],
 [50,'Stickups|Ограбления|抢劫|Atracos'],
 [100000,'Narcotics sold ($)|Сбыт наркотиков ($)|出售毒品 ($)|Drogas vendidas ($)'],
 [100000,'Jewelry sold ($)|Сбыт украшений ($)|出售珠宝 ($)|Joyas vendidas ($)'],
 [250000,'Marked cash ($)|Меченые купюры ($)|标记钞票 ($)|Billetes marcados ($)'],
 [8,'Vaults|Хранилища|金库|Cámaras acorazadas'],
 [200000,'Vehicles sold ($)|Сбыт машин ($)|出售车辆 ($)|Vehículos vendidos ($)'],
 [5,'Kenton sets|Наборы Kenton|Kenton 套装|Colecciones Kenton'],
 [15,'Card collections|Комплекты карточек|卡片套组|Colecciones de cartas'],
 [100,'WAiNK scans|Сканирования WAiNK|WAiNK 扫描|Escaneos WAiNK'],
 [33,'Underwater finds|Подводные находки|水下发现|Hallazgos submarinos'],
 [30,'Magazines, books and comics|Журналы, книги и комиксы|杂志、书籍和漫画|Revistas, libros y cómics'],
 [15,'Meditations|Медитации|冥想|Meditaciones'],
 [100,'Cocaine flamingos|Кокаиновые фламинго|可卡因火烈鸟|Flamencos de cocaína'],
 [2,'Unique playlists|Уникальные плейлисты|独特歌单|Listas únicas'],
 [70,'Styles unlocked|Открытые стили|已解锁风格|Estilos descubiertos'],
 [30,'Different races won|Победы в разных гонках|不同赛事获胜|Carreras distintas ganadas'],
 [10,'Race golds|Золото в гоночных испытаниях|竞速金牌|Oros de carreras'],
 [42,'Shooting golds|Золото в тире|射击金牌|Oros de tiro'],
 [4,'Video games played|Видеоигры|玩过的电子游戏|Videojuegos jugados'],
 [5,'Pool rivals beaten|Побеждено в бильярде|击败台球对手|Rivales de billar'],
 [2,'Mini golf courses|Поля мини-гольфа|迷你高尔夫球场|Campos de minigolf'],
 [90,'Hoops|Баскетбольные кольца|篮筐|Canastas'],
 [42,'Drone trials|Испытания дронов|无人机计时赛|Pruebas de drones'],
 [300,'Stunts|Трюки|特技|Acrobacias'],
 [70,'Challenges|Испытания|挑战|Desafíos'],
 [15,'Bret target decks|Наборы мишеней Брета|布雷特靶组|Dianas de Bret'],
 [200,'Base vehicle scans|Сканирования базовых моделей|基础车型扫描|Modelos escaneados'],
 [50,'Standard weapons|Обычное оружие|普通武器|Armas estándar'],
 [100,'Animals studied|Изученные животные|研究动物|Animales estudiados']
];
let vmUpdateCounters=()=>{};
function vmGoals(main){
 const counters=[];
 const goals=disk.goals??={},score=vx(main,'strong','','metric');
 const refresh=()=>score.textContent=vmTargets.filter(([goal],i)=>goals[i]>=goal).length+' / '+vmTargets.length+' · '+vt('objectives|целей|目标|objetivos');
 refresh();
 vx(main,'p',vt('Confirmed game counters can increase these goals. You can also edit them. Map finds are counted separately.|Игра может повысить подтверждённые счётчики. Остальные можно заполнить вручную. Метки карты считаются отдельно.|已验证的游戏计数器可提高目标值，也可手动填写。地图进度单独统计。|Los contadores confirmados aumentan los objetivos. Puedes editar el resto. Las marcas se cuentan aparte.'));
 const option=vr(main),auto=vx(option,'input');auto.type='checkbox';auto.id='vm-live-goals';auto.checked=disk.liveGoals!==false;
 const label=vx(option,'label',vt('Read goals from GTA via VISE|Читать цели из GTA через VISE|通过 VISE 读取 GTA 目标|Leer objetivos de GTA con VISE'));label.htmlFor=auto.id;
 auto.onchange=()=>{disk.liveGoals=auto.checked;writeProgress()};
 vmTargets.forEach(([goal,title],i)=>{
   const row=vr(main);row.classList.add('log');vx(row,'span',vt(title));
   const field=vx(row,'input');field.type='number';field.min=0;field.max=goal;field.value=goals[i]||0;field.ariaLabel=vt(title);
   vx(row,'small','/ '+goal);const done=vb(row,'✓',()=>{field.value=goal;field.onchange()});done.classList.toggle('accent',+field.value===goal);
   field.onchange=()=>{goals[i]=Math.min(goal,Math.max(0,Math.floor(+field.value||0)));field.value=goals[i];done.classList.toggle('accent',goals[i]===goal);refresh();writeProgress()};
   counters.push(()=>{if(field!==document.activeElement)field.value=goals[i]||0;done.classList.toggle('accent',goals[i]===goal)});
 });
 vmUpdateCounters=()=>{if(main.isConnected){refresh();counters.forEach(update=>update())}};
}
const vmBlank=()=>({found:[],markers:[],notes:{},trackedV2:{},tripList:[],activity:[],favorites:[],goals:{},queries:[],focusV1:{},views:[],cloudLink:null,saveLink:null,liveGoals:true});
function vmProfileChange(root,id,name){
 const profiles=root.otherRuns??={},active=root.activeRun||'default';
 const old=Object.fromEntries(Object.entries(vmBlank()).map(([k,v])=>[k,root[k]??v]));
 if(active===id)throw Error('Already selected');
 profiles[active]={name:root.runName||vt('Default|Основной|默认|Principal'),data:old};
 const next=profiles[id]||{name,data:vmBlank()};delete profiles[id];
 return {...root,...vmBlank(),...next.data,activeRun:id,runName:next.name};
}
async function vmCheckpoint(){
 try{await flushProgress();await invoke('checkpoint');return true}catch(e){vmError(e);return false}
}
async function vmSwitch(id,name,backup){
 if(vmSwitching)return;
 if(backup)await flushProgress();else if(!await vmCheckpoint())return;
 if(vmSwitching)return;
 vmSwitching=true;tripUi.invalidateGPS();clearTimeout(progressTimer);
 try{
   if(backup)await invoke('restore_checkpoint',{name:backup});
   else{
     const root=JSON.parse(await invoke('load_progress'));
     await invoke('save_progress',{json:JSON.stringify(vmProfileChange(root,id,name))});
   }
   location.reload();
 }catch(e){vmSwitching=false;throw e}
}
function vmCreate(host){
 const r=vr(host),field=vx(r,'input','','grow');field.placeholder=vt('Playthrough name|Название прохождения|档案名称|Nombre de partida');field.maxLength=42;
 vb(r,vt('New profile|Новый профиль|新建档案|Crear perfil'),()=>{
   const title=field.value.trim();if(!title)return field.focus();
   return vmSwitch(crypto.randomUUID(),title);
 },'accent');
}
async function vmProfiles(main){
 const tools=vr(main);
 vb(tools,vt(vmTabs.account),()=>vmOpen('account'),'accent');
 vb(tools,vt(vmTabs.imports),()=>vmOpen('imports'));
 vx(main,'p',vt('Select the matching save manually. Progress, pins, notes and lists are separate. Photos, entrances and position edits are shared.|Выбирай профиль под сейв вручную. Прогресс, метки, заметки и списки раздельные. Фото, входы и правки координат общие.|手动匹配存档。进度、标记、笔记和列表独立。共享照片、入口和坐标修正。|Elige el perfil de la partida. Progreso, pines, notas y listas separados. Fotos, entradas y ajustes compartidos.'));
 const row=vr(main),name=vx(row,'input','','grow');name.value=disk.runName||vt('Default|Основной|默认|Principal');name.maxLength=42;
 vb(row,vt('Rename|Переименовать|重命名|Renombrar'),()=>{disk.runName=name.value.trim();writeProgress();vmOpen('profiles')});
 vmCreate(main);
 for(const [id,run] of Object.entries(disk.otherRuns||{}))vb(main,'→ '+run.name,()=>vmSwitch(id));
 const pause=vb(main,'',()=>{vmPause=!vmPause;vmHold=false;vmOpen('profiles')});
 pause.textContent=vmPause||vmHold?vt('Resume sync|Возобновить синхронизацию|恢复同步|Reanudar sincronización'):vt('Pause sync|Приостановить синхронизацию|暂停同步|Pausar sincronización');
 const group=vx(main,'section');vx(group,'strong',vt('Backups · all profiles|Копии всех профилей|所有档案备份|Copias de todos los perfiles'));
 vb(group,vt('Create backup|Создать копию|立即备份|Crear copia'),async()=>{if(await vmCheckpoint())vmOpen('profiles')});
 for(const file of await invoke('checkpoints')){
   const r=vr(group);vx(r,'span',new Date(Number(file.split('-')[0])).toLocaleString(vmI.lang));
   const restore=vt('Restore all profiles|Восстановить все профили|恢复所有档案|Restaurar todos los perfiles');
   vb(r,restore,()=>{if(confirm(restore+'?'))return vmSwitch(null,null,file)});
 }
}
function vmLoss(s,saved){
 if(!s.playing)return 0;
 const checked=new Set(Array.isArray(s.done)?s.checked:[]),done=new Set(s.done||[]);
 return saved.filter(([id,keys])=>lostEvidence(keys,s,checked,done,tables.weapons[canonical(id)])).length;
}
function vmGuard(s,status){
 if(vmSwitching)return true;
 // One-way observations have no negative snapshot. Exclude them from both
 // sides of the rollback ratio so they cannot mask a real save change.
 const auto=(disk.trackedV2?.auto||[]).filter(([,keys])=>keys.some(k=>k[0]==='r'||k[0]==='v')),count=vmLoss(s,auto);
 if(vmPermit&&(!s.playing||s.ramValid&&s.ramStable&&count===0))vmPermit=false;
 if(vmPermit&&s.playing&&count>0){vmPermit=false;s.baseline=true;s.events=[];return false}
 if(!vmPause&&!vmHold&&(count<5||count<auto.length*.25))return false;
 tripUi?.invalidateGPS();status.textContent=vt('Sync paused|Синхронизация на паузе|同步已暂停|Sincronización pausada');
 if(vmHold||vmPause)return true;
 vmHold=true;vmPause=true;
 const main=vmOpen('loss',vt('Different save?|Другой сейв?|切换存档？|¿Otra partida?'));
 vx(main,'p',count+' · '+vt('tracked items could be lost. Sync paused until you choose a profile or confirm rollback.|отметок могут исчезнуть. Синхронизация на паузе. Выбери профиль или подтверди откат.|个追踪项目可能丢失。同步已暂停，请选择档案或确认回退。|marcas podrían perderse. Sincronización pausada. Elige un perfil o confirma el retroceso.'));
 vb(main,vt(vmTabs.profiles),()=>vmOpen('profiles'),'accent');
 vb(main,vt('Accept rollback after backup|Создать копию и принять откат|备份后接受回退|Aceptar retroceso tras copia'),async()=>{
   if(await vmCheckpoint()){vmPermit=true;vmHold=vmPause=false;vmDlg.close()}
 });
 return true;
}
