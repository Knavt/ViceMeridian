{
 if(!await invoke("is_marker_preview"))throw Error("preview only");
 const ensure=(ok,key)=>{if(!ok)throw Error(key)};
 const tick=()=>new Promise(r=>requestAnimationFrame(r)),out={};
 const el=id=>document.getElementById(id);
 function click(id){el(id).click()}
 const waitPlan=async()=>{for(let k=0;k<600&&tripWorker;k++)await tick();ensure(!tripWorker,'worker timeout')};
 el('lm-splash')?.dispatchEvent(new PointerEvent('pointerdown'));
 let captured='';
 window.addEventListener('error',e=>captured=e.message+' at '+e.lineno);
 const I=window.LEONIDA_I18N;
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
 enabledCats.clear();enabledCats.add('perdibles');enabledCats.add('armas_unicas');activeSubFilters.set('perdibles','Prólogo');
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
 live();click('vm-auto-wp');click('vm-plan');await waitPlan();
 ensure(sent.length===0&&trip.start.gps&&player.z===0,'no first point');
 click('vm-skip-leg');await waitPlan();ensure(trip.legs.length===5&&sent.length===0,'skip');
 const manual=trip.legs[0].stop.id;foundSet.add(manual);updateProgressUI();await waitPlan();
 ensure(trip.legs.length===4&&!sent.length,'manual');
 const picked=trip.legs[0].stop.id;foundSet.add(picked);
 let commit;
 const saved=new Promise(r=>commit=r);
 tripUi.pickup({picked:new Set([picked])},saved);updateProgressUI();await waitPlan();
 ensure(!sent.length&&trip.legs.length===3,'before commit');const paint=tripPaint;live();commit();
 for(let k=0;k<12&&!sent.length;k++)await tick();
 ensure(sent.length===1&&sent[0][3]&&sent[0][2]>paint&&sent[0][0]===trip.legs[0].stop.x&&!visibleScreenPois.some(h=>h.poi.id===picked),'after commit + paint '+JSON.stringify(sent));
 foundSet.delete(picked);tripUi.invalidateGPS();updateProgressUI();await waitPlan();
 ensure(trip.legs.length===4&&sent.length===1,'revert route');
 const again=trip.legs[0].stop.id;foundSet.add(again);
 tripUi.pickup({picked:new Set([again])},Promise.resolve());tripUi.invalidateGPS();updateProgressUI();
 await waitPlan();await tick();await tick();await tick();
 ensure(sent.length===1,'cancel stale');out.gps=sent.length;out.rollback=true;
 click('vm-stop');out.tests='passed';
 await invoke('preview_status',{details:JSON.stringify(out)});
 return;
}
