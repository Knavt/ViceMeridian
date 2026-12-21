const useRevision2=disk.mapRevision!==1;
const revision=bundle.revision;
if(useRevision2){
 Object.assign(tables.lookup,revision.lookup);
 Object.assign(tables.known,revision.known);
}
const languageIndex={en:0,ru:1,zh:2,es:3};
function descriptionFor(p,field='d'){
 const s=p[field];
 if(!s)return '';
 const id=p.alt&&s===p.alt[field]?p.alt.id:p.id;
 const key=bundle.textIndex[id]?.[field==='d'?0:1];
 const text=bundle.descriptions[key]?.[languageIndex[window.LEONIDA_I18N.lang]];
 return text||T_POI(s);
}
function catalogSettings(){
 const host=document.getElementById('set-tab-lang');
 const box=document.createElement('details');
 box.className='vm-catalog';
 const summary=document.createElement('summary'),info=document.createElement('p'),action=document.createElement('button');
 action.className='ic-btn';
 box.append(summary,info,action);host.append(box);
 function render(){
   const lang=languageIndex[window.LEONIDA_I18N.lang];
   summary.textContent=['Map database','База меток','地图库','Base de marcadores'][lang]+' · v'+(useRevision2?2:1);
   const nums=[revision.items.length,Object.keys(revision.links).length,Object.keys(revision.lookup).length];
   const words=[['new points','matches','card links'],['новых точек','совпадений','привязок карточек'],['新增地点','合并配对','卡片关联'],['puntos nuevos','coincidencias','vínculos de cartas']][lang];
   info.textContent='v1 → v2 · '+nums.map((n,i)=>n+' '+words[i]).join(' · ')+'. '+['Your edits and progress are kept. The map will reload.','Правки и прогресс сохранятся. Карта перезагрузится.','保留修改和进度。地图将重新加载。','Se guardan tus cambios y el progreso. El mapa se recargará.'][lang];
   action.textContent=(useRevision2?['Restore v1','Вернуть v1','恢复 v1','Restaurar v1']:['Apply v2','Применить v2','应用 v2','Aplicar v2'])[lang];
 }
 render();window.LEONIDA_I18N.onChange(render);
 action.onclick=async()=>{
   action.disabled=true;
   disk.mapRevision=useRevision2?1:2;
   try{await flushProgress();location.reload()}
   catch(err){disk.mapRevision=useRevision2?2:1;action.disabled=false;showWpToast(String(err))}
 };
}
