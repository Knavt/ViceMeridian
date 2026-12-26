{
 if(!await invoke('is_marker_preview'))throw Error('Preview only');
 const sleep=n=>new Promise(r=>setTimeout(r,n));
 const test=(condition,msg)=>{if(!condition)throw Error(msg)};
 const result={bootMs:Math.round(performance.now())};
 const measure=fn=>{
   fn();
   const samples=[];
   for(let i=0;i<7;i++){
     const start=performance.now();
     for(let j=0;j<8;j++)fn();
     samples.push((performance.now()-start)/8);
   }
   return Number(samples.sort((a,b)=>a-b)[3].toFixed(3));
 };
 try{
   document.getElementById('lm-splash')?.dispatchEvent(new PointerEvent('pointerdown'));
   vmDlg.close();await sleep(600);
   vmI.setLang('ru');
   result.progressMs=measure(updateProgressUI);
   const remapped=(id)=>vmPoints.get(canonical(id));
   const island=remapped('og6_easter-egg-308'),bunker=remapped('og6_easter-egg-068');
   test(disk.mapRevision!==1&&!document.querySelector('.vm-catalog'),'only current catalog');
   test(island?.id==='ec_trash_island_01a_-7797_-3407'&&placeTitle(island).includes('Остров из мусора'),'island title');
   test(filterMember(island,'secretos')&&!filterMember(island,'og6_easteregg'),'island categories');
   test(bunker?.doorCode==='3612'&&bunker.x===-1781.5&&bunker.y===8536.1&&placeTitle(bunker).includes('клонированными телами'),'bunker door');
   test(!vmPoints.has('og6_easter-egg-068')&&!vmPoints.has('og6_easter-egg-308'),'obsolete markers');
   test(catalogSearch('Garbage Island').some(hit=>hit.poi===island),'island search');
   test(['Обновлена 1 метка','Обновлены 2 метки','Обновлено 5 меток','Обновлено 11 меток','Обновлено 14 меток','Обновлена 21 метка','Обновлены 22 метки','Обновлено 409 меток'].every((s,i)=>ruMarkerCount([1,2,5,11,14,21,22,409][i])===s),'marker forms');
   test(ruMarkerCount(29,true)==='Добавлено 29 меток','marker additions');
   for(const lang of ['en','ru','zh','es']){
     vmI.setLang(lang);window.openSettingsModal('lang');
     const host=document.getElementById('set-tab-lang');
     await sleep(250);
     test(document.querySelector('#settings-modal .lm-ico img').offsetWidth===32,'settings logo');
     test(document.querySelector('#settings-modal .lm-head').clientHeight<96,'settings header');
     for(const width of [516,315]){
       host.style.width=width+'px';
       const bounds=[...host.querySelectorAll('[data-vmx]')].map(b=>{
         test(b.clientWidth>=b.scrollWidth&&b.clientHeight>=b.scrollHeight&&b.querySelector('span').clientHeight<=17,'shortcut '+lang+' '+b.title);
         return b.getBoundingClientRect();
       });
       test(bounds.length===5&&bounds.every(r=>r.height===bounds[0].height&&r.height>=50),'shortcut height '+lang);
       if(width>400)test(bounds.every(r=>Math.abs(r.width-bounds[0].width)<1&&r.top===bounds[0].top),'shortcut row '+lang);
     }
     host.style.width='';
   }
   vmI.setLang('ru');
   await sleep(350);
   await invoke('capture_demo',{index:7}).catch(()=>{});await sleep(450);
   window.openSettingsModal('upd');
   test(document.querySelector('.vm-pack-summary').textContent==='Добавлено 29 меток · Обновлено 409 меток','update counts');
   await sleep(300);
   await invoke('capture_demo',{index:8}).catch(()=>{});await sleep(450);
   document.getElementById('set-close').click();
   openPoiCard(bunker);
   test(!icBody.querySelector('.ic-meta')&&document.getElementById('vm-gps-tools').hidden,'no coordinates');
   test(!vmDistance(bunker),'no distance from camera');
   await sleep(400);
   await invoke('capture_demo',{index:9}).catch(()=>{});await sleep(450);
   test(!document.querySelector('.ic-how,.vm-place-status,#vm-here,#vm-away'),'no generic guide or internal review status');
   const hinted=poiItems.find(i=>i.h&&!lockCard(i)&&descriptionFor(i,'h')!==descriptionFor(i));
   openPoiCard(hinted);
   test(document.querySelector('.ic-how')?.textContent.includes(descriptionFor(hinted,'h').trim()),'specific hint');
   hideInfoCard();
   result.merged=aliasMap.size;
   const sources=await invoke('save_sources');
   result.formats=sources.map(s=>s.format);
   test(sources.every((s,i)=>s.modified>0&&(!i||sources[i-1].modified>=s.modified)),'slot order');
   test(new Set(sources.map(s=>s.id)).size===sources.length,'duplicate source');
   result.folders=(await invoke('save_folders')).length;
   const fixture=sources.find(s=>s.label.startsWith('VM-Test-Larp ·'));
   if(fixture){
     const watched=await invoke('watched_save',{id:fixture.id});
     test(watched.stamp===fixture.stamp&&watched.label.includes('v18'),'watch selected slot');
     test(vmPreview(await vmReadSource(watched)).slotId==='preview','read selected slot');
     result.folderRead=true;
   }
   const demo=sources.find(s=>s.id==='file-'+'4'.repeat(32));
   if(demo){
     const parsed=vmPreview(await vmReadSource(demo));
     test(parsed.format==='containers'&&parsed.slotId==='preview','direct read');
     result.read=true;
   }
   const start=Date.now()-10000;
   const point=poiItems.find(it=>it.c==='og6_card'&&isTracked(it)&&!foundSet.has(it.id));
   enabledCats.add(point.c);radarEnabled=true;todMode='auto';
   vmTrackSession({gameRunning:true,gameSession:start});
   const fix={hasPos:true,live:true,x:point.x,y:point.y,z:10,heading:0,updatedAt:Date.now(),gameHour:7,gameMin:23};
   onLiveData(fix);checkProximityRadar(true);
   test(vmDistance(point).startsWith('До метки 0 м')&&!vmDistance(point).includes('≈'),'distance from player');
   const id=lastRadarPoiId;
   test(id&&proxRadarEl.classList.contains('show')&&freshStart().gps,'live radar');
   applyLocalWaypoint({x:point.x+10,y:point.y,z:10});lastLocalWpSendAt=0;
   const paused={...fix,live:false,updatedAt:Date.now()-5000,gameHour:null,gameMin:null,waypoint:null};
   onLiveData(paused);checkProximityRadar(true);
   test(clkSrc.textContent==='GTA VI'&&clkTime.textContent==='07:23','pause clock');
   test(lastRadarPoiId===id&&proxRadarEl.classList.contains('show')&&waypoint&&!freshStart().gps&&freshStart(true).gps,'pause radar');
   onLiveData({...fix,gameMin:24,updatedAt:Date.now()});
   test(clkTime.textContent==='07:24'&&freshStart().gps,'resume');
   onLiveData(paused);vmTrackSession({gameRunning:false,gameSession:null});
   test(clkSrc.textContent==='PC'&&!freshStart(true).gps&&!proxRadarEl.classList.contains('show'),'exit');
   applyLocalWaypoint(null);result.pause=true;
   const user={id:101,username:'preview',role:'user'};
   let remote={revision:0,user,state:null};
   vmCloud.api=async(mode,body)=>{
     test(mode==='state','method');
     if(!body)return structuredClone(remote);
     test(body.userId===101&&body.revision===remote.revision,'revision');
     remote=structuredClone({...body,user,revision:body.revision+1});
     return {revision:remote.revision};
   };
   for(const lang of ['en','ru','zh','es']){
     vmI.setLang(lang);
     for(const page of ['profiles','imports','account']){
       const pane=vmOpen(page);await sleep(90);
       if(page==='imports'){
         for(let i=0;i<60&&pane.textContent.includes(cw('loading'));i++)await sleep(100);
         test(pane.textContent.includes(sv('folder'))&&pane.textContent.includes(sv('refresh')),'folder controls');
         if(fixture)test(pane.textContent.includes(fixture.label),'launcher label');
       }
       test(pane.childElementCount>0&&!pane.querySelector('.bad')&&pane.scrollWidth<=pane.clientWidth+4,page+' '+lang);
     }
   }
   vmI.setLang('ru');vmDlg.close();
   const p=vmPoints.get('og6_scoop-container-049');
   const preview=vmPreview([{savedContainers:[{subcat:'scoops',x:p.x,y:p.y,z:p.z}]}]);
   test(preview.ids.includes(p.id),'preview');
   await vmAcceptSave(preview);
   test(foundSet.has(p.id),'import');
   await vmExchange({revision:0,userId:101,index:-1});
   test(remote.state.profiles[0].found.includes(p.id),'cloud write');
   const other=poiItems.find(x=>x.c==='og6_card'&&!foundSet.has(x.id));
   const target=remote.state.profiles[0];
   target.found.push(other.id);target.goals[0]=1;target.notes[other.id]='Проверка';target.route.push(other.id);
   target.pins.push({x:0,y:5,name:'<b>тест</b>',id:'pin-12345678-abcd-4aaa-abcd-123456789abc',c:'pin'});
   remote.revision++;await vmExchange();
   test(foundSet.has(other.id)&&userNotes[other.id]==='Проверка'&&tripPins.has(other.id)&&disk.goals[0]===1,'cloud read');
   test(!document.querySelector('.pin-lbl b'),'pin text');
   test(!customMarkers[0].id&&tripName(customMarkers[0])==='<b>тест</b>','personal pin in trip');
   foundSet.delete(other.id);saveFound();await vmExchange();
   test(!remote.state.profiles[0].found.includes(other.id),'removal');
   const one=remote.revision;remote.user={...user,id:999};await vmExchange();
   test(remote.revision===one&&vmCloud.error==='account','isolation');
   vmCloud.error='';vmCloud.message='';vmCloud.api=async()=>{throw 'unauthorized'};
   const box=vmOpen('account');await sleep(100);
   test(box.querySelector('[name=username]')&&box.querySelector('[type=password]'),'login form');
   const credential=box.querySelector('[name=username]');credential.value='tester_1';test(credential.checkValidity(),'username');
   result.test='passed';result.marks=poiItems.length;result.revision=remote.revision;
 }catch(e){result.error=String(e);result.stack=e.stack?.slice(0,450)}
 await invoke('preview_status',{details:JSON.stringify(result)});return;
}
