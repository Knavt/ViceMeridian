{
 const check=(v,label)=>{if(!v)throw Error(label)};
 const I=window.LEONIDA_I18N,old=I.lang,expected={ru:'Мой прогресс',zh:'我的进度',es:null,en:'My Progress'};
 const orig=JSON.stringify([...foundSet]),cats=JSON.stringify([...enabledCats]);
 for(const [code,label] of Object.entries(expected)){
  document.getElementById('set-lang-'+code).click();
  if(code==='ru'){
    check(document.querySelector('#act-center span').textContent==='Центрировать','center');
    check(document.getElementById('btn-layers').dataset.tip==='Слои карты','layers');
  }
  check(descriptionFor(poiItems.find(i=>i.d&&i.id.startsWith('og6_'))).length>0,'translation '+code);
  check(I.lang===code&&(!label||document.querySelector('.fd-prog-lbl').textContent===label),'language '+code);
  check(poiData.categories.every(c=>I.catName(c)&&(!['en','zh','es'].includes(code)||!/[а-яё]/i.test(I.catName(c)))),'category '+code);
 }
 check(document.querySelector('.vm-catalog button'),'database switch');
 check(!useRevision2||poiItems.some(p=>p.id.startsWith('og6_native-card-')),'revision');
 I.setLang(old);
 const tab=document.getElementById('set-tab-btn-upd');
 tab.click();
 check(getComputedStyle(tab).display!=='none'&&document.getElementById('set-tab-upd').classList.contains('active'),'update tab');
 if(useRevision2){
   check(markerState.active.version===bundle.patch.version,'patch version');
   const back=document.querySelector('.vm-pack-row button:last-child');back.click();
   check(!document.getElementById('vm-pack-apply').hidden&&document.querySelectorAll('.vm-changes li').length>0,'rollback preview');
   const packText=await requestPack();
   check(JSON.stringify(JSON.parse(packText))===JSON.stringify(bundle.patch),'GitHub mismatch');
   review.remote=true;
 }
 document.getElementById('set-tab-btn-lang').click();
 const count=fdList.querySelectorAll('.fd-group').length;
 const group=fdList.querySelector('.fd-group');
 const title=group.querySelector('.fd-group-name');
 const folded=group.classList.contains('folded');
 title.click();
 check(group.classList.contains('folded')!==folded&&fdList.querySelectorAll('.fd-group').length===count&&!fdList.querySelector('details'),'collapse');
 check((getComputedStyle(group.querySelector('.fd-cat')).display==='none')===!folded,'row visibility');
 title.click();
 check(fdList.querySelectorAll('.fd-group').length===count&&orig===JSON.stringify([...foundSet])&&cats===JSON.stringify([...enabledCats]),'restore');
 check(!document.querySelector('#btn-portal-tour')&&portalItems.length===12,'portal count '+portalItems.length);
 plbImg.src=REF_BASE+poiItems.find(p=>p.img).img;
 await plbImg.decode();
 document.getElementById('lm-splash')?.dispatchEvent(new PointerEvent('pointerdown'));
 showPhoto();
 check(plbImg.clientWidth>=innerWidth*.95,'size');
 window.dispatchEvent(new KeyboardEvent('keydown',{key:'+'}));
 check(scale>1,'zoom');
 window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
 check(!photoLightbox.classList.contains('open'),'escape');
 check(mapKey({code:'KeyC',key:'с'})==='c'&&mapKey({code:'KeyF',key:'а'})==='f','keyboard');
 check(document.querySelector('#set-tab-lang #btn-reset-prog')&&document.querySelector('#vm-sound'),'settings');
 const sound=document.querySelector('#vm-sound'),muted=radarMuted;
 sound.click();check(radarMuted!==muted,'mute');sound.click();
 const pete=poiItems.find(p=>p.id==='miss_cap3_pete_rifle');
 check(!useRevision2||pete.x===-763.04&&pete.mapZ===26.259,'Pete');
 enabledCats.clear();check(!filterAllows(pete),'hidden');
 for(const c of poiData.categories)enabledCats.add(c.id);
 enabledCats.delete(pete.extraCat);
 activeSubFilters.set(pete.c,'no-match');
 check(!filterAllows(pete),'hidden subfilter');
 activeSubFilters.delete(pete.c);
 check(filterAllows(pete),'visible');
 enabledCats.add(pete.extraCat);
 document.activeElement.blur();
 const press=(code,key)=>window.dispatchEvent(new KeyboardEvent('keydown',{code,key}));
 press('KeyW','ц');check(keysDown.has('w'),'ru pan');
 window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW',key:'w'}));
 check(!keysDown.has('w'),'release');
 press('Comma','б');check(_setModalBg.classList.contains('open'),'settings shortcut');_setClose.click();
 camera.updateMatrixWorld();
 renderPoiCanvas(innerWidth,innerHeight,8000,0);
 const hits=visibleScreenPois;
 renderPoiCanvas(innerWidth,innerHeight,8000,16);
 check(hits===visibleScreenPois&&hits.length>0,'cache '+hits.length);
 review.cachedHits=hits.length;
 enabledCats.clear();for(const id of JSON.parse(cats))enabledCats.add(id);
 review.uiTests='passed';
}
