// A location check is independent of collecting the item or sending GPS.
// A moved pin needs a fresh verdict. Preserve saved checks for older packs.
function currentCheck(p){
 const vote=disk.placeChecks?.[p.id];
 return vote&&vote.x===p.x&&vote.y===p.y&&vote.z===(p.mapZ??p.z??null)?vote.here:null;
}
function locationReport(){
 const items=[];
 for(const p of poiItems){
   const here=currentCheck(p);
   if(typeof here==='boolean')items.push({id:p.id,x:p.x,y:p.y,z:p.mapZ??p.z??null,here});
 }
 return {schema:1,kind:'location-checks',base:markerState?.active.version||0,items};
}
function refreshCheckSettings(){
 const button=document.getElementById('vm-export-checks');
 if(!button)return;
 const count=locationReport().items.length;
 button.disabled=!count;
 button.textContent=vt('Export location checks|Экспорт проверок мест|导出位置核对|Exportar comprobaciones')+' · '+count;
}
function checkSettings(){
 const prev=document.getElementById('vm-on-top')||document.getElementById('vm-sound');
 const row=prev.parentElement.cloneNode(false),box=vx(row,'input'),caption=vx(row,'span');
 box.type='checkbox';box.id='vm-edit-position';box.checked=disk.editPosition===true;
 prev.parentElement.after(row);
 const panel=vx(null,'div','','vm-place-panel');row.after(panel);
 const explain=vx(panel,'small');
 const button=vb(panel,'',async()=>{
   const report=locationReport();
   if(report.items.length)await invoke('export_feedback',{json:JSON.stringify(report)});
 },'fd-mini-btn');button.id='vm-export-checks';
 const language=()=>{
   caption.textContent=vt('Edit pin positions with GPS|Правка координат по GPS|用 GPS 校正标记|Corregir marcadores con GPS');
   explain.textContent=vt('“Here” and “Not here” stay on this device. Export saves pin locations only.|«Тут» и «Не тут» сохраняются на этом устройстве. В файл попадут только ответы и координаты меток.|核对结果仅保存在本机。仅导出核对结果和标记坐标。|Las respuestas se guardan en este equipo. Solo se exportan los resultados y las posiciones de los marcadores.');
   refreshCheckSettings();
 };
 language();vmI.onChange(language);
 box.onchange=async()=>{
   const previous=disk.editPosition;disk.editPosition=box.checked;
   box.disabled=true;
   try{await flushProgress()}
   catch(e){disk.editPosition=previous;box.checked=previous===true;vmError(e)}
   finally{box.disabled=false;setPositionControls()}
 };
}
function setPositionControls(){
 const panel=document.getElementById('vm-gps-tools');
 if(!panel)return;
 panel.hidden=disk.editPosition!==true;
 if(panel.hidden){
   document.getElementById('lm-position-msg').textContent='';
   document.getElementById('lm-accept').hidden=true;
 }
}
function locationButtons(box,p){
 const group=vx(box,'div','','vm-place');group.setAttribute('role','group');
 group.setAttribute('aria-label',vt('Is this the right spot?|Место указано верно?|位置正确吗？|¿Es el sitio correcto?'));
 const help=vt('Local check only. Click again to undo.|Только проверка места. Нажмите ещё раз, чтобы отменить.|仅核对位置。再次点击可撤销。|Solo comprueba el lugar. Pulsa de nuevo para deshacer.');
 for(const [here,title] of [[true,'Here|Тут|在这里|Aquí'],[false,'Not here|Не тут|不在这里|Aquí no']]){
   const b=vb(group,vt(title),async()=>{
     const before=disk.placeChecks?.[p.id];
     disk.placeChecks??={};
     if(currentCheck(p)===here)delete disk.placeChecks[p.id];
     else disk.placeChecks[p.id]={x:p.x,y:p.y,z:p.mapZ??p.z??null,here};
     for(const btn of group.children)btn.disabled=true;
     try{await flushProgress()}
     catch(e){
       if(before)disk.placeChecks[p.id]=before;else delete disk.placeChecks[p.id];
       throw e;
     }finally{
       if(group.isConnected&&selectedPoi===p)suiteCard(p);
       refreshCheckSettings();
     }
   },'vmx-link');
   b.id=here?'vm-here':'vm-away';b.title=help;
   b.setAttribute('aria-pressed',String(currentCheck(p)===here));
 }
}
