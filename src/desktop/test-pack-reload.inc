// Opt-in round trip, with the temporary profile of a preview build only.
{
 if(!await invoke('is_marker_preview'))throw Error('Missing preview.flag');
 const stage=Number(sessionStorage.vmRoundTrip||0);
 const snapshot=JSON.stringify([[...foundSet].sort(),userNotes,disk.positionEditsV1,window.LEONIDA_I18N.lang]);
 if(stage===0){
   if(savedMarkers!==null||!markerState.active.version)throw Error('Need a clean preview marker profile');
   sessionStorage.vmBefore=snapshot;
 }else if(snapshot!==sessionStorage.vmBefore)throw Error('Changed personal state');
 if(stage<2){
   if(stage===0)document.querySelector('.vm-pack-row button:last-child').click();
   else{
     if(markerState.active.version!==0||poiItems.length!==vmDatabase.points-bundle.patch.add.filter(p=>!bundle.revision.packAliases?.[p.id]).length)throw Error('Rollback failed');
     await document.getElementById('vm-pack-check').onclick();
   }
   if(document.getElementById('vm-pack-apply').hidden)throw Error('Missing update');
   sessionStorage.vmRoundTrip=stage+1;
   readyToSave = true;
   await document.getElementById('vm-pack-apply').onclick();
   return;
 }
 if(markerState.active.version!==bundle.patch.version||poiItems.length!==vmDatabase.points)throw Error('Restore failed');
 review.roundTrip=true;
 delete sessionStorage.vmRoundTrip;delete sessionStorage.vmBefore;
}
