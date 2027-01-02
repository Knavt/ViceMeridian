{
 if(!await invoke("is_marker_preview"))throw Error("preview only");
 readyToSave=true;
 const ensure=(ok,key)=>{if(!ok)throw Error(key)};
 const tick=()=>new Promise(r=>requestAnimationFrame(r)),out={};
 const el=id=>document.getElementById(id);
 function click(id){el(id).click()}
 const waitPlan=async()=>{for(let k=0;k<600&&tripWorker;k++)await tick();ensure(!tripWorker,'worker timeout')};
 el('lm-splash')?.dispatchEvent(new PointerEvent('pointerdown'));
 let captured='';
 window.addEventListener('error',e=>captured=e.message+' at '+e.lineno);
 // Exercise both native commands directly. A browser fallback must not hide
 // a missing command or a mismatched IPC argument in the packaged app.
 const roof=await invoke('surface_height',{x:-4763.9,y:5973.4});
 ensure(roof===251.163,'terrain '+roof);out.terrain=roof;
 const native=await invoke('plan_route',{ticket:++routeTicket,start:null,
   stops:[{x:-2250,y:-5612},{x:-2239,y:-5604}],ordered:false,snapshot:null});
 ensure(native.legs.length===2&&native.legs[0].origin&&native.legs[1].path.length>=4&&native.network,'native streets');
 out.nativeRoute=true;
 const I=window.LEONIDA_I18N;
 for(const name of ['setup','album','tools','story','filters','imports']){
   vmOpen(name);await tick();
   // An offline test has no live game feed. Hollow VISE indicators are
   // expected here, but setup errors and errors on every other page fail.
   const error=[...vmDlg.querySelectorAll('main .bad')].find(e=>
     !(name==='setup'&&e.matches('b')&&e.textContent.startsWith('○ ')));
   ensure(!error&&vmDlg.querySelector('main').textContent.length>10,name+' '+(error?.textContent||''));
   vmDlg.close();
 }
 vmReport(poiItems[0]);ensure(vmPage==='report'&&vmDlg.querySelector('main textarea')&&vmDlg.querySelector('main button.accent'),'report form');vmDlg.close();out.report=true;
 out.beta=true;
 const betaFrame=vmBetaSnapshot();ensure(betaFrame.total>10000&&betaFrame.cars===0,'beta counters '+betaFrame.total);out.catalogue=betaFrame.total;
 const root=await invoke('beta_widget',{token:vmBetaId(16),frame:betaFrame});ensure(root.startsWith('http://127.0.0.1:'),'widget');await invoke('beta_widget',{frame:null,token:null});out.obs=true;
 for(const [lang,term,printed] of [['en','Lummox','Lummox County'],['es','condado de lummox','Condado de Lummox'],['zh','罪恶城','罪恶城'],['ru','округ люмокс','Округ Ламмокс'],['ru','Вайс сити','Вайс-Сити'],['ru','Ламмокс','Округ Ламмокс']]){
   I.setLang(lang);
   searchEl.value=term;searchEl.dispatchEvent(new Event('input'));
   const first=searchRes.querySelector('.sr-item span')?.textContent;
   ensure(first===printed&&labelObjs.some(l=>l.el.textContent===printed),term+' '+first+' '+captured);
   ensure(el('search').getBoundingClientRect().right<=innerWidth+2,'topbar '+lang);
   ensure(el('nav-tabs').lastChild.getBoundingClientRect().right<=el('vm-route').getBoundingClientRect().left+1,'overlap '+lang);
 }
 ensure(labelObjs.every(l=>districtRows.has(l.nameEn)),'missing label');out.labels=labelObjs.length;
 searchEl.value='';searchEl.dispatchEvent(new Event('input'));
 ensure(placeTitle({n:'Test - Lummox County'}).includes('Ламмокс'),'embedded names');
 click('btn-layers');
 ensure(!el('vm-flat'),'obsolete tiles');click('btn-layers');
 ensure(!document.querySelector('[data-hp="feat"]')&&el('help-modal').textContent.includes('NOTICE.txt'),'credits');
 ensure(!el('vm-route-source')&&!el('filter-drawer').contains(el('vm-trip')),'dropdown');
 enabledCats.clear();enabledCats.add('perdibles');enabledCats.add('armas_unicas');activeSubFilters.set('perdibles','Cap. 4');
 updateProgressUI();hideInfoCard();click('vm-route');click('vm-plan');await waitPlan();
 const expected=poiItems.filter(p=>filterAllows(p)&&!foundSet.has(p.id));
 ensure(trip&&trip.legs.length===expected.length&&trip.legs.every(l=>expected.includes(l.stop)),'multiple filters');
 out.active=trip.legs.length;
 ensure(el('vm-trip').getBoundingClientRect().x>innerWidth/2,'panel');
 enabledCats.delete('armas_unicas');updateProgressUI();await waitPlan();
 ensure(trip?.legs.every(l=>filterAllows(l.stop)),'active change');
 click('vm-stop');click('vm-mine');
 tripPins.clear();customMarkers.length=0;enabledCats.clear();enabledCats.add('og6_card');
 const picks=poiItems.filter(p=>p.c==='og6_card'&&!foundSet.has(p.id)).slice(0,6);
 for(const p of picks){openPoiCard(p);click('vm-add-trip')}
 hideInfoCard();customMarkers.push({x:1,y:2,name:'A'},{x:900,y:230,name:'B'});tripUi.custom();
 ensure(tripPins.size===6,'list');
 if(!el('vm-with-pins').checked)click('vm-with-pins');
 click('vm-plan');await waitPlan();
 ensure(trip.legs.length===8,'M pins');click('vm-with-pins');await waitPlan();
 ensure(trip.legs.length===6,'my route');
 const sent=[];
 setGameWaypoint=(x,y,z,label,liveOnly)=>sent.push([x,y,tripPaint,liveOnly]);
 const live=()=>onLiveData({live:true,hasPos:true,x:-1200,y:500,z:0,heading:90,updatedAt:Date.now()});
 if(!el('vm-from-player').checked)click('vm-from-player');
 live();player.updatedAt=Date.now()-3000;click('vm-plan');await waitPlan();
 ensure(!trip.start.gps&&trip.legs[0].origin&&trip.legs[0].stop===picks[0],'stale GPS starts at first pin');
 live();click('vm-from-player');await waitPlan();
 ensure(!trip.start.gps&&trip.legs[0].meters===0&&trip.start.x===picks[0].x,'manual start');
 click('vm-skip-leg');await waitPlan();
 ensure(trip.legs.length===5&&trip.legs[0].stop===picks[0],'skip preserves first pin');
 live();click('vm-from-player');await waitPlan();
 ensure(trip.start.gps&&!trip.legs[0].origin,'GPS start');
 live();ensure(el('vm-auto-wp').checked,'auto by default');click('vm-plan');await waitPlan();
 ensure(sent.length===1&&sent[0][0]===trip.legs[0].stop.x&&sent[0][1]===trip.legs[0].stop.y&&sent[0][3]&&trip.start.gps&&player.z===0,'rebuilt route sends its first stop');
 sent.length=0;
 click('vm-skip-leg');await waitPlan();ensure(trip.legs.length===5&&sent.length===0,'skip');
 const manual=trip.legs[0].stop.id;foundSet.add(manual);updateProgressUI();await waitPlan();
 ensure(trip.legs.length===4&&!sent.length,'manual');
 const picked=trip.legs[0].stop.id;foundSet.add(picked);
 let commit;
 const saved=new Promise(r=>commit=r);
 tripUi.pickup({picked:new Set([picked])},saved);updateProgressUI();await waitPlan();
 ensure(!sent.length&&trip.legs.length===3,'before commit');const paint=tripPaint;live();commit();
 for(let k=0;k<12&&!sent.length;k++)await tick();
 ensure(sent.length===1&&sent[0][3]&&sent[0][0]===trip.legs[0].stop.x,'after commit '+JSON.stringify(sent));
 foundSet.delete(picked);tripUi.invalidateGPS();updateProgressUI();await waitPlan();
 ensure(trip.legs.length===4&&sent.length===1,'revert route');
 const again=trip.legs[0].stop.id;foundSet.add(again);
 tripUi.pickup({picked:new Set([again])},Promise.resolve());tripUi.invalidateGPS();updateProgressUI();
 await waitPlan();await tick();await tick();await tick();
 ensure(sent.length===1,'cancel stale');out.rollback=true;
 hideFound=false;updateProgressUI();await waitPlan();live();vmPrevious=new Set(foundSet);
 const [a,b]=trip.legs;foundSet.add(a.stop.id);saveFound();updateProgressUI();await waitPlan();
 for(let k=0;k<120&&sent.length<2;k++)await tick();
 ensure(sent.length===2&&sent[1][0]===b.stop.x&&sent[1][1]===b.stop.y&&!hideFound,'manual find advances to next with pins visible');out.gps=sent.length;
 click('vm-stop');
 tripPins.clear();
 for(const p of poiItems.filter(p=>p.c==='portal').reverse()){tripPins.add(p.id);foundSet.delete(p.id)}
 if(el('vm-from-player').checked)click('vm-from-player');
 click('vm-plan');await waitPlan();
 ensure(trip.legs.length===12&&trip.legs.every((l,i)=>l.stop.step===i+1),'Vice Portal order');
 ensure(trip.start.x===trip.legs[0].stop.x&&trip.legs[0].origin,'Vice Portal start');
 live();click('vm-from-player');await waitPlan();
 ensure(trip.start.gps&&trip.legs.every((l,i)=>l.stop.step===i+1),'Vice Portal GPS order');
 click('vm-stop');out.tests='passed';
 await invoke('preview_status',{details:JSON.stringify(out)});
 return;
}
