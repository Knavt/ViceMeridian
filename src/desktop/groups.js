const foldedGroups=new Set(disk.hiddenGroupsV1||[]);
const expandedCategories=new Set();
const expandedMissionBranches=new Set();
const missionBranches=[
 ['main','Main story|Основной сюжет|主线剧情|Historia principal'],
 ['side','Side missions|Побочные задания|支线任务|Misiones secundarias']
];
function missionBranch(list,c,key,title,expanded,change,active){
 const rows=c.subfilters.filter(s=>s.branch===key);
 if(!rows.length)return;
 const node=vx(list,'div','','fd-mission');
 node.dataset.stream=key;
 const head=vx(node,'div','','fd-mission-head');
 const select=vb(head,vt(title),()=>change(key),'fd-sub-option');
 select.dataset.branch=key;
 select.setAttribute('aria-pressed',branchState(c,key,active));
 vx(select,'span',rows.reduce((n,s)=>n+s.count,0),'sf-n');
 const content=vx(node,'div','','fd-mission-items');
 content.id=(list.id||'vmp-missions')+'-'+key;
 content.setAttribute('role','group');content.setAttribute('aria-label',vt(title));
 const arrow=vb(head,'',()=>{
   if(content.hidden)expanded.add(key);else expanded.delete(key);
   fold(!content.hidden);
 },'fd-expand');
 arrow.setAttribute('aria-label',vt(title));arrow.setAttribute('aria-controls',content.id);
 function fold(hidden){
   content.hidden=hidden;
   arrow.setAttribute('aria-expanded',String(!hidden));
 }
 fold(!expanded.has(key));
 content.addEventListener('keydown',e=>{
   if(e.key!=='Escape')return;
   e.preventDefault();e.stopPropagation();arrow.click();arrow.focus();
 });
 return content;
}
function missionOptions(list,c,expanded,change,active){
 return new Map(missionBranches.map(([key,title])=>[key,missionBranch(list,c,key,title,expanded,change,active)]));
}
const nearestCaption='Nearest|Ближайшая|最近|Más cerca';
function refreshCategories(){
 if(hoveredPoi&&!filterAllows(hoveredPoi)){
   hoveredPoi=null;
   poiTooltip.style.display='none';
 }
 dropHiddenSelection();
 saveCats();
 updateProgressUI();
 markRenderDirty();
}
function showWholeCategory(id){
 if(!vmLayerAvailable(id))return;
 enabledCats.add(id);
 // The default card view only includes confirmed editions, not all locations.
 if(id==='og6_card')activeSubFilters.set(id,'allLocations');
 else activeSubFilters.delete(id);
}
function initCategoryActions(){
 // The drawer tracks goals, whereas the map displays every individual place.
 // Explain the difference using this session's actual (possibly edited) data.
 const info=vx(null,'details','','fd-catalog');
 const summary=vx(info,'summary'),caption=vx(summary,'span'),total=vx(summary,'b');
 const note=vx(info,'p'),cards=catById.get('og6_card');
 const references=poiItems.length-spatial.counts(new Set()).trackTotal;
 total.textContent=poiItems.length;
 fdDrawer.querySelector('.fd-progress').prepend(info);
 const bar=vx(null,'div','','fd-category-actions');
 const nearest=document.getElementById('btn-nearest-unfound');
 fdList.before(bar);
 initDrawerSearch();
 bar.append(nearest);
 btnFilters.setAttribute('aria-controls',fdDrawer.id);
 btnFilters.setAttribute('aria-expanded',!fdDrawer.classList.contains('collapsed'));
 // A focused drawer control owns Space. Do not also switch the map to 3D.
 fdDrawer.addEventListener('keydown',e=>{if(e.key===' ')e.stopPropagation()});
 function selectAll(show){
   enabledCats.clear();
   expandedCategories.clear();
   activeSubFilters.clear();
   if(show)for(const cat of poiData.categories)showWholeCategory(cat.id);
   refreshCategories();
 }
 const clear=vb(bar,'',()=>selectAll(false),'vmx-link');
 const all=vb(bar,'',()=>selectAll(true),'vmx-link');
 function label(){
   caption.textContent=vt('Map locations|Меток на карте|地图标记|Puntos del mapa');
   note.textContent=tripText(
     `Progress excludes ${references} reference points. Cards have ${cards.count} locations. Each of the ${cards.size} editions counts once.`,
     `В прогресс не входят справочные метки (${references}). У карточек ${cards.count} мест на карте. Каждый из ${cards.size} выпусков засчитывается один раз.`,
     `进度不含 ${references} 个参考点。卡片有 ${cards.count} 个位置，${cards.size} 种卡片每种只计一次。`,
     `El progreso excluye ${references} puntos de referencia. Hay ${cards.count} ubicaciones de cartas. Cada una de las ${cards.size} ediciones cuenta una vez.`);
   nearest.textContent=vt(nearestCaption);
   clear.textContent=vt('Clear all|Снять все|取消全选|Desmarcar todo');
   all.textContent=vt('Show all|Показать все|全部显示|Mostrar todo');
 }
 label();vmI.onChange(label);
}
function categoryOptions(c){
 const options=[null,...c.subfilters||[]];
 if(c.id==='og6_card')options.push({id:'allLocations',names:cardLabels.locations,count:c.count,size:0});
 return options;
}
// Filtering the drawer must never change the saved category selection.
let drawerPick=()=>{};
function recordDrawerHit(hits,p){
 // A merged pin may belong to two layers, and verified doors also
 // appear under safe codes. Only include children of their own layer.
 for(const id of [p.c,p.extraCat,p.doorCode&&'cajas_fuertes']){
   if(!id)continue;
   const c=catById.get(id);
   if(!c)continue;
   if(!hits.has(id))hits.set(id,new Set());
   for(const sf of c.subfilters||[])if(filterMember(p,id,sf.id))hits.get(id).add(sf.id);
 }
}
function initDrawerSearch(){
 const wrap=searchEl.closest('.search-wrap');
 fdList.before(wrap);
 const clear=vb(wrap,'×',()=>{searchEl.focus();reset()},'fd-search-clear');
 const empty=vx(wrap,'div','','fd-search-empty');
 clear.hidden=empty.hidden=true;
 empty.setAttribute('role','status');
 const strings=()=>{
   searchEl.placeholder=vt('Search places and filters|Поиск мест и фильтров|搜索地点和筛选项|Buscar lugares y filtros');
   searchEl.setAttribute('aria-label',searchEl.placeholder);
   clear.title=vt('Clear search|Очистить поиск|清空搜索|Borrar búsqueda');
   clear.setAttribute('aria-label',clear.title);
   empty.textContent=vt('No matches|Ничего не найдено|未找到结果|Sin resultados');
 };
 strings();
 let last=null,searching=false,scroll=0;
 const childList=row=>row?.nextElementSibling?.classList.contains('fd-sub-list')?row.nextElementSibling:null;
 function mark(button){
   last?.classList.remove('fd-highlight');
   last=button||null;
   last?.classList.add('fd-highlight');
 }
 function showBranch(node,open){
   node.querySelector('.fd-mission-items').hidden=!open;
   node.querySelector('.fd-expand').setAttribute('aria-expanded',String(open));
 }
 function rowFor(p){
   const row=categoryRows.get(p?.c);
   if(!row)return null;
   const section=childList(row);
   if(p.sf&&section)for(const leaf of section.querySelectorAll('[data-sf]'))if(leaf.dataset.sf===p.sf)return leaf;
   return row.firstElementChild;
 }
 function reveal(){
   if(!last?.isConnected)return;
   const group=last.closest('.fd-group');
   group.classList.remove('folded');
   group.querySelector('.fd-group-name').setAttribute('aria-expanded','true');
   const list=last.closest('.fd-sub-list');
   if(list){
     const row=list.previousElementSibling;
     expandedCategories.add(row.dataset.cat);
     list.hidden=false;row.lastElementChild.setAttribute('aria-expanded','true');
   }
   const branch=last.closest('.fd-mission-items')?.parentElement;
   if(branch){expandedMissionBranches.add(branch.dataset.stream);showBranch(branch,true)}
   last.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function reset(){
   searchEl.value='';searchRes.style.display='none';searchRes.replaceChildren();
   clear.hidden=empty.hidden=true;
   if(!searching)return;
   searching=false;
   fdList.classList.remove('fd-searching');
   for(const el of fdList.querySelectorAll('.fd-query-hide,.fd-search-open'))el.classList.remove('fd-query-hide','fd-search-open');
   for(const g of fdList.querySelectorAll('.fd-group')){
     const collapsed=foldedGroups.has(g.dataset.group);
     g.classList.toggle('folded',collapsed);
     g.querySelector('.fd-group-name').setAttribute('aria-expanded',String(!collapsed));
   }
   for(const node of fdList.querySelectorAll('[data-stream]'))showBranch(node,expandedMissionBranches.has(node.dataset.stream));
   updateProgressUI();
   fdList.scrollTop=scroll;
   reveal();
 }
 function apply(){
   const q=normPlace(searchEl.value.trim());
   if(!q){reset();return}
   if(!searching)scroll=fdList.scrollTop;
   searching=true;clear.hidden=false;fdList.classList.add('fd-searching');
   const hits=new Map();
   for(const result of searchRes.querySelectorAll('[data-i]')){
     if(searchRes.style.display==='none')break;
     const p=result.vmPoint;
     if(!p)continue;
     recordDrawerHit(hits,p);
   }
   const match=text=>normPlace(text).includes(q);
   let best=null,rank=Infinity;
   function consider(button,priority){
     if(priority<rank){rank=priority;best=button}
   }
   for(const g of fdList.querySelectorAll('.fd-group')){
     const groupMatch=match(g.querySelector('.fd-group-name').textContent);
     let count=0;
     for(const row of g.querySelectorAll('.fd-cat')){
       const id=row.dataset.cat,c=catById.get(id),list=childList(row);
       const title=vmI.catName(c),direct=match(title),whole=groupMatch||direct;
       const points=hits.get(id);
       let any=false;
       if(list){
         for(const option of list.querySelectorAll('[data-sf]')){
           const key=option.dataset.sf;
           const node=option.closest('[data-stream]');
           const branch=node?.querySelector('[data-branch]');
           const branchHit=branch&&match(branch.firstChild.textContent);
         const label=key!=='all'&&match([...option.childNodes].find(n=>n.nodeType===3)?.textContent||'');
           const point=points?.has(key);
           const show=whole||branchHit||label||point;
           option.classList.toggle('fd-query-hide',!show);
           if(label)consider(option,2);
           else if(branchHit)consider(branch,1);
           else if(point)consider(option,4);
           if(label||point||branchHit)any=true;
         }
         for(const node of list.querySelectorAll('[data-stream]')){
           const visible=!!node.querySelector('[data-sf]:not(.fd-query-hide)');
           node.classList.toggle('fd-query-hide',!visible);
           showBranch(node,expandedMissionBranches.has(node.dataset.stream)||visible&&!whole);
         }
         row.classList.toggle('fd-search-open',!!any&&!whole);
         syncCategory(row,c,enabledCats.has(id),activeSubFilters.get(id)||'all');
       }
       const show=whole||any||!!points;
       row.classList.toggle('fd-query-hide',!show);
       if(list)list.classList.toggle('fd-query-hide',!show);
       if(show){count++;consider(row.firstElementChild,direct?0:groupMatch?3:5)}
     }
     g.classList.toggle('fd-query-hide',!count);
     g.classList.remove('folded');
     g.querySelector('.fd-group-name').setAttribute('aria-expanded','true');
   }
   mark(best);
   empty.hidden=!!best||searchRes.style.display==='block';
   fdList.scrollTop=0;
 }
 drawerPick=p=>{if(p)mark(rowFor(p));reset()};
 fdList.addEventListener('click',e=>{
   const button=e.target.closest('.fd-cat-toggle,[data-sf],[data-branch]');
   if(button)mark(searching?button:null);
 },true);
 searchEl.addEventListener('input',apply);
 searchEl.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&searchEl.value){e.stopImmediatePropagation();e.preventDefault();reset()}
   if(e.key==='Enter'&&searching&&last&&searchRes.style.display!=='block'){e.preventDefault();last.click()}
 });
 vmI.onChange(()=>{strings();if(searching)apply()});
}
// Count a large safe with a code just once when both filters are active.
const unionCounts=new WeakMap();
function selectedCount(c,active){
 if(!unionCounts.has(active)){
   unionCounts.set(active,poiItems.filter(p=>filterMember(p,c.id,active)).length);
 }
 return unionCounts.get(active);
}
function selectSubcategory(c,sf){
 const id=sf?.id||'all';
 const prev=enabledCats.has(c.id)&&activeSubFilters.get(c.id);
 toggleChoice(enabledCats,activeSubFilters,c.id,id);
 refreshCategories();
 if(!enabledCats.has(c.id)||prev&&id!=='all'&&id!=='allLocations')return;
 const matching=poiItems.filter(p=>filterMember(p,c.id,id));
 const name=sf?vmI.sfLabel(sf):vmI.catName(c);
 showWpToast(name+' · '+matching.length,'ok');
 if(!sf||!matching.length)return;
 for(const p of matching){
   projV.set(p.x,p.mapZ??p.z??2,-p.y).project(mapProjection);
   if(Math.abs(projV.z)<=1&&Math.abs(projV.x)<=.92&&Math.abs(projV.y)<=.92)return;
 }
 const first=(c.id==='veh_raros'&&id==='garaje'&&matching.find(p=>p.id==='uveh_gxt_elegy_gellhorn_raceway'))||matching[0];
 force2D=false;
 flyTo(first.x,first.y,2600,null,0,720);
}
function appendCategory(group,c){
 if(!vmLayerAvailable(c.id))return;
 const row=vx(group,'div','','fd-cat');
 row.dataset.cat=c.id;
 row.addEventListener('contextmenu',e=>vmCompleteCategory(e,c));
 categoryRows.set(c.id,row);
 const name=vmI.catName(c),hasOptions=!!c.subfilters?.length;
 const toggle=vb(row,'',()=>{
   if(enabledCats.has(c.id))enabledCats.delete(c.id);
   else enabledCats.add(c.id);
   refreshCategories();
 },'fd-cat-toggle');
 const img=vx(vx(toggle,'span','','fd-ico-wrap'),'img');
 img.alt='';img.dataset.ico=c.icon;img.src=symbolSources[c.icon];
 vx(toggle,'span',name,'fd-cname');
 vx(toggle,'span',c.count,'fd-cnt');
 if(!hasOptions)return;
 const list=vx(group,'div','','fd-sub-list');
 list.id='fd-sub-'+c.id;
 list.setAttribute('role','group');list.setAttribute('aria-label',name);
 function reveal(){
   const panel=fdList.getBoundingClientRect();
   const offset=list.getBoundingClientRect().bottom-panel.bottom;
   if(offset>0)fdList.scrollTop+=Math.min(offset,Math.max(0,row.getBoundingClientRect().top-panel.top));
 }
 const expand=vb(row,'',()=>{
   if(!list.hidden){expandedCategories.delete(c.id);row.classList.remove('fd-search-open')}
   else expandedCategories.add(c.id);
   syncCategory(row,c,enabledCats.has(c.id),activeSubFilters.get(c.id)||'all');
   if(!list.hidden)reveal();
 },'fd-expand');
 expand.title=vt('Subcategories|Подкатегории|子分类|Subcategorías')+' · '+name;
 expand.setAttribute('aria-label',expand.title);
 expand.setAttribute('aria-controls',list.id);
 const cards=c.id==='og6_card',options=categoryOptions(c);
 let branches;
 for(const sf of options){
   if(sf?.branch&&!branches)branches=missionOptions(list,c,expandedMissionBranches,key=>{
     toggleBranch(enabledCats,activeSubFilters,c,key);refreshCategories();
   },enabledCats.has(c.id)&&activeSubFilters.get(c.id));
   const label=sf?vmI.sfLabel(sf):cards?tripText(...cardLabels.collections):vt(vmNames.all);
   const option=vb(branches?.get(sf?.branch)||list,label,()=>selectSubcategory(c,sf),'fd-sub-option');
   option.dataset.sf=sf?.id||'all';
   if(sf?.icon&&symbolSources[sf.icon]){
     const icon=document.createElement('img');
     icon.alt='';icon.width=icon.height=16;icon.src=symbolSources[sf.icon];option.prepend(icon);
   }
   vx(option,'span',sf?.count??c.count,'sf-n');
   if(cards){
     const locations=sf?.count??c.subfilters.reduce((n,s)=>n+(s.size?s.count:0),0);
     option.title=vt('Locations|Мест на карте|地图位置|Ubicaciones')+' · '+locations;
     option.dataset.size=sf?sf.size:c.size;
   }
 }
 if(c.trackable){
   const near=vb(list,vt(nearestCaption),()=>goToNearestUnfound(c.id,activeSubFilters.get(c.id)||'all'),'fd-sf-near');
   near.title=vt('Show nearest unfound|Показать ближайшую ненайденную точку|显示最近未找到的地点|Ver el pendiente más cercano')+' · '+name;
 }
 list.onkeydown=e=>{
   if(e.key!=='Escape')return;
   e.preventDefault();e.stopPropagation();expand.click();expand.focus();
 };
}
function syncCategory(row,c,on,active){
 row.classList.toggle('on',on);
 row.firstElementChild.setAttribute('aria-pressed',on);
 if(!c.subfilters?.length)return;
 const list=row.nextElementSibling,open=expandedCategories.has(c.id)||row.classList.contains('fd-search-open');
 row.lastElementChild.setAttribute('aria-expanded',open);
 list.hidden=!open;
 if(open)for(const option of list.querySelectorAll('[data-sf]')){
   option.setAttribute('aria-pressed',on&&hasChoice(active,option.dataset.sf));
 }
 if(open&&c.id==='misiones')for(const option of list.querySelectorAll('[data-branch]')){
   option.setAttribute('aria-pressed',branchState(c,option.dataset.branch,on&&active));
 }
 if(c.id==='og6_card'){
   const counts=cardProgress(cardPoints,foundSet);
   const selected=c.subfilters.find(s=>s.id===active);
   const score=(id,size)=>size?(counts.get(id)||0)+'/'+size:String(selected?.count??c.count);
   if(open)for(const option of list.querySelectorAll('[data-sf]')){
     const size=Number(option.dataset.size);
     if(size)option.querySelector('.sf-n').textContent=score(option.dataset.sf,size);
   }
   if(!Array.isArray(active))return active==='allLocations'?String(c.count):score(active,selected?selected.size:c.size);
   // Reports describe locations, while a confirmed edition may have two locations.
   if(hasChoice(active,'unassigned'))return String(selectedCount(c,active));
   const editions=c.subfilters.filter(s=>hasChoice(active,s.id));
   const found=editions.reduce((sum,s)=>sum+(counts.get(s.id)||0),0);
   return found+'/'+editions.reduce((sum,s)=>sum+s.size,0);
 }
 if(Array.isArray(active))return selectedCount(c,active)+'/'+c.count;
}
function groupButtons(el,g){
 el.dataset.group=g.id;
 const head=el.querySelector('.fd-group-head');
 const title=head.querySelector('.fd-group-name');
 title.setAttribute('role','button');
 title.tabIndex=0;
 function renderFold(){
   const folded=foldedGroups.has(g.id);
   el.classList.toggle('folded',folded);
   title.setAttribute('aria-expanded',String(!folded));
 }
 function toggle(){
   if(el.classList.contains('folded'))foldedGroups.delete(g.id);
   else foldedGroups.add(g.id);
   renderFold();
   disk.hiddenGroupsV1=[...foldedGroups];
   writeProgress();
 }
 head.onclick=e=>{if(!e.target.closest('.fd-group-acts'))toggle()};
 title.onkeydown=e=>{
   if(e.key==='Enter'||e.key===' '){
     e.stopPropagation();e.preventDefault();
     if(!e.repeat)toggle();
   }
 };
 renderFold();
}
