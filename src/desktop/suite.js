// Shared UI primitives. User-provided strings always go through textContent.
const vmI=window.LEONIDA_I18N, vt=s=>s.split('|')[languageIndex[vmI.lang]]??s;
const vmTabs={filters:'Filters|Фильтры|筛选|Filtros',stats:'Progress|Прогресс|进度|Progreso',history:'History|История|历史|Historial',goals:'100%',profiles:'Profiles|Профили|档案|Perfiles',setup:'Game|Игра|游戏|Juego'};
const vmNames={all:'All|Все|所有|Todos',fav:'Favorites|Избранное|收藏|Favoritos',cancel:'Cancel|Отмена|取消|Cancelar',remove:'Remove|Удалить|删除|Eliminar',apply:'Apply|Применить|应用|Aplicar',back:'Back|Назад|返回|Volver',save:'Save|Сохранить|保存|Guardar',other:'Unassigned|Без привязки|未分配|Sin asignar'};
function vx(host,tag,text='',cls=''){
 const e=document.createElement(tag);if(cls)e.className=cls;if(text!=='')e.textContent=text;host?.append(e);return e;
}
function vb(host,text,action,cls=''){
 const b=vx(host,'button',text,cls);b.type='button';
 b.onclick=async e=>{try{await action(e)}catch(err){vmError(err)}};return b;
}
function vmError(e){if(vmDlg.open){const row=vx(vmDlg.querySelector('main'),'p',String(e),'bad');row.scrollIntoView()}else showWpToast(String(e))}
function vr(host){return vx(host,'div','','row')}
function vmSelect(host,label,options,initial=''){
 const box=vx(host,'label',label),select=vx(box,'select');
 for(const [key,value] of options){const o=vx(select,'option',value);o.value=key}
 select.value=String(initial);return select;
}
const vmDlg=vx(document.body,'dialog','','vmx'),vmHeights=vx(document.body,'div');
vmHeights.id='vmx-levels';
let vmPage='',vmPoints=new Map(),vmSwitching=false,vmReady=false;
vmTabs.account='Account|Аккаунт|账号|Cuenta';
vmTabs.imports='Saves|Сейвы|存档|Partidas';
Object.assign(vmTabs,{album:'Album|Альбом|图鉴|Álbum',story:'Missions|Задания|任务|Misiones',tools:'Alerts|Оповещения|提醒|Avisos'});
const vmSettingsTabs=['general','setup','profiles','account','imports','host'];
const vmProgressTabs=['stats','goals','story','album','history','tools'];
let vmRestorePanel=null;
function vmDetachPanel(){
 if(vmRestorePanel){vmRestorePanel();vmRestorePanel=null}
}
vmDlg.addEventListener('close',()=>{
 if(vmDlg.open)return;
 vmDetachPanel();
 if(selectedPoi)showMissionHint(selectedPoi);
});
function vmOpen(page,title){
 vmDetachPanel();
 vmPage=page;vmDlg.replaceChildren();
 const prefs=!title&&vmSettingsTabs.includes(page);
 const tabs=title?[]:(prefs?vmSettingsTabs:vmProgressTabs.includes(page)?vmProgressTabs:[]).filter(id=>vmTabs[id]);
 const header=vx(vmDlg,'header'),left=vx(header,'div');
 vx(left,'h2',title||vt(prefs?'Settings|Настройки|设置|Ajustes':tabs.length?'Journal|Журнал|日志|Diario':vmTabs[page]));
 const close=vb(header,'×',()=>vmDlg.close());close.ariaLabel=vt('Close|Закрыть|关闭|Cerrar');
 if(tabs.length){
   const nav=vx(vmDlg,'nav');
   for(const id of tabs){
     const b=vb(nav,vt(vmTabs[id]),()=>{if(page!==id)vmOpen(id)},page===id?'accent':'');
     b.dataset.page=id;
     if(page===id)b.setAttribute('aria-current','page');
   }
 }
 const main=vx(vmDlg,'main');
 if(!vmDlg.open)vmDlg.showModal();
 if(!title)Promise.resolve(({filters:vmFilters,stats:vmStats,history:vmHistory,goals:vmGoals,profiles:vmProfiles,setup:vmSetup,account:vmAccount,imports:vmImports,album:vmAlbum,story:vmStory,tools:vmBetaTools,general:vmSettingsPanel,host:vmSettingsPanel})[page](main)).catch(vmError);
 return main;
}
// Give inputs first refusal on Enter and Escape, then stop map shortcuts.
function vmDialogKey(e){
 e.stopImmediatePropagation();
 if(e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing){e.preventDefault();vmDlg.close()}
}
vmDlg.addEventListener('keydown',vmDialogKey);
window.addEventListener('keydown',e=>{if(vmDlg.open&&!e.composedPath().includes(vmDlg))vmDialogKey(e)},true);
vmDlg.addEventListener('click',e=>{if(e.target===vmDlg){const r=vmDlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)vmDlg.close()}});
const vmFav=new Set(),vmModes=new WeakMap(),vmAreas=new WeakMap();
let vmCriteria=disk.focusV1||{},vmHasFilter=Object.values(vmCriteria).some(Boolean);
function vmMode(p){if(!vmModes.has(p))vmModes.set(p,trackingMode(p));return vmModes.get(p)}
function vmArea(p){
 const a=countyData?.areas;if(!a)return '?';
 const old=vmAreas.get(p);if(old&&old.x===p.x&&old.y===p.y)return old.id;
 const x=Math.floor((p.x-a.x0)/a.cell),y=Math.floor((a.y1-p.y)/a.cell);
 let id='?';
 outer:for(const [key,r] of Object.entries(a.runs))for(let i=0;i<r.length;i+=3){
   if(r[i]===y&&x>=r[i+1]&&x<=r[i+2]){id=key;break outer}
 }
 vmAreas.set(p,{x:p.x,y:p.y,id});return id;
}
function vmAreaLabel(id){const c=countyData?.counties?.find(c=>c.id===id);return c?districtName(c.name):id==='?'?vt(vmNames.other):id}
// Main missions use drawer chapters. Other markers may have their own
// chapter tag, including the prologue grouped with chapter 1 in the journal.
const vmCh=p=>{
 const chapter=p.ch||p.alt?.ch;
 if(chapter==='Prólogo')return '1';
 return String(chapter||'').match(/\d+/)?.[0]||
   (p.c==='misiones'&&/^main_(\d+)$/.exec(p.sf)?.[1])||'';
};
function vmAllows(p){
 if(p.c==='jump_reference'&&!vmShowReferences)return false;
 if(!vmHasFilter)return true;
 const f=vmCriteria;
 if(!vmBetaAllows(p,f))return false;
 return (!f.fav||vmFav.has(p.id))&&(!f.miss||p.miss)&&(!f.ch||vmCh(p)===f.ch)&&(!f.mode||vmMode(p)===f.mode)&&
   (!f.county||vmArea(p)===f.county)&&(!f.r||p.r===f.r||p.alt?.r===f.r)&&(!f.quality||vmQuality(p)===f.quality);
}
function vmRefresh(){
 activeKey=null;
 vmHasFilter=Object.values(vmCriteria).some(Boolean);disk.focusV1=vmCriteria;
 vmCaption();if(selectedPoi&&!filterAllows(selectedPoi))hideInfoCard();
 saveCats();updateProgressUI();markRenderDirty();writeProgress();
}
const vmQualities={gps:'GPS position|Измерено по GPS|GPS 实测|Medido por GPS',game:'Game coordinates|Координаты из игры|游戏坐标|Coordenadas del juego',paired:'Multiple sources|Несколько источников|多个来源|Varias fuentes',review:'Needs review|Требует сверки|待复核|Por verificar',approx:'Approximate|Примерная позиция|大致位置|Aproximada'};
function vmQuality(p){
 if((corrections.has(p.id)||p.millGPS)&&Number.isFinite(p.gameZ))return 'gps';
 if(vmCalibration?.point(p.id))return 'game';
 if(vmReview.has(p.id)||vmReview.has(p.alt?.id))return 'review';
 return p.alt?'paired':'approx';
}
function vmDelta(p){
 if(!freshStart().gps||!Number.isFinite(player.z))return '';
 const measured=Number.isFinite(p.gameZ),z=measured?p.gameZ:p.mapZ??p.z;
 if(!Number.isFinite(z))return '';
 const d=Math.round(z-player.z);
 return (measured?'':'≈')+(d>0?'↑ ':d<0?'↓ ':'↔ ')+Math.abs(d)+vt(' m| м|米| m');
}
function vmDistance(p){
 const fix=freshStart(true);
 if(!fix.gps)return '';
 const d=Math.hypot(p.x-fix.x,p.y-fix.y);
 const unit=d>=1000?vt('km|км|公里|km'):vt('m|м|米|m');
 const n=d>=1000?(d/1000).toLocaleString(vmI.lang,{maximumFractionDigits:2}):Math.round(d);
 const level=Number.isFinite(p.gameZ)&&!disk.levelsOff?vmDelta(p):'';
 return vt('Distance|До метки|距离|Distancia')+' '+n+' '+unit+(level&&!level.includes('↔')?' · '+level:'');
}
let vmHeightAt=0;
function vmLevels(dist,now){
 if(!vmReady||now-vmHeightAt<100)return;
 vmHeightAt=now;
 const live=freshStart().gps,delta=document.getElementById('vmx-delta');
 if(delta&&selectedPoi){
   const text=vmDistance(selectedPoi);
   if(delta.textContent!==text)delta.textContent=text;
 }
 if(!live||dist>950||disk.levelsOff){if(vmHeights.childElementCount)vmHeights.replaceChildren();return}
 const frag=document.createDocumentFragment(),taken=[];
 for(const h of visibleScreenPois){
   if(!h.poi||Math.hypot(player.x-h.poi.x,player.y-h.poi.y)>160||taken.some(t=>Math.abs(t.sx-h.sx)<60&&Math.abs(t.sy-h.sy)<24))continue;
   const val=vmDelta(h.poi);if(!val||val.includes('↔'))continue;
   const tag=vx(frag,'span',val);tag.style.left=(h.sx+13)+'px';tag.style.top=(h.sy-10)+'px';
   taken.push(h);if(taken.length===12)break;
 }
 vmHeights.replaceChildren(frag);
}
function suiteCard(p){
 document.getElementById('vmx-card')?.remove();
 const box=vx(null,'div');box.id='vmx-card';document.getElementById('vm-gps-tools').parentElement.after(box);
 vx(box,'small',vmDistance(p)).id='vmx-delta';
 const favorite=vb(box,vt(vmNames.fav)+(vmFav.has(p.id)?' ✓':''),()=>{
   if(!vmFav.delete(p.id))vmFav.add(p.id);disk.favorites=[...vmFav];suiteCard(p);vmRefresh();
 },vmFav.has(p.id)?'vmx-link accent':'vmx-link');
 if(lockCard(p))lockFavorite(favorite,p);
 vb(box,vt('Entrance|Вход|入口|Entrada')+(disk.entrances?.[p.id]?' ✓':''),()=>vmEntrance(p),'vmx-link');
 vb(box,vt('Report|Уточнить|反馈|Informar'),()=>vmReport(p),'vmx-link');
 vmBetaVisitCard(box,p);
}
function vmEntrance(p){
 const main=vmOpen('entrance',vt('Building entrance|Вход в здание|建筑入口|Entrada al edificio'));
 const at=disk.entrances?.[p.id];vx(main,'h3',placeTitle(p));
 vx(main,'p',vt('Stand at the door. The item stays in place. You can send this entrance as a single waypoint.|Встань у двери. Предмет останется на месте. Вход можно отправить в игру отдельной меткой.|站在门口。物品位置不变，可单独发送入口标记。|Ponte en la puerta. El objeto no se mueve. Puedes enviar la entrada como destino.'));
 const save=async val=>{disk.entrances??={};if(val)disk.entrances[p.id]=val;else delete disk.entrances[p.id];await flushProgress();suiteCard(p);vmDlg.close()};
 if(at){
   vx(main,'strong',[at.x,at.y,at.gameZ].map(n=>n.toFixed(1)).join(' / '));
   const row=vr(main);
   vb(row,vt('Show|Показать|显示|Mostrar'),()=>{vmDlg.close();tripUi.visit(at)});
   if(p.c!=='jump_reference')vb(row,markInGame(),()=>{vmDlg.close();return setGameWaypoint(at.x,at.y,at.gameZ,placeTitle(p),false,undefined,p.id)});
   vb(row,vt(vmNames.remove),()=>save(null));
 }
 vb(main,vt('Save current GPS position|Записать позицию GPS|保存当前 GPS|Guardar GPS actual'),async()=>{
   const value=sample(await invoke('get_live_state'));if(!value)throw Error(vt('No fresh GPS fix|Нет свежего GPS|无实时 GPS|Sin señal GPS'));
   if(confirm(Math.round(Math.hypot(value.x-p.x,value.y-p.y))+' m · '+placeTitle(p)+'?'))await save(value);
 },'accent');
}
// Group only the rendered hits obscuring this pin, and only on a click.
// The grid and the individual renderer share the same screen-space hit list.
let vmHiddenEditions,vmEditionStamp=-1;
function vmCardDone(p){
 if(!p?.cardKey)return false;
 if(vmEditionStamp!==pinVersion||!vmHiddenEditions){
   vmHiddenEditions=selectedCardKeys(cardPoints,foundSet);vmEditionStamp=pinVersion;
 }
 return vmHiddenEditions.has(p.cardKey);
}
function pinSelectable(p){
 return filterAllows(p)&&!(hideFound&&(foundSet.has(p.id)||vmCardDone(p)));
}
function openHitCard(hit,hits=visibleScreenPois){
 poiTooltip.style.display='none';
 const group=[hit.poi],seen=new Set([hit.poi.id]);
 const nearby=[];
 for(const h of hits){
   if(!h.poi||seen.has(h.poi.id))continue;
   const d=(h.sx-hit.sx)**2+(h.sy-hit.sy)**2;
   if(d>=Math.min(20,.75*(h.r+hit.r))**2||!pinSelectable(h.poi))continue;
   seen.add(h.poi.id);nearby.push({p:h.poi,d});
 }
 nearby.sort((a,b)=>a.d-b.d);
 for(const h of nearby)group.push(h.p);
 openPoiCard(hit.poi);
 if(group.length>1)pinStrip(group,hit.poi);
}
function pinStrip(group,current){
 const i=group.indexOf(current),n=group.length;
 const bar=vx(null,'div','','vm-pins');
 bar.setAttribute('role','group');
 bar.ariaLabel=vt('Overlapping markers|Метки в этой точке|重叠标记|Marcadores superpuestos');
 function choose(index,focus){
   const keyboard=bar.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
   const list=group.filter(pinSelectable);
   if(!list.length){hideInfoCard();return}
   const chosen=group[(index+n)%n];
   const p=list.includes(chosen)?chosen:list.includes(current)?current:list[0];
   if(p!==current)openPoiCard(p);
   bar.remove();
   if(list.length>1)pinStrip(list,p);
   if(focus&&keyboard)icBody.querySelector('.vm-pins '+focus)?.focus({preventScroll:true});
 }
 function arrow(step,cls,label){
   const b=vb(bar,step===1?'›':'‹',()=>choose(i+step,'.'+cls),cls);
   b.ariaLabel=vt(label);
 }
 arrow(-1,'vm-prev','Previous marker|Предыдущая метка|上一个标记|Marcador anterior');
 const start=Math.max(0,Math.min(n-4,i-1));
 for(let k=start;k<Math.min(n,start+4);k++){
   const p=group[k],cat=catById.get(p.c),icon=pinIcon(p,cat);
   const b=vb(bar,'',()=>choose(k,'[aria-pressed=true]'),'vm-pin-icon');
   b.title=placeTitle(p);b.ariaLabel=b.title;
   b.setAttribute('aria-pressed',String(p===current));
   b.style.setProperty('--pin',pinFillForItem(p,cat?.color||'#eee'));
   const ent=getIconEntry(icon);
   if(ent?.canvas){
     const cv=vx(b,'canvas','',ent.hasDarkOutline?'':'ink');
     cv.width=cv.height=48;
     cv.getContext('2d').drawImage(ent.canvas,0,0,48,48);
   }else if(icon){
     const img=vx(b,'img');img.alt='';img.src=symbolSources[icon];
   }else b.textContent=b.title.slice(0,1);
 }
 vx(bar,'span',(i+1)+' / '+n);
 arrow(1,'vm-next','Next marker|Следующая метка|下一个标记|Marcador siguiente');
 bar.onkeydown=e=>{
   if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
   e.preventDefault();e.stopPropagation();
   choose(i+(e.key==='ArrowRight'?1:-1),'[aria-pressed=true]');
 };
 icBody.prepend(bar);
}
function vmFilters(main){
 const all=['',vt(vmNames.all)],fields={},grid=vx(main,'div','','grid');
 const add=(id,label,pairs)=>fields[id]=vmSelect(grid,vt(label),[all,...pairs],vmCriteria[id]||'');
 const districts=[...new Set(poiItems.flatMap(p=>[p.r,p.alt?.r]).filter(Boolean))].map(s=>[s,districtName(s)]).sort((a,b)=>a[1].localeCompare(b[1]));
 add('county','County|Округ|县|Condado',[...Object.keys(countyData?.areas?.runs||{}),'?'].map(id=>[id,vmAreaLabel(id)]));
 add('r','District|Район|街区|Barrio',districts);
 vmBetaFields(grid,fields);
 add('ch','Story chapter|Глава сюжета|章节|Capítulo',[...new Set(poiItems.map(vmCh).filter(Boolean))].sort().map(v=>[v,v]));
 add('mode','Tracking|Отслеживание|追踪|Seguimiento',[
  ['Collection flag','Collection flag|Коллекции|收藏标记|Colecciones'],['Activity stat','Activity stat|Статистика|活动统计|Estadística'],['Inventory check','Inventory|Инвентарь|库存|Inventario'],['Pickup event only','On pickup|При подборе|拾取时|Al recoger'],
  ['Looted object','Container searched|При обыске контейнера|搜刮容器|Al saquear el contenedor'],
  ['Vehicle delivery','Delivered to Randy|При сдаче машины Рэнди|交车给兰迪|Entrega a Randy'],
  ['Manual check','Manual|Вручную|手动|Manual']
 ].map(([k,s])=>[k,vt(s)]));
 add('quality','Coordinates|Координаты|坐标|Coordenadas',Object.entries(vmQualities).map(([k,s])=>[k,vt(s)]));
 const row=vr(main);
 for(const [key,title] of [['fav',vmNames.fav],['miss','May become unavailable|Можно упустить навсегда|可错过|Se puede perder']]){
   const b=vb(row,vt(title),()=>{b.classList.toggle('accent');b.value=b.value?'':'1'});
   fields[key]=b;b.value=vmCriteria[key]||'';b.classList.toggle('accent',!!b.value);
 }
 const draft=()=>Object.fromEntries(Object.entries(fields).filter(([,e])=>e.value).map(([k,e])=>[k,e.value]));
 const bar=vr(main);
 vb(bar,vt(vmNames.apply),()=>{vmCriteria=draft();vmRefresh();vmDlg.close()},'accent');
 vb(bar,vt('Clear extra filters|Сбросить доп. фильтры|清除附加筛选|Quitar filtros extra'),()=>{vmCriteria={};vmRefresh();vmDlg.close()});
 vmBetaPresets(main,draft);
}
function vmRemember(q){
 disk.queries=[q,...(disk.queries||[]).filter(x=>x!==q)].slice(0,8);writeProgress();
}
function vmRecent(){
 if(searchEl.value.trim()||!disk.queries?.length)return;
 searchRes.replaceChildren();
 for(const s of disk.queries){
   const el=vx(searchRes,'div','↺  '+s,'sr-item');
   el.onmousedown=e=>{e.preventDefault();searchEl.value=s;searchEl.dispatchEvent(new Event('input'))};
 }
 vx(searchRes,'div',vt('Clear history|Очистить историю|清空历史|Borrar historial'),'sr-item').onmousedown=()=>{disk.queries=[];searchRes.style.display='none';writeProgress()};
 searchRes.style.display='block';
}
const vmAliases=[
 ['ak','ак','ак47','ak47','автомат','kalashnikov','калаш','kalash','kz59','步枪','fusildeasalto','assaultrifle'],
 ['сейф','safe','safes','cajafuerte','保险箱'],['tarot','таро','塔罗'],['прыжок','stuntjump','saltounico','特技跳跃'],
 ['фламинго','flamingo','flamenco','火烈鸟'],['оружие','arma','weapon','武器'],['карточки','карты','cards','cartas','卡片']
];
function vmTypo(a,b){
 if(a.length<4||Math.abs(a.length-b.length)>1)return false;
 if(a.length>b.length)[a,b]=[b,a];
 let i=0;while(i<a.length&&a[i]===b[i])i++;
 if(a.length!==b.length)return a.slice(i)===b.slice(i+1);
 return a.slice(i+1)===b.slice(i+1)||a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2);
}
let vmWords;
function vmSearch(q,raw=q,accept=null){
 const matches=[...districtSearch(q),...streetSearch(q)].sort((a,b)=>a.score-b.score),numeric=/^\d+$/.test(q),alias=vmAliases.find(a=>a.includes(q));
 if(numeric){
   const locks=[],related=[];
   for(const p of poiItems){
     if(p.code==null||accept&&!accept(p))continue;
     const value=p.doorCode===q?q:codeOptions(p).find(code=>normPlace(code)===q);
     if(value)(codeFilterPoint(p)?locks:related).push({name:placeTitle(p),tag:searchTag(p,value),poi:p,x:p.x,y:p.y,dist:700});
   }
   matches.unshift(...locks,...related);
 }
 const names=catalogSearch(q,alias,accept);
 const taken=new Set(matches.map(m=>m.poi));
 const fresh=names.filter(hit=>!taken.has(hit.poi));
 // Exact item names should survive a long list of partial street matches.
 if(!numeric && fresh.length && catalogKey(fresh[0].name)===catalogKey(q))matches.unshift(...fresh);
 else matches.push(...fresh);
 if(matches.length>=16)return matches;
 if(!numeric&&catalogIndex&&q.length>=3){
   for(const m of matches)taken.add(m.poi);
   for(const hit of matchWords(raw,accept))if(!taken.has(hit.poi))matches.push(hit);
 }
 if(!numeric&&q.length>=4)for(const l of labelObjs){
   const row=districtRows.get(l.nameEn);
   if(row?.index?.some(w=>vmTypo(q,w))&&!matches.some(m=>m.x===l.x&&m.y===l.y))
     matches.push({name:districtName(l.name),tag:tripText('AREA','РАЙОН','地区','ZONA'),x:l.x,y:l.y,dist:1800});
 }
 if(numeric||q.length<4||matches.length)return matches;
 vmWords??=poiItems.map(p=>({p,words:[...new Set((isCardReport(p)?cardLabels.report:[placeTitle(p),p.n,p.alt?.n,vmI.catName(catById.get(p.c))]).filter(Boolean).flatMap(s=>[s,...s.split(/[^\p{L}\d]+/u)]).map(normPlace).filter(w=>w.length>=2))]}));
 const fuzzy=[];
 for(const {p,words} of vmWords){
   if(accept&&!accept(p))continue;
   const exact=words.some(w=>w.includes(q)||alias?.some(a=>w===a||a.length>=4&&w.includes(a)));
   if(!exact&&(fuzzy.length>=10||!words.some(w=>vmTypo(q,w))))continue;
   (exact?matches:fuzzy).push({name:placeTitle(p),tag:searchTag(p),poi:p,x:p.x,y:p.y,dist:700});
   if(matches.length>=16)break;
 }
 return matches.concat(fuzzy);
}
function vmCaption(){
 const b=document.getElementById('vmx-filter');if(!b)return;
 b.textContent=vt('More|Ещё|更多|Más')+(vmHasFilter?' •':'');b.title=vt(vmTabs.filters);b.ariaLabel=b.title;b.classList.toggle('accent',vmHasFilter);

}
// Right-button drag belongs to MapControls. A click requires the same
// rendered pin on press and release, even if another pin moves under it.
// A category action always covers the whole category, independently of the
// visible region or subfilter. Use one representative per card edition.
let vmBulkDialog=null;
function vmCompleteCategory(e,category){
 e.preventDefault();e.stopPropagation();
 if(window.vmLan||vmBulkDialog||!readyToSave||vmSwitching||vmDlg.open)return;
 const pending=()=>[...progressItems()].filter(p=>(p.c===category.id||p.extraCat===category.id)&&!foundSet.has(p.id));
 const rows=pending(),name=vmI.catName(category);
 if(!rows.length){showWpToast(name+' · '+vt('Already complete|Уже отмечено|已全部标记|Completado'),'ok');return}
 const modal=vmBulkDialog=vx(document.body,'dialog','','vm-bulk');
 modal.setAttribute('aria-labelledby','vm-bulk-title');
 vx(modal,'h3',name).id='vm-bulk-title';
 vx(modal,'p',vt('Mark all as found?|Отметить все точки как найденные?|标记整个类别为已找到？|¿Marcar toda la categoría?'));
 vx(modal,'small',vt('New marks|Новых отметок|新增标记|Marcas nuevas')+' · '+rows.length);
 const bar=vx(modal,'div');
 const cancel=vb(bar,vt('Cancel|Отмена|取消|Cancelar'),()=>modal.close());
 cancel.autofocus=true;
 const apply=vb(bar,vt('Mark all|Отметить все|全部标记|Marcar todo'),async()=>{
   if(apply.disabled||vmSwitching)return;
   apply.disabled=true;
   // Never replace prior progress on cancellation, profile change or failed backup.
   if(!await vmCheckpoint()||!modal.open||vmSwitching){apply.disabled=false;return}
   const allowed=new Set(rows.map(p=>p.id));
   const added=pending().filter(p=>allowed.has(p.id));
   for(const p of added)foundSet.add(p.id);
   if(added.length){
     saveFound(false,false);updateProgressUI();markRenderDirty();
     hoveredPoi=null;poiTooltip.style.display='none';
     if(selectedPoi&&allowed.has(selectedPoi.id)){if(hideFound)hideInfoCard();else openPoiCard(selectedPoi)}
   }
   modal.close();
   if(added.length)await flushProgress();
   showWpToast('✓ '+name+' · +'+added.length,'ok');
 },'accent');
 modal.onclose=()=>{vmBulkDialog=null;modal.remove()};
 modal.onkeydown=event=>{event.stopPropagation();if(event.key==='Escape'&&!apply.disabled)modal.close()};
 modal.showModal();cancel.focus();
}
function vmToggleFound(p){
 if(!p||!readyToSave||vmSwitching||vmBulkDialog)return;
 const mark=!foundSet.has(p.id);
 if(mark)foundSet.add(p.id);else foundSet.delete(p.id);
 saveFound();updateProgressUI();markRenderDirty();
 hoveredPoi=null;poiTooltip.style.display='none';
 if(selectedPoi===p){
   if(mark&&hideFound)hideInfoCard();else openPoiCard(p);
 }
 showWpToast((mark?'✓ ':'')+placeTitle(p)+' · '+(mark?vt('Found|Найдено|已找到|Encontrado'):vt('Unmarked|Отметка снята|已取消|Sin marcar')),'ok');
}
function initQuickFound(){
 const canvas=renderer.domElement;
 let press=null;
 const cancel=()=>{press=null};
 document.addEventListener('contextmenu',e=>{
   if(!e.target.closest?.('input,textarea,[contenteditable=true]'))e.preventDefault();
 },true);
 canvas.addEventListener('pointerdown',e=>{
   cancel();
   if(e.button!==2||e.buttons!==2||e.pointerType==='touch')return;
   const hit=hitTestPoi(e.clientX,e.clientY);
   if(hit?.group)return;
   const p=hit?.poi;
   press={id:e.pointerId,x:e.clientX,y:e.clientY,p};
 },true);
 const moved=e=>Math.hypot(e.clientX-press.x,e.clientY-press.y)>5;
 canvas.addEventListener('pointermove',e=>{
   if(!press||press.id!==e.pointerId)return;
   if(e.buttons!==2)return cancel();
   if(moved(e)){manualPitch=true;cancel()}
 },true);
 for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,cancel,true);
 window.addEventListener('blur',cancel);
 canvas.addEventListener('pointerup',e=>{
   if(!press||press.id!==e.pointerId)return;
   const {p}=press,click=e.button===2&&!e.buttons&&!moved(e);
   cancel();
   if(!click||!p||!readyToSave||vmSwitching)return;
   const hit=hitTestPoi(e.clientX,e.clientY);
   if(hit?.group||hit?.poi!==p)return;
   if(vmPauseMap.active()){vmPauseMap.mark(p);return}
   if(pinSelectable(p))vmToggleFound(p);
 },true);
}
// Rasterise integer modules with a four-module white margin, entirely offline.
function drawLanCode(canvas,url){
 const rows=vmQrCode(url),size=rows.length+8,unit=Math.ceil(400/size);
 canvas.width=canvas.height=size*unit;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#071224';
 rows.forEach((row,y)=>row.forEach((dark,x)=>{
   if(dark)ctx.fillRect((4+x)*unit,(4+y)*unit,unit,unit);
 }));
}
function initLanPanel(field,sync){
 const tab=document.getElementById('set-tab-host'),modal=document.getElementById('settings-modal-bg');
 const body=field.closest('.sm-body');
 if(!body||!tab||!modal)return;
 const panel=vx(null,'section','','vm-lan');
 body.before(panel);
 const header=vx(panel,'div','','vm-lan-header'),title=vx(header,'strong');
 const status=vx(header,'span');status.setAttribute('role','status');
 const toggle=vb(header,'',()=>perform(state?.running?'stop_lan_host':'start_lan_host'),'sm-btn');
 toggle.id='vm-lan-toggle';
 const hint=vx(panel,'div','','vm-lan-hint');
 const pair=vx(panel,'div','','vm-lan-pair'),qr=vx(pair,'canvas');
 qr.id='vm-lan-qr';qr.setAttribute('role','img');
 const info=vx(pair,'div','','vm-lan-info'),pinRow=vx(info,'div','','vm-lan-pin');
 vx(pinRow,'span','PIN');
 const pin=vx(pinRow,'b');pin.id='vm-lan-pin';
 const url=vx(info,'div');url.id='vm-lan-url';url.tabIndex=0;
 const copy=vb(info,'',async()=>{
   const address=url.textContent;
   if(!address)return;
   try{
     await navigator.clipboard.writeText(address);
     copy.textContent=vt('Copied|Скопировано|已复制|Copiado');
   }catch{
     url.focus();
     const range=document.createRange();range.selectNodeContents(url);
     const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
     copy.textContent=vt('Press Ctrl+C|Нажми Ctrl+C|按 Ctrl+C|Pulsa Ctrl+C');
   }
 },'sm-btn');
 copy.id='vm-lan-copy';
 const options=vx(panel,'div','','vm-lan-options'),label=vx(options,'label');
 const auto=vx(label,'input');auto.type='checkbox';auto.id='vm-lan-auto';
 const autoText=vx(label,'span');
 const firewall=vb(options,'',()=>perform('open_firewall_port'),'sm-btn');
 firewall.id='vm-lan-firewall';
 const message=vx(panel,'div','','vm-lan-message');message.setAttribute('role','status');
 const other=vx(tab,'details','','vm-lan-client'),summary=vx(other,'summary');
 body.querySelector('.sm-lbl')?.remove();
 other.append(body);
 let state=null,busy='',error='',lastQr='';
 const errors={
   network:'No local network. Check Wi-Fi or Ethernet.|Сеть недоступна. Проверь Wi-Fi или кабель.|局域网不可用，请检查无线网络或网线。|Sin red local. Comprueba el wifi o el cable.',
   port:'Port unavailable. Check for another copy of the app.|Порт недоступен. Проверь, не запущена ли вторая копия приложения.|端口不可用。请检查是否已打开另一个应用实例。|Puerto no disponible. Comprueba si la aplicación está abierta dos veces.',
   firewall:'Windows did not confirm access. Try again.|Windows не подтвердила доступ. Попробуй ещё раз.|Windows 未确认访问权限。请重试。|Windows no confirmó el acceso. Vuelve a intentarlo.',
   host:'Check the network and make sure the port is free.|Проверь подключение и убедись, что порт свободен.|请检查网络并确保端口未被占用。|Comprueba la red y si el puerto está libre.',
   page:'Phone page unavailable. Update ViceMeridian.|Страница для телефона недоступна. Обнови ViceMeridian.|手机页面不可用，请更新 ViceMeridian。|La página móvil no está disponible. Actualiza ViceMeridian.'
 };
 function render(){
   const running=!!state?.running,network=state?.lanIp&&!state.lanIp.startsWith('127.');
   const active=!!(running&&network&&state.mobileUrl&&state.hasMobileUi&&state.pin);
   title.textContent=vt('Map on your phone|Карта на телефоне|手机地图|Mapa en el móvil');
   status.textContent=busy?vt('Please wait…|Подожди…|请稍候…|Espera…'):!state?'':running?
     vt('On|Включено|已开启|Activo'):vt('Off|Выключено|未开启|Inactivo');
   status.classList.toggle('on',active);
   toggle.textContent=running?vt('Stop|Выключить|关闭|Desactivar'):vt('Start|Включить|开启|Activar');
   toggle.classList.toggle('start',!running);
   toggle.disabled=firewall.disabled=!!busy;auto.disabled=!!busy||!state;
   if(busy!=='set_host_auto_start')auto.checked=!!state?.autoStart;
   autoText.textContent=vt('Start with the app|Включать при запуске приложения|随应用启动|Activar al iniciar la aplicación');
   firewall.hidden=!active||state.firewallOpen;
   firewall.textContent=vt('Allow in Windows|Разрешить в Windows|允许 Windows 访问|Permitir en Windows');
   hint.textContent=vt('Connect your phone to the same Wi-Fi network.|Подключи телефон к той же сети Wi-Fi.|将手机连接到同一无线网络。|Conecta el móvil a la misma red wifi.');
   pair.hidden=!active;
   pin.textContent=active?String(state.pin).padStart(6,'0'):'';
   url.textContent=active?state.mobileUrl:'';
   qr.hidden=true;
   if(active&&state.pairUrl){
     try{
       if(lastQr!==state.pairUrl){drawLanCode(qr,state.pairUrl);lastQr=state.pairUrl}
       qr.hidden=false;
     }catch{ /* The visible address and PIN also work without a QR code. */ }
   }else if(lastQr){qr.width=0;lastQr=''}
   if(active){
     qr.ariaLabel=vt('Scan to open the map|QR-код для открытия карты|扫码打开地图|Escanea para abrir el mapa');
     hint.textContent+=' '+(qr.hidden?
       vt('Open the link in your browser.|Открой адрес в браузере.|在浏览器中打开链接。|Abre el enlace en el navegador.'):
       vt('Scan the QR code or enter the address in the browser.|Отсканируй QR-код или введи адрес в браузере.|扫描二维码或在浏览器中输入地址。|Escanea el QR o escribe la dirección en el navegador.'));
   }
   copy.textContent=vt('Copy address|Скопировать адрес|复制地址|Copiar dirección');
   summary.textContent=vt('Connect to another PC|Подключиться к другому ПК|连接其他电脑|Conectar a otro PC');
   sync.textContent=vt('Sync progress|Синхронизировать прогресс|同步进度|Sincronizar progreso');
   field.placeholder=vt('Other PC address|Адрес другого ПК|其他电脑的地址|Dirección del otro PC');
   const problem=error||(state&&!network?'network':running&&!active?'page':'');
   message.textContent=problem?vt(errors[problem]):'';
 }
 async function perform(command){
   if(busy)return;
   const previous=document.activeElement,port=state?.port||8787;
   const args={start_lan_host:{port,autoStart:auto.checked},open_firewall_port:{port},set_host_auto_start:{port,autoStart:auto.checked}};
   busy=command;error='';render();
   try{
     state=await invoke(command,args[command]);
     if(command==='open_firewall_port'&&!state.firewallOpen)error='firewall';
   }catch(e){
     error=command==='open_firewall_port'?'firewall':/No LAN address/i.test(String(e))?'network':/port.*unavailable/i.test(String(e))?'port':'host';
   }finally{
     busy='';render();
     if(document.activeElement===document.body&&panel.contains(previous)){
       (previous.hidden?toggle:previous).focus({preventScroll:true});
     }
   }
 }
 auto.onchange=()=>perform('set_host_auto_start');
 // Network address and firewall status are queried only when the tab is opened.
 const refresh=()=>{
   if(tab.classList.contains('active')&&modal.classList.contains('open'))perform('get_host_status');
 };
 const observer=new MutationObserver(refresh);
 for(const el of [tab,modal])observer.observe(el,{attributes:true,attributeFilter:['class']});
 vmI.onChange(render);render();refresh();
}
function initDesktopSync(){
 const field=document.getElementById('sm-url'),ping=document.getElementById('sm-ping'),sync=document.getElementById('sm-sync-prog');
 if(!field||!ping||!sync)return;
 document.getElementById('sm-discover')?.remove();
 document.getElementById('sm-live-wifi')?.closest('label')?.remove();
 const power=document.getElementById('sm-perf-mode')?.closest('label');
 if(power){
   if(IS_MOBILE_UI)document.getElementById('set-tab-lang').append(power);
   else power.remove();
 }
 if(window.vmLan)return;
 if(field.value===location.origin||field.value===field.defaultValue)field.value='';
 field.defaultValue='';
 const line=vx(sync.parentNode,'div','','sm-log');
 line.id='vm-sync-result';line.setAttribute('role','status');
 const validate=()=>{
   let ok=false;
   try{
     const url=new URL(field.value);
     ok=(url.protocol==='http:'||url.protocol==='https:')&&url.origin!==location.origin;
   }catch{}
   ping.disabled=sync.disabled=!ok;
   line.textContent='';
 };
 field.addEventListener('input',validate);validate();
 const label=()=>field.setAttribute('aria-label',vt('Server address|Адрес сервера|服务器地址|Dirección del servidor'));
 vmI.onChange(label);label();
 initLanPanel(field,sync);
}
function initSuite(){
 initDesktopSync();
 initQuickFound();
 initCategoryActions();
 checkSettings();
 missionKeys=missionJournalKeys(poiItems,vmStoryChapters,vmStoryExtras);
 // Explicit manual links only. A tick on the house never completes the shop.
 for(const [id,,{pin}] of vmStoryManualExtras)missionKeys.set(pin,'o'+id);
 vmPoints=new Map(poiItems.map(p=>[p.id,p]));for(const id of disk.favorites||[])vmFav.add(canonical(id));if(vmHasFilter){pinVersion++;markRenderDirty()}vmPrevious=new Set(foundSet);
 const f=vb(null,'',()=>vmOpen('filters'),'vmx-link');f.id='vmx-filter';document.getElementById('fd-close').before(f);
 const stats=document.querySelector('.fd-prog-row');stats.setAttribute('role','button');stats.tabIndex=0;
 function captions(){
   stats.title=vt(vmTabs.stats)+' · 100%';
   document.getElementById('clock').title=vt('Switch lighting · Auto / Day / Night|Освещение · Авто / День / Ночь|切换光照 · 自动 / 白天 / 夜晚|Iluminación · Automática / Día / Noche');
   document.getElementById('live-pill').title=vt('Show player or connect GPS|Показать игрока или подключить GPS|显示玩家或连接 GPS|Mostrar jugador o conectar GPS');
 }
 captions();vmI.onChange(captions);
 stats.onclick=()=>vmOpen('stats');stats.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();stats.click()}};
 let cursor=-1;
 searchEl.addEventListener('input',()=>{cursor=-1});
 searchEl.addEventListener('keydown',e=>{
   if(e.isComposing||searchRes.style.display!=='block')return;
   const rows=[...searchRes.querySelectorAll('.sr-item[data-i]')];
   if(e.key==='Escape'){searchRes.style.display='none';e.stopPropagation();return}
   if(!rows.length||!['ArrowDown','ArrowUp','Enter'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   if(e.key==='Enter'){rows[Math.max(0,cursor)]?.click();return}
   cursor=e.key==='ArrowDown'?(cursor+1)%rows.length:cursor<=0?rows.length-1:cursor-1;
   rows.forEach((row,i)=>row.classList.toggle('focused',i===cursor));
   rows[cursor].scrollIntoView({block:'nearest'});
 });
 searchEl.addEventListener('focus',vmRecent);
 vmCaption();vmI.onChange(()=>{vmWords=null;vmCaption();if(vmDlg.open&&vmTabs[vmPage])vmOpen(vmPage)});
 vmReady=true;vmBetaInitTools();vmBetaInit();
 if(!disk.onboarded&&!disk.found&&!disk.cats){
   vmOpen('setup');
   vmDlg.addEventListener('close',()=>{disk.onboarded=true;writeProgress()},{once:true});
 }
}

// Generic labels on imported card and safe records may be embedded in the proper name.
function vmItemTitle(raw){
 if(!raw||vmI.lang==='ru')return raw;
 const colors={'стандартная':'Standard|Стандартная|标准|Estándar','розовая':'Pink|Розовая|粉色|Rosa','серебряная':'Silver|Серебряная|银色|Plata','тёмно-красная':'Deep Red|Тёмно-красная|深红|Rojo oscuro','бронзовая':'Bronze|Бронзовая|青铜|Bronce','фиолетовая':'Purple|Фиолетовая|紫色|Morada','золотая':'Gold|Золотая|金色|Oro','синяя':'Blue|Синяя|蓝色|Azul','зелёная':'Green|Зелёная|绿色|Verde','чёрная':'Black|Чёрная|黑色|Negra','красная':'Red|Красная|红色|Roja'};
 return raw.replace(/^Карточка /,vt('Card |Карточка |卡片 |Carta ')).replace(/^Сейф(?=\s|$)/,vt('Safe|Сейф|保险箱|Caja fuerte')).replace(/\(([а-яё-]+)\)/gi,(s,key)=>colors[key]?'('+vt(colors[key])+')':s);
}
