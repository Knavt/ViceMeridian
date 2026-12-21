const foldedGroups=new Set(disk.hiddenGroupsV1||[]);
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
