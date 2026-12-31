// Desktop panel over a windowed game. The expanded map uses ViceMeridian's
// own world projection, names and icons. No camera, memory or input hooks.
function vmPauseSort(rows,q,origin,hide,done,eligible,otherCopy=()=>false,allows=()=>true){
 const result=[],hasPoint=origin.gps;
 for(const row of rows){
   const p=row.p;
   if(hide&&(done.has(p.id)||otherCopy(p)))continue;
   let rank=0;
   if(q){
     // Global lookup ignores category toggles, but respects the main map's criteria.
     if(!allows(p))continue;
     rank=row.names.includes(q)?0:row.names.some(s=>s.startsWith(q))?1:
          row.names.some(s=>s.includes(q))?2:row.extra.some(s=>s.includes(q))?3:4;
     if(rank===4)continue;
   }else if(!eligible(p))continue;
   result.push({p,rank,d:hasPoint?Math.hypot(origin.x-p.x,origin.y-p.y):0});
 }
 return result.sort((a,b)=>a.rank-b.rank||a.d-b.d);
}
function vmPauseGroups(rows,m,w,h,dist,selected){
 // World-anchored grid avoids regrouping at every pixel of camera movement.
 const size=dist<900?0:2**Math.round(Math.log2(dist*(dist>=5200?78:55)/Math.max(1,h)));
 const cells=new Map(),hits=[];
 let top;
 for(const {p} of rows){
   const x=p.x,y=-p.y;
   const z=m[3]*x+m[11]*y+m[15];
   if(z<=0)continue;
   const sx=(1+(m[0]*x+m[8]*y+m[12])/z)*w/2, sy=(1-(m[1]*x+m[9]*y+m[13])/z)*h/2;
   if(sx < -24||sx>w+24||sy < -24||sy>h+24)continue;
   if(p===selected){top={poi:p,sx,sy,r:17};continue}
   if(!size){hits.push({poi:p,sx,sy,r:14});continue}
   const key=Math.floor(x/size)*100000+Math.floor(y/size);
   const cell=cells.get(key);
   if(!cell){cells.set(key,{poi:p,sx,sy,r:14});continue}
   if(!cell.group)cell.group=[cell.poi];
   const n=cell.group.push(p);
   cell.sx+=(sx-cell.sx)/n; cell.sy+=(sy-cell.sy)/n;
   cell.r=n>=100?20:16;
 }
 // Merge only neighbouring screen cells. The first anchor remains stable
 // while a group grows, so two centroids cannot collapse onto each other.
 const buckets=new Map(),radius=dist>=5200?56:39;
 for(const cell of cells.values()){
   const i=Math.floor(cell.sx/radius),j=Math.floor(cell.sy/radius);
   let near,limit=radius*radius;
   for(let x=i-1;x<=i+1;x++)for(let y=j-1;y<=j+1;y++){
     const list=buckets.get(x*65536+y);
     if(list)for(const h of list){
       const d=(h.sx-cell.sx)**2+(h.sy-cell.sy)**2;
       if(d<limit){limit=d;near=h}
     }
   }
   if(near){
     const group=near.group??=[near.poi];
     group.push(...(cell.group||[cell.poi]));near.r=group.length>=100?20:16;
   }else{
     const k=i*65536+j;
     if(!buckets.has(k))buckets.set(k,[]);
     buckets.get(k).push(cell);hits.push(cell);
   }
 }
 if(top)hits.push(top);
 return hits;
}
const vmPauseMap=(()=>{
 let root,shown=false,panel=false,preview=false,busy=false,keyHandler=false,oldView;
 let field,side,tabPoints,tabFilters,list,meta,actions,details,hide,footer,modeBtn,scaleBtn,groupLabel;
 let demoHide,previewCategories,previewSub;
 let index,language,query='',filters=false,page=0,items=[],selection=null,expanded='',near,lastVersion=-1,group=null;
 const openMissions=new Set();
 let timer,padTimer,paintKey='',lastPad=[];
 let lastFrame=-Infinity,lastCamera='',movingUntil=0;
 // The narrow panel contains only controls. Do not render a hidden 3D
 // scene behind it. A live GPS or an animated waypoint alone should not
 // keep the full-screen overlay redrawing at the monitor refresh rate.
 function frameDue(now){
   if(!shown)return true;
   if(panel||busy||now-lastFrame<32)return false;
   const p=camera.position,t=controls.target;
   const view=[p.x,p.y,p.z,t.x,t.y,t.z].map(n=>Math.round(n*100)).join(',');
   if(anim||keysDown.size||view!==lastCamera||!paintKey) movingUntil=now+100;
   if(now>movingUntil&&now-lastFrame<240&&lastHover===hoveredPoi&&lastPins===pinVersion)return false;
   lastFrame=now;lastCamera=view;lastHover=hoveredPoi;lastPins=pinVersion;
   return true;
 }
 let lastHover,lastPins;
 const pageSize=32;
 const label=c=>vmI.catName(c);
 const cfg=()=>vmBetaSettings;
 const shortcut=()=>cfg().mapKey??'M';
 const enabled=()=>!!(cfg().enabled&&cfg().controls&&shortcut());
 const gpsKey=()=>cfg().mapGPS||'F7',foundKey=()=>cfg().mapMark||'F8';
 function binding(){
   invoke('pause_binding',{key:enabled()?shortcut():''}).catch(vmError);
 }
 function settings(game){
   const row=vr(game);row.classList.add('vmp-options');
   const opts=[['',vt('Off|Выкл.|关闭|No')],...Array.from('ABCDEFGHIJKLMOPQRSTUVWXYZ',k=>[k,'Alt + '+k])];
   const entry=vmSelect(row,vt('Map panel|Панель карты|地图面板|Panel del mapa'),opts,shortcut());
   const keys=[2,3,4,6,7,8,9,10].map(n=>['F'+n,'F'+n]);
   const a=vmSelect(row,'GPS',keys,gpsKey()),b=vmSelect(row,vt('Found|Найдено|已找到|Encontrado'),keys,foundKey());
   function commit(e){
     if(a.value===b.value){if(e.target===a)b.value=gpsKey();else a.value=foundKey()}
     Object.assign(cfg(),{mapKey:entry.value,mapGPS:a.value,mapMark:b.value});
     disk.betaGameV1=cfg();writeProgress();binding();
   }
   entry.onchange=a.onchange=b.onchange=commit;
   vb(row,vt('Preview|Предпросмотр|预览|Vista previa'),()=>{vmDlg.close();return open(true)});
 }
 function init(){
   // A WebView reload must not strand the old always-on-top layout.
   invoke('pause_layout',{mode:'dismiss'}).catch(vmError);
   binding();
   listen('vm-pause-map',({payload:op})=>{
     if(op==='busy'){showWpToast(vt('Map shortcut in use|Сочетание клавиш занято|快捷键被占用|Atajo ocupado'),'err');return}
     if(shown)close(op==='dismiss').catch(vmError);
     else if(op==='toggle'&&enabled()&&!vmSwitching&&!vmDlg.open)open(false).catch(vmError);
   }).catch(console.error);
   if(!keyHandler){window.addEventListener('keydown',key,true);keyHandler=true}
 }
 function drawUI(){
   root=vx(document.body,'aside','','vmp');root.id='vm-pause';
   root.ariaLabel='ViceMeridian';
   const head=vx(root,'header');
   const brand=vx(head,'strong','VICE ');vx(brand,'b','/');brand.append(' MERIDIAN');
   modeBtn=vb(head,'',toggle,'vmp-mode');
   const quit=vb(head,'×',()=>close());quit.ariaLabel=vt('Close|Закрыть|关闭|Cerrar');
   const find=vx(root,'div','','vmp-find');
   field=vx(find,'input');field.type='search';field.autocomplete='off';
   field.placeholder=vt('Search all pins|Поиск по всем меткам|搜索所有标记|Buscar en todo el mapa');field.ariaLabel=field.placeholder;
   field.oninput=()=>{
     query=catalogKey(field.value);filters=false;group=null;page=0;clearSelection();
     clearTimeout(timer);timer=setTimeout(()=>{if(shown)refresh()},70);
   };
   const tabs=vx(root,'div','','vmp-tabs');
   tabPoints=vb(tabs,'',()=>{group=null;filters=false;refresh()});
   tabFilters=vb(tabs,vt('Filters|Фильтры|筛选|Filtros'),()=>{filters=true;refresh()});
   const presets=preview?[]:vmToolsViews();
   if(presets.length){
     const menu=vmSelect(tabs,'',[['',vt('Presets|Наборы|预设|Ajustes')],...presets.map((p,i)=>[i,p.name])],'');
     menu.ariaLabel=menu.options[0].textContent;
     menu.onchange=()=>{if(menu.value!==''){vmToolsApply(presets[+menu.value]);menu.value='';clearSearch();refresh()}};
   }
   side=vx(root,'div','','vmp-bar');
   const check=vx(side,'label');hide=vx(check,'input');hide.type='checkbox';
   check.append(vt('Hide found|Скрыть найденное|隐藏已找到|Ocultar encontrados'));
   hide.onchange=()=>{if(preview)demoHide=hide.checked;else setHideFound(hide.checked);page=0;refresh()};
   groupLabel=vb(side,'',()=>{group=null;clearSearch();refresh()});
   meta=vx(side,'small');
   list=vx(root,'div','','vmp-list');
   list.ariaLabel=vt('Map pins|Метки карты|地图标记|Marcadores');
   footer=vx(root,'footer');
   details=vx(root,'section','','vmp-detail');
   actions=vx(root,'div','','vmp-buttons');
   scaleBtn=vx(document.body,'div','','vmp-scale');
   const where=vb(scaleBtn,vt('My position|Где я|我的位置|Mi ubicación'),()=>{
     near=freshStart(true);
     if(near.gps){clearSelection();fly(near.x,near.y,1550);refresh()}
     else showWpToast(vt('No GPS fix|Нет сигнала GPS|没有 GPS 信号|Sin señal GPS'));
   });
   where.title='Home';
   for(const [sign,f] of [['+',.57],['−',1.75]])vb(scaleBtn,sign,()=>{
     const d=camera.position.distanceTo(controls.target);
     flyTo(controls.target.x,-controls.target.z,Math.max(130,Math.min(24000,d*f)),.002,0,250);
   });
 }
 function clearSelection(){
   selection=vmPausePin=null;paintKey='';details.replaceChildren();actions.replaceChildren();
   hoveredPoi=null;poiTooltip.style.display='none';markRenderDirty();
 }
 function clearSearch(){query=field.value='';group=null;page=0;clearSelection()}
 function data(){
   if(index&&language===vmI.lang)return index;
   language=vmI.lang;
   catalogIndex??=indexCatalog(poiItems);
   const names=new Map();
   index=catalogIndex.map(row=>{
     const p=row.p;
     if(!names.has(p.c))names.set(p.c,catalogKey(label(catById.get(p.c))));
     const extra=[...row.extra,names.get(p.c),catalogKey(districtName(p.r||''))];
     if(lockCard(p)||p.doorCode)extra.push(...codeOptions(p),String(p.doorCode||''));
     return {p,names:[...row.names,catalogKey(placeTitle(p))],extra};
   });
   return index;
 }
 function icon(host,p){
   const canvas=vx(host,'canvas');canvas.width=canvas.height=60;
   const c=canvas.getContext('2d'),cat=catById.get(p.c);
   drawSymbol(c,29,30,44,pinIcon(p,cat,foundSet.has(p.id)),pinFillForItem(p,cat?.color),null,false,foundSet.has(p.id));
 }
 function distance(d){return d>999?(d/1000).toFixed(1)+vt(' km| км| 公里| km'):Math.round(d)+vt(' m| м| 米| m')}
 function refresh(keep=false){
   if(!shown)return;
   clearTimeout(timer);timer=null;lastVersion=pinVersion;paintKey='';
   hide.checked=preview?demoHide:hideFound;
   const rows=query?data():poiItems.map(p=>({p}));
   items=vmPauseSort(rows,query,near,hide.checked,foundSet,p=>preview?
     visibleInGroup(p,previewCategories,previewSub):filterAllows(p),vmCardDone,vmAllows);
   if(selection&&!items.some(row=>row.p===selection))clearSelection();
   const scroll=list.scrollTop;
   list.replaceChildren();footer.replaceChildren();
   modeBtn.textContent=panel?vt('Map|Карта|地图|Mapa'):vt('Panel|Панель|面板|Panel');
   modeBtn.disabled=preview;
   tabPoints.textContent=vt('Pins|Метки|标记|Puntos')+' · '+items.length;
   tabPoints.setAttribute('aria-pressed',!filters);tabFilters.setAttribute('aria-pressed',filters);
   groupLabel.hidden=!query&&!group;
   groupLabel.textContent=query?vt('Reset search ×|Сбросить поиск ×|清除搜索 ×|Borrar ×'):vt('All pins ×|Все метки ×|所有标记 ×|Todos ×');
   meta.textContent=groupLabel.hidden&&preview?vt('Preview|Просмотр|预览|Vista previa'):'';
   if(filters)categories();else points();
   list.scrollTop=keep?scroll:0;
   if(selection)showDetails();
   markRenderDirty();
 }
 function categories(){
   const checked=preview?previewCategories:enabledCats,subsets=preview?previewSub:activeSubFilters;
   const counts=new Map();
   for(const p of poiItems)if(!hide.checked||!foundSet.has(p.id)&&!vmCardDone(p)){
     for(const id of [p.c,p.extraCat])if(id)counts.set(id,(counts.get(id)||0)+1);
   }
   const changed=()=>{clearSearch();if(!preview)refreshCategories();refresh(true)};
   for(const cat of poiData.categories){
     if(!vmLayerAvailable(cat.id))continue;
     const id=cat.id,has=checked.has(id),open=expanded===id;
     const line=vx(list,'div','','vmp-cat');
     const set=vb(line,has?'✓':'',()=>{if(has)checked.delete(id);else checked.add(id);changed()},'vmp-check');
     set.setAttribute('aria-pressed',has);set.ariaLabel=label(cat);set.style.setProperty('--tone',cat.color||'#9eade0');
     const show=vb(line,'',()=>set.click(),'vmp-label');
     vx(show,'span',label(cat));vx(show,'small',counts.get(id)||'0');
     show.setAttribute('aria-pressed',has);
     const arrow=vb(line,'',()=>{expanded=open?'':id;refresh(true)},'vmp-expand');
     arrow.setAttribute('aria-expanded',open);
     arrow.ariaLabel=vt('Subcategories|Подкатегории|子分类|Subcategorías')+' · '+label(cat);
     if(!preview)line.oncontextmenu=e=>vmCompleteCategory(e,cat);
     if(open){
       const wrapper=vx(list,'div','','vmp-sub');
       const options=categoryOptions(cat);
       let branches;
       for(const sf of options){
         if(sf?.branch&&!branches)branches=missionOptions(wrapper,cat,openMissions,key=>{
           toggleBranch(checked,subsets,cat,key);changed();
         },has&&subsets.get(id));
         const text=sf?vmI.sfLabel(sf):id==='og6_card'?tripText(...cardLabels.collections):vt('All in category|Вся категория|全部|Toda la categoría');
         const sub=vb(branches?.get(sf?.branch)||wrapper,text,()=>{
           toggleChoice(checked,subsets,id,sf?.id||'all');
           changed();
         });
         sub.dataset.sf=sf?.id||'all';
         sub.setAttribute('aria-pressed',has&&hasChoice(subsets.get(id),sub.dataset.sf));
       }
       vb(wrapper,vt('Only this category|Только эта категория|仅此类别|Solo esta categoría'),()=>{
         checked.clear();checked.add(id);filters=false;changed();list.scrollTop=0;
       });
     }
   }
   for(const all of [false,true])vb(footer,all?vt('Show all|Показать все|全部显示|Mostrar todo'):vt('Clear all|Снять все|全部取消|Quitar todo'),()=>{
     checked.clear();subsets.clear();
     if(all){for(const c of poiData.categories)if(vmLayerAvailable(c.id))checked.add(c.id);subsets.set('og6_card','allLocations')}
     changed();
   });
 }
 function pageItems(){return group?items.filter(r=>group.has(r.p)):items}
 function points(){
   const rows=pageItems();
   const pages=Math.max(1,Math.ceil(rows.length/pageSize));
   page=Math.min(pages-1,Math.max(0,page));
   for(const {p,d} of rows.slice(page*pageSize,(page+1)*pageSize)){
     const b=vb(list,'',()=>choose(p),'vmp-row');
     b.oncontextmenu=e=>{e.preventDefault();mark(p)};
     b.dataset.point=p.id;b.setAttribute('aria-pressed',selection===p);
     icon(b,p);
     const name=vx(b,'div');vx(name,'strong',placeTitle(p));
     const area=p.r?districtName(p.r):'';
     vx(name,'small',[label(catById.get(p.c)),area].filter(Boolean).join(' · '));
     if(near.gps)vx(b,'span',distance(d));
     b.title=placeTitle(p);
   }
   if(!rows.length)vx(list,'p',vt('No pins here|Нет подходящих меток|没有匹配的标记|Sin resultados'));
   const prev=vb(footer,'‹',()=>{page--;refresh()});prev.disabled=page===0;
   vx(footer,'span',(page+1)+' / '+pages);
   const next=vb(footer,'›',()=>{page++;refresh()});next.disabled=page>=pages-1;
 }
 function fly(x,y,d){
   const shift=(root.offsetWidth+12)*.5*d*2*Math.tan(camera.fov*Math.PI/360)/Math.max(1,innerHeight);
   setFollow(false);force2D=true;flyTo(x-shift,y,d,.002,0,325);
 }
 function choose(p,move=true){
   if(timer){refresh();return}
   if(!p)return;
   selection=p;paintKey='';
   vmPausePin=preview?null:p;
   if(!preview)vmBetaStamp='';
   for(const row of list.querySelectorAll('[data-point]'))row.setAttribute('aria-pressed',row.dataset.point===p.id);
   if(move&&!panel)fly(p.x,p.y,Math.min(1300,Math.max(480,camera.position.distanceTo(controls.target))));
   showDetails();markRenderDirty();
 }
 function showDetails(){
   details.replaceChildren();actions.replaceChildren();
   const p=selection;if(!p)return;
   const has=foundSet.has(p.id);
   const bar=vx(details,'div');vx(bar,'strong',placeTitle(p));vb(bar,'×',clearSelection);
   const codes=(lockCard(p)||p.doorCode)?codeOptions(p).join(' / ')||p.doorCode:'';
   if(codes)vx(details,'b',String(codes));
   const hint=descriptionFor(p,'h')||descriptionFor(p);
   if(hint&&!codes)vx(details,'p',hint.replace(/<[^>]*>/g,'').slice(0,300));
   const gps=vb(actions,'GPS · '+gpsKey(),navigate,'vmp-go');
   gps.disabled=preview||p.c==='jump_reference';
   const title=has?vt('Undo|Отменить|撤销|Deshacer'):vt('Found|Найдено|已找到|Encontrado');
   const found=vb(actions,title+' · '+foundKey(),()=>mark());found.disabled=preview;
 }
 function navigate(){
   if(!selection||preview||selection.c==='jump_reference')return;
   const p=selection;
   return setGameWaypoint(p.x,p.y,p.gameZ??p.mapZ??p.z??10,placeTitle(p),false,p.mapZ??p.z,p.id);
 }
 function mark(p=selection){
   if(timer){refresh();return}
   if(!p||preview||vmBulkDialog)return;
   vmToggleFound(p);vmBetaStamp='';
   if(hideFound&&foundSet.has(selection?.id))clearSelection();
   refresh(true);
 }
 function click(hit){
   if(!hit.group){
     const overlapping=visibleScreenPois.filter(h=>!h.group&&Math.hypot(h.sx-hit.sx,h.sy-hit.sy)<12);
     if(overlapping.length>1){
       group=new Set(overlapping.map(h=>h.poi));page=0;filters=false;refresh();
     }
     choose(hit.poi,false);return;
   }
   const g=hit.group,n=g.length;
   filters=false;clearSelection();page=0;group=new Set(g);
   const d=camera.position.distanceTo(controls.target);
   fly(g.reduce((a,p)=>a+p.x,0)/n,g.reduce((a,p)=>a+p.y,0)/n,Math.max(300,d*.35));
   refresh();
 }
 function tip(hit){
   hoveredPoi=null;
   renderer.domElement.style.cursor='zoom-in';
   poiTooltip.textContent=vt('Pins|Меток|标记|Puntos')+' · '+hit.group.length;
   Object.assign(poiTooltip.style,{display:'block',left:Math.max(14,Math.min(hit.sx+23,innerWidth-275))+'px',top:Math.max(14,hit.sy-20)+'px'});
 }
 function paint(w,h,dist){
   const m=batchVPForPanel.multiplyMatrices(mapProjection.projectionMatrix,mapProjection.matrixWorldInverse).elements;
   const key=[...m,w,h,poiCanvas.width,poiCanvas.height,hoveredPoi?.id,selection?.id,pinVersion,panel].join('|');
   poiCtx.clearRect(0,0,w,h);
   if(key===paintKey){poiCtx.drawImage(cache,0,0,w,h);return}
   paintKey=key;
   if(cache.width!==poiCanvas.width||cache.height!==poiCanvas.height){cache.width=poiCanvas.width;cache.height=poiCanvas.height}
   layer.setTransform(poiCtx.getTransform());layer.clearRect(0,0,w,h);
   visibleScreenPois=panel?[]:vmPauseGroups(items,m,w,h,dist,selection);
   vmOrderAtmPins(visibleScreenPois,selection,hoveredPoi);
   const c=layer;c.save();
   for(const {poi:p,sx,sy,r,group:g} of visibleScreenPois){
     const cat=catById.get(p.c),fill=pinFillForItem(p,cat?.color||'#fff'),done=foundSet.has(p.id);
     if(!g){drawSymbol(c,sx,sy,p===selection?29:23,pinIcon(p,cat,done),fill,null,p===selection||p===hoveredPoi,done);continue}
     c.fillStyle='#12192df5';c.strokeStyle=g.every(it=>it.c===p.c)?fill:'#77e6ce';c.lineWidth=1.5;
     c.beginPath();c.arc(sx,sy,r-1,0,Math.PI*2);c.fill();c.stroke();
     c.font='700 12px "Segoe UI",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(g.length,sx,sy);
   }
   c.restore();poiCtx.drawImage(cache,0,0,w,h);
 }
 let cache,layer;
 const batchVPForPanel=new THREE.Matrix4();

 function move(step){
   // Both keyboard and gamepad may move before the search debounce has run.
   if(timer)refresh();
   if(filters){
     const buttons=[...list.querySelectorAll('.vmp-label,.vmp-expand,.vmp-sub button')].filter(b=>!b.closest('[hidden]'));
     const i=buttons.indexOf(document.activeElement);
     buttons[Math.max(0,Math.min(i+step,buttons.length-1))]?.focus();return;
   }
   const rows=pageItems();
   if(!rows.length)return;
   const i=rows.findIndex(row=>row.p===selection);
   const j=i<0?page*pageSize:Math.min(rows.length-1,Math.max(0,i+step));
   if(j>=rows.length)return;
   if(Math.floor(j/pageSize)!==page){page=Math.floor(j/pageSize);refresh()}
   choose(rows[j].p);
   list.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});
 }
 function key(e){
   if(!shown||vmDlg.open||vmBulkDialog||e.isComposing)return;
   const k=e.key;
   if(k==='F5'||(e.ctrlKey&&e.code==='KeyR')){e.preventDefault();e.stopImmediatePropagation();return}
   if(k==='Escape'||(e.altKey&&e.code==='Key'+shortcut())){
     e.preventDefault();e.stopImmediatePropagation();
     if(!e.repeat)close().catch(vmError);return;
   }
   if(e.target?.tagName==='SELECT'||k===' '){e.stopImmediatePropagation();return}
   if(e.ctrlKey&&e.code==='KeyF'){e.preventDefault();e.stopImmediatePropagation();field.select();return}
   const input=e.target===field;
   if(k==='Enter'&&!input&&e.target?.tagName==='BUTTON'){e.stopImmediatePropagation();return}
   if(input&&!['Enter','ArrowUp','ArrowDown',gpsKey(),foundKey()].includes(k)){
     if(k!=='Tab')e.stopImmediatePropagation();return;
   }
   const keys={ArrowDown:()=>move(1),ArrowUp:()=>move(-1),
     Enter:()=>{if(timer)refresh();if(!selection)move(1);else navigate()},
     [gpsKey()]:navigate,[foundKey()]:mark,Home:()=>scaleBtn.firstChild.click()};
   if(Object.hasOwn(keys,k)){
     e.preventDefault();e.stopImmediatePropagation();
     if(!e.repeat||k.startsWith('Arrow'))keys[k]();
   }else if(k!=='Tab'&&k!==' ')e.stopImmediatePropagation();
 }
 function controller(){
   if(!shown||busy||vmBulkDialog)return;
   if(lastVersion!==pinVersion&&!timer)refresh(true);
   if(!document.hasFocus()||!navigator.getGamepads)return;
   const gp=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard');
   if(!gp)return;
   const states=gp.buttons.map(b=>b.pressed);
   const clicked=n=>lastPad.length>0&&states[n]&&!lastPad[n];lastPad=states;
   if(clicked(1))close().catch(vmError);
   else if(clicked(3))toggle().catch(vmError);
   else if(clicked(12)||clicked(13))move(clicked(12)?-1:1);
   else if(clicked(4)||clicked(5)){filters=!filters;refresh()}
   else if(clicked(0)){if(filters)document.activeElement?.closest('.vmp-cat,.vmp-sub')&&document.activeElement.click();else if(selection)navigate();else move(1)}
   else if(clicked(2)){if(filters)document.activeElement?.closest('.vmp-cat')?.firstChild.click();else mark()}
 }
 function view(){
   lastFrame=-Infinity;lastCamera='';lastHover=null;
   if(panel){visibleScreenPois=[];paintKey=''}
   document.body.classList.toggle('vmp-side',panel);scaleBtn.hidden=panel;
   window.dispatchEvent(new Event('resize'));
   refresh(true);
 }
 async function toggle(){
   if(busy||preview||!shown)return;
   busy=true;
   try{
     await invoke('pause_layout',{mode:panel?'map':'panel'});
     panel=!panel;view();
     if(!panel&&selection)fly(selection.x,selection.y,850);
   }catch(e){restore();await invoke('pause_layout',{mode:'dismiss'});throw e
   }finally{busy=false}
 }
 async function open(demo){
   if(shown||busy||!poiData||vmSwitching)return;
   busy=true;preview=demo;panel=!demo;
   try{
     if(!demo)await invoke('pause_layout',{mode:'panel'});
     oldView={from:camera.position.clone(),at:controls.target.clone(),follow:followPlayer,flat:force2D,manual:manualPitch};
     if(demo){demoHide=hideFound;previewCategories=new Set(enabledCats);previewSub=new Map(activeSubFilters)}
     shown=true;near=freshStart(true);filters=false;page=0;query='';group=null;selection=null;lastPad=[];
     cache=document.createElement('canvas');layer=cache.getContext('2d');
     keysDown.clear();anim=null;setFollow(false);force2D=true;manualPitch=false;
     if(pickMode)setPickMode(null);
     hideInfoCard();hoveredPoi=null;poiTooltip.style.display='none';
     document.body.classList.add('vmp-open');drawUI();view();
     if(near.gps)fly(near.x,near.y,2500);
     else flyTo(controls.target.x,-controls.target.z,camera.position.distanceTo(controls.target),.002,0,200);
     padTimer=setInterval(controller,85);field.focus();
   }catch(e){restore();if(!demo)await invoke('pause_layout',{mode:'dismiss'});throw e}
   finally{busy=false}
 }
 function restore(){
   clearInterval(padTimer);clearTimeout(timer);timer=null;
   shown=false;vmPausePin=null;vmBetaStamp='';selection=null;items=[];group=null;paintKey='';
   cache=layer=null;root?.remove();scaleBtn?.remove();root=scaleBtn=null;
   document.body.classList.remove('vmp-open','vmp-side');
   if(!oldView)return;
   anim=null;keysDown.clear();camera.position.copy(oldView.from);controls.target.copy(oldView.at);
   manualPitch=oldView.manual;force2D=oldView.flat;setFollow(oldView.follow);oldView=null;
   hoveredPoi=null;poiTooltip.style.display='none';pinVersion++;
   window.dispatchEvent(new Event('resize'));markRenderDirty();
 }
 async function close(dismiss=false){
   if(busy||!shown)return;
   busy=true;
   try{if(vmBulkDialog?.open)vmBulkDialog.close();if(!preview)await invoke('pause_layout',{mode:dismiss?'dismiss':'close'})}
   finally{restore();busy=false}
 }
 return {init,settings,binding,active:()=>shown,frameDue,click,tip,paint,mark,
   shortcuts:()=>({key:shortcut(),gps:gpsKey(),found:foundKey(),active:enabled(),quick:!!(cfg().enabled&&cfg().controls)})};
})();
