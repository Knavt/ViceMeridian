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
 const auto=document.getElementById('vm-auto-position-count');
 if(auto&&vmCalibration){
   const n=vmCalibration.ids().filter(id=>vmCalibration.point(id)).length;
   auto.textContent=n?' · '+n:'';
 }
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
 const autoRow=row.cloneNode(false),auto=vx(autoRow,'input'),autoTitle=vx(autoRow,'span');
 const autoCount=vx(autoRow,'span');autoCount.id='vm-auto-position-count';
 auto.type='checkbox';auto.id='vm-auto-position';auto.checked=vmCalibration.active();
 row.before(autoRow);
 auto.onchange=()=>{
   if(vmSwitching)return;
   vmCalibration.toggle(auto.checked);
   vmBetaSave('positions',vmCalibration.snapshot());
   vmReposition(vmCalibration.ids());
 };
 const panel=vx(null,'div','','vm-place-panel');row.after(panel);
 const explain=vx(panel,'small');
 const button=vb(panel,'',async()=>{
   const report=locationReport();
   if(report.items.length)await invoke('export_settings',{json:JSON.stringify(report)});
 },'fd-mini-btn');button.id='vm-export-checks';
 const language=()=>{
   autoTitle.textContent=vt('Auto-correct container positions|Обновлять координаты ящиков и SCOOP|自动修正容器坐标|Ajustar coordenadas de contenedores');
   autoRow.title=vt('Confirmed object positions in this profile only.|Только подтверждённые координаты в этом профиле.|仅限此档案的已验证坐标。|Solo posiciones confirmadas en este perfil.');
   caption.textContent=vt('Edit pin positions with GPS|Правка координат по GPS|用 GPS 校正标记|Corregir marcadores con GPS');
   panel.hidden=!locationReport().items.length;
   explain.textContent=vt('Export previous checks saved on this device.|Можно выгрузить прежние проверки, сохранённые на этом устройстве.|可以导出此设备上已有的位置记录。|Puedes exportar comprobaciones previas de este equipo.');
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
