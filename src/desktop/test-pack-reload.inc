// Opt-in round trip with an isolated preview profile. Exercise the actual
// save/reload boundary without downloading a map or changing a user file.
{
 if(!await invoke('is_marker_preview'))throw Error('Missing preview.flag');
 const stage=Number(sessionStorage.vmRoundTrip||0);
 const snapshot=JSON.stringify([[...foundSet].sort(),userNotes,disk.positionEditsV1,window.LEONIDA_I18N.lang]);
 const catalog=JSON.stringify([vmDatabase.digest,markerState.active.version,poiItems.length,savedMarkers]);
 const panel=document.getElementById('set-tab-lang');
 for(const id of ['vm-app-check','vm-database-check']){
   if(panel.querySelectorAll('#'+id).length!==1)throw Error('Missing or duplicate control: '+id);
 }
 if(document.querySelector('#vm-pack-check,#vm-pack-apply,.vm-manual-pack,#set-tab-btn-upd')){
   throw Error('Obsolete marker controls');
 }
 if(stage===0){
   sessionStorage.vmBefore=snapshot;
   sessionStorage.vmBeforeCatalog=catalog;
 }else{
   if(snapshot!==sessionStorage.vmBefore)throw Error('Changed personal state');
   if(catalog!==sessionStorage.vmBeforeCatalog)throw Error('Changed map snapshot');
 }
 if(stage<2){
   readyToSave = true;
   await flushProgress();
   sessionStorage.vmRoundTrip=stage+1;
   location.reload();
   return;
 }
 review.roundTrip=true;
 delete sessionStorage.vmRoundTrip;delete sessionStorage.vmBefore;delete sessionStorage.vmBeforeCatalog;
}
