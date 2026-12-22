{
 if(!await invoke("is_marker_preview"))throw Error("preview only");
 const out={},sleep=ms=>new Promise(r=>setTimeout(r,ms)),el=id=>document.getElementById(id);
 const ok=(v,s)=>{if(!v)throw Error(s)};
 window.addEventListener('error',e=>out.problem=e.message+' at '+e.lineno);
 try{
 el('lm-splash')?.dispatchEvent(new PointerEvent('pointerdown'));vmDlg.close();await sleep(800);
 out.labels=labelObjs.length;out.streets=streetNames.length;
 const gl=renderer.getContext();
 out.samples=gl.getParameter(gl.SAMPLES);
 vmI.setLang('ru');enabledCats.clear();buildFilterDrawer();updateProgressUI();force2D=true;
 ok(!el('vm-flat'),'legacy setting');
 if(el('btn-filters').classList.contains('active'))el('btn-filters').click();
 const shot=async(index,x,y,dist,day,pitch=0,yaw=0)=>{
   force2D=!pitch;curDay=targetDay=day;targetDusk=curDusk=0;
   flyTo(x,y,dist,pitch,yaw,250);await sleep(index===1?2600:1280);
   out[index]=[flatActive,mapProjection.isOrthographicCamera||false,loadedBase,loadedBld];
   ok(!!mapProjection.isOrthographicCamera===!pitch,'camera '+index);
   await invoke('capture_demo',{index});await sleep(450);
 };
 await shot(1,-820,425,1510,1);
 await shot(2,-979,564,340,1);
 await shot(3,-900,500,3100,0);
 await shot(4,-1300,360,7600,1);
 await shot(5,-979,564,860,0,0,0.45);
 await shot(6,-655,-504,580,1,1.12,.44);

 for(const [lang,term,printed] of [['ru','Пейнос Плаза','Пейнос Плаза'],['ru','Downtown','Деловой район'],['ru','округ люмокс','Округ Ламмокс'],['ru','шоссе санбелт','Шоссе Санбелт'],['zh','Panos Plaza','帕诺斯广场'],['es','Panos Plaza','Plaza Panos'],['en','Пейнос Плаза','Panos Plaza']]){
   vmI.setLang(lang);searchEl.value=term;searchEl.dispatchEvent(new Event('input'));
   const first=searchRes.querySelector('.sr-item span')?.textContent;
   ok(first===printed,term+' '+first);
 }
 searchRes.style.display='none';
 // Use an isolated copy of the actual header and styles to exercise
 // media queries without resizing the user's WebView window.
 const probe=document.createElement('iframe');
 probe.style.cssText='position:fixed;left:-4000px;top:0;height:500px;visibility:hidden;border:0';
 document.body.append(probe);
 const doc=probe.contentDocument;
 for(const style of document.querySelectorAll('style'))doc.head.append(style.cloneNode(true));
 const layoutErrors=[];
 for(const lang of ['ru','es','zh','en']){
   vmI.setLang(lang);await sleep(50);
   const mismatches=labelObjs.filter(l=>l.el.textContent!==districtRows.get(l.nameEn)?.[lang]);
   if(mismatches.length)out[lang]=mismatches.map(l=>l.nameEn);
   ok(streetNames.every(name=>streetName(name)===roadNames.get(name)?.[lang]),'street '+lang);
   ok(!mismatches.length,'district '+lang);
   doc.body.replaceChildren(el('topbar').cloneNode(true));
   const pick=s=>doc.querySelector(s),box=s=>pick(s).getBoundingClientRect();
   pick('#live-txt').textContent='GPS · '+districtName('Richard Barebone State Park')+' · 135 km/h';
   for(const width of [280,375,540,621,760,900,901,970,1024,1160,1161,1280,1380,1600,1920,2560]){
     probe.style.width=width+'px';
     const nav=box('#nav-tabs'),left=box('#live-pill'),clock=box('#clock'),right=box('#vm-route'),field=box('#search');
     if(nav.width&&Math.abs((nav.left+nav.right)/2-width/2)>1||left.left<clock.right||right.right>field.left||field.right>width+1||field.width<78||clock.left<0||
       width>900&&(left.right+6>nav.left||nav.right+6>right.left)||
       width<=900&&width>620&&(nav.top<left.bottom||nav.top<field.bottom||left.right>right.left)||
       width>620&&(!nav.width||box('#nav-tabs>div:last-child').right>width||box('#nav-tabs>div').left<0))
         layoutErrors.push([lang,width,...[nav.left,nav.right,clock.right,left.left,left.right,right.left,right.right,field.left,field.width].map(Math.round)]);
   }
 }
 out.layoutErrors=layoutErrors.slice(0,4);out.nLayout=layoutErrors.length;probe.remove();
 vmI.setLang('ru');
 ok(!layoutErrors.length,'header');
 out.dimensions=64;searchEl.value='';
 // Check that an elevated marker and the ground share exactly the same pixel.
 enabledCats.add('og6_card');buildFilterDrawer();updateProgressUI();
 await shot(7,-820,425,2000,1,0,.2);
 const pin=visibleScreenPois.find(h=>h.sx>120&&h.sx<innerWidth-120&&h.sy>120&&h.sy<innerHeight-120);
 ok(pin,'visible pins');
 const above=new THREE.Vector3(pin.poi.x,850,-pin.poi.y).project(mapProjection);
 const below=new THREE.Vector3(pin.poi.x,-5,-pin.poi.y).project(mapProjection);
 out.pixelDrift=Math.hypot((above.x-below.x)*innerWidth,(above.y-below.y)*innerHeight)/2;
 ok(out.pixelDrift<1e-6,'height drift');
 const axis=planCamera.matrixWorld.elements;
 out.yaw=Math.atan2(-axis[2],axis[0]);
 ok(Math.abs(out.yaw-.2)<1e-5,'heading on 3D to 2D transition');
 ok(Math.abs(pin.sx-innerWidth*(1+above.x)/2)<.01&&Math.abs(pin.sy+pin.offset-innerHeight*(1-above.y)/2)<.01,'projection');
 ok(hitTestPoi(pin.sx,pin.sy),'hit grid');
 out.pins=visibleScreenPois.length;
 const searches=[
   ['ru','Резервный пилот','Последняя миля'],['ru','Пилот Пит','Последняя миля'],['ru','Серена серебряная','Серена'],['ru','Багги Dominator 1967 года Уаймана','Уаймана'],['ru','KZ-59 Пита','KZ-59 Пита'],['ru','болотная приманка','Akulus «Болотная приманка»'],
   ['ru','Маркиз Бернар','Маркиз Бернар'],['ru','Пит Возняк','Пита'],
   ['ru','Услуга для Ширли','Услуга для Ширли'],['ru','Мозес Уоткинс','Мозес'],
   ['en','KZ-59 Пита',"Pete's KZ-59"],['zh','KZ-59 Пита','皮特的KZ-59'],['es','KZ-59 Пита','KZ-59 de Pete']
 ];
 out.missing=[];
 for(const [lang,word,expected] of searches){
   vmI.setLang(lang);searchEl.value=word;searchEl.dispatchEvent(new Event('input'));
   const labels=Array.from(searchRes.querySelectorAll('.sr-item span:first-child'),item=>item.textContent);
   if(!labels.some(s=>s.includes(expected)))out.missing.push([word,labels.slice(0,2)]);
 }
 const missingIds=poiItems.filter(p=>!catalogEntry(p));
 out.missingIds=missingIds.map(x=>x.id).slice(0,6);out.catalog=poiItems.length;out.missingCount=missingIds.length;ok(!missingIds.length,'catalog coverage');
 for(const lang of ['en','ru','zh','es']){
   vmI.setLang(lang);
   const chapter=chapterText('Arma Única · Cap. 3');
   ok(chapter===({en:'Unique weapon · Chapter 3',ru:'Уникальное оружие · Глава 3',zh:'独特武器 · 第3章',es:'Arma Única · Capítulo 3'})[lang],'chapter '+lang+' '+chapter);
 }
 vmI.setLang('ru');searchEl.value='';searchRes.style.display='none';
 const safe=poiItems.find(p=>String(p.code).includes(' / '));
 const crate=poiItems.find(p=>p.id==='safe_-306_2151');
 const sampleLock=poiItems.find(p=>p.id==='safe_-289_2214');
 enabledCats.add(sampleLock.c);buildFilterDrawer();updateProgressUI();
 const quiet=()=>!icBody.querySelector('.ic-desc,.ic-how,.vm-original');
 for(const [lang,label] of Object.entries({en:'Code',ru:'Код',zh:'密码',es:'Código'})){
   vmI.setLang(lang);
   openPoiCard(crate);
   ok(quiet()&&!icBody.querySelector('.ic-code-banner,.vm-codes')&&!icBody.textContent.includes('3101'),'crate '+lang);
   openPoiCard(safe);
   const options=icBody.querySelector('.vm-codes');
   ok(quiet()&&options&&!options.open&&!miniCode(safe)&&!icBody.querySelector('.ic-code-banner'),'variants '+lang);
   ok([...options.querySelectorAll('.ic-code-val')].map(b=>b.textContent).join(' / ')===safe.code,'variant text');
   openPoiCard(sampleLock);
   ok(quiet()&&icBody.querySelector('.ic-code-lbl').textContent===label&&
      !el('ic-copy-code')&&!icBody.querySelector('[data-copy-code]')&&icBody.querySelector('.ic-code-val').textContent==='1632'&&
      !el('ic-title').textContent.includes('1632')&&!icBody.textContent.includes('0502'),'one code '+lang);
   const row=icBody.querySelector('.ic-code-banner');
   const extra=icBody.querySelector('.vm-lock-extra'),add=el('vm-add-trip');
   ok(!extra.open&&extra.contains(el('ic-note-input'))&&extra.contains(el('vmx-card')),'compact lock '+lang);
   ok(el('ic-title').querySelector('.vm-lock-area')?.textContent,'district '+lang);
   if(lang==='ru'){
     ok(el('ic-title').textContent.includes('Район Декор'),'district label');
     ok(add.textContent==='Добавить в маршрут','route label');
     add.click();ok(add.textContent==='Убрать из маршрута'&&tripPins.has(sampleLock.id),'route added');
     add.click();ok(!tripPins.has(sampleLock.id),'route removed');
     for(const state of ['true','false']){
       icBody.querySelector('.vm-lock-star').click();
       ok(icBody.querySelector('.vm-lock-star').getAttribute('aria-pressed')===state,'star');
     }
     extra.querySelector('summary').click();
     await sleep(60);
     ok(extra.open&&el('ic-note-input').offsetHeight>0,'more '+[extra.open,infoCard.style.display,extra.isConnected]);
     extra.open=false;
   }
   infoCard.style.width='264px';
   ok(icBody.scrollWidth<=icBody.clientWidth+1&&add.scrollWidth<=add.clientWidth+1&&el('ic-set-wp').scrollWidth<=el('ic-set-wp').clientWidth+1,'narrow lock '+lang);
   infoCard.style.width='';
   ok(row.scrollWidth<=row.clientWidth+1,'code row '+lang);
 }
 vmI.setLang('ru');out.lockCards=true;
 const weapon=poiItems.find(p=>p.id==='miss_cap3_pete_rifle');
 enabledCats.clear();enabledCats.add(weapon.c);buildFilterDrawer();updateProgressUI();
 force2D=true;flyTo(weapon.x,weapon.y,1120,0,0,300);openPoiCard(weapon);
 for(const lang of ['en','es','zh','ru']){
   vmI.setLang(lang);openPoiCard(weapon);
   ok(!icBody.querySelector('.vm-lock-extra')&&!el('ic-title').querySelector('.vm-lock-heading'),'normal marker after lock '+lang);
   ok(!document.querySelector('.vm-status'),'no tracker line in '+lang);
   ok(trackingMode(weapon)==='Inventory check','weapon detection '+lang);
   const pin=el('ic-set-wp'),votes=el('vmx-card');
   ok(pin.textContent.includes(({en:'Mark in game',ru:'Поставить метку в игре',zh:'在游戏中标记',es:'Marcar en el juego'})[lang]),'pin '+lang);
   ok(pin.scrollWidth<=pin.clientWidth+1&&votes.scrollWidth<=votes.clientWidth+1,'card layout '+lang);
 }
 const prior=new Set(foundSet),before=[weapon.x,weapon.y,weapon.mapZ].join();
 const toggle=el('vm-edit-position');
 ok(!toggle.checked&&el('vm-gps-tools').hidden,'GPS default');
 toggle.checked=true;await toggle.onchange();ok(!el('vm-gps-tools').hidden,'GPS edit');
 toggle.checked=false;await toggle.onchange();ok(el('vm-gps-tools').hidden,'GPS hidden');
 await el('vm-here').onclick();
 ok(currentCheck(weapon)===true&&el('vm-here').getAttribute('aria-pressed')==='true','here');
 await el('vm-away').onclick();
 ok(currentCheck(weapon)===false&&locationReport().items.length===1,'away');
 ok(currentCheck({...weapon,x:weapon.x+5})===null,'moved');
 vmReport(weapon);ok(vmDlg.querySelector('select').value==='missing','proposal');vmDlg.close();
 await el('vm-away').onclick();
 ok(currentCheck(weapon)===null&&!locationReport().items.length,'undo');
 ok(before===[weapon.x,weapon.y,weapon.mapZ].join()&&foundSet.size===prior.size&&[...prior].every(x=>foundSet.has(x)),'isolated');
 const button=el('ic-set-wp');
 ok(button.textContent.includes('Поставить метку в игре')&&!el('vmx-card').parentElement.textContent.includes('VISE'),'labels');
 ok(button.scrollWidth<=button.clientWidth+1,'waypoint overflow');
 ok(el('vmx-card').parentElement.textContent.includes('Последняя миля'),'mission hint');
 out.checks=true;
 await sleep(1200);await invoke('capture_demo',{index:8});await sleep(450);
 out.title=el('ic-title').textContent;ok(out.title==="KZ-59 Пита",'open weapon');
 ok(!out.missing.length,'searches');
 hideInfoCard();enabledCats.clear();enabledCats.add('cajas_fuertes');hideFound=false;
 const paired=poiItems.find(p=>p.id==='safe_1770_677');
 ok(paired?.code==='5853'&&canonical('code_rococo_rich_5853')===paired.id,'safe pair');
 for(const sf of ['grandes','claves','cofres']){
   activeSubFilters.set('cajas_fuertes',sf);
   ok(filterAllows(paired)===(sf!=='cofres'),'filter '+sf);
 }
 activeSubFilters.clear();buildFilterDrawer();updateProgressUI();
 flyTo(paired.x,paired.y,500,0,0,300);await sleep(1150);
 ok(visibleScreenPois.filter(h=>h.poi.x===paired.x&&h.poi.y===paired.y).length===1,'one safe');
 enabledCats.add('og6_safe');buildFilterDrawer();updateProgressUI();
 flyTo(-289,2214,750,0,0,300);await sleep(1200);
 openPoiCard(crate);
 await sleep(300);await invoke('capture_demo',{index:0});await sleep(450);
 hideInfoCard();await sleep(200);
 const hit=visibleScreenPois.find(h=>h.poi.id==='safe_-289_2214');
 ok(hit,'visible safe');
 const xy={clientX:hit.sx,clientY:hit.sy,pointerId:330,button:0,pointerType:'mouse',bubbles:true};
 renderer.domElement.dispatchEvent(new PointerEvent('pointermove',xy));await sleep(520);
 ok(!selectedPoi&&!el('vmx-fan')&&!icBody.querySelector('.vm-pins'),'hover without opening');
 downPos=[xy.clientX,xy.clientY];
 renderer.domElement.dispatchEvent(new PointerEvent('pointerup',xy));
 const chips=()=>[...icBody.querySelectorAll('.vm-pin-icon')];
 out.overlap=chips().map(b=>b.title);
 ok(chips().length>=2&&chips().every(b=>b.querySelector('canvas,img')),'distinct overlapping safes');
 const sel=selectedPoi;icBody.querySelector('.vm-next').click();ok(selectedPoi!==sel,'switch');
 icBody.querySelector('.vm-prev').click();ok(selectedPoi===sel,'switch back');
 ok(icBody.querySelector('.vm-pins').scrollWidth<=icBody.clientWidth,'stack width');
 await sleep(600);await invoke('capture_demo',{index:9});await sleep(450);
 out.test='passed';
 }catch(e){out.error=String(e);out.stack=e.stack?.slice(0,500)}
 await invoke('preview_status',{details:JSON.stringify(out)});return;
}
