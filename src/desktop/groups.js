const foldedGroups=new Set(disk.hiddenGroupsV1||[]);
function initCategoryActions(){
 const bar=vx(null,'div','','fd-category-actions');
 fdSubTray.before(bar);
 function selectAll(show){
   enabledCats.clear();
   if(show){
     // A saved subcategory such as "With codes" would exclude other markers.
     activeSubFilters.clear();
     for(const cat of poiData.categories)enabledCats.add(cat.id);
   }
   if(hoveredPoi&&!filterAllows(hoveredPoi)){
     hoveredPoi=null;
     poiTooltip.style.display='none';
   }
   dropHiddenSelection();
   saveCats();
   updateProgressUI();
   markRenderDirty();
 }
 const clear=vb(bar,'',()=>selectAll(false),'vmx-link');
 const all=vb(bar,'',()=>selectAll(true),'vmx-link');
 function label(){
   clear.textContent=vt('Clear all|Снять все|取消全选|Desmarcar todo');
   all.textContent=vt('Show all|Показать все|全部显示|Mostrar todo');
 }
 label();vmI.onChange(label);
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
