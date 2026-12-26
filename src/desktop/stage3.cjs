const fs=require('node:fs'),path=require('node:path');
module.exports=function desktop(html){
 const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').trim();
 const rows=name=>Object.fromEntries(read(name).split(/\r?\n/).map(line=>{
   const [key,...values]=line.split('|');return [key,values];
 }));
 const edit=(a,b)=>{
   if(!html.includes(a))throw Error('Missing template: '+a);
   html=html.replace(a,()=>b);
 };
 html=html.replace(/<button class="fd-featured" id="btn-portal-tour">[\s\S]*?<\/button>/,'')
 .replace(/document.getElementById\('btn-portal-tour'\).onclick[\s\S]*?setInterval\(syncPortalBtn, 800\);/,'')
 .replaceAll('Leonida Map · Interactive Map','Leonida Interactive Map')
 .replaceAll('Leonida Map · Mapa Interactivo','Leonida · Mapa interactivo');
 fs.copyFileSync(path.join(__dirname,'icons/meridian.svg'),path.join(__dirname,'ui/meridian.svg'));
 html=html.replace(/<span class="lm-ico"><svg[\s\S]*?<\/svg><\/span>/g,'<span class="lm-ico"><img src="./meridian.svg" width="32" height="32" alt=""></span>')
   .replaceAll('Leonida · Mapa interactivo','ViceMeridian');
 const ref=html.indexOf('  const refX = player.hasPos',html.indexOf('function openPoiCard(poi)'));
 const portal=html.indexOf('  let portalNav =',ref);
 if(ref<0||portal<0||portal-ref>480)throw Error('Card distance template');
 html=html.slice(0,ref)+html.slice(portal);
 edit("prompt('Nombre del marcador:', st || `Marcador ", "prompt(tripText('Pin name','Название метки','标记名称','Nombre del marcador'), st || `${tripText('Pin','Метка','标记','Marcador')} ");
 edit("sp.textContent = (window.LEONIDA_I18N && window.LEONIDA_I18N.isEn()) ? 'Your PC' : 'Tu PC';","sp.textContent = window.LEONIDA_I18N.t('Tu PC','Your PC');");
 edit('async function updGetJson(path) {',"async function updGetJson(path) {\n  if(!GH_UPD_BASE) return null;");
 edit('</head>','<style>'+read('desktop.css')+'</style></head>');
 const es=html.match(/<button class="set-lang-btn" id="set-lang-es".*?<\/button>/)[0];
 edit(es,'');
 // Keep the layer menu CSS between the two legacy splash styles.
 const cut=(a,b,replacement)=>{
   const i=html.indexOf(a),j=html.indexOf(b,i+a.length);
   if(i<0||j<0)throw Error('Splash template: '+a);
   html=html.slice(0,i)+replacement+'\n'+html.slice(j);
 };
 // Both maps use the same quest links, including the first and last portal steps.
 cut("  let portalNav =","  const icoFile = poi.ic || cat.icon;","  const portalNav = poi.requires||poi.unlocks ? '<div id=\"vm-steps\"></div>' : '';");
 cut("  const bPrev = document.getElementById('ic-prev-step');","\n}\n\n// Draw crisp minimal vector glyph","  questLinks(poi);");
 edit('#set-tab-host .sm-check:nth-of-type(1) span','.sm-check:has(#sm-live-wifi) span');
 edit('#set-tab-host .sm-check:nth-of-type(2) span','.sm-check:has(#sm-perf-mode) span');
 // Keep the manual LAN client. Discovery and Wi-Fi GPS require the Android bridge.
 cut('  // If user taps the GPS pill','  const setLog =',`  const liveButton=document.getElementById('live-pill');
  if(liveButton){
    const focusPlayer=liveButton.onclick;
    liveButton.onclick=e=>{
      if(!player.hasPos&&!player.live){vmOpen('setup');return}
      focusPlayer?.call(liveButton,e);
    };
  }`);
 cut('    if (!smLog) return;', '  const saveServerUrl =',`    const line=document.getElementById('vm-sync-result')||smLog;
    if(line){line.textContent=msg;line.classList.toggle('err',isErr)}
  };`);
 cut('  smPing && (smPing.onclick =', '  smCheck && (smCheck.onclick =',`  if(smPing)smPing.onclick=async()=>{
    const url=saveServerUrl();
    if(!url)return;
    smPing.disabled=true;
    setLog(tripText('Checking connection…','Проверка подключения…','正在测试连接…','Probando conexión…'));
    try{
      const result=await lanGetJson('/api/ping');
      if(!result?.ok)throw Error();
      setLog(tripText('Connected','Подключено','已连接','Conectado')+' · '+url);
    }catch{
      setLog(tripText('Check the address and Wi-Fi connection.','Проверь адрес и подключение к Wi-Fi.','请检查地址和无线网络。','Comprueba la dirección y la red Wi-Fi.'),true);
    }finally{smPing.disabled=false}
  };`);
 edit("setLog('✓ Progreso sincronizado: ' + foundSet.size + ' encontrados · ' + Object.keys(userNotes).length + ' notas.');","setLog(tripText('Progress synced','Прогресс синхронизирован','进度已同步','Progreso sincronizado'));");
 edit('    const base = saveServerUrl();\n    setLog(T(\'Sincronizando', '    const base = saveServerUrl();if(!base)return;\n    setLog(T(\'Sincronizando');
 cut('/* ---------- Logo animado al iniciar','/* ---------- Capas del mapa',read('intro.css'));
 cut('#lm-splash {\n    --w:', '/*/LM-ESTILOS*/','');
 cut('<div id="lm-splash"', '<script>',read('intro.html'));
 edit('Cargando mapa 3D de Leonida...</span>', 'ViceMeridian…</span>');
 edit('const totalBase = manifest.base.length;', 'const totalBase = manifest.base.length; window.vmSectorProgress?.(loadedBase,totalBase);');
 edit('let off = false, en = false;', "let off = false, lang = 'en';");
 edit("en = localStorage.getItem('leonida_lang') === 'en';","lang = localStorage.getItem('leonida_lang') || 'en';");
 edit("sp.classList.toggle('lang-en', en);","");
 edit("if (skip) skip.textContent = en ? 'Skip ›' : 'Saltar ›';",read('splash.inc'));
 const en=html.match(/<button class="set-lang-btn" id="set-lang-en".*?<\/button>/)[0];
 edit(en,en+en.replace('set-lang-en','set-lang-ru').replace('>EN<','>RU<').replace('English','Русский')+
 en.replace('set-lang-en','set-lang-zh').replace('>EN<','>ZH<').replace('English','简体中文')+es);
 const start=html.indexOf('const _autoLang ='),end=html.indexOf('  onChange(fn)',start);
 if(start<0||end<start)throw Error('Language bootstrap');
 html=html.slice(0,start)+'const names='+JSON.stringify(rows('categories.txt'))+',words='+JSON.stringify(rows('labels.txt'))+';\n'+read('languages.inc')+'\n'+html.slice(end);
 edit("this.lang = l === 'en' ? 'en' : 'es';","this.lang = supported(l);");
 edit("if (setEs) setEs.classList.toggle('active', !isEn);","for(const b of document.querySelectorAll('.set-lang-btn'))b.classList.toggle('active',b.id==='set-lang-'+window.LEONIDA_I18N.lang);");
 edit("if (setEn) setEn.classList.toggle('active', isEn);","");
 edit('isEn ? el.dataset.lmEn : el.dataset.lmEs','T(el.dataset.lmEs,el.dataset.lmEn)');
 edit('isEn ? enVal : I18N_STATIC_ES.get(key)','T(I18N_STATIC_ES.get(key),enVal)');
 edit('isEn ? enTip : I18N_TIPS_ES.get(id)','T(I18N_TIPS_ES.get(id),enTip)');
 edit('isEn ? enVal : _andEsCache.get(k)','window.LEONIDA_I18N.t(_andEsCache.get(k),enVal)');
 edit('A[k][en ? 1 : 0]', 'I.t(A[k][0],A[k][1])');
 // The desktop drawer owns its category rows and their inline subfilters.
 cut('  #fd-sub-tray {','  .fd-nearest-btn {','');
 edit('  <div id="fd-sub-tray"></div>','');
 edit("  ['#btn-nearest-unfound span:first-child', 'text', 'Nearest unfound'],",'');
 cut('const fdSubTray =','function buildFilterDrawer() {',read('groups.js'));
 cut('      const isOn = enabledCats.has(c.id);','      gDiv.appendChild(row);','');
 edit('      gDiv.appendChild(row);','      appendCategory(gDiv,c);');
 edit("      row.classList.toggle('on', on);","      const collectionCount=syncCategory(row,cat,on,activeSf);");
 edit("if (cntEl) {","if (cntEl && collectionCount) cntEl.textContent=collectionCount; else if (cntEl) {");
 edit('  renderActiveSubfilterTray();','');
 edit("  btnFilters.classList.toggle('active', !closed);","  fdDrawer.inert=closed;btnFilters.setAttribute('aria-expanded',!closed);btnFilters.classList.toggle('active',!closed);");
 edit('fdList.appendChild(gDiv);','groupButtons(gDiv,g);fdList.appendChild(gDiv);');
 edit("photoLightbox.classList.add('open');","showPhoto();");
 edit("if (photoLightbox) photoLightbox.onclick = () => photoLightbox.classList.remove('open');",read('viewer.js'));
 if(process.env.VM_PACK_TEST==='1')edit(' catalogSettings();',' catalogSettings();\n'+read('test-pack-reload.inc'));
 if(process.env.LEONIDA_UI_TEST==='1')edit(' readyToSave=true;',read('test-interface.inc')+'\n readyToSave=true;');
 if(/id="btn-portal-tour"/i.test(html))throw Error('Legacy UI');
 edit('const matches = [];\n  for (const l of labelObjs)',"const matches = [];\n  const categoryHits=new Set(poiData.categories.filter(c=>window.LEONIDA_I18N.catName(c).toLowerCase().includes(q)).map(c=>c.id));\n  for (const l of labelObjs)");
 edit('p.alt?.n.toLowerCase()', 'categoryHits.has(p.c)||categoryHits.has(p.extraCat)||p.alt?.n.toLowerCase()');
 // The camera often stays put for thousands of frames. Only scan again
 // if its streaming radius or center changed, or if a request failed.
 edit('function streamChunks() {', 'let streamedView=null;\nfunction streamChunks() {');
 edit('  // 1) Prioritize base chunks', `  if(loadedBase===manifest.base.length&&loadedBld===manifest.bld.length)return;
  if(streamedView&&streamedView.x===tx&&streamedView.z===tz&&streamedView.dist===dist)return;
  streamedView=null;
  // 1) Prioritize base chunks`);
 edit('      loadChunk(pendingBld.shift()[1], \'bld\');\n    } else {\n      break;', `      loadChunk(pendingBld.shift()[1], 'bld');
    } else {
      streamedView={x:tx,z:tz,dist};
      break;`);
 edit('    entry.status = 0;', '    entry.status = 0;streamedView=null;');
 edit('    updateLoaderUI();', "    if (bucket === 'base') updateLoaderUI();");
 // Keep streaming while the opaque splash covers the map. Draw once after
 // the title settles so the fade has a ready frame. Skip resumes immediately.
 edit('renderer.setAnimationLoop(now => {',`const startupCover=document.getElementById('lm-splash');
let preparedFrame=false;
renderer.setAnimationLoop(now => {`);
 edit('  streamChunks();',`  streamChunks();
  if(startupCover?.isConnected && (!startupCover.classList.contains('out') || startupCover.dataset.fading)){
    if(preparedFrame || !manifest || loadedBase<manifest.base.length ||
       now < window.vmRevealAt) return;
    preparedFrame=true;
  }`);
 edit('if (left <= 0) hide(); else setTimeout(hide, left);',`if (left <= 0) finishIntro(); else setTimeout(finishIntro, left);
    function finishIntro(){
      if(gone)return;
      sp.dataset.fading='yes';
      const resume=()=>{delete sp.dataset.fading;};
      for(const type of ['pointerdown','wheel','keydown']){
        window.addEventListener(type,resume,{capture:true,once:true,passive:true});
      }
      setTimeout(()=>{
        for(const type of ['pointerdown','wheel','keydown'])window.removeEventListener(type,resume,true);
      },650);
      hide();
    }`);
 edit('const MIN_MS = 3700;', "const MIN_MS = matchMedia('(prefers-reduced-motion: reduce)').matches?0:900; window.vmRevealAt=performance.now()+MIN_MS-180;");
 edit('if (gone || !loaded) return;', 'if (gone || !loaded || sp.dataset.ready) return; sp.dataset.ready="1";');
 edit('setTimeout(() => sp.remove(), 650);','setTimeout(() => sp.remove(), 260);');
 return html;
};
