const foldedGroups=new Set(disk.hiddenGroupsV1||[]);
const expandedCategories=new Set();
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
   if(expandedCategories.has(c.id))expandedCategories.delete(c.id);
   else expandedCategories.add(c.id);
   syncCategory(row,c,enabledCats.has(c.id),activeSubFilters.get(c.id)||'all');
   if(!list.hidden)reveal();
 },'fd-expand');
 expand.title=vt('Subcategories|Подкатегории|子分类|Subcategorías')+' · '+name;
 expand.setAttribute('aria-label',expand.title);
 expand.setAttribute('aria-controls',list.id);
 const cards=c.id==='og6_card',options=categoryOptions(c);
 for(const sf of options){
   const label=sf?vmI.sfLabel(sf):cards?tripText(...cardLabels.collections):vt(vmNames.all);
   const option=vb(list,label,()=>selectSubcategory(c,sf),'fd-sub-option');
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
 const list=row.nextElementSibling,open=expandedCategories.has(c.id);
 row.lastElementChild.setAttribute('aria-expanded',open);
 list.hidden=!open;
 if(open)for(const option of list.querySelectorAll('[data-sf]')){
   option.setAttribute('aria-pressed',on&&hasChoice(active,option.dataset.sf));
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
   if(foldedGroups.has(g.id))foldedGroups.delete(g.id);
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
