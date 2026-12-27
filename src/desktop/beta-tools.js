// Beta desktop. Presets remain compatible with the existing profile's views.
// Visits have no connection to foundSet, game counters, the cloud or purchases.
const vmToolsRules=(()=>{
 const venues=new Set(['armerias','bancos','empeno','talleres','ropa','barberias','tatuajes','gimnasios','bares_comida','comercios','combustible','clubes','og6_range','og6_fence']);
 const collections=new Set(['og6_card','og6_bottle','og6_clothing','og6_meteorite','og6_treasure','og6_bookswap','og6_magazine','og6_mural','og6_waink','og6_flamingo','og6_streetart','og6_watch','og6_doubloon','armas_unicas']);
 const corners=['tr','tl','br','bl'];
 const sizes=['sm','md','lg'];
 const integer=(n,min,max,fallback)=>Number.isInteger(n)&&n>=min&&n<=max?n:fallback;
 function settings(raw){
   const s=raw||{};
   return {enabled:s.enabled!==false,items:s.items!==false,collections:s.collections!==false,
     sound:s.sound===true,corner:corners.includes(s.corner)?s.corner:'tr',size:sizes.includes(s.size)?s.size:'md',
     seconds:integer(s.seconds,2,12,4),track:s.track===true,distance:integer(s.distance,3,25,9),
     dwell:integer(s.dwell,2,30,5),visits:s.visits!==false};
 }
 const viewName=value=>typeof value==='string'?value.trim().replace(/[\x00-\x1f\x7f]/g,'').trim():'';
 function view(row,categories,options){
   const name=viewName(row?.name);
   if(!name||name.length>42||!Array.isArray(row.cats)||row.cats.length>200||
      !Array.isArray(row.sub)||row.sub.length>200||!row.filters||typeof row.filters!=='object'||
      Array.isArray(row.filters)||typeof row.hideFound!=='boolean')return null;
   const cats=[...new Set(row.cats)];
   if(cats.some(c=>!categories.has(c)))return null;
   const sub=new Map();
   for(const tuple of row.sub){
     if(!Array.isArray(tuple)||tuple.length!==2)return null;
     const [cat,id]=tuple;
     if(!categories.has(cat)||sub.has(cat))return null;
     if(id==='all')continue;
     const choice=normalChoice(categories.get(cat),id);
     if(!choice)return null;
     sub.set(cat,choice);
   }
   const filters={};
   for(const [key,value] of Object.entries(row.filters)){
     if(!value)continue;
     if(!options.get(key)?.has(value))return null;
     filters[key]=value;
   }
   return {name,cats,sub:[...sub],filters,hideFound:row.hideFound,pinned:row.pinned===true};
 }
 function mergeViews(existing,packet,categories,options){
   if(packet?.type!=='ViceMeridian.filters'||packet.version!==1||!Array.isArray(packet.views)||
      !packet.views.length||packet.views.length+existing.length>40)return null;
   const used=new Set(existing.map(v=>v.name.toLowerCase())),result=existing.slice();
   for(const row of packet.views){
     const item=view(row,categories,options);
     if(!item)return null;
     for(let i=2;used.has(item.name.toLowerCase());i++){
       const suffix=' ('+i+')';item.name=viewName(row.name).slice(0,42-suffix.length).trim()+suffix;
     }
     used.add(item.name.toLowerCase());result.push(item);
   }
   return result;
 }
 // Never infer a visit from the player passing by, a repeated frozen position
 // or proximity to the second-nearest business in an ambiguous cluster.
 function visits(){
   let current='',since=0,last=0;
   function reset(){current='';since=last=0}
   function sample(fix,now,nearby,entries,settings){
     if(!fix?.live||!fix.hasPos||![fix.x,fix.y,fix.z,fix.speedKmh,fix.updatedAt].every(Number.isFinite)||
        now<fix.updatedAt||now-fix.updatedAt>1500||fix.speedKmh>5||fix.speedKmh<0){reset();return null}
     let best=null,d=Infinity,next=Infinity;
     for(const p of nearby){
       if(!venues.has(p.c))continue;
       const at=entries?.[p.id]||p;
       if(!Number.isFinite(at.x)||!Number.isFinite(at.y))continue;
       if(Number.isFinite(at.gameZ)&&Math.abs(fix.z-at.gameZ)>3)continue;
       if(!Number.isFinite(at.gameZ)&&Number.isFinite(at.mapZ)&&Math.abs(fix.z-at.mapZ)>7)continue;
       const dist=Math.hypot(fix.x-at.x,fix.y-at.y);
       if(dist<d){next=d;d=dist;best=p}
       else next=Math.min(next,dist);
     }
     if(!best||d>settings.distance||next-d<2){reset();return null}
     if(current!==best.id||fix.updatedAt<last||fix.updatedAt-last>1800){
       current=best.id;since=fix.updatedAt;
     }
     last=fix.updatedAt;
     if(last-since<settings.dwell*1000)return null;
     return best;
   }
   return {reset,sample};
 }
 function collectionIndex(points){
   const byId=new Map(),groups=new Map();
   for(const p of points){
     if(!collections.has(p.c)||(p.c==='og6_card'&&!p.cardKey))continue;
     const memberships=[p.c];
     if(p.c==='og6_card'&&p.sf)memberships.push('og6_card/'+p.sf);
     byId.set(p.id,memberships);
     for(const key of memberships){
       if(!groups.has(key))groups.set(key,new Map());
       const members=groups.get(key),id=p.cardKey||p.id;
       if(!members.has(id))members.set(id,[]);
       members.get(id).push(p.id);
     }
   }
   return (changes,found)=>{
     const added=new Set(changes.filter(x=>x.on).map(x=>x.id));
     const removed=new Set(changes.filter(x=>!x.on).map(x=>x.id));
     const completed=[];
     for(const key of new Set([...added].flatMap(id=>byId.get(id)||[]))){
       const group=groups.get(key);
       let missing=false,changed=false;
       for(const ids of group.values()){
         if(!ids.some(id=>found.has(id))){missing=true;break}
         if(!ids.some(id=>removed.has(id)||found.has(id)&&!added.has(id)))changed=true;
       }
       if(!missing&&changed)completed.push({key,size:group.size});
     }
     return completed;
   };
 }
 return {venues,settings,viewName,view,mergeViews,visits,collectionIndex};
})();

let vmToolsState,vmToolsVisits=new Map(),vmToolsSkipped=new Set(),vmToolsTimer=null;
let vmToolsQuick,vmToolsCollections,vmToolsRegionIndex,vmToolsAudio,vmToolsAnchors;
const vmToolsDwell=vmToolsRules.visits(),vmToolsRegions=new WeakMap(),vmToolsFieldSets=new WeakMap();
const vmToolsPrefs=()=>vmToolsState??=vmToolsRules.settings(vmBetaRead('tools',{}));
const vmToolsViews=()=>Array.isArray(disk.views)?disk.views:[];
function vmToolsStore(){
 vmBetaSave('tools',{...vmToolsPrefs(),visited:[...vmToolsVisits],excluded:[...vmToolsSkipped]});
}
// Same grid as vmArea. Index the runs by row before the first full-catalogue
// pass, so the filters never scan thousands of unrelated cells per point.
function vmToolsWarmAreas(){
 const a=countyData?.areas;
 if(!a)return;
 const rows=new Map();
 for(const [id,runs] of Object.entries(a.runs)){
   for(let i=0;i<runs.length;i+=3){
     const row=runs[i];
     if(!rows.has(row))rows.set(row,[]);
     rows.get(row).push({min:runs[i+1],max:runs[i+2],id});
   }
 }
 for(const p of poiItems){
   const x=Math.floor((p.x-a.x0)/a.cell),y=Math.floor((a.y1-p.y)/a.cell);
   const id=rows.get(y)?.find(r=>x>=r.min&&x<=r.max)?.id||'?';
   vmAreas.set(p,{x:p.x,y:p.y,id});
 }
}
function vmToolsRegion(p){
 const cached=vmToolsRegions.get(p);
 if(cached&&cached.x===p.x&&cached.y===p.y)return cached.key;
 const explicit=p.r||p.alt?.r;
 let region=explicit;
 if(!region){
   const county=vmArea(p);
   // Labels are anchors, not polygons. Do not jump to a different county,
   // assign offshore objects to a distant city or override a known district.
   let distance=1600**2;
   if(!vmToolsAnchors){
     vmToolsAnchors=new Map();
     for(const l of labelObjs){
       if(['lbl-state','lbl-county','lbl-ocean','lbl-subregion'].includes(l.cls))continue;
       const area=vmArea(l);
       if(!vmToolsAnchors.has(area))vmToolsAnchors.set(area,[]);
       vmToolsAnchors.get(area).push(l);
     }
   }
   const water=p.c==='submarino'||(p.gameZ??p.mapZ??0)<-2;
   for(const l of vmToolsAnchors.get(county)||[]){
     if(l.cls==='lbl-water'&&!water)continue;
     const d=(l.x-p.x)**2+(l.y-p.y)**2;
     if(d<distance){region=l.nameEn||l.name;distance=d}
   }
 }
 const row=region&&districtNames.get(normPlace(region));
 const name=row?.en||region||'';
 const result={x:p.x,y:p.y,key:name?normPlace(name):'?',name,approx:!!name&&!explicit};
 vmToolsRegions.set(p,result);
 return result.key;
}
function vmToolsRegionOptions(){
 if(!vmToolsRegionIndex){
   vmToolsWarmAreas();
   const stats=new Map();
   for(const p of poiItems){
     const key=vmToolsRegion(p),row=vmToolsRegions.get(p);
     if(!stats.has(key))stats.set(key,{name:row.name,count:0,estimated:0});
     const group=stats.get(key);group.count++;if(row.approx)group.estimated++;
   }
   vmToolsRegionIndex=stats;
 }
 const values=[...vmToolsRegionIndex].map(([key,v])=>[key,(v.name?districtName(v.name):vt(vmNames.other))+' · '+v.count+(v.estimated?' ≈':'')]);
 return values.sort((a,b)=>a[1].localeCompare(b[1],vmI.lang));
}
function vmBetaAllows(p,f){
 return (!f.region||vmToolsRegion(p)===f.region)&&(!f.visit||vmToolsRules.venues.has(p.c)&&vmToolsVisits.has(p.id)===(f.visit==='yes'));
}
function vmBetaHit(hit){
 if(hit.poi)return vmAllows(hit.poi);
 // Streets and districts are navigation targets, not collectible points.
 const f=vmCriteria;
 if(f.visit)return false;
 if(!f.region&&!f.county)return true;
 return Number.isFinite(hit.x)&&Number.isFinite(hit.y)&&(!f.county||vmArea(hit)===f.county)&&
   (!f.r||hit.r===f.r||hit.alt?.r===f.r)&&vmBetaAllows(hit,f);
}
function vmBetaFields(grid,fields){
 vmToolsFieldSets.set(grid,fields);
 // Replace the old list of raw spelling variants with canonical district names.
 const label=fields.r.closest('label'),old=vmCriteria.r;
 const legacy=old&&normPlace(districtNames.get(normPlace(old))?.en||old);
 fields.region=vmSelect(grid,vt('District · ≈ includes nearby pins|Район · ≈ с ближайшими метками|街区 · ≈ 含附近地点|Barrio · ≈ incluye cercanos'),
   [['',vt(vmNames.all)],...vmToolsRegionOptions()],vmCriteria.region||legacy||'');
 label.replaceWith(fields.region.closest('label'));delete fields.r;
 fields.visit=vmSelect(grid,vt('Businesses|Заведения|商家|Negocios'),[
   ['',vt(vmNames.all)],['yes',vt('Visited|Посещённые|已去过|Visitados')],['no',vt('Not visited|Не посещал|未去过|Sin visitar')]
 ],vmCriteria.visit||'');
}
function vmToolsApply(view){
 enabledCats.clear();for(const id of view.cats)if(catById.has(id))enabledCats.add(id);
 activeSubFilters.clear();for(const [k,v] of restoreChoices(view.sub,catById))activeSubFilters.set(k,v);
 vmCriteria={...view.filters};setHideFound(view.hideFound);
 activeKey=null;buildFilterDrawer();dropHiddenSelection();vmRefresh();
 if(vmDlg.open)vmDlg.close();
 showWpToast(view.name,'ok');
}
let vmToolsLast='';
function vmBetaCyclePreset(delta=1){
 const all=vmToolsViews(),pins=all.filter(v=>v.pinned),views=pins.length?pins:all;
 if(!views.length||vmSwitching||!vmReady)return '';
 const matches=v=>v.cats.length===enabledCats.size&&v.cats.every(id=>enabledCats.has(id))&&
   v.sub.length===activeSubFilters.size&&v.sub.every(([k,x])=>JSON.stringify(activeSubFilters.get(k))===JSON.stringify(x))&&
   Object.keys(v.filters).length===Object.keys(vmCriteria).length&&
   Object.entries(v.filters).every(([k,x])=>vmCriteria[k]===x)&&v.hideFound===hideFound;
 let i=views.findIndex(v=>v.name===vmToolsLast&&matches(v));
 if(i===-1)i=views.findIndex(matches);
 if(i===-1&&delta<0)i=0;
 const next=views[(i+(delta<0?-1:1)+views.length)%views.length];
 vmToolsApply(next);vmToolsLast=next.name;
 return next.name;
}
function vmToolsDrawer(){
 if(!vmToolsQuick)return;
 vmToolsQuick.replaceChildren();
 const pinned=vmToolsViews().filter(v=>v.pinned);
 vmToolsQuick.hidden=!pinned.length;
 for(const view of pinned){
   const b=vb(vmToolsQuick,view.name,()=>vmToolsApply(view));
   b.title=view.name+' · '+view.cats.length;
 }
}
function vmBetaPresets(main,draft=()=>vmCriteria){
 const group=vx(main,'section','','vmt-presets'),state=vx(group,'strong');
 const row=vr(group),input=vx(row,'input','','grow');
 input.placeholder=vt('Preset name|Название набора|预设名称|Nombre del conjunto');
 input.ariaLabel=input.placeholder;input.maxLength=42;
 const notice=vx(null,'small');notice.role='status';
 const feedback=(value,problem=false)=>{notice.classList.toggle('bad',problem);notice.textContent=value};
 const options=()=>{
   const result=new Map([['fav',new Set(['1'])],['miss',new Set(['1'])],['r',new Set(poiItems.flatMap(p=>[p.r,p.alt?.r]).filter(Boolean))]]);
   const fields=vmToolsFieldSets.get(main.querySelector('.grid'));
   for(const key of ['county','region','ch','mode','quality','visit']){
     const list=fields?.[key];if(list)result.set(key,new Set([...list.options].map(o=>o.value)));
   }
   return result;
 };
 const snapshot=(name,pinned=true)=>({name,pinned,cats:[...enabledCats],sub:[...activeSubFilters],filters:draft(),hideFound});
 function write(rows){
   disk.views=rows;writeProgress();vmToolsDrawer();render();
 }
 const full=vt('Up to 40 presets|Не больше 40 наборов|最多 40 个预设|Máximo 40 conjuntos');
 const occupied=vt('Name already used|Название занято|名称已存在|Nombre en uso');
 const save=vb(row,vt(vmNames.save),()=>{
   const name=vmToolsRules.viewName(input.value);if(!name)return input.focus();
   const rows=vmToolsViews();
   if(rows.some(v=>v.name.toLowerCase()===name.toLowerCase()))return feedback(occupied,true);
   if(rows.length>=40)return feedback(full,true);
   const item=snapshot(name);
   write([item,...rows]);input.value='';
   vmCriteria=item.filters;vmRefresh();feedback(vt('Pinned|Закреплено|已固定|Fijado')+' · '+name);
 },'accent');
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();save.click()}};
 const transfer=vr(group);
 const exportBtn=vb(transfer,vt('Export JSON|Экспорт JSON|导出 JSON|Exportar JSON'),async()=>{
   const allowed=options(),views=vmToolsViews().map(v=>vmToolsRules.view(v,catById,allowed));
   if(views.includes(null))return feedback(vt('Update stale presets first|Обнови устаревшие наборы|请更新过期预设|Actualiza los conjuntos obsoletos'),true);
   if(await invoke('export_settings',{json:JSON.stringify({type:'ViceMeridian.filters',version:1,views},null,2)}))
      feedback(vt('Exported|Экспортировано|已导出|Exportado')+' · '+views.length);
 });
 const picker=vx(group,'input');picker.type='file';picker.accept='.json,application/json';picker.hidden=true;
 vb(transfer,vt('Import JSON|Импорт JSON|导入 JSON|Importar JSON'),()=>picker.click());
 vb(transfer,vt('Visits and alerts|Посещения и уведомления|访问和通知|Visitas y avisos'),()=>vmOpen('tools'));
 picker.onchange=async()=>{
   const file=picker.files?.[0];if(!file)return;picker.value='';
   try{
     if(file.size>524288)throw Error();
     const parsed=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
     if(!main.isConnected||vmSwitching)return;
     if(parsed?.views?.length+vmToolsViews().length>40)return feedback(full,true);
     if(Array.isArray(parsed?.views))for(const view of parsed.views){
       if(Array.isArray(view?.cats)&&view.cats.length<=200)view.cats=groupLayers(view.cats,poiData.categories);
       migrateAtms(view);
     }
     const rows=vmToolsRules.mergeViews(vmToolsViews(),parsed,catById,options());
     if(!rows)throw Error();
     write(rows);feedback(vt('Imported|Импортировано|已导入|Importado')+' · '+parsed.views.length);
   }catch{feedback(vt('Invalid preset file|Не удалось прочитать наборы|预设文件无效|Archivo de conjuntos no válido'),true)}
 };
 group.append(notice);
 const list=vx(group,'div','','vmt-list');
 function render(){
   const rows=vmToolsViews();
   state.textContent=vt('Presets|Наборы фильтров|筛选预设|Conjuntos de filtros')+' · '+rows.length+'/40';
   list.replaceChildren();exportBtn.disabled=!rows.length;
   for(const [index,item] of rows.entries()){
     const line=vx(list,'div','','vmt-view');
     const action=(text,label,fn,cls='')=>{
       const b=vb(line,text,fn,cls);b.title=vt(label);b.ariaLabel=b.title+' · '+item.name;return b;
     };
     const pin=action(item.pinned?'★':'☆',item.pinned?'Unpin|Открепить|取消固定|Desfijar':'Pin to filters|Закрепить в фильтрах|固定到筛选|Fijar en filtros',
       ()=>{item.pinned=!item.pinned;write(rows)},'vmt-star');
     pin.setAttribute('aria-pressed',String(!!item.pinned));
     const apply=action(item.name,'Apply|Применить|应用|Aplicar',()=>vmToolsApply(item),'vmt-use');
     vx(apply,'small',item.cats.length);
     for(const [step,arrow,label] of [[-1,'↑','Move up|Выше|上移|Subir'],[1,'↓','Move down|Ниже|下移|Bajar']]){
       action(arrow,label,()=>{const copy=rows.slice();copy.splice(index,1);copy.splice(index+step,0,item);write(copy)}).disabled=!rows[index+step];
     }
     action('✎','Rename|Переименовать|重命名|Renombrar',()=>{
       apply.hidden=true;const edit=vx(null,'input');apply.after(edit);edit.value=item.name;edit.maxLength=42;edit.focus();edit.select();
       edit.onkeydown=e=>{
         if(e.key==='Escape'){e.preventDefault();e.stopPropagation();render()}
         if(e.key==='Enter'&&!e.isComposing){e.preventDefault();edit.blur()}
       };
       edit.onblur=()=>{
         if(!edit.isConnected)return;
         const name=vmToolsRules.viewName(edit.value);
         if(name&&rows.some(v=>v!==item&&v.name.toLowerCase()===name.toLowerCase()))feedback(occupied,true);
         else if(name)item.name=name;
         write(rows);
       };
     });
     action('↻','Replace with current filters|Заменить текущими фильтрами|替换为当前筛选|Reemplazar con filtros actuales',()=>{
       if(!confirm(vt('Update preset|Обновить набор|更新预设|Actualizar conjunto')+' «'+item.name+'»?'))return;
       const copy=rows.slice();copy[index]=snapshot(item.name,!!item.pinned);write(copy);
     });
     action('×',vmNames.remove,()=>{
       if(confirm(vt(vmNames.remove)+' «'+item.name+'»?'))write(rows.filter(x=>x!==item));
     });
   }
 }
 render();
}

// Keep the live visit detector independent of what happens to be visible on the map.
function vmToolsSetVisit(p,on,automatic=false){
 if(!vmToolsRules.venues.has(p.c))return;
 if(on){
   vmToolsVisits.set(p.id,Date.now());vmToolsSkipped.delete(p.id);
 }else{
   vmToolsVisits.delete(p.id);
   // Respect a manual undo even if the player is still standing at this shop.
   vmToolsSkipped.add(p.id);
 }
 vmToolsStore();
 if(vmCriteria.visit){activeKey=null;vmRefresh()}
 const box=document.getElementById('vmx-card');
 if(box&&selectedPoi?.id===p.id)vmBetaVisitCard(box,p);
 if(vmDlg.open&&vmPage==='tools')vmToolsVisitList(vmDlg.querySelector('.vmt-visits'));
 if(on&&automatic)vmBetaToast({kind:'visit',title:vt('New visit|Новое посещение|首次到访|Primera visita'),text:placeTitle(p)});
}
function vmBetaVisitCard(box,p){
 box.querySelector('.vmt-visit')?.remove();
 if(!vmToolsRules.venues.has(p.c))return;
 const visited=vmToolsVisits.has(p.id);
 const b=vb(box,visited?vt('Visited ✓|Посещено ✓|已去过 ✓|Visitado ✓'):vt('Mark visited|Отметить посещение|标记已去过|Marcar visita'),
   ()=>vmToolsSetVisit(p,!visited),'vmx-link vmt-visit'+(visited?' accent':''));
 b.setAttribute('aria-pressed',String(visited));
 b.title=visited?vt('Undo visit|Отменить посещение|撤销访问|Deshacer visita'):b.textContent;
}
function vmToolsVisitList(host){
 if(!host)return;
 host.replaceChildren();
 const totals=poiItems.reduce((n,p)=>n+Number(vmToolsRules.venues.has(p.c)),0);
 const head=vr(host);
 vx(head,'strong',vt('Visited|Посещено|已去过|Visitados')+' · '+vmToolsVisits.size+' / '+totals);
 const show=(text,value)=>vb(head,vt(text),()=>{
   vmCriteria={visit:value};
   enabledCats.clear();activeSubFilters.clear();
   for(const cat of vmToolsRules.venues)if(catById.has(cat))enabledCats.add(cat);
   setHideFound(false);buildFilterDrawer();dropHiddenSelection();vmRefresh();vmDlg.close();
 });
 show('Visited|Посещённые|已去过|Visitados','yes').disabled=!vmToolsVisits.size;
 show('Unvisited|Остальные|未去过|Pendientes','no');
 if(vmToolsSkipped.size)vb(head,vt('Resume auto visits|Вернуть автоучёт|恢复自动记录|Reactivar visitas')+' · '+vmToolsSkipped.size,()=>{
   vmToolsSkipped.clear();vmToolsDwell.reset();vmToolsStore();vmToolsVisitList(host);
 });
 if(!vmToolsVisits.size)return;
 const list=vx(host,'div','','vmt-list');
 for(const [id,at] of [...vmToolsVisits].sort((a,b)=>b[1]-a[1]).slice(0,40)){
   const p=vmPoints.get(id);if(!p)continue;
   const row=vx(list,'div','','vmt-recent');
   const name=placeTitle(p);
   vb(row,name,()=>{vmDlg.close();tripUi.visit(p)});
   vx(row,'small',new Date(at).toLocaleDateString(vmI.lang,{day:'numeric',month:'short'}));
   const undo=vb(row,'×',()=>vmToolsSetVisit(p,false));
   undo.ariaLabel=undo.title=vt('Undo visit|Отменить посещение|撤销访问|Deshacer visita')+' · '+name;
 }
}
function vmToolsWatch(){
 clearInterval(vmToolsTimer);vmToolsDwell.reset();
 if(!vmToolsPrefs().track)return;
 vmToolsTimer=setInterval(()=>{
   if(!vmReady||!readyToSave||vmSwitching||vmHold||vmPause||!freshStart().gps){vmToolsDwell.reset();return}
   const s=vmToolsPrefs();
   const nearby=new Set(spatial.nearby(player.x,player.y,s.distance+2));
   for(const id of Object.keys(disk.entrances||{})){
     const p=vmPoints.get(id);if(p)nearby.add(p);
   }
   const target=vmToolsDwell.sample(player,Date.now(),nearby,disk.entrances,s);
   if(!target||vmToolsVisits.has(target.id)||vmToolsSkipped.has(target.id))return;
   vmToolsSetVisit(target,true,true);
 },500);
}
function vmToolsSound(){
 try{
   const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
   vmToolsAudio??=new C();
   const ctx=vmToolsAudio;
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   const osc=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime;
   osc.frequency.setValueAtTime(830,now);
   osc.frequency.exponentialRampToValueAtTime(1160,now+.095);
   g.gain.setValueAtTime(.001,now);g.gain.linearRampToValueAtTime(.045,now+.012);
   g.gain.exponentialRampToValueAtTime(.0001,now+.2);
   osc.connect(g);g.connect(ctx.destination);
   osc.start(now);osc.stop(now+.22);
 }catch{/* The text alert stays available without an audio device. */}
}
function vmBetaToast({title='',text='',kind='item'}={},preview=false){
 const s=vmToolsPrefs();
 if(!preview&&(!s.enabled||!(kind==='visit'?s.visits:kind==='collection'?s.collections:s.items)))return;
 const event={title:String(title).slice(0,112),text:String(text).slice(0,240),kind};
 const host=vmDlg.open?vmDlg:document.body;
 let stack=host.querySelector(':scope > .vmt-stack');
 if(!stack){stack=vx(host,'div','','vmt-stack');stack.role='status';stack.setAttribute('aria-live','polite')}
 stack.dataset.corner=s.corner;stack.dataset.size=s.size;
 if(preview)stack.replaceChildren();
 while(stack.childElementCount>=3)stack.firstElementChild.remove();
 const card=vx(stack,'div','','vmt-toast');card.dataset.kind=kind;
 vx(card,'span',kind==='collection'?'★':kind==='visit'?'⌖':'✓','vmt-check');
 const copy=vx(card,'div');
 vx(copy,'strong',event.title);vx(copy,'div',event.text);
 card.style.setProperty('--vmt-life',s.seconds+'s');
 setTimeout(()=>{card.remove();if(!stack.childElementCount)stack.remove()},s.seconds*1000);
 if(s.sound)vmToolsSound();
 // The OBS bridge is optional. A disconnected overlay must not affect progress.
 if(typeof vmBetaNotify==='function'){
   try{Promise.resolve(vmBetaNotify({...event,corner:s.corner,size:s.size,seconds:s.seconds,preview})).catch(()=>{})}catch{}
 }
}
function vmBetaFound(changes,auto=false){
 if(!vmReady||vmSwitching||!vmToolsPrefs().enabled)return;
 const added=changes.filter(c=>c.on&&vmPoints.has(c.id));if(!added.length)return;
 if(added.length===1){
   const p=vmPoints.get(added[0].id);
   vmBetaToast({title:vmI.catName(catById.get(p.c)),text:placeTitle(p)});
 }else{
   vmBetaToast({title:vt(auto?'Synced|Синхронизация|已同步|Sincronización':'Progress|Прогресс|进度|Progreso'),
     text:vt('New finds|Новые находки|新增收集|Nuevos hallazgos')+' · '+added.length});
 }
 if(!vmToolsPrefs().collections)return;
 vmToolsCollections??=vmToolsRules.collectionIndex(poiItems);
 const completed=vmToolsCollections(changes,foundSet);
 if(completed.length>2){
   vmBetaToast({kind:'collection',title:vt('Collections complete|Коллекции собраны|收藏完成|Colecciones completas'),text:vt('Total|Всего|总计|Total')+' · '+completed.length});return;
 }
 for(const {key,size} of completed){
   const [id,sf]=key.split('/'),cat=catById.get(id),part=cat?.subfilters?.find(row=>row.id===sf);
   if(!cat)continue;
   vmBetaToast({kind:'collection',title:vt('Collection complete|Коллекция собрана|收藏完成|Colección completa'),
     text:(part?vmI.sfLabel(part):vmI.catName(cat))+' · '+size+'/'+size});
 }
}
function vmBetaTools(main){
 const s=vmToolsPrefs();
 function toggle(parent,key,label){
   const row=vx(parent,'label','','vmt-toggle'),input=vx(row,'input');
   input.type='checkbox';input.checked=s[key];vx(row,'span',vt(label));
   input.onchange=()=>{s[key]=input.checked;vmToolsStore();if(key==='track')vmToolsWatch()};
 }
 function choice(parent,key,label,pairs){
   const select=vmSelect(parent,vt(label),pairs,s[key]);
   select.onchange=()=>{s[key]=select.value;vmToolsStore()};
 }
 function slider(parent,key,label,min,max,unit){
   const box=vx(parent,'label'),top=vx(box,'div','','vmt-value');
   vx(top,'span',vt(label));const value=vx(top,'b');
   const input=vx(box,'input');input.type='range';input.min=min;input.max=max;input.value=s[key];
   const update=()=>value.textContent=input.value+' '+vt(unit);
   input.oninput=update;update();
   input.onchange=()=>{s[key]=Number(input.value);update();vmToolsStore();if(key!=='seconds')vmToolsDwell.reset()};
 }
 const section=(label)=>{
   const area=vx(main,'section','','vmt-section');
   vx(area,'strong',vt(label));return area;
 };
 const alerts=section('Notifications|Уведомления|通知|Avisos');
 const toggles=vx(alerts,'div','','vmt-switches');
 toggle(toggles,'enabled','Show|Показывать|显示|Mostrar');
 toggle(toggles,'sound','Sound|Звук|声音|Sonido');
 toggle(toggles,'items','Finds|Находки|收集|Hallazgos');
 toggle(toggles,'collections','Collections|Коллекции|收藏|Colecciones');
 toggle(toggles,'visits','Visits|Посещения|到访|Visitas');
 const grid=vx(alerts,'div','','vmt-config');
 choice(grid,'corner','Corner|Угол экрана|位置|Esquina',[
   ['tr',vt('Top right|Справа вверху|右上|Arriba derecha')],['tl',vt('Top left|Слева вверху|左上|Arriba izquierda')],
   ['br',vt('Bottom right|Справа внизу|右下|Abajo derecha')],['bl',vt('Bottom left|Слева внизу|左下|Abajo izquierda')]
 ]);
 choice(grid,'size','Size|Размер|大小|Tamaño',[
   ['sm',vt('Small|Мелкий|小|Pequeño')],['md',vt('Medium|Обычный|中|Mediano')],['lg',vt('Large|Крупный|大|Grande')]
 ]);
 const sec='s|с|秒|s';
 slider(grid,'seconds','Duration|Длительность|持续时间|Duración',2,12,sec);
 vb(grid,vt('Preview|Предпросмотр|预览|Vista previa'),()=>vmBetaToast({kind:'collection',
   title:vt('Collection complete|Коллекция собрана|收藏完成|Colección completa'),
   text:vt('Cards|Карточки|卡片|Cartas')+' · 480/480'},true),'accent');
 const block=section('Business visits|Посещения заведений|商家访问|Visitas a negocios');
 toggle(block,'track','Detect stops by GPS|Учитывать остановки по GPS|通过 GPS 检测停留|Detectar paradas por GPS');
 const controls=vx(block,'div','','grid');
 slider(controls,'distance','Radius|Радиус|半径|Radio',3,25,'m|м|米|m');
 slider(controls,'dwell','Stop time|Время остановки|停留时间|Tiempo de parada',2,30,sec);
 vx(block,'small',vt('Visits do not count as purchases or finds.|Посещение не засчитывает покупку или находку.|到访不会计为购买或收集。|Una visita no cuenta como compra ni hallazgo.'));
 vmToolsVisitList(vx(block,'div','','vmt-visits'));
}
function vmBetaInitTools(){
 const data=vmBetaRead('tools',{});
 for(const pair of Array.isArray(data?.visited)?data.visited:[]){
   if(!Array.isArray(pair))continue;
   const [id,at]=pair,p=vmPoints.get(canonical(id));
   if(vmToolsRules.venues.has(p?.c)&&Number.isFinite(at)&&at>0)vmToolsVisits.set(p.id,at);
 }
 for(const id of Array.isArray(data?.excluded)?data.excluded:[]){
   const p=vmPoints.get(canonical(id));if(vmToolsRules.venues.has(p?.c)&&!vmToolsVisits.has(p.id))vmToolsSkipped.add(p.id);
 }
 vmToolsQuick=vx(null,'div','','vmt-quick');fdList.before(vmToolsQuick);
 vmToolsDrawer();vmToolsWatch();
 if(vmCriteria.visit||vmCriteria.region){activeKey=null;updateProgressUI();markRenderDirty()}
}
