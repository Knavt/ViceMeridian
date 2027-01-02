// Self-contained UI smoke for the prepared app. No game, network or real profile.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(path.join(__dirname,'../../.build/tools/node_modules/playwright-core'));
const data=process.env.VM_MAP_DATA||'E:/ViceMeridian/data',ui=path.join(__dirname,'ui');
function unpack(b){
 if(b.subarray(0,4).toString()!=='VMG1')return b;
 const v=b.readUInt32LE(4),n=b.readUInt32LE(8),block=require('node:zlib').brotliDecompressSync(b.subarray(16));
 let out=Buffer.alloc(16+block.length);b.copy(out,0,0,16);out.write('GM3D');let offset=0;
 for(const [count,width,delta] of [[v,3,true],[v,1],[v,1],[v,1],[n,1,true]]){
   for(let lane=0;lane<width;lane++){
     let prev=0;
     for(let i=0;i<count;i++){
       const j=offset+lane*count*4+i,word=block[j]|block[j+count]<<8|block[j+count*2]<<16|block[j+count*3]<<24;
       prev=((delta?prev:0)+word)>>>0;out.writeUInt32LE(prev,16+offset+(i*width+lane)*4);
     }
   }
   offset+=count*width*4;
 }
 return out;
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.VM_BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader','--disable-background-networking']});
 try{
 const page=await browser.newPage({locale:'ru-RU',viewport:{width:1280,height:760}}),errors=[];
 page.setDefaultTimeout(36000);
 page.on('pageerror',e=>{if(errors.length<5)console.log(e.stack.slice(0,450));errors.push(e.message)});
 page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text())&&errors.length<3)console.log(m.text().slice(0,240))});
 await page.route('**/*',route=>{
   const u=new URL(route.request().url()),folder=u.host==='mapdata.localhost'?data:u.host==='vm.localhost'?ui:null;
   const file=decodeURIComponent(u.pathname).slice(1);
   if(!folder||!file||file.includes('..')||/[\\:]/.test(file))return route.abort();
   const f=path.join(folder,file),headers={'Access-Control-Allow-Origin':'*'};
   if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,headers});
   if(file==='manifest.json'&&!process.env.VM_WHOLE){const manifest=JSON.parse(fs.readFileSync(f));manifest.bld=[];manifest.base=manifest.base.filter(p=>p.gx>=-2&&p.gx<=0&&p.gz>=0&&p.gz<=2);return route.fulfill({json:manifest,headers})}
   if(file.endsWith('.bin'))return route.fulfill({body:unpack(fs.readFileSync(f)),headers});
   return route.fulfill({path:f,headers});
 });
 await page.addInitScript(()=>{
   // A debounced save from the old document can race reload(). Only the
   // incoming document should install the next independent profile.
   const fixture=sessionStorage.getItem('nextProfile');
   if(fixture){
     sessionStorage.setItem('testProfile',fixture);
     sessionStorage.removeItem('nextProfile');
   }
   window.calls=[];window.receivers={};
   window.__TAURI__={core:{invoke:async(cmd,param)=>{
     if(cmd==='load_progress')return window.loadedProfile=sessionStorage.getItem('testProfile')||JSON.stringify({lang:'ru',onboarded:true,goals:{1:100},betaGameV1:{enabled:true,blips:true,controls:true}});
     if(cmd==='save_progress'){sessionStorage.setItem('testProfile',param.json);return}
     if(cmd==='get_live_state')return {hasPos:false,updatedAt:0};
     if(cmd==='is_marker_preview'||cmd==='wifi_requested')return false;
     if(cmd==='check_database')return {digest:window.testDatabase};
     if(cmd==='list_poi_photos')return [];
     if(cmd==='save_sources'||cmd==='save_folders')return [];
     if(cmd==='cloud_request'){
       if(param.mode==='state')return window.mockSession||{};
       window.calls.push([cmd,param.mode]);
       if(window.waitForAuth)await new Promise(resolve=>window.finishAuth=resolve);
       else throw Error('credentials');
       return {};
     }
     if(cmd==='checkpoints'){window.calls.push([cmd]);return ['1714758000000-progress.json']}
     if(cmd==='get_host_status')return {running:false,addresses:[],port:8787};
     if(cmd==='pick_game_exe')window.mockGame={runner:'custom.exe',viseDir:'D:\\Custom',modUpToDate:false};
     if(cmd==='install_mod'){
       window.calls.push([cmd,param]);
       window.mockGame={runner:'tequila.exe',viseDir:'D:\\Tequila'};
       throw 'launcher_changed';
     }
     if(cmd==='get_mod_status'||cmd==='pick_game_exe')return {viseLoader:true,gpsCurrent:true,statsCurrent:true,safesCurrent:true,watchEnabled:true,modUpToDate:true,live:true,runner:'tequila.exe',viseDir:'D:\\Tequila',...window.mockGame};
     if(cmd==='preview_status'&&param.details?.includes('Error'))console.error(param.details);
     if(['pause_binding','pause_layout','set_waypoint','beta_feed','checkpoint'].includes(cmd))window.calls.push([cmd,param]);
     if(cmd==='set_waypoint')return {ok:true,live:false};
     return {};
   }},event:{listen:async(k,fn)=>{window.receivers[k]=fn;return ()=>{if(window.receivers[k]===fn)delete window.receivers[k]}}}};
 });
 const builtin=fs.readFileSync(path.join(ui,'index.html'),'utf8').match(/const vmBuiltin=([^;]+);/);
 await page.addInitScript(digest=>{window.testDatabase=digest},JSON.parse(builtin[1]).digest);
 await page.addInitScript(()=>{
   window.captionCalls=[];
   let maximized=false;
   const frame={
     isMaximized:async()=>maximized,
     minimize:async()=>window.captionCalls.push('minimize'),
     toggleMaximize:async()=>{maximized=!maximized;window.captionCalls.push('toggleMaximize')},
     close:async()=>window.captionCalls.push(sessionStorage.getItem('testProfile')?'saved-close':'close')
   };
   window.__TAURI__.window={getCurrentWindow:()=>frame};
 });
 if(process.env.VM_FRAME_SHOTS){
   await page.setViewportSize({width:1380,height:840});
   await page.addInitScript(()=>sessionStorage.setItem('testProfile',JSON.stringify({
     lang:'ru',onboarded:true,todMode:'day',cats:['armas_unicas','saltos_base','guaridas','veh_raros']
   })));
 }
 await page.goto('http://vm.localhost/index.html');
 await page.waitForFunction(()=>window.receivers['vm-pause-map']!==undefined||document.body.innerText.startsWith('ReferenceError')||document.body.innerText.startsWith('TypeError'));
 const category=page.locator('.fd-cat[data-cat=og6_card]');
 await category.waitFor({state:'attached'});
 await testWindowFrame(page);
 if(process.env.VM_FRAME_SHOTS){
   await page.evaluate(()=>document.getElementById('lm-splash')?.dispatchEvent(new PointerEvent('pointerdown')));
   await page.waitForTimeout(4400);
   await page.screenshot({path:path.join(process.env.VM_FRAME_SHOTS,'map.png')});
   await page.locator('#btn-settings').click();
   await page.waitForTimeout(400);
   await page.screenshot({path:path.join(process.env.VM_FRAME_SHOTS,'settings.png')});
   await page.keyboard.press('Escape');
   await page.setViewportSize({width:375,height:680});
   await page.waitForTimeout(400);
   await page.screenshot({path:path.join(process.env.VM_FRAME_SHOTS,'narrow.png')});
   assert.deepEqual(errors,[]);
   return;
 }
 assert.equal(await page.locator('.fd-cat[data-cat=og6_other]').count(),0);
 assert.equal(await page.locator('.fd-catalog b').textContent(),'12159');
 assert.match(await page.locator('.fd-catalog p').textContent(),/946.*593.*480/);
 assert.match(await page.locator('.fd-progress').innerText(),/11\s?100/);
 assert.equal(await page.locator('.fd-cat[data-cat=jump_reference]').count(),0);
 assert.equal(await page.locator('#filter-drawer .search-wrap + #fd-list').count(),1);
 const hint=page.locator('#info-card .vm-mission-hint');
 await page.locator('#search').fill('Жертва серийного убийцы 1');
 await page.locator('#search-results .sr-item').filter({hasText:'Уэйнинг'}).first().click();
 assert.match(await hint.textContent(),/блокнот в гараже/);
 await page.locator('[data-step="og6_easter-egg-127"]').click();
 await page.locator('#ic-toggle-found').click();
 await page.locator('#search').fill('Жертва серийного убийцы 2');
 await page.locator('#search-results .sr-item').filter({hasText:'Уэйнинг'}).first().click();
 assert.match(await hint.textContent(),/Гараж уже отмечен/);
 await page.locator('[data-step="og6_easter-egg-127"]').click();
 await page.locator('#ic-toggle-found').click();
 await page.locator('#search').fill('');
 await page.keyboard.press('Escape');
 const expand=category.locator('.fd-expand'),box=category.locator('.fd-cat-toggle');
 await box.evaluate(b=>{if(b.getAttribute('aria-pressed')==='true')b.click();b.click()});
 assert.equal(await expand.getAttribute('aria-expanded'),'false');
 await box.evaluate(b=>b.click());
 await expand.evaluate(b=>b.click());
 assert.equal(await box.getAttribute('aria-pressed'),'false');
 assert.equal(await expand.getAttribute('aria-expanded'),'true');
 const alignment=await page.locator('#filter-drawer').evaluate(panel=>{
   const visible=selector=>[...panel.querySelectorAll(selector)].filter(el=>el.offsetWidth);
   const counts=visible('.fd-cnt,.sf-n');
   const right=counts.map(el=>el.getBoundingClientRect().right);
   return {leaf:visible('.fd-cat-toggle:only-child').length,branches:visible('.fd-expand').length,
     options:visible('.sf-n').length,spread:Math.max(...right)-Math.min(...right)};
 });
 assert(alignment.leaf&&alignment.branches&&alignment.options);
 assert(alignment.spread<1,'Filter counter column shifted by '+alignment.spread+'px');
 await expand.evaluate(b=>b.click());
 await box.evaluate(b=>b.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true})));
 assert.match(await page.locator('.vm-bulk').innerText(),/480/);
 await page.locator('.vm-bulk button').first().click();
 await page.waitForFunction(()=>!document.querySelector('.vm-bulk'));
 assert.equal(await page.evaluate(()=>window.calls.filter(([k])=>k==='checkpoint').length),0);
 const press=selector=>page.locator(selector).evaluate(b=>b.click());
 const toggle=id=>press('.fd-cat[data-cat="'+id+'"] .fd-expand');
 const choice=(id,sf)=>press('#fd-sub-'+id+' [data-sf="'+sf+'"]');
 const picked=id=>page.locator('#fd-sub-'+id+' [data-sf][aria-pressed=true]').evaluateAll(rows=>rows.map(b=>b.dataset.sf));
 const total=id=>page.locator('.fd-cat[data-cat="'+id+'"] .fd-cnt').textContent();
 await press('#vm-jump-references');
 assert.equal(await total('jump_reference'),'153');
 for(const [id,term] of [['og6_hidden-package-139','Грибы'],['og6_meteorite-156','Фрагмент метеорита']]){
   await page.locator('#search').fill('зона поиска у бревна');
   const hit=page.locator('#search-results .sr-item').filter({hasText:term});
   assert.equal(await hit.count(),1,id);
   await hit.click();
   assert.match(await page.locator('#info-card').innerText(),/у бревна.+US-628/);
   assert.doesNotMatch(await page.locator('#info-card').innerText(),/грузовик/i);
   assert.equal(await page.locator('#ic-set-wp').isDisabled(),true);
   await page.keyboard.press('Escape');
 }
 await press('#vm-jump-references');
 assert.equal(await page.locator('.fd-cat[data-cat=jump_reference]').count(),0);
 await page.locator('#search').fill('зона поиска у бревна');
 assert.equal(await page.locator('#search-results .sr-item:visible').count(),0);
 await page.locator('#search').fill('');
 await press('.fd-category-actions button:nth-child(2)');
 await page.locator('#search').fill('Последняя миля');
 const missionList=page.locator('#fd-sub-misiones');
 assert.equal(await missionList.locator('[data-sf]:visible').count(),1);
 await choice('misiones','side_pete');
 await press('.fd-search-clear');
 assert.deepEqual(await picked('misiones'),['side_pete']);
 assert.equal(await missionList.locator('[data-sf=side_pete].fd-highlight:visible').count(),1);
 await page.locator('#search').fill('Глава 1');
 await page.locator('#search').fill('');
 assert.equal(await missionList.locator('[data-sf=main_1].fd-highlight:visible').count(),1);
 await press('#fd-sub-misiones [data-branch=main]');
 assert.equal((await picked('misiones')).length,6);
 await press('#fd-sub-misiones [data-branch=side]');
 assert.equal((await picked('misiones')).length,30);
 await press('#fd-sub-misiones [data-branch=main]');
 assert.equal((await picked('misiones')).length,25);
 await press('.fd-category-actions button:nth-child(2)');
 await toggle('guaridas');
 await choice('guaridas','gang_king');await choice('guaridas','gang_kolt');
 assert.deepEqual(await picked('guaridas'),['gang_king','gang_kolt']);
 assert.equal(await total('guaridas'),'8/43');
 await toggle('atms');
 await choice('atms','atm_towable');
 assert.equal(await total('atms'),'133/473');
 await choice('atms','atm_standard');
 assert.deepEqual(await picked('atms'),['atm_standard','atm_towable']);
 assert.equal(await total('atms'),'473/473');
 await choice('atms','atm_standard');
 assert.equal(await page.locator('#filters-badge').textContent(),'141');
 await page.waitForFunction(()=>{
   const choices=new Map(JSON.parse(sessionStorage.getItem('testProfile')||'{}').betaV1?.subFilters);
   return choices.get('atms')==='atm_towable'&&choices.get('guaridas')?.length===2;
 });
 await page.reload();await page.waitForFunction(()=>window.receivers['vm-pause-map']!==undefined);
 await toggle('guaridas');await toggle('atms');
 assert.deepEqual(await picked('guaridas'),['gang_king','gang_kolt']);
 assert.deepEqual(await picked('atms'),['atm_towable']);
 await choice('guaridas','gang_king');assert.deepEqual(await picked('guaridas'),['gang_kolt']);
 await choice('guaridas','gang_kolt');assert.deepEqual(await picked('guaridas'),[]);
 await choice('guaridas','all');assert.deepEqual(await picked('guaridas'),['all']);
 // Group actions reset only that group's subcategories, including card reports.
 await choice('guaridas','gang_king');await choice('guaridas','gang_kolt');
 await toggle('og6_card');await choice('og6_card','clubfutbol');
 const groupAction=(id,mode)=>page.locator('.fd-cat[data-cat="'+id+'"]').evaluate((el,m)=>
   el.closest('.fd-group').querySelector('[data-mode="'+m+'"]').click(),mode);
 await groupAction('guaridas','none');await groupAction('guaridas','all');
 assert.deepEqual(await picked('guaridas'),['all']);
 assert.equal(await total('guaridas'),'0/43');
 assert.deepEqual(await picked('atms'),['all']);
 assert.deepEqual(await picked('og6_card'),['clubfutbol']);
 await page.waitForFunction(()=>{
   const choices=new Map(JSON.parse(sessionStorage.getItem('testProfile')||'{}').betaV1?.subFilters);
   return !choices.has('guaridas')&&!choices.has('atms')&&choices.get('og6_card')==='clubfutbol';
 });
 await groupAction('og6_card','all');
 assert.deepEqual(await picked('og6_card'),['allLocations']);
 await press('.fd-category-actions button:nth-child(2)');
 await toggle('cajas_fuertes');
 await choice('cajas_fuertes','claves');
 assert.equal(await page.locator('#filters-badge').textContent(),'102');
 // This reviewed door belongs to a cottage. Locating it must not enable
 // every building. Exercise both the category and the global actions.
 await page.locator('#search').fill('7304');
 await page.locator('#search-results .sr-item').filter({hasText:'Неувядающие листья'}).first().click();
 assert.equal(await page.locator('#filters-badge').textContent(),'102');
 assert.equal(await page.locator('.fd-cat[data-cat=lugares] .fd-cat-toggle').getAttribute('aria-pressed'),'false');
 await page.locator('#search').fill('');
 await page.evaluate(()=>window.receivers['leonida-live']({payload:{hasPos:true,updatedAt:Date.now(),x:-1880.7,y:7020.8,z:63.5}}));
 // The global search skips reference locations, so the nearest tracked
 // candidate here is a bunker door, another cross-layer code.
 for(const [selector,title] of [['#fd-sub-cajas_fuertes .fd-sf-near',/Неувядающие листья/],['#btn-nearest-unfound',/Бункер с клонированными телами/]]){
   await press(selector);
   assert.match(await page.locator('#info-card').innerText(),title);
   assert.equal(await page.locator('#filters-badge').textContent(),'102');
   assert.equal(await page.locator('.fd-cat[data-cat=lugares] .fd-cat-toggle').getAttribute('aria-pressed'),'false');
 }
 await page.evaluate(()=>window.receivers['leonida-live']({payload:{hasPos:false,updatedAt:0}}));
 await choice('cajas_fuertes','grandes');
 // 47 of the 76 large safes are already included among the 102 coded locations.
 assert.equal(await page.locator('#filters-badge').textContent(),'131');
 assert.equal(await total('cajas_fuertes'),'131/378');
 await press('.fd-category-actions button:nth-child(2)');
 await toggle('og6_card');
 await choice('og6_card','clubfutbol');await choice('og6_card','manatees');
 assert.equal(await total('og6_card'),'0/54');
 await choice('og6_card','manatees');await choice('og6_card','unassigned');
 assert.equal(await page.locator('#filters-badge').textContent(),'141');
 assert.equal(await total('og6_card'),'141');
 await choice('og6_card','allLocations');assert.deepEqual(await picked('og6_card'),['allLocations']);
 assert.equal(await page.locator('#filters-badge').textContent(),'593');
 await page.locator('#search').fill('Последний чаптер');
 assert.equal(await page.locator('#search-results .sr-tag').filter({hasText:'Базы банд'}).count(),4);
 await page.locator('#search').fill('');
 const filters=page.locator('dialog.vmx[open]');
 await press('#vmx-filter');
 await filters.getByRole('button',{name:'Избранное',exact:true}).click();
 await filters.getByRole('button',{name:'Применить',exact:true}).click();
 for(const query of ['Drip Drops','Базы банд']){
   await page.locator('#search').fill(query);
   assert.equal(await page.locator('#search-results .sr-item:visible').count(),0);
 }
 await press('#vmx-filter');
 await filters.getByRole('button',{name:'Сбросить доп. фильтры',exact:true}).click();
 await page.locator('#search').fill('Drip Drops');
 assert.ok(await page.locator('#search-results .sr-item:visible').count());
 await page.locator('#search').fill('');
 await press('.fd-category-actions button:last-child');
 await page.evaluate(()=>window.receivers['vm-pause-map']({payload:'toggle'}));
 await page.locator('#vm-pause input[type=search]').waitFor();
 const search=page.locator('.vmp-find input'),rows=page.locator('.vmp-row');
 await page.setViewportSize({width:370,height:720});
 await search.fill('scoop');await page.waitForFunction(()=>document.querySelector('.vmp-row')?.innerText.toLowerCase().includes('scoop'));
 await rows.first().click();
 for(const [width,height,shortcut] of [[370,720,false],[445,1420,true],[320,568,true]]){
   await page.setViewportSize({width,height});
   const before=await page.evaluate(()=>{
     document.querySelector('#wp-toast').classList.remove('show');
     return window.calls.filter(([cmd])=>cmd==='set_waypoint').length;
   });
   if(shortcut)await page.keyboard.press('F7');
   else await page.locator('.vmp-go').click();
   await page.waitForFunction(n=>window.calls.filter(([cmd,p])=>cmd==='set_waypoint'&&Number.isFinite(p.x)).length>n&&
     document.querySelector('body.vmp-side #wp-toast.show')?.textContent.trim(),before);
   const size=await page.locator('#wp-toast').evaluate(async toast=>{
     if(toast.textContent.includes('до запуска GTA'))throw Error('Paused GPS is not proof of a closed game');
     await Promise.allSettled(toast.getAnimations().map(a=>a.finished));
     const r=toast.getBoundingClientRect(),actions=document.querySelector('.vmp-buttons').getBoundingClientRect();
     return {x:r.x,y:r.y,w:r.width,h:r.height,gap:actions.top-r.bottom,overflow:toast.scrollWidth-toast.clientWidth};
   });
   assert(size.h>0&&size.h<=90&&size.w>0&&size.w<=width-24&&size.overflow<=1,JSON.stringify(size));
   assert(Math.abs(size.x+size.w/2-width/2)<1&&size.y>=0&&size.gap>=6&&size.gap<=40,JSON.stringify(size));
 }
 await page.setViewportSize({width:370,height:720});
 await page.locator('.vmp-buttons button').last().click();
 await page.waitForFunction(()=>document.querySelector('.vmp-buttons')?.childElementCount===0);
 await page.locator('.vmp-bar input').uncheck();
 await rows.first().click();
 assert.match(await page.locator('.vmp-buttons').innerText(),/Отменить/);
 await rows.first().click({button:'right'});
 assert.match(await page.locator('.vmp-buttons').innerText(),/Найдено/);
 await page.locator('.vmp-tabs button').nth(1).click();
 assert.equal(await page.locator('.vmp-cat').count(),67);
 await page.locator('.vmp-label').filter({hasText:'Базы банд'}).locator('..').locator('.vmp-expand').click();
 await page.locator('.vmp-sub [data-sf=gang_king]').click();
 await page.locator('.vmp-sub [data-sf=gang_m7]').click();
 assert.equal(await page.locator('.vmp-sub [data-sf][aria-pressed=true]').count(),2);
 await page.locator('.vmp-sub [data-sf=all]').click();
 await page.locator('.vmp-expand[aria-expanded=true]').click();
 await page.locator('.vmp-label').first().click();
 assert.equal(await page.locator('.vmp-sub').count(),0);
 await page.locator('.vmp-expand').first().click();assert(await page.locator('.vmp-sub button').count()>=2);
 await page.locator('.vmp-expand').first().click();
 const cards=page.locator('.vmp-label').filter({hasText:'Карточки'}).first();
 await cards.click({button:'right'});
 assert.match(await page.locator('.vm-bulk').innerText(),/480/);
 await page.locator('.vm-bulk button.accent').click();
 await page.waitForFunction(()=>!document.querySelector('.vm-bulk'));
 assert.equal(await page.evaluate(()=>window.calls.filter(([k])=>k==='checkpoint').length),1);
 await cards.click({button:'right'});
 assert.equal(await page.locator('.vm-bulk').count(),0);
 await page.locator('.vmp footer button').last().click();
 await page.locator('.vmp-tabs button').first().click();
 await page.locator('.vmp-mode').click();
 await page.setViewportSize({width:1280,height:760});
 await page.waitForTimeout(1000);
 assert.equal(await page.locator('#labels-layer .map-label').evaluateAll(labels=>
   labels.filter(el=>!el.style.transform&&getComputedStyle(el).display!=='none').length),0);
 const pathOut=process.env.VM_UI_SHOTS||path.resolve(__dirname,'../../.build');
 await page.screenshot({path:path.join(pathOut,'beta3-overview.png')});
 await search.fill('метеорит');await page.waitForFunction(()=>document.querySelector('.vmp-row')?.innerText.toLowerCase().includes('метеорит'));
 await rows.first().click();await page.waitForTimeout(950);
 await page.screenshot({path:path.join(pathOut,'beta3-detail.png')});
 const chosen=await page.locator('.vmp-row[aria-pressed=true]').getAttribute('data-point');
 const aim=await page.evaluate(()=>{
   const r=document.querySelector('#vm-pause').getBoundingClientRect();
   return {x:Math.round(innerWidth/2+(r.width+12)/2),y:Math.round(innerHeight/2)};
 });
 await page.mouse.click(aim.x,aim.y,{button:'right'});
 await page.waitForFunction(()=>document.querySelector('.vmp-buttons').innerText.includes('Отменить'));
 await page.mouse.click(aim.x,aim.y,{button:'right'});
 await page.waitForFunction(()=>document.querySelector('.vmp-buttons').innerText.includes('Найдено'));
 assert.equal(await page.locator('.vmp-row[aria-pressed=true]').getAttribute('data-point'),chosen);
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>!document.querySelector('#vm-pause'));
 const modes=await page.evaluate(()=>window.calls.filter(([k])=>k==='pause_layout').map(([,v])=>v.mode));
 assert.deepEqual(modes.slice(-3),['panel','map','close']);
 const nav=page.locator('.vmx[open] nav');
 const prefs=()=>page.locator('#btn-settings').evaluate(b=>b.click());
 await prefs();
 assert.equal(await nav.locator('button').count(),6);
 assert.equal(await page.locator('#set-tab-btn-upd,.vm-pack-summary').count(),0);
 assert(await page.locator('#vm-database-check').isVisible()&&await page.locator('#vm-app-check').isVisible());
 assert(!/Открыть JSON|Вернуться к v|Игра и OBS|Пакет меток/.test(await page.locator('.vmx').innerText()));
 await page.screenshot({path:path.join(pathOut,'beta3-settings.png')});
 await checkMenus(page);
 await nav.locator('[data-page=profiles]').click();
 assert.equal(await page.locator('.vmx main .vm-fold[open]').count(),0);
 assert.equal(await page.evaluate(()=>window.calls.filter(([k])=>k==='checkpoints').length),0);
 await page.screenshot({path:path.join(pathOut,'beta3-profiles.png')});
 await page.locator('.vmx .vm-fold summary').click();
 await page.locator('.vmx .vm-copies .row').waitFor();
 await nav.locator('[data-page=host]').click();
 await page.locator('#vm-lan-toggle').waitFor();
 await nav.locator('[data-page=general]').click();
 await page.locator('#set-lang-en').click();
 assert.equal(await nav.locator('[data-page=general]').textContent(),'General');
 await page.locator('#set-lang-ru').click();
 await page.setViewportSize({width:390,height:740});
 assert(await nav.locator('button').evaluateAll(bs=>bs.every(b=>b.scrollWidth<=b.clientWidth)));
 await page.screenshot({path:path.join(pathOut,'beta3-narrow.png')});
 await page.setViewportSize({width:1280,height:760});
 await nav.locator('[data-page=setup]').click();
 await page.getByText('tequila.exe',{exact:true}).waitFor();
 await page.screenshot({path:path.join(pathOut,'beta3-game.png')});
 await page.evaluate(()=>{
   window.mockGame={runner:'fork.exe',viseDir:'D:\\Fork'};
   return window.receivers['vm-launcher-changed']({});
 });
 await page.getByText('fork.exe',{exact:true}).waitFor();
 await page.getByText('Указать .exe игры',{exact:true}).click();
 await page.getByText('custom.exe',{exact:true}).waitFor();
 page.once('dialog',dialog=>dialog.accept());
 await page.getByText('Установить или исправить',{exact:true}).click();
 await page.getByText(/Папка VISE изменилась/).waitFor();
 assert.deepEqual(await page.evaluate(()=>window.calls.filter(([cmd])=>cmd==='install_mod')),[['install_mod',{expectedDir:'D:\\Custom'}]]);
 await page.getByText('tequila.exe',{exact:true}).waitFor();
 await nav.locator('[data-page=general]').click();
 assert.equal(await page.evaluate(()=>!!window.receivers['vm-launcher-changed']),false);
 await nav.locator('[data-page=setup]').click();
 await page.getByText('Предпросмотр',{exact:true}).last().click();
 await page.locator('.vmp-row').first().click();
 assert(await page.locator('.vmp-go').isDisabled());
 await page.keyboard.press('Escape');
 await page.locator('#vm-beta-hub').click();
 await nav.locator('[data-page=goals]').click();
 assert.equal(await page.locator('.vmx main input[max="102"]').count(),1);
 const tasks=page.locator('.vmx main input[max="102"]');
 assert.equal(await tasks.inputValue(),'100');
 assert.equal(await tasks.locator('..').locator('button.accent').count(),0);
 await page.screenshot({path:path.join(pathOut,'beta3-goals.png')});
 const gameEvent=(value,baseline=false)=>page.evaluate(([value,baseline])=>window.receivers['leonida-collections']({
   payload:{playing:true,baseline,found:{},events:[],goals:{1:value},valuables:[['56e1500e','28c1baf5','c8134591']]}
 }),[value,baseline]);
 await gameEvent(102,true);
 assert.equal(await tasks.inputValue(),'100');
 await nav.locator('[data-page=story]').click();
 await page.locator('.vs-tabs button').filter({hasText:'Банды'}).click();
 const story=page.locator('.vm-story');
 assert.match(await story.innerText(),/Ценности 0 \/ 96/);
 await gameEvent(101);
 assert.match(await story.innerText(),/Ценности 1 \/ 96/);
 await gameEvent(101);
 assert.match(await story.innerText(),/Ценности 1 \/ 96/);
 await nav.locator('[data-page=goals]').click();
 assert.equal(await tasks.inputValue(),'101');
 assert.equal(await tasks.locator('..').locator('button.accent').count(),0);
 await gameEvent(102);
 assert.equal(await tasks.inputValue(),'102');
 assert.equal(await tasks.locator('..').locator('button.accent').count(),1);
 await page.locator('.vmx nav button').filter({hasText:'Альбом'}).first().click();
 for(const height of [760,846,1080]){
   await page.setViewportSize({width:1360,height});
   assert(await page.locator('.vmx[open]').evaluate(el=>{
     const r=el.getBoundingClientRect();
     return r.top>=0&&r.bottom<=innerHeight;
   }));
 }
 await page.setViewportSize({width:1280,height:760});
 await page.locator('.vma-tabs button').filter({hasText:'Трофеи'}).first().click();
 await page.screenshot({path:path.join(pathOut,'beta3-trophies.png')});
 await page.locator('.vma-tabs button').filter({hasText:'Транспорт'}).first().click();
 await page.locator('.vma-name').first().click();
 await page.screenshot({path:path.join(pathOut,'beta3-vehicle.png')});
 // These two records are alternative locations of the same edition.
 for(const done of [false,true]){
   await page.evaluate(done=>sessionStorage.setItem('nextProfile',JSON.stringify({
     lang:'ru',onboarded:true,cats:['og6_card'],hideFound:true,
     betaV1:{subFilters:[['og6_card','allLocations']]},
     found:done?['og6_card-right-wing-004']:[]
   })),done);
   await page.reload();
   await page.waitForFunction(()=>!!window.receivers['leonida-live']);
   await page.evaluate(()=>window.receivers['leonida-live']({payload:{
     hasPos:true,live:true,updatedAt:Date.now(),x:-468.424,y:1236.2,z:3.7
   }}));
   const radar=page.locator('#prox-radar.show .pr-name').filter({hasText:'Правое Крыло'});
   assert.equal(await radar.count(),done?0:1);
   if(!done){
     await page.locator('#pr-view').click();
     assert(await page.locator('#ic-toggle-found').isVisible());
     await page.evaluate(()=>window.receivers['leonida-collections']({payload:{
       playing:true,baseline:false,ramValid:false,found:{},events:[],done:[],collectibles:['9da2089c']
     }}));
     assert.equal(await radar.count(),0);
     assert(await page.locator('#info-card').isHidden(),'Hide alternative pin when its edition is confirmed');
   }
 }
 // Journal completion is scoped to the active save and never grants a map tick.
 for(const value of [1,0]){
   await page.evaluate(value=>sessionStorage.setItem('nextProfile',JSON.stringify({
     lang:'ru',onboarded:true,cats:['misiones'],betaV1:{story:{flags:{m62131f35:value}}},found:[]
   })),value);
   await page.reload();
   await page.waitForFunction(()=>!!window.receivers['vm-pause-map']);
   assert.equal(await page.evaluate(()=>JSON.parse(window.loadedProfile).betaV1.story.flags.m62131f35),value);
   await page.locator('#search').fill('Пролог');
   await page.locator('#search-results .sr-item').filter({hasText:'Пролог'}).first().click();
   assert.equal((await hint.textContent()).includes('В журнале'),!!value);
   assert.equal(await page.locator('#ic-toggle-found.found-on').count(),0);
 }
 await checkLinkedCards(page,pathOut);
 await checkReviewedLinks(page);
 await checkLiveMarker(page);
 assert.deepEqual(errors,[]);
 console.log('PASS panel, search, GPS, mark, filters, overview, selection, Escape, preview.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

async function checkReviewedLinks(page){
 const pairs=[
   ['2532','code_icegem_2532','v_0xb349f375_-622_-183','og6_safe-149'],
   ['0502','code_covgari_0502','v_0x89602855_-307_2308','og6_safe-156'],
   ['5270','code_vcpd_parking_5270','og6_vehicle-request-011'],
   ['стена паркинга','ec_snapmatic_mural_sb_1_1451_1338','og6_mural-001'],
   ['Дом с космическим кораблём','ec_house_47_01_cloth_-3208_4077','og6_waink-curiosity-012']
 ];
 const notes=Object.fromEntries(pairs.flatMap(row=>row.slice(1)).map(id=>[id,id]));
 await page.evaluate(notes=>sessionStorage.setItem('nextProfile',JSON.stringify({
   lang:'ru',onboarded:true,hideFound:false,notes,found:[]
 })),notes);
 await page.reload();
 await page.waitForFunction(()=>!!window.receivers['leonida-collections']);
 const verify=async id=>assert.equal(await page.locator('#ic-note-input').inputValue(),id);
 const open=async id=>{
   const link=page.locator('#vm-steps button[data-step="'+id+'"]');
   assert.equal(await link.count(),1,id);
   await link.click();await verify(id);
 };
 for(const [query,id,...other] of pairs){
   await page.locator('#search').fill(query);
   await page.locator('#search-results .sr-item:visible').first().click();
   await verify(id);
   for(const next of other){await open(next);await open(id)}
   await page.keyboard.press('Escape');
 }
 const saved=await page.evaluate(()=>JSON.parse(sessionStorage.testProfile));
 assert.deepEqual(saved.found,[]);
 for(const id of Object.keys(notes))assert.equal(saved.notes[id],id);
 await page.locator('#search').fill('Брошенный автомобиль');
 const car=page.locator('#search-results .sr-item:visible').filter({hasText:'Брошенный автомобиль'});
 await car.first().click();
 const text=await page.locator('#info-card').innerText();
 assert.match(text,/Sweetbay Rd/);
 assert.doesNotMatch(text,/метка указывает|не подтверждено|НЛО/i);
 await page.keyboard.press('Escape');
 console.log('PASS two-way store, safe, garage, mural and scan links with independent notes and marks');
}

async function checkLiveMarker(page){
 const id='og6_card-los-santos-pounders-026';
 await page.evaluate(id=>sessionStorage.setItem('nextProfile',JSON.stringify({
   lang:'ru',onboarded:true,cats:['og6_card'],hideFound:false,notes:{[id]:'bronze'},found:[]
 })),id);
 await page.reload();
 await page.waitForFunction(()=>!!window.receivers['leonida-collections']);
 await page.locator('#search').fill('Райдер Батлер');
 await page.locator('#search-results .sr-item').filter({hasText:/бронзовая/i}).first().click();
 const note=page.locator('#ic-note-input'),toggle=page.locator('#ic-toggle-found');
 assert.equal(await note.inputValue(),'bronze');
 const original=await toggle.textContent();
 await note.fill('unfinished note');
 await page.evaluate(()=>window.receivers['leonida-collections']({payload:{
   playing:true,baseline:false,ramValid:false,found:{},events:[],done:[],collectibles:['18c5df20']
 }}));
 assert(await page.evaluate(id=>JSON.parse(sessionStorage.testProfile).found.includes(id),id));
 assert.equal(await toggle.evaluate(b=>b.classList.contains('found-on')),true,'Open card should reflect a live pickup');
 assert.notEqual(await toggle.textContent(),original);
 assert.equal(await note.evaluate(n=>n===document.activeElement),true);
 assert.equal(await note.inputValue(),'unfinished note');
 const phone=found=>page.evaluate(([id,found])=>window.receivers['leonida-phone-found']({payload:{id,found}}),[id,found]);
 await phone(false);
 assert.equal(await toggle.textContent(),original);
 await phone(true);
 assert.equal(await toggle.evaluate(b=>b.classList.contains('found-on')),true);
 assert.equal(await note.evaluate(n=>n===document.activeElement),true);
 console.log('PASS live VISE and phone changes in an open card, without replacing the note editor');
}

async function checkLinkedCards(page,pathOut){
 const store='v_0x0eb9c7e8_-2479_-5973',home='og6_random-event-075';
 const rum='Забрать ром для Ширли',scooter='Угнать скутер';
 const logbooks=[
   ['og6_magazine-124','Каменные холмы','Журнал наблюдательного поста'],
   ['og6_magazine-127','Калага','Журнал караульного'],
   ['og6_magazine-136','Свитчбек','Журнал пожарного наблюдения (Switchback)']
 ];
 // Notes are keyed by the actual map ID. They distinguish the locations
 // even if a search alias or a translated title is assigned incorrectly.
 const notes={[store]:'Магазин «Пьяные паруса»',[home]:'Дом Ширли'};
 for(const [id,place] of logbooks)notes[id]='Башня · '+place;
 await page.evaluate(profile=>sessionStorage.setItem('nextProfile',JSON.stringify(profile)),{
   lang:'ru',onboarded:true,hideFound:false,cats:['misiones','og6_magazine'],notes,found:[]
 });
 await page.reload();
 await page.waitForFunction(()=>!!window.receivers['leonida-live']);
 const card=async(id,done=false)=>{
   assert.equal(await page.locator('#ic-note-input').inputValue(),notes[id],id);
   assert.equal(await page.locator('#ic-title').textContent(),id===home?scooter+' · дом Ширли':rum);
   const hint=await page.locator('#info-card .vm-mission-hint').textContent();
   assert.match(hint,done?/В журнале это поручение/:/Экстремального туризма/);
   assert.equal(await page.locator('#ic-toggle-found.found-on').count(),0);
 };
 const step=async(id,done=false)=>{
   const button=page.locator('#vm-steps button[data-step="'+id+'"]');
   assert.equal(await button.count(),1,'Link to '+id);
   await button.click();
   await card(id,done);
 };
 for(const [query,id] of [[scooter,home],[rum,store],['Услуга для Ширли',store]]){
   await page.locator('#search').fill(query);
   const result=page.locator('#search-results .sr-item:visible');
   assert.equal(await result.count(),1,query);
   await result.click();
   await card(id);
 }
 await step(home);
 await step(store);
 const group=page.locator('.vm-story [data-story-group=side_shirley]');
 const checks=group.locator('input[type=checkbox]'),links=group.locator('.vs-map');
 const journal=async()=>{
   await page.locator('.fd-prog-row').click();
   await page.locator('.vmx nav [data-page=story]').click();
   await page.locator('.vs-tabs').getByRole('button',{name:'Побочные задания',exact:true}).click();
   await page.locator('.vs-bar').getByRole('button',{name:'Показать названия',exact:true}).click();
   if(!await group.evaluate(g=>g.open))await group.locator('summary').click();
   assert.equal(await group.locator('summary span').textContent(),'Поручения Ширли');
   assert.deepEqual(await checks.evaluateAll(rows=>rows.map(e=>e.dataset.storyKey)),['o906b8d31','oed7417da']);
   assert.deepEqual(await group.locator('label span').allTextContents(),[rum,scooter]);
   assert.deepEqual(await links.allTextContents(),['Магазин','Место старта']);
 };
 const verify=async(first,second)=>{
   assert.deepEqual(await checks.evaluateAll(rows=>rows.map(e=>e.checked)),[first,second]);
   assert.equal(await group.locator('summary b').textContent(),(Number(first)+Number(second))+' / 2');
 };
 await journal();
 await verify(false,false);
 await checks.first().click();
 await verify(true,false);
 await page.screenshot({path:path.join(pathOut,'shirley-journal.png')});
 await links.first().click();
 await card(store,true);
 await step(home);
 await journal();
 await verify(true,false);
 await checks.last().click();
 await verify(true,true);
 await checks.first().click();
 await verify(false,true);
 await links.last().click();
 await card(home,true);
 await page.waitForFunction(()=>{
   const flags=JSON.parse(sessionStorage.getItem('testProfile')).betaV1?.story?.flags;
   return flags?.o906b8d31===0&&flags.oed7417da===2;
 });
 await page.screenshot({path:path.join(pathOut,'shirley-house.png')});
 await step(store);
 assert.deepEqual(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('testProfile')).found),[]);
 console.log('PASS Shirley: 3 search terms, house and store links, two independent manual tasks and location-specific hints.');

 const logTitle=place=>'Журнал поста наблюдения · '+place;
 const logCard=async([id,place])=>{
   assert.equal(await page.locator('#ic-note-input').inputValue(),notes[id],id);
   assert.equal(await page.locator('#ic-title').textContent(),logTitle(place));
   const links=page.locator('#vm-steps button[data-step]:visible');
   const actual=await links.evaluateAll(buttons=>buttons.map(b=>b.dataset.step));
   assert.deepEqual(actual.sort(),logbooks.map(([key])=>key).filter(key=>key!==id).sort(),id);
   if(id==='og6_magazine-124'){
     assert.match(await page.locator('#info-card').innerText(),/ждать тумана не (?:нужно|надо|обязательно)|не (?:нужно|надо|обязательно) ждать тумана/iu);
   }
 };
 for(const [index,book] of logbooks.entries()){
   const [id,place,oldTitle]=book;
   for(const query of [oldTitle,logTitle(place)]){
     await page.locator('#search').fill(query);
     const result=page.locator('#search-results .sr-item:visible').filter({hasText:logTitle(place)});
     assert.equal(await result.count(),1,query);
     await result.click();
     await logCard(book);
   }
   // Follow both directions of every pair, without depending on photos.
   const next=logbooks[(index+1)%logbooks.length];
   await page.locator('#vm-steps button[data-step="'+next[0]+'"]').click();
   await logCard(next);
   await page.locator('#vm-steps button[data-step="'+id+'"]').click();
   await logCard(book);
 }
 console.log('PASS watchtower logbooks: 3 current and 3 old Russian names, all 6 links and the fog hint.');
 await page.locator('#search').fill('Блок Марио');
 await page.locator('#search-results .sr-item:visible').filter({hasText:'кирпичная опора'}).waitFor();
 await page.locator('#search').fill('Стол Марио');
 await page.locator('#search-results .sr-item:visible').filter({hasText:'начало у стола'}).waitFor();
 await page.locator('#search').fill('Блок из Super Mario');
 await page.locator('#search-results .sr-item:visible').filter({hasText:'кирпичная опора'}).click();
 const info=page.locator('#info-card');
 assert.match(await info.innerText(),/подпрыгните/);
 await info.locator('[data-step="og6_clothing-pickups-096"]').click();
 assert.match(await info.innerText(),/фиолетовой тканью/);
 await info.locator('[data-step="og6_easter-egg-044"]').click();
 assert.match(await page.locator('#ic-title').textContent(),/кирпичная опора/);
 assert.deepEqual(await page.evaluate(()=>JSON.parse(sessionStorage.getItem('testProfile')).found),[]);
 await page.screenshot({path:path.join(pathOut,'mill-block.png')});
 console.log('PASS waterwheel: table, pillar and return, progress unchanged.');
}

async function checkMenus(page){
 const dialog=page.locator('dialog.vmx[open]'),main=dialog.locator('main'),nav=dialog.locator('nav button');
 const press=selector=>page.locator(selector).evaluate(b=>b.click());
 const settings=['general','setup','profiles','account','imports','host'];
 const journal=['stats','goals','story','album','history','tools'];
 const forms=main.locator('.vm-cloud-form');
 const labels=buttons=>buttons.evaluateAll(bs=>bs.map(b=>b.innerText.trim()));
 const pages=async(tabs,lang)=>{
   assert.deepEqual(await nav.evaluateAll(bs=>bs.map(b=>b.dataset.page)),tabs);
   for(const id of tabs){
     await press('.vmx nav button[data-page="'+id+'"]');
     assert.equal(await dialog.locator('[aria-current=page]').getAttribute('data-page'),id);
     if(id==='setup'){
       const codes={en:'Safe codes',es:'Códigos de cajas fuertes',zh:'保险箱密码',ru:'Коды сейфов'};
       await main.getByText('✓ '+codes[lang],{exact:true}).waitFor();
     }
     assert.ok(await main.evaluate(m=>m.childElementCount>0&&m.scrollWidth<=m.clientWidth+2),'Layout '+lang+' '+id);
     assert.equal(await main.locator('.bad:visible').count(),0,lang+' '+id);
     if(id==='general'){
       const names=await labels(main.locator('.vm-database button:visible'));
       assert.equal(names.length,2);assert.equal(new Set(names).size,2);
     }else if(id==='account'){
       const username=forms.locator('[name=username]'),password=forms.locator('[name=password]');
       await username.fill('test_user');
       const first=await labels(forms.locator('button'));
       assert.equal(first.length,2);assert.equal(new Set(first).size,2);
       for(const create of [true,false]){
         await password.fill('test_only');
         await forms.locator('[type=button]').click();
         assert.equal(await username.inputValue(),'test_user');
         assert.equal(await password.inputValue(),'');
         assert.equal(await forms.locator('[name=confirm]').count(),+create);
         assert.deepEqual(await labels(forms.locator('button')),create?[...first].reverse():first);
       }
     }else if(id==='story'||id==='album'){
       const buttons=main.locator(id==='album'?'.vma-tabs button':'.vs-tabs button');
       const count=id==='album'?7:3;
       assert.equal(await buttons.count(),count);
       for(let i=0;i<count;i++)await buttons.nth(i).evaluate(b=>b.click());
     }
   }
 };
 for(const lang of ['en','es','zh','ru']){
   await page.setViewportSize({width:390,height:740});
   await press('#set-lang-'+lang);
   await pages(settings,lang);
   await page.keyboard.press('Escape');
   await press('.fd-prog-row');
   await pages(journal,lang);
   await page.keyboard.press('Escape');
   await press('#vmx-filter');
   assert.equal(await main.locator('.vmt-presets').count(),1);
   if(lang==='ru'){
     const input=main.locator('.vmt-presets input:not([type=file])');
     await input.fill('Test');
     await input.press('Enter');
     await main.locator('.vmt-use').waitFor();
     await main.locator('.vmt-view button').filter({hasText:'✎'}).click();
     await main.locator('.vmt-view input').fill('Discard');
     await main.locator('.vmt-view input').press('Escape');
     assert.ok(await dialog.isVisible());
     assert.match(await main.locator('.vmt-use').textContent(),/^Test/);
   }
   await page.keyboard.press('Escape');
   await page.setViewportSize({width:1280,height:760});
   await press('#btn-layers');
   assert.ok(await page.locator('#lm-layers .lm-lay:visible').count()>=4);
   await press('#btn-layers');
   await press('#vm-route');
   for(const tab of ['mine','map']){
     await press('#vm-'+tab);
     assert.equal(await page.locator('#vm-'+tab).getAttribute('aria-pressed'),'true');
   }
   await press('#vm-close-trip');
   await press('#btn-help');
   for(const tab of ['credits','keys']){
     await press('#lm-help-seg button[data-hp="'+tab+'"]');
     assert.ok((await page.locator('#help-modal .lm-pane.on').innerText()).trim());
   }
   await press('#hm-close');
   await press('#btn-settings');
 }
 await press('.vmx nav [data-page=account]');
 await forms.locator('[name=username]').fill('test_user');
 await forms.locator('[name=password]').fill('test_only');
 await forms.locator('[name=password]').press('Enter');
 await main.locator('#vm-cloud-status.bad').waitFor();
 await forms.locator('[type=button]').click();
 assert.equal(await main.locator('.bad').count(),0);
 await forms.locator('[name=password]').fill('test_only');
 await forms.locator('[name=confirm]').fill('test_only');
 await page.evaluate(()=>window.waitForAuth=true);
 await forms.locator('[type=submit]').click();
 await page.waitForFunction(()=>!!window.finishAuth);
 await page.keyboard.press('Escape');
 await page.evaluate(()=>window.finishAuth());
 assert.equal(await dialog.count(),0,'A completed request must not reopen closed settings');
 assert.deepEqual(await page.evaluate(()=>window.calls.filter(([k])=>k==='cloud_request').map(([,mode])=>mode)),['login','register']);
 await page.evaluate(()=>{window.mockSession={user:{id:1,username:'test_user'},revision:0,state:null}});
 await press('#btn-settings');await press('.vmx nav [data-page=account]');
 await main.locator('details summary').click();
 assert.notEqual(await main.locator('details summary').textContent(),await forms.locator('[type=submit]').textContent());
 await page.evaluate(()=>{window.mockSession=null;window.waitForAuth=false});
 await press('.vmx nav [data-page=general]');
 console.log('PASS 12 main tabs, 10 album/mission tabs, filters, layers, route and help in four languages, sign-in and account switching');
}

async function testWindowFrame(page){
 const issues=await page.evaluate(async()=>{
   const problems=[],language=window.LEONIDA_I18N,original=language.lang;
   const probe=document.createElement('iframe');
   probe.style.cssText='position:fixed;left:-4000px;top:0;height:420px;visibility:hidden;border:none';
   document.body.append(probe);
   const doc=probe.contentDocument;
   for(const s of document.querySelectorAll('style'))doc.head.append(s.cloneNode(true));
   const box=s=>doc.querySelector(s).getBoundingClientRect();
   for(const [lang,labels] of Object.entries({
     ru:['Свернуть','Развернуть','Восстановить','Закрыть'],
     en:['Minimize','Maximize','Restore','Close'],
     zh:['最小化','最大化','还原','关闭'],
     es:['Minimizar','Maximizar','Restaurar','Cerrar']
   })){
     language.setLang(lang);
     const header=document.getElementById('topbar'),[min,max,close]=header.querySelectorAll('#vm-caption button');
     if(min.title!==labels[0]||max.title!==labels[1]||close.title!==labels[3])problems.push([lang,'titles']);
     await max.onclick();
     if(max.title!==labels[2]||!max.classList.contains('restore'))problems.push([lang,'restore']);
     await max.onclick();
     doc.body.replaceChildren(header.cloneNode(true));
     doc.getElementById('live-txt').textContent='GPS · Richard Barebone State Park · 135 km/h';
     for(const width of [280,320,375,460,540,620,621,760,900,901,970,1024,1160,1180,1280,1351,1380,1600,1920,2560]){
       probe.style.width=width+'px';
       const items=['.vm-brand','#clock','#live-pill','#nav-tabs','#vm-route','#vm-caption','#mob-menu-btn'].map(s=>[s,box(s)]).filter(([,r])=>r.width);
       for(const [name,r] of items){
         if(r.left<0||r.right>width+.5||r.top<0||r.bottom>box('#topbar').bottom+.5)problems.push([lang,width,name,'bounds']);
         for(const [key,v] of items){
           if(key<name&&r.top<v.bottom&&v.top<r.bottom&&r.left<v.right&&v.left<r.right)problems.push([lang,width,name,key,'overlap']);
         }
       }
       if(box('#vm-close-window').width<26||box('#live-pill').width<22||
          width>620&&(box('#nav-tabs>div').left<0||box('#nav-tabs>div:last-child').right>width))
         problems.push([lang,width,'clipped']);
     }
   }
   probe.remove();language.setLang(original);
   window.captionCalls.length=0;
   await document.getElementById('vm-minimize').onclick();
   await document.getElementById('vm-close-window').onclick();
   if(window.captionCalls.join()!=='minimize,saved-close')problems.push(window.captionCalls);
   document.getElementById('vm-close-window').disabled=false;
   return problems;
 });
 assert.deepEqual(issues,[]);
 console.log('PASS native caption commands, 4 languages and 20 window widths');
}
