// Reuse the live controls and their listeners, including LAN pairing and the
// current update operation. Only one dialog owns them at a time.
let vmOriginalSettings;
function vmSetupSettings(){
 vmTabs.general='General|Основные|常规|General';
 vmTabs.host='Wi-Fi';
 const panel=document.getElementById('set-tab-lang'),updates=document.getElementById('set-tab-upd');
 document.getElementById('set-tab-btn-upd')?.remove();
 updates.classList.remove('set-panel');
 panel.append(updates);
 const referenceLabel=vx(panel,'label','','vm-reference-option');
 const referenceToggle=vx(referenceLabel,'input'),referenceText=vx(referenceLabel,'span');
 referenceToggle.type='checkbox';referenceToggle.id='vm-jump-references';
 referenceToggle.checked=vmShowReferences;
 const describeReferences=()=>referenceText.textContent=vt('Show unverified locations on the map only|Показывать неподтверждённые места только на карте|仅在地图上显示未确认的地点|Mostrar lugares sin confirmar solo en el mapa')+' ('+catById.get('jump_reference').count+')';
 describeReferences();vmI.onChange(describeReferences);
 referenceToggle.onchange=()=>{
   vmShowReferences=referenceToggle.checked;
   try{localStorage.setItem('vm-show-jump-references',vmShowReferences?'1':'0')}catch{}
   if(vmShowReferences)enabledCats.add('jump_reference');else enabledCats.delete('jump_reference');
   if(!vmShowReferences&&selectedPoi?.c==='jump_reference')hideInfoCard();
   buildFilterDrawer();refreshCategories();
   if(searchEl.value)searchEl.dispatchEvent(new Event('input'));
 };
 const support=vx(panel,'div','','vm-support');
 support.setAttribute('role','group');
 support.setAttribute('aria-labelledby','vm-support-title');
 const title=vx(support,'strong');
 title.id='vm-support-title';
 const translateSupport=()=>title.textContent=vt('Support me|Поддержите меня|支持我|Apóyame');
 translateSupport();vmI.onChange(translateSupport);
 for(const [name,url] of [['Lava.top','https://app.lava.top/vicemeridian'],['Hipolink','https://hipolink.net/vicemeridian']]){
   vb(support,name+' ↗',()=>invoke('open_external_url',{url}));
 }
 const data=panel.querySelector('.fd-mini-btns');
 if(data){
   const label=data.previousElementSibling;
   const box=vx(panel,'details','','vm-fold');
   if(label?.tagName==='STRONG')label.remove();
   const summary=vx(box,'summary');
   const caption=()=>summary.textContent=vt('Import, export and reset|Импорт, экспорт и сброс прогресса|导入、导出和重置|Importar, exportar y reiniciar');
   caption();vmI.onChange(caption);
   box.append(data);
 }
 vmOriginalSettings=window.openSettingsModal;
 window.openSettingsModal=tab=>{
   vmOpen(tab==='host'?'host':'general');
   if(tab==='upd')updates.scrollIntoView({block:'nearest'});
 };
 document.getElementById('set-close').onclick=()=>vmDlg.close();
}
function vmSettingsPanel(main){
 const bg=document.getElementById('settings-modal-bg'),anchor=document.createComment('settings');
 bg.before(anchor);main.append(bg);
 vmRestorePanel=()=>{bg.classList.remove('open');anchor.replaceWith(bg)};
 vmOriginalSettings(vmPage==='host'?'host':'lang');
}
function vmProfileCopies(main){
 const group=vx(main,'details','','vm-fold');
 vx(group,'summary',vt('Profile backups|Резервные копии|档案备份|Copias de seguridad'));
 const body=vx(group,'div','','vm-copies');
 let busy=false;
 async function render(){
   if(!group.open||busy)return;
   busy=true;
   try{
     const files=await invoke('checkpoints');
     if(!group.isConnected)return;
     body.replaceChildren();
     vb(body,vt('Back up all profiles|Сохранить все профили|备份全部档案|Copiar todos los perfiles'),async e=>{
       e.currentTarget.disabled=true;
       try{if(await vmCheckpoint())await render()}finally{e.target.disabled=false}
     });
     for(const file of files){
       const row=vr(body);vx(row,'span',new Date(Number(file.split('-')[0])).toLocaleString(vmI.lang));
       vb(row,vt('Restore|Восстановить|恢复|Restaurar'),()=>{
         if(confirm(vt('Restore all profiles from this backup?|Восстановить все профили из этой копии?|恢复全部档案？|¿Restaurar todos los perfiles?')))return vmSwitch(null,null,file);
       });
     }
   }catch(e){if(group.isConnected)vmError(e)}finally{busy=false}
 }
 group.ontoggle=render;
}
