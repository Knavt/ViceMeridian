{
 if(!await invoke("is_marker_preview"))throw Error("preview only");
 const out={},ok=(value,label)=>{if(!value)throw Error(label)},sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const el=id=>document.getElementById(id);
 let problem='';
 window.addEventListener('error',e=>problem=e.message+' at '+e.lineno);
 try{
 el('lm-splash')?.dispatchEvent(new PointerEvent('pointerdown'));
 vmDlg.close();await sleep(700);
 out.count=poiItems.length;
 out.counties=[...new Set(poiItems.map(vmArea))];ok(out.counties.length>2,'counties');
 out.chapters=[...new Set(poiItems.map(vmCh))];
 for(const lang of ['en','ru','zh','es']){
   vmI.setLang(lang);
   for(const page of Object.keys(vmTabs)){
     const pane=vmOpen(page);await sleep(55);
     ok(pane.childElementCount>0&&!pane.querySelector('p.bad')&&pane.scrollWidth<=pane.clientWidth+3,page+' '+lang+' '+pane.querySelector('p.bad')?.textContent);
   }
   vmDlg.close();
 }
 vmI.setLang('en');ok(vmTargets.length===35,'goals');
 ok(vmSearch('lummxo').some(m=>m.name.includes('Lummox')),'typo');ok(vmSearch('ак').length,'alias');
 const code=poiItems.find(p=>p.code&&/^\d+$/.test(p.code));ok(code&&vmSearch(String(code.code))[0].tag===String(code.code),'code');
 const p=poiItems.find(p=>p.c==='og6_card'&&!foundSet.has(p.id))||poiItems[0];
 enabledCats.add(p.c);openPoiCard(p);ok(el('vmx-card'),'card');el('vmx-card').querySelector(':scope > button').click();
 vmCriteria={fav:'1'};vmRefresh();ok(filterAllows(p)&&!filterAllows(poiItems.find(a=>a!==p&&a.c===p.c)),'fav');
 vmCriteria={};vmRefresh();vmEntrance(p);vmDlg.close();vmReport(p);vmDlg.close();
 const root={found:['foo'],notes:{a:'bar'},markers:[],entrances:{test:1}};
 const switched=vmProfileChange(root,'other','New');ok(!switched.found.length&&!switched.notes.a&&switched.entrances.test,'new');
 const back=vmProfileChange(switched,'default');ok(back.found[0]==='foo'&&back.notes.a==='bar','restore');
 ok(vmLoss({playing:true,ramStable:true,ramValid:true,found:{}},[['id',['r1']]])===1,'loss');
 ok(!vmLoss({playing:true,ramStable:false,ramValid:true,found:{}},[['id',['r1']]]),'ignore unstable');
 const pack={kind:'translations',schema:1,version:2,items:[{id:p.id,title:['ok','','','']}],notes:''};
 vmValidate(JSON.stringify(pack),'translations',vmPoints);pack.items[0].title[0]='<img>';
 let rejected=false;try{vmValidate(JSON.stringify(pack),'translations',vmPoints)}catch{rejected=true}ok(rejected,'markup');
 const initial=foundSet.size;foundSet.add(p.id);saveFound();vmOpen('history').querySelector('.row button:last-child').click();
 ok(foundSet.size===initial,'undo');vmDlg.close();ok(await vmCheckpoint(),'backup');
 const checkpoint=(await invoke('checkpoints'))[0];ok(checkpoint,'list');await invoke('restore_checkpoint',{name:checkpoint});
 out.files=true;
 const hits=poiItems.filter(x=>x.c===p.c).slice(0,7).map((poi,k)=>({poi,sx:k===6?536:500+k,sy:500,r:13}));
 enabledCats.add(p.c);hideFound=false;
 openHitCard(hits[0],hits);
 ok(!el('vmx-fan')&&icBody.querySelectorAll('.vm-pin-icon').length===4,'inline only');
 ok(icBody.querySelector('.vm-pins span').textContent==='1 / 6','only overlapping');
 icBody.querySelector('.vm-prev').click();
 ok(selectedPoi===hits[5].poi&&icBody.querySelector('[aria-pressed=true].vm-pin-icon'),'cycle backwards');
 icBody.querySelector('.vm-next').click();
 ok(selectedPoi===hits[0].poi,'cycle forwards');
 icBody.querySelectorAll('.vm-pin-icon')[1].click();ok(selectedPoi===hits[1].poi,'direct');
 openHitCard(hits[6],hits);ok(!icBody.querySelector('.vm-pins'),'single');hideInfoCard();
 const beforeGps={...player};Object.assign(player,{z:12,hasPos:true,live:true,updatedAt:Date.now()});ok(vmDelta({gameZ:20,mapZ:2}).includes('8')&&vmDelta({mapZ:5}).includes('≈'),'height');Object.assign(player,beforeGps);
 const v=vmOpen('filters');v.querySelector('input').value='Favorites';v.querySelector('section button').click();ok(disk.views?.length,'preset');vmDlg.close();
 out.button=el('vmx-filter')?.outerHTML;
 const g=vmOpen('goals');g.querySelector('button').click();ok(disk.goals[0]===1,'checklist');vmDlg.close();
 const snap=async index=>{await sleep(900);await invoke('capture_demo',{index});await sleep(400)};
 hideInfoCard();vmFav.clear();disk.favorites=[];enabledCats.clear();
 out.cats=poiData.categories.filter(c=>poiItems.some(p=>p.c===c.id&&p.img)).map(c=>c.id).slice(0,20);
 for(const id of ['og6_card','secretos','og6_stunt','armas_unicas','submarino','ograffiti'])if(catById.has(id))enabledCats.add(id);
 if(!enabledCats.size)enabledCats.add(p.c);
 buildFilterDrawer();updateProgressUI();force2D=true;
 const city=labelObjs.find(l=>l.nameEn==='Vice City')||p;
 out.city=[city.x,city.y];flyTo(city.x,city.y,3600,0,0,450);await sleep(1800);await snap(1);
 const candidates=poiItems.filter(p=>p.img&&p.d&&isTracked(p)&&Math.hypot(p.x-city.x,p.y-city.y)<3500);
 const ref=candidates.find(p=>p.code)||candidates.find(p=>p.miss)||candidates[0]||p;
 out.ref=[ref.c,ref.id];enabledCats.add(ref.c);buildFilterDrawer();updateProgressUI();flyTo(ref.x,ref.y,850,0,0,450);
 openPoiCard(ref);await sleep(800);await snap(2);hideInfoCard();
 vmOpen('stats');await snap(3);vmDlg.close();vmOpen('filters');await snap(4);vmDlg.close();
 enabledCats.clear();enabledCats.add('og6_card');buildFilterDrawer();updateProgressUI();el('vm-route').click();el('vm-mine').click();tripPins.clear();
 const local=poiItems.filter(item=>item.c===p.c).sort((a,b)=>Math.hypot(a.x-city.x,a.y-city.y)-Math.hypot(b.x-city.x,b.y-city.y)).slice(0,9);
 for(const a of local)tripPins.add(a.id);tripUi.listChanged();flyTo(city.x,city.y,2400,0,0,400);await sleep(900);
 el('vm-plan').click();await sleep(1600);out.route=trip?.legs.length;await snap(5);
 el('vm-stop').click();el('vm-route').click();
 enabledCats.clear();enabledCats.add("armas_unicas");enabledCats.add("secretos");buildFilterDrawer();updateProgressUI();force2D=false;flyTo(-655,-504,580,1.12,0.44,550);await sleep(2400);await snap(6);
 out.test='passed';out.problem=problem;
 }catch(e){out.error=String(e);out.stack=e.stack?.slice(0,500);out.problem=problem}
 await invoke('preview_status',{details:JSON.stringify(out)});return;
}
