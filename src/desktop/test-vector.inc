{
 if(!await invoke("is_marker_preview"))throw Error("preview only");
 const out={},sleep=ms=>new Promise(r=>setTimeout(r,ms)),el=id=>document.getElementById(id);
 const ok=(v,s)=>{if(!v)throw Error(s)};
 window.addEventListener('error',e=>out.problem=e.message+' at '+e.lineno);
 try{
 el('lm-splash')?.dispatchEvent(new PointerEvent('pointerdown'));vmDlg.close();await sleep(800);
 const dbCheck=el('vm-database-check'),dbApply=el('vm-database-apply');
 const navTab=page=>document.querySelector('.vmx[open] nav [data-page="'+page+'"]');
 const activeTab=page=>navTab(page)?.getAttribute('aria-current')==='page';
 const appCheck=el('vm-app-check'),updates=el('set-tab-upd');
 ok(el('set-tab-lang').contains(updates)&&updates.contains(dbCheck)&&updates.contains(appCheck)&&
    updates.querySelectorAll('.vm-database').length===2&&!updates.querySelector('.vm-manual-pack,input[type=file]'),'unified updates');
 const request=dbCheck.onclick();
 ok(request===checkDatabase()&&dbCheck.disabled,'one database check at a time');
 await request;
 ok(!dbCheck.disabled&&!el('vm-database-status').classList.contains('bad'),'database check');
 const staged=!dbApply.hidden;
 out.database=vmDatabase.revision;
 out.labels=labelObjs.length;out.streets=streetNames.length;
 const gl=renderer.getContext();
 out.samples=gl.getParameter(gl.SAMPLES);
 const towPin=poiItems.find(p=>p.c==='atms'&&p.sf==='atm_towable');
 ok(towPin&&pinIcon(towPin,catById.get('atms'))!==catById.get('atms').icon,'distinct towable ATM icon');
 for(const [id,r,g,b,done] of [['og6_card',255,212,100],['og6_meteorite',255,212,100],
    ['og6_stunt',170,129,222],['og6_stunt',249,249,249,true],['propiedades',34,232,205],
    ['atms',217,230,249],['atm_towable',73,172,89],['og6_scoop',255,212,100],['og6_knife',249,249,249,true]]){
   const file=id==='atm_towable'?pinIcon(towPin,catById.get('atms')):displaySymbol(catById.get(id).icon,done);
   const canvas=getIconEntry(file).canvas;
   const rgba=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
   let tinted=0,outline=0,clear=0;
   for(let i=0;i<rgba.length;i+=4){
     if(!rgba[i+3])clear++;
     if(rgba[i+3]<240)continue;
     if(Math.max(Math.abs(rgba[i]-r),Math.abs(rgba[i+1]-g),Math.abs(rgba[i+2]-b))<6)tinted++;
     if(rgba[i]<50&&rgba[i+1]<50&&rgba[i+2]<55)outline++;
   }
   ok(tinted>450&&outline>100&&clear>1000,'tinted blip with outline '+id+' '+[tinted,outline,clear]);
   out[id]={tinted,outline,clear};
 }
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
   const [nearest,...actions]=fdDrawer.querySelectorAll('.fd-category-actions button');
   ok(nearest.id==='btn-nearest-unfound'&&nearest.textContent===vt(nearestCaption),'nearest '+lang);
   ok(actions.map(b=>b.textContent).join('/')===({ru:'Снять все/Показать все',es:'Desmarcar todo/Mostrar todo',zh:'取消全选/全部显示',en:'Clear all/Show all'})[lang],'category actions '+lang);
   const bar=nearest.parentElement;
   ok(bar.scrollWidth<=bar.clientWidth&&[nearest,...actions].every(b=>b.clientWidth>=44&&b.scrollWidth<=b.clientWidth&&b.offsetHeight===nearest.offsetHeight&&b.offsetTop===nearest.offsetTop),'action sizes '+lang);
   ok(fdList.offsetTop<=150&&!document.getElementById('fd-sub-tray'),'compact heading '+lang);
   window.openSettingsModal('lang');
   ok(activeTab('general')&&navTab('host')?.textContent===vt(vmTabs.host)&&navTab('host').offsetWidth>0,'host label '+lang);
   ok(vmDlg.querySelector('header h2').textContent===vt('Settings|Настройки|设置|Ajustes'),'settings heading '+lang);
   ok(dbCheck.textContent!==appCheck.textContent&&[dbCheck,appCheck].every(b=>b.offsetWidth>0&&b.textContent===b.getAttribute('aria-label')),'update actions '+lang);
   vmDlg.querySelector('header button').click();await sleep(50);
   const titles=[...fdList.querySelectorAll('.fd-cat .fd-cname')].map(el=>el.textContent.trim().toLowerCase());
   ok(titles.length===poiData.categories.length&&new Set(titles).size===titles.length,'unique category labels '+lang);
   const vehicle=categoryRows.get('veh_raros'),expand=vehicle.querySelector('.fd-expand');
   const options=vehicle.nextElementSibling;
   vehicle.querySelector('.fd-cat-toggle').click();
   ok(options.hidden&&enabledCats.has('veh_raros'),'checking does not expand '+lang);
   expand.click();
   ok(!options.hidden&&expand.getAttribute('aria-expanded')==='true'&&options.id===expand.getAttribute('aria-controls'),'inline options '+lang);
   ok(options.offsetLeft>vehicle.offsetLeft&&options.offsetTop>=vehicle.offsetTop+vehicle.offsetHeight-1&&options.scrollWidth<=options.clientWidth,'option placement '+lang);
   ok(options.querySelectorAll('[data-sf]').length===8&&options.querySelector('.fd-sf-near'),'vehicle options '+lang);
   options.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
   ok(options.hidden&&enabledCats.has('veh_raros'),'collapse via Escape '+lang);
   expand.click();
   ok(!options.hidden&&enabledCats.has('veh_raros'),'reopen via disclosure '+lang);
   vehicle.querySelector('.fd-cat-toggle').click();
   ok(!options.hidden&&!enabledCats.has('veh_raros'),'disable without changing disclosure '+lang);
   expand.click();
   ok(options.hidden&&!enabledCats.has('veh_raros'),'fold disabled category '+lang);
   const mismatches=labelObjs.filter(l=>l.el.textContent!==districtRows.get(l.nameEn)?.[lang]);
   if(mismatches.length)out[lang]=mismatches.map(l=>l.nameEn);
   ok(streetNames.every(name=>streetName(name)===roadNames.get(name)?.[lang]),'street '+lang);
   ok(!mismatches.length,'district '+lang);
   doc.body.replaceChildren(el('topbar').cloneNode(true));
   const pick=s=>doc.querySelector(s),box=s=>pick(s).getBoundingClientRect();
   pick('#live-txt').textContent='GPS · '+districtName('Richard Barebone State Park')+' · 135 km/h';
   for(const width of [280,375,540,621,760,900,901,970,1024,1160,1161,1280,1380,1600,1920,2560]){
     probe.style.width=width+'px';
     const nav=box('#nav-tabs'),left=box('#live-pill'),clock=box('#clock'),right=box('#vm-route'),frame=box('#vm-caption');
     if(nav.width&&Math.abs((nav.left+nav.right)/2-width/2)>1||left.left<clock.right||frame.right>width||frame.width<96||clock.left<0||
       width>620&&right.right>frame.left||width<=620&&left.right>right.left||
       width>900&&(left.right+6>nav.left||nav.right+6>right.left)||
       width<=900&&width>620&&(nav.top<left.bottom||nav.top<frame.bottom||left.right>right.left)||
       width>620&&(!nav.width||box('#nav-tabs>div:last-child').right>width||box('#nav-tabs>div').left<0))
         layoutErrors.push([lang,width,...[nav.left,nav.right,clock.right,left.left,left.right,right.left,right.right,frame.left,frame.width].map(Math.round)]);
   }
 }
 out.layoutErrors=layoutErrors.slice(0,4);out.nLayout=layoutErrors.length;probe.remove();
 vmI.setLang('ru');
 ok(!layoutErrors.length,'header');
 out.dimensions=64;searchEl.value='';
 // Check that an elevated marker and the ground share exactly the same pixel.
 enabledCats.add('og6_card');buildFilterDrawer();updateProgressUI();
 const cardRow=categoryRows.get('og6_card');
 if(cardRow.lastElementChild.getAttribute('aria-expanded')!=='true')cardRow.lastElementChild.click();
 const seriesList=cardRow.nextElementSibling;
 ok(seriesList.querySelectorAll('[data-sf]').length===21,'18 sets, confirmed, possible and all locations');
 const possibleCards=cardPoints.filter(isCardReport);
 ok(possibleCards.length&&cardPoints.filter(filterAllows).length===482,'confirmed cards by default');
 const reported=seriesList.querySelector('[data-sf="unassigned"]');
 ok(reported.textContent.includes('Возможные находки')&&Number(reported.querySelector('.sf-n').textContent)===possibleCards.length,'reported places count');
 reported.click();
 ok(cardPoints.filter(filterAllows).every(isCardReport)&&filterAllows(possibleCards[0]),'reported places only');
 ok(placeTitle(possibleCards[0])==='Возможная карточка'&&catalogSearch('Возможная карточка').some(hit=>isCardReport(hit.poi)),'generic report name and search');
 const club=seriesList.querySelector('[data-sf="clubfutbol"]');
 ok(club.querySelector('.sf-n').textContent.endsWith('/30'),'card edition count');
 club.click();
 ok(cardPoints.filter(filterAllows).length===possibleCards.length+30,'card set with possible locations');
 reported.click();
 ok(cardPoints.filter(filterAllows).every(p=>p.cardKey&&p.sf==='clubfutbol'),'card set filter');
 seriesList.querySelector('[data-sf="all"]').click();
 cardRow.lastElementChild.click();
 out.cardSets=true;
 for(const [query,id] of [['пей н спрей амброзия','v_0xbed5a563_-2704_4013'],['башни доски трейлер','og6_random-event-862']]){
   ok(vmSearch(normPlace(query),query).some(x=>x.poi?.id===id),'word search '+query);
 }
 openPoiCard(poiItems.find(p=>p.id==='og6_random-event-862'));
 const firstStep=document.querySelector('#vm-steps [data-step="og6_random-event-922"]');
 ok(firstStep,'previous quest step');firstStep.click();
 ok(selectedPoi.id==='og6_random-event-922','go to prerequisite');
 hideInfoCard();enabledCats.delete('og6_event');out.questSearch=true;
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
   ['ru','Услуга для Ширли','Забрать ром для Ширли'],['ru','Угнать скутер','дом Ширли'],['ru','Мозес Уоткинс','Мозес'],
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
   ok(el('act-waypoint').firstElementChild.textContent===markInGame(),'F label '+lang);
   const expected=staged?'Ready for next launch|Обновится при следующем запуске|下次启动时更新|Se actualizará al iniciar':'Up to date|База актуальна|已是最新版本|Al día';
   ok(el('vm-database-status').textContent===vt(expected),'database status '+lang);
   ok(getComputedStyle(el('ic-toggle-found')).backgroundColor==='rgb(113, 239, 208)','primary button '+lang);
   ok(el('help-modal').textContent.includes(({ru:'ПКМ',en:'RMB',zh:'右键',es:'Botón der.'})[lang]),'help '+lang);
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
 ok(!el('vm-here')&&!el('vm-away')&&!document.querySelector('.vm-place-status'),'no review controls');
 vmReport(weapon);ok(vmDlg.querySelector('select').value==='position','proposal');vmDlg.close();
 ok(before===[weapon.x,weapon.y,weapon.mapZ].join()&&foundSet.size===prior.size&&[...prior].every(x=>foundSet.has(x)),'isolated');
 const button=el('ic-set-wp');
 ok(button.textContent.includes('Поставить метку в игре')&&!el('vmx-card').parentElement.textContent.includes('VISE'),'labels');
 ok(button.scrollWidth<=button.clientWidth+1,'waypoint overflow');
 ok(el('vmx-card').parentElement.textContent.includes('Последняя миля'),'mission hint');
 out.checks=true;
 await sleep(1200);await invoke('capture_demo',{index:8});await sleep(450);
 out.title=el('ic-title').textContent;ok(out.title==="KZ-59 Пита",'open weapon');
 ok(!out.missing.length,'searches');
 hideInfoCard();enabledCats.clear();hideFound=false;
 const locksRow=categoryRows.get('cajas_fuertes');
 locksRow.querySelector('.fd-cat-toggle').click();
 locksRow.querySelector('.fd-expand').click();
 const codeChip=locksRow.nextElementSibling.querySelector('[data-sf="claves"]');
 ok(codeChip&&codeChip.querySelector('.sf-n').textContent==='102','code chip '+codeChip?.textContent);
 codeChip.click();
 ok(codeChip.getAttribute('aria-pressed')==='true'&&codeChip.isConnected,'code selection stays in place');
 const filteredLocks=poiItems.filter(filterAllows);
 out.safeCodes=filteredLocks.length;
 ok(filteredLocks.length===102&&filteredLocks.every(p=>codeFilterPoint(p)&&p.code),'code filter count');
 ok(filteredLocks.filter(lockCard).length===87,'coded lock markers');
 ok(filteredLocks.filter(p=>codeOptions(p).length===1).length===88,'single codes');
 ok(filteredLocks.some(p=>p.id==='og6_easter-egg-325'&&p.doorCode==='085355'),'new bunker hatch');
 ok(!filteredLocks.some(p=>p.id==='og6_safe-006'),'office safe has no keypad');
 ok(filteredLocks.some(p=>p.id==='safe_-6368_3226'&&p.code==='0300'),'keypad included');
 ok(filteredLocks.some(p=>p.id==='og6_safe-109'&&p.code==='02605'),'secondary included');
 ok(!categoryRows.has('og6_safe')&&!locksRow.nextElementSibling.querySelector('[data-sf="cofres"]'),'one safe category without boxes');
 for(const [word,id] of [['1010','code_1010_storage_61484'],['8554013','og6_waink-curiosity-059'],['0212','og6_hidden-package-331'],['92665','code_vanessa_lockup_92665'],['5710','og6_safe-062'],['5951','safe_-1176_1110'],['731997','og6_safe-045'],['0521','og6_safe-057'],['955214','og6_safe-102'],['02605','og6_safe-109'],['0072','safe_-3953_-4097'],['80085','safe_-8779_-6756']]){
   const match=vmSearch(word).find(m=>m.poi?.id===id);
   ok(match&&match.tag===word,'lookup '+word);
   openPoiCard(match.poi);
   ok(el('ic-body').querySelector('.ic-code-val')?.textContent===word,'card '+word);
 }
 for(const word of ['789987','031462']){
   const match=vmSearch(word).find(m=>m.poi?.id==='safe_-2610_1391');
   ok(match?.tag===word,'Black Eagle search '+word);
   openPoiCard(match.poi);
   ok([...icBody.querySelectorAll('.ic-code-val')].map(n=>n.textContent).join(' ')==='789987 031462','separate door and safe');
 }
 ok(!vmSearch('61484').some(m=>m.poi?.id==='code_1010_storage_61484'),'old garage code');
 ok(!vmSearch('80085').some(m=>m.poi?.id==='safe_-3953_-4097'),'wrong lab result');
 const dock=poiItems.find(p=>p.id==='safe_-8354_-327');
 ok(!dock.code&&!/1578|8120|7654/.test(placeTitle(dock)),'discard crossed-out note');
 for(const obsolete of ['1578','8120','7654'])ok(!vmSearch(obsolete).some(m=>m.poi===dock),'old dock number');
 ok(canonical('og6_safe-070')==='safe_-3953_-4097','laboratory alias');
 hideInfoCard();activeSubFilters.clear();
 ok(filterAllows(poiItems.find(p=>p.id==='og6_safe-109')),'all safes in one category');
 ok(poiItems.filter(filterAllows).every(lockCard),'safes without boxes');
 force2D=true;
 const paired=poiItems.find(p=>p.id==='safe_1770_677');
 ok(paired?.code==='5853'&&canonical('code_rococo_rich_5853')===paired.id,'safe pair');
 for(const sf of ['grandes','claves']){
   activeSubFilters.set('cajas_fuertes',sf);
   ok(filterAllows(paired),'filter '+sf);
 }
 activeSubFilters.clear();buildFilterDrawer();updateProgressUI();
 flyTo(paired.x,paired.y,500,0,0,300);await sleep(1150);
 ok(visibleScreenPois.filter(h=>h.poi.x===paired.x&&h.poi.y===paired.y).length===1,'one safe');
 enabledCats.clear();enabledCats.add('og6_loot');
 activeSubFilters.set('og6_loot','yellow');
 const boxes=poiItems.filter(filterAllows);
 ok(boxes.length===1142&&boxes.every(p=>p.c==='og6_loot'&&!codeFilterPoint(p)),'yellow boxes only');
 activeSubFilters.clear();enabledCats.add('cajas_fuertes');buildFilterDrawer();updateProgressUI();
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
 // Isolate synthetic events from native pointer capture in MapControls.
 const canvas=renderer.domElement;
 const right=(type,dx=0,buttons=type==='pointerup'?0:2)=>canvas.dispatchEvent(new PointerEvent(type,{...xy,button:2,buttons,clientX:xy.clientX+dx,cancelable:true}));
 const stopSynthetic=e=>{if(!e.isTrusted&&e.pointerId===xy.pointerId)e.stopImmediatePropagation()};
 for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])canvas.addEventListener(type,stopSynthetic,true);
 const beforeRight=foundSet.size;
 ok(!canvas.dispatchEvent(new MouseEvent('contextmenu',{...xy,button:2,cancelable:true})),'menu disabled');
 ok(!icBody.dispatchEvent(new MouseEvent('contextmenu',{...xy,button:2,cancelable:true})),'card menu disabled');
 const note=document.createElement('textarea');icBody.append(note);
 ok(note.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})),'paste still available');note.remove();
 right('pointerdown');right('pointermove',16);right('pointerup');
 right('pointerdown');right('pointercancel');right('pointerup');
 right('pointerdown',-3000);right('pointerup',-3000);
 right('pointerdown');right('pointerup',60);
 ok(foundSet.size===beforeRight,'ignore drag, cancellation and background');
 hideInfoCard();
 const choose=hitTestPoi(xy.clientX,xy.clientY).poi;
 right('pointerdown');right('pointerup');
 ok(!selectedPoi&&foundSet.size===beforeRight+1&&foundSet.has(choose.id),'mark one pin without opening');
 const activity=disk.activity?.[0];
 ok(activity?.id===choose.id&&activity.on&&!activity.auto,'manual history');
 right('pointerdown');right('pointerup');
 ok(!foundSet.has(choose.id)&&!disk.activity[0].on,'second right click undoes');
 right('pointerdown');right('pointerup');
 await flushProgress();
 const saved=JSON.parse(await invoke('load_progress'));
 ok(saved.found.includes(choose.id),'saved progress');
 openPoiCard(choose);el('ic-toggle-found').click();
 ok(!foundSet.has(choose.id),'card undo');
 hideFound=true;right('pointerdown');right('pointerup');
 ok(!selectedPoi&&foundSet.has(choose.id),'hide found closes selected pin');
 await sleep(350);
 ok(!visibleScreenPois.some(h=>h.poi===choose),'right click removes hidden pin');
 for(const type of ['pointerdown','pointermove','pointerup','pointercancel'])canvas.removeEventListener(type,stopSynthetic,true);
 out.quickFound=true;
 {
   ok(!el('reticle'),'no centre crosshair');
   const initial=customMarkers.length,prevPrompt=window.prompt,prevGame=setGameWaypoint;
   const originalView=controls.target.clone();
   const rect=pickCanvas.getBoundingClientRect(),cx=rect.left+rect.width*.58,cy=rect.top+rect.height*.57;
   const up=(dx=0)=>{
     downPos=[cx+dx,cy];pickPointer=71;
     pickCanvas.dispatchEvent(new PointerEvent('pointerup',{clientX:cx,clientY:cy,pointerId:71,button:0,pointerType:'mouse',bubbles:true}));
   };
   const behind=pointOnMap(cx,cy),world=hitTestPoi(cx,cy)?.poi??behind;
   let sent;
   try{
     window.prompt=()=>'Click test';
     setGameWaypoint=(x,y,z)=>{sent={x,y,z}};
     pinButton.click();up(11);
     ok(customMarkers.length===initial&&pickMode==='pin','pan does not create a marker');
     window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
     ok(!pickMode&&!pickCanvas.classList.contains('vm-picking'),'cancel click');
     pinButton.click();up();
     ok(customMarkers.length===initial+1&&Math.hypot(customMarkers.at(-1).x-world.x,customMarkers.at(-1).y-world.y)<1,'personal map click');
     gameButton.click();up();
     ok(sent&&Math.hypot(sent.x-world.x,sent.y-world.y)<1&&!pickMode,'GPS uses click');
     ok(originalView.distanceTo(controls.target)<.01,'pin without centering');
     const projected=new THREE.Vector3(behind.x,behind.z,-behind.y).project(mapProjection);
     ok(Math.abs(projected.x-.16)<.001&&Math.abs(projected.y+.14)<.001,'click projection');
     out.clickPlacement=true;
   }finally{
     setGameWaypoint=prevGame;window.prompt=prevPrompt;setPickMode(null);
     customMarkers.splice(initial);saveMarkers();rebuildMarkerDOM();
   }
 }
 {
   const [,clear,all]=fdDrawer.querySelectorAll('.fd-category-actions button');
   const initial=[...enabledCats],found=[...foundSet],hidden=hideFound;
   const personal=JSON.stringify([customMarkers,userNotes,[...vmFav],[...tripPins]]);
   openPoiCard(sampleLock);
   hoveredPoi=sampleLock;poiTooltip.style.display='block';
   clear.click();await sleep(300);
   ok(!enabledCats.size&&!countActive()&&!visibleScreenPois.length&&!selectedPoi&&!hoveredPoi&&poiTooltip.style.display==='none','clear map categories');
   ok(!fdList.querySelector('.fd-cat.on,.fd-sub-list:not([hidden])'),'clear category controls');
   await flushProgress();
   ok(JSON.parse(await invoke('load_progress')).cats.length===0&&localStorage.getItem('gtavi_cats_v2')==='[]','persist empty categories');
   activeSubFilters.set('cajas_fuertes','claves');
   all.click();await sleep(400);
   ok(enabledCats.size===catById.size&&countActive()===poiItems.length&&visibleScreenPois.length,'enable all categories');
   ok(!fdList.querySelector('.fd-cat:not(.on),.fd-sub-list:not([hidden])')&&activeSubFilters.size===1&&activeSubFilters.get('og6_card')==='allLocations','all category controls');
   await flushProgress();
   ok(JSON.parse(await invoke('load_progress')).cats.length===catById.size,'persist all categories');
   ok(foundSet.size===found.length&&found.every(id=>foundSet.has(id))&&hideFound===hidden,'keep progress and hide found');
   ok(JSON.stringify([customMarkers,userNotes,[...vmFav],[...tripPins]])===personal,'keep personal data');
   ok(review.patch>0&&poiItems.some(p=>p.id==='og6_scoop-container-417'),'embedded pack loaded with aliases');
   out.categoryActions=[enabledCats.size,countActive()];
   activeSubFilters.clear();
   enabledCats.clear();for(const id of initial)enabledCats.add(id);
   saveCats();updateProgressUI();markRenderDirty();
 }
 hideInfoCard();el('btn-settings').click();await sleep(450);await invoke('capture_demo',{index:6});await sleep(350);
 ok(activeTab('general')&&vmDlg.contains(updates),'open general settings');
 navTab('host').click();await sleep(300);
 ok(activeTab('host')&&vmDlg.querySelector('#set-tab-host.active'),'open Wi-Fi page');
 await invoke('capture_demo',{index:2});await sleep(350);
 navTab('general').click();updates.scrollIntoView({block:'nearest'});await sleep(300);
 ok(activeTab('general')&&updates.offsetWidth>0&&dbCheck.isConnected&&appCheck.isConnected,'return to updates');
 await invoke('capture_demo',{index:1});await sleep(350);
 vmDlg.querySelector('header button').click();await sleep(60);
 ok(!vmDlg.open&&!el('settings-modal-bg').classList.contains('open'),'leave settings');
 el('btn-help').click();await sleep(450);await invoke('capture_demo',{index:4});await sleep(350);
 el('hm-close').click();el('btn-filters').click();
 categoryRows.get('cajas_fuertes').querySelector('.fd-expand').click();
 categoryRows.get('cajas_fuertes').scrollIntoView({block:'center'});
 await sleep(430);await invoke('capture_demo',{index:5});await sleep(330);
 el('btn-filters').click();
 ok(!el('set-tab-host').querySelector('.sm-check'),'no mobile preferences on Wi-Fi tab');
 ok(!el('sm-discover')&&!el('sm-live-wifi')&&el('vm-sync-result')&&el('sm-sync-prog').disabled,'desktop host controls');
 el('sm-url').value='http://localhost:8787';el('sm-url').dispatchEvent(new Event('input'));
 ok(!el('sm-sync-prog').disabled&&!el('sm-ping').disabled,'manual sync controls');
 el('sm-url').value='';el('sm-url').dispatchEvent(new Event('input'));
 out.controls=true;
 hideInfoCard();hoveredPoi=null;
 await sleep(380);
 ok(batchOn&&batchGeo.instanceCount>0&&visibleScreenPois.length,'active batch');
 const anchor=visibleScreenPois[0],pick=()=>pickBatch(anchor.sx,anchor.sy)?.poi.id;
 const firstId=pick(),stamp=batchTex.version;
 const distanceNow=camera.position.distanceTo(controls.target);
 buildBatch(distanceNow);
 const stamp2=batchTex.version;
 pinVersion++;buildBatch(distanceNow);
 ok(stamp2===batchTex.version,'unchanged atlas after progress refresh');
 await sleep(440);
 const v=batchData.version;markRenderDirty();await sleep(160);
 ok(batchData.version===v&&pick()===firstId&&firstId,'reuse positions and picking');
 out.reuse=true;
 const redraw=()=>drawBatch(innerWidth,innerHeight,distanceNow,performance.now());
 for(const mode of ['hover','selection']){
   hoveredPoi=mode==='hover'?anchor.poi:null;
   selectedPoi=mode==='selection'?anchor.poi:null;
   redraw();
   const version=batchData.version,number=batchHits.length;
   const hit=batchHits.find(h=>h.poi===anchor.poi);
   ok(hit,mode+' visible');
   const before=pickBatch(hit.sx,hit.sy)?.poi;
   redraw();
   ok(batchData.version===version&&batchHits.length===number&&before===anchor.poi&&
     pickBatch(hit.sx,hit.sy)?.poi===before,mode+' cache and hit grid');
 }
 hoveredPoi=selectedPoi=null;
 out.atlasMiB=batchAtlas.width*batchAtlas.height*4/1048576;
 enabledCats.clear();activeSubFilters.clear();hideFound=false;
 for(const c of poiData.categories)enabledCats.add(c.id);
 for(let i=0;i<poiItems.length;i+=2)foundSet.add(poiItems[i].id);
 pinVersion++;redraw();
 ok(!batchFull&&slots.size>128&&slots.size<=columns*atlasGrid.y&&gl.getError()===gl.NO_ERROR,'grow atlas');
 out.expandedMiB=batchAtlas.width*batchAtlas.height*4/1048576;
 foundSet.clear();for(const id of prior)foundSet.add(id);
 enabledCats.clear();enabledCats.add('og6_card');enabledCats.add('og6_meteorite');
 buildFilterDrawer();updateProgressUI();
 for(const id of ['og6_stunt','saltos_base','og6_drone','og6_race','og6_flamingo','atms','og6_scoop','og6_streetart','propiedades','bancos','guaridas','cajas_fuertes','og6_bridge'])enabledCats.add(id);
 buildFilterDrawer();updateProgressUI();
 await shot(9,-979,564,2300,0);
 ok(!batchFull&&batchOn&&batchHits.length&&gl.getError()===gl.NO_ERROR,'redraw after growth');
 const jump=poiItems.find(p=>p.c==='og6_stunt'&&!foundSet.has(p.id));
 const color=()=>pinFillForItem(jump,catById.get(jump.c).color);
 ok(color()==='#aa81de','incomplete stunt');
 openPoiCard(jump);el('ic-toggle-found').click();
 ok(color()==='#f9f9f9'&&icBody.querySelector('.ic-badge-ico').dataset.ico===pinIcon(jump,catById.get(jump.c)),'completed stunt card');
 el('ic-toggle-found').click();ok(color()==='#aa81de','undo stunt');
 hideInfoCard();
 await shot(8,-979,564,1590,1,.79,.22);
 out.test='passed';
 }catch(e){out.error=String(e);out.stack=e.stack?.slice(0,500)}
 await invoke('preview_status',{details:JSON.stringify(out)});return;
}
