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
   const currentPage=()=>document.querySelector('.vmx[open] nav [data-page][aria-current="page"]')?.dataset.page;
   const openTab=page=>{
     const button=vmDlg.querySelector('nav [data-page="'+page+'"]');
     test(button&&button.offsetWidth>0,'navigation '+page);
     button.click();
     test(currentPage()===page,'active page '+page);
     return vmDlg.querySelector('main');
   };
   const expectedTabs=['general','setup','profiles','account','imports','host'];
   const probe=document.createElement('iframe');
   probe.style.cssText='position:fixed;left:-4000px;top:0;height:500px;visibility:hidden;border:0';
   document.body.append(probe);
   try{
     const doc=probe.contentDocument;
     for(const style of document.querySelectorAll('style'))doc.head.append(style.cloneNode(true));
     for(const lang of ['en','ru','zh','es']){
       vmI.setLang(lang);window.openSettingsModal('lang');
       await sleep(100);
       const nav=vmDlg.querySelector('nav'),host=vmDlg.querySelector('#set-tab-lang.active');
       test(currentPage()==='general'&&host&&vmDlg.querySelector('header h2').textContent===vt('Settings|Настройки|设置|Ajustes'),'settings header '+lang);
       test([...nav.querySelectorAll('button')].map(b=>b.dataset.page).join()===expectedTabs.join(),'settings pages '+lang);
       test(!host.querySelector('[data-vmx]')&&!vmDlg.querySelector('.vm-manual-pack,.vm-pack-row'),'one settings menu');
       const clone=doc.createElement('div');clone.className='vmx';clone.setAttribute('open','');
       clone.append(nav.cloneNode(true));doc.body.replaceChildren(clone);
       for(const width of [900,516,315]){
         probe.style.width=width+'px';
         const buttons=[...clone.querySelectorAll('nav [data-page]')];
         const bounds=buttons.map(b=>{
           test(b.offsetHeight>=32&&b.clientWidth+1>=b.scrollWidth&&b.clientHeight+1>=b.scrollHeight,'tab layout '+lang+' '+width+' '+b.dataset.page);
           return b.getBoundingClientRect();
         });
         const columns=width>650?6:3;
         test(bounds.length===6&&bounds.every((r,i)=>Math.abs(r.width-bounds[0].width)<1&&
           Math.abs(r.left-bounds[i%columns].left)<1&&Math.abs(r.top-bounds[i-i%columns].top)<1),'tab grid '+lang+' '+width);
         if(columns===3)test(bounds[3].top>=bounds[0].bottom,'two settings rows '+lang+' '+width);
       }
       const panel=host.querySelector('#set-tab-upd');
       test(panel?.querySelectorAll('.vm-database').length===2,'integrated updates '+lang);
       for(const id of ['vm-database-check','vm-app-check']){
         const btn=panel.querySelector('#'+id);
         const caption=id==='vm-app-check'?'Check application|Проверить приложение|检查应用|Comprobar aplicación':'Check database|Проверить базу|检查数据库|Comprobar base de datos';
         test(btn?.offsetWidth>0&&btn.textContent===vt(caption)&&btn.getAttribute('aria-label')===btn.textContent,'check button '+id+' '+lang);
       }
     }
   }finally{probe.remove()}
   vmI.setLang('ru');
   await sleep(350);
   await invoke('capture_demo',{index:7}).catch(()=>{});await sleep(450);
   window.openSettingsModal('upd');
   const updates=vmDlg.querySelector('#set-tab-lang.active #set-tab-upd');
   const count=vmDatabase.points;
   const noun={one:'метка',few:'метки',many:'меток'}[new Intl.PluralRules('ru').select(count)];
   test(currentPage()==='general'&&updates?.offsetWidth>0,'updates shortcut opens general');
   test(updates.querySelector('strong').textContent==='База карты · '+count.toLocaleString('ru')+' '+noun,'current database size');
   test(updates.querySelector('#vm-app-check').closest('section').querySelector('strong').textContent==='Приложение · '+vmApp.release,'app release');
   await sleep(300);
   await invoke('capture_demo',{index:8}).catch(()=>{});await sleep(450);
   vmDlg.querySelector('header button').click();await sleep(70);
   test(!vmDlg.open&&!document.querySelector('#settings-modal-bg.open'),'settings closed');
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
   window.openSettingsModal('lang');
   for(const lang of ['en','ru','zh','es']){
     vmI.setLang(lang);
     for(const page of ['profiles','imports','account']){
       const pane=openTab(page);await sleep(90);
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
   window.openSettingsModal('lang');const box=openTab('account');await sleep(100);
   test(box.querySelector('[name=username]')&&box.querySelector('[type=password]'),'login form');
   const credential=box.querySelector('[name=username]');credential.value='tester_1';test(credential.checkValidity(),'username');
   result.test='passed';result.marks=poiItems.length;result.revision=remote.revision;
 }catch(e){result.error=String(e);result.stack=e.stack?.slice(0,450)}
 await invoke('preview_status',{details:JSON.stringify(result)});return;
}
