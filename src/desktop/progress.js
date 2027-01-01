const {invoke}=window.__TAURI__.core;
const listen=window.__TAURI__.event.listen;
const progressKeys={found:'gtavi_found_v1',cats:'gtavi_cats_v2',markers:'gtavi_map_markers',notes:'gtavi_notes_v1',hideFound:'gtavi_hide_found_v1',todMode:'gtavi_tod_mode_v1',lang:'leonida_lang'};
const disk=JSON.parse((await invoke('load_progress')) || '{}');
// Separate portable copies can share a WebView storage origin. Only the active profile supplies private fields.
for(const key of ['found','notes','markers'])if(disk[key]===undefined)localStorage.removeItem(progressKeys[key]);
for(const [field,key] of Object.entries(progressKeys)){
 if(field==='cats'&&disk.cats===null){localStorage.removeItem(key);continue}
 if(disk[field]!==undefined)localStorage.setItem(key,field==='hideFound'?Number(disk[field]):typeof disk[field]==='string'?disk[field]:JSON.stringify(disk[field]));
}
let progressTimer,writeChain=Promise.resolve(),readyToSave=false;
function writeProgress(){
 if(!readyToSave)return;
 clearTimeout(progressTimer);
 progressTimer=setTimeout(()=>flushProgress().catch(err=>console.error(err)),150);
}
function flushProgress(){
 if(!readyToSave)return Promise.reject(Error("Map not ready"));
 clearTimeout(progressTimer);
 (disk.betaV1??={}).subFilters=[...activeSubFilters];
 const json=JSON.stringify({...disk,found:[...foundSet,...[...aliasMap].filter(([,id])=>foundSet.has(id)).map(([id])=>id)],cats:[...enabledCats],markers:customMarkers,notes:userNotes,hideFound,todMode,lang:window.LEONIDA_I18N.lang});
 writeChain=writeChain.catch(()=>{}).then(()=>invoke('save_progress',{json}));
 if(disk.cloudLink)writeChain.then(vmQueueCloud,()=>{});
 return writeChain;
}
const originalSet=Storage.prototype.setItem;
Storage.prototype.setItem=function(key,value){
 originalSet.call(this,key,value);
 if(this===localStorage&&Object.values(progressKeys).includes(key))writeProgress();
};
async function startNativeSync(){
 if(!poiData)throw Error('Could not load pois.json');
 catalogSettings();
 readyToSave=true;
 const ids=new Set(poiItems.map(i=>i.id));
 await listen('leonida-phone-found',({payload:p})=>{
  p={...p,id:canonical(p.id)};if(!ids.has(p.id)||typeof p.found!=='boolean'||foundSet.has(p.id)===p.found)return;
  if(p.found){foundSet.add(p.id);hideNewFinds(new Set([p.id]))}else foundSet.delete(p.id);
  saveFound();updateProgressUI();markRenderDirty();writeProgress();
 });
 await listen('leonida-progress-sync',async ({payload})=>{
   let outcome='failed';
   try{outcome=await applyLanProgress(payload,ids)}
   finally{await invoke('finish_lan_progress',{request:payload.request,outcome})}
 });
 await listen('leonida-live',e=>onLiveData(e.payload));
 await watchCollections();
 const snap=await invoke('get_live_state');onLiveData(snap);
 vmStartAccount();
 vmStartSaveImport();
 void checkDatabase();
 if(await invoke('wifi_requested'))window.openSettingsModal('host');

}
// The disk snapshot used by the LAN host can predate unsaved UI changes.
// Recheck the entire request synchronously before mutating any profile fields.
async function applyLanProgress({run,delta,expires},ids){
 if(vmSwitching||!readyToSave||run!==(disk.activeRun||'default'))return 'profile';
 if(Date.now()>expires)return 'failed';
 const changes=new Map();
 for(const [raw,text] of Object.entries(delta.notes)){
   const id=canonical(raw),before=delta.prior?.[raw]??null,now=userNotes[id]??null;
   if(!ids.has(id)||changes.has(id)||(before!==now&&text!==now)||
      (selectedPoi?.id===id&&document.activeElement?.id==='ic-note-input'))return 'notes';
   changes.set(id,text);
 }
 const added=new Set();
 for(const raw of delta.found){
   const id=canonical(raw);
   if(ids.has(id)&&!foundSet.has(id)){foundSet.add(id);added.add(id)}
 }
 for(const [id,text] of changes){
   if(text===null)delete userNotes[id];else userNotes[id]=text;
 }
 const count=customMarkers.length;
 for(const pin of delta.markers)if(!customMarkers.some(p=>p.x===pin.x&&p.y===pin.y&&p.name===pin.name))customMarkers.push(pin);
 if(added.size){hideNewFinds(added);saveFound(false,false);updateProgressUI()}
 if(changes.size)saveNotes();
 if(customMarkers.length!==count){saveMarkers();rebuildMarkerDOM()}
 if(selectedPoi&&changes.has(selectedPoi.id))openPoiCard(selectedPoi);
 markRenderDirty();
 await flushProgress();
 return 'ok';
}
