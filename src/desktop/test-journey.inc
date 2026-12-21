{
 if(!await invoke("is_marker_preview"))throw Error("preview only");
 const ok=(v,n)=>{if(!v)throw Error(n)},sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const id='vm-journey',test=(a,b)=>{if(a!==b)throw Error(JSON.stringify([a,b]))};
 try{
 document.getElementById('lm-splash')?.dispatchEvent(new PointerEvent('pointerdown'));
 await sleep(420);
 if(!disk.stageFixture){
   ok(vmDlg.open&&vmPage==='setup','wizard');vmDlg.close();vmI.setLang('ru');
   const p=poiItems[0];foundSet.add(p.id);saveFound();userNotes[p.id]='test note';disk.goals={0:1};disk.stageFixture='first';
   await vmSwitch(id,'Test run');ok(vmSwitching,'switch failed');
 }else if(disk.stageFixture==='first'){
   test(disk.activeRun,id);test(foundSet.size,0);ok(!userNotes[poiItems[0].id],'private notes');
   disk.stageFixture='second';await vmSwitch('default');ok(vmSwitching,'restore failed');
 }else if(disk.stageFixture==='second'){
   test(disk.activeRun,'default');ok(foundSet.has(poiItems[0].id),'found');test(userNotes[poiItems[0].id],'test note');test(disk.goals[0],1);
   const item={id:poiItems[0].id,title:['Test','Проверка','测试','Prueba']};disk.stageFixture='translated';
   await vmApplyPack('translations',{kind:'translations',schema:1,version:1,items:[item],notes:''});
 }else if(disk.stageFixture==='translated'){
   test(placeTitle(poiItems[0]),'Проверка');disk.stageFixture='done';await vmApplyPack('translations',vmPacksState.translations.previous);
 }else{
   test(vmPacksState.translations.active.version,0);ok(placeTitle(poiItems[0])!=='Проверка','rollback');
   const original=disk.trackedV2;disk.trackedV2={auto:Array.from({length:6},(_,i)=>[String(i),['r'+i]])};
   ok(vmGuard({playing:true,ramStable:true,ramValid:true,found:{}},document.createElement('span'))&&vmPage==='loss'&&vmPause,'loss guard');vmDlg.close();disk.trackedV2=original;
   await invoke('preview_status',{details:JSON.stringify({onboarding:true,switch:true,isolated:true,restore:true,translations:true,rollback:true,guard:true})});
 }
 }catch(e){await invoke('preview_status',{details:JSON.stringify({error:String(e),stack:e.stack?.slice(0,260)})})}
 return;
}
