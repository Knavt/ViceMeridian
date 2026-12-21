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
 edit('function buildFilterDrawer() {',read('groups.js')+'\nfunction buildFilterDrawer() {');
 edit('fdList.appendChild(gDiv);','groupButtons(gDiv,g);fdList.appendChild(gDiv);');
 edit("photoLightbox.classList.add('open');","showPhoto();");
 edit("if (photoLightbox) photoLightbox.onclick = () => photoLightbox.classList.remove('open');",read('viewer.js'));
 if(process.env.VM_PACK_TEST==='1')edit(' catalogSettings();',' catalogSettings();\n'+read('test-pack-reload.inc'));
 if(process.env.LEONIDA_UI_TEST==='1')edit(' readyToSave=true;',read('test-interface.inc')+'\n readyToSave=true;');
 if(/id="btn-portal-tour"/i.test(html))throw Error('Legacy UI');
 edit('const matches = [];\n  for (const l of labelObjs)',"const matches = [];\n  const categoryHits=new Set(poiData.categories.filter(c=>window.LEONIDA_I18N.catName(c).toLowerCase().includes(q)).map(c=>c.id));\n  for (const l of labelObjs)");
 edit('p.alt?.n.toLowerCase()', 'categoryHits.has(p.c)||categoryHits.has(p.extraCat)||p.alt?.n.toLowerCase()');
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
 edit('const MIN_MS = 3700;', 'const MIN_MS = 3700; window.vmRevealAt=performance.now()+MIN_MS-400;');
 return html;
};
