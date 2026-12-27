// Display strings are keyed by game text ID in districts.txt and streets.txt.
// Local spellings and legacy map names remain searchable in all languages.
function markInGame(){return tripText('Mark in game','Поставить метку в игре','在游戏中标记','Marcar en el juego')}
const districtNames=new Map(),districtRows=new Map();
const normPlace=s=>String(s??'').toLowerCase().replaceAll('ё','е').normalize('NFD')
 .replace(/[\u0300-\u036f]/g,'').replace(/[\s'".,·«»()‐–—_\-]/g,'');
const areaData=/* VM_AREAS */;
for(const [en,ru,zh,aliases,es] of areaData){
 const row={en,ru,zh,es,aliases:aliases.split(',').filter(Boolean)};
 row.index=[en,ru,zh,es,...row.aliases].map(normPlace);
 districtRows.set(en,row);
 for(const key of row.index)districtNames.set(key,row);
}
for(const [key,name] of Object.entries({
 'Vice City (Centro Metro)':'Vice City','Centro (Downtown)':'Downtown','Aeropuerto de Vice City (VCIA)':'VCIA',
 'Peacock Bay / Estates':'Peacock Bay','Monte Kalaga (Reserva Natural)':'Mount Kalaga National Park',
 'Tallaloko / Lago Tallaloko':'Tallaloko','Mount Hailes Country Club':'Mount Hailes Club',
 'Parque Richard Barebone':'Richard Barebone State Park','Key Lento (Leonida Keys)':'Key Lento',
 'Grassrivers (Humedales)':'Grassrivers',kalaga:'Mount Kalaga National Park',keys:'Key Lento',
 vice:'Vice City',lummox:'Lummox County',kelly:'Kelly County',mariana:'Mariana County',leonard:'Leonard County'
}))districtNames.set(normPlace(key),districtRows.get(name));
const districtTags=Object.fromEntries([
 'Ciudad|Город|城市','Barrio|Район|街区','Playa|Пляж|海滩','Aeropuerto|Аэропорт|机场','Puerto|Порт|港口',
 'Isla|Остров|岛屿','Islas|Острова|群岛','Golf|Гольф|高尔夫','Mansiones|Особняки|豪宅','Circuito|Трасса|赛道',
 'Prisión|Тюрьма|监狱','Isla / Muelles|Причалы|码头','Aeródromo|Аэродром|机场','Pueblo|Посёлок|小镇',
 'Zona|Местность|地区','Cañón|Каньон|峡谷','Pantano|Болото|沼泽','Costa|Побережье|海岸','Lago|Озеро|湖泊',
 'Parque|Парк|公园','Sierra|Горы|山区','Resort|Курорт|度假村','Represa|Плотина|水坝','Mina|Шахта|矿井',
 'Club|Клуб|俱乐部','Río|Река|河流','Cayos|Острова|群岛','Pantanos|Болота|湿地','Cantera|Карьер|采石场',
 'Valle|Долина|山谷','Base Aérea|Авиабаза|空军基地'
].map(x=>{const [key,ru,zh]=x.split('|');return [key,{ru,zh}]}));
function districtTag(tag){return districtTags[tag]?.[window.LEONIDA_I18N.lang]||T_POI(tag)}
let embeddedPlaces;
function placeTitle(p){
 const raw=T_POI(p.n);
 if(!embeddedPlaces||!raw)return raw;
 return raw.replace(embeddedPlaces,key=>districtName(key));
}
function registerDistricts(labels){
 for(const l of labels){
   const row=districtRows.get(l.en||l.name);if(!row)continue;
   districtNames.set(normPlace(l.name),row);
   if(!row.index.includes(normPlace(l.name)))row.index.push(normPlace(l.name));
 }
 const original=[...new Set(labels.flatMap(l=>[l.en,l.name]))].filter(Boolean).sort((a,b)=>b.length-a.length);
 embeddedPlaces=new RegExp(String.raw`(?<![a-zA-Z])(?:`+original.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,ch=>'\\'+ch)).join('|')+String.raw`)(?![a-zA-Z])`,'gi');
}
function districtName(value){
 if(value==='Moreau · Monte Kalaga')return districtName('Moreau')+' · '+districtName('Mount Kalaga National Park');
 const row=districtNames.get(normPlace(value));
 return row?.[window.LEONIDA_I18N.lang]||T_POI(value);
}
function countyShort(co){
 return districtName(co.name).replace(/^(округ |condado de )| county$|[县郡]$/ig,'').toUpperCase();
}
// Keys from streets.json stay stable for routing and saved data even when
// the language changes. The search index includes every supported spelling.
const roadNames=new Map();
for(const [en,ru,zh,es] of /* VM_ROADS */){
 roadNames.set(en,{en,ru,zh,es,index:[...new Set([en,ru,zh,es].map(normPlace))]});
}
function streetName(name){return roadNames.get(name)?.[window.LEONIDA_I18N.lang]||name}
function streetSearch(q){
 const hits=[];
 for(let i=0;i<streetNames.length;i++){
   const name=streetNames[i],forms=roadNames.get(name)?.index||[normPlace(name)];
   const score=forms.includes(q)?0:forms.some(v=>v.startsWith(q))?1:forms.some(v=>v.includes(q))?2:3;
   if(score===3)continue;
   const p=streetLookupPos.get(i);
   if(p)hits.push({name:streetName(name),tag:tripText('STREET','УЛИЦА','街道','CALLE'),score,x:p[0],y:p[1],dist:650});
 }
 return hits.sort((a,b)=>a.score-b.score);
}
function districtSearch(q){
 const used=new Set(),matches=[];
 for(const l of labelObjs){
   const row=districtRows.get(l.nameEn);
   const forms=row?.index||[l.name,l.nameEn].map(normPlace);
   const score=forms.includes(q)?0:forms.some(v=>v.startsWith(q))?1:forms.some(v=>v.includes(q))?2:3;
   if(score===3||used.has(l.nameEn))continue;
   used.add(l.nameEn);
   matches.push({name:districtName(l.name),tag:tripText('AREA','РАЙОН','地区','ZONA'),score,x:l.x,y:l.y,dist:l.cls==='lbl-county'?5000:1200});
 }
 return matches.sort((a,b)=>a.score-b.score);
}
const poiDistrictIndex=new WeakMap();
function districtHit(p,q){
 let names=poiDistrictIndex.get(p);
 if(!names){
   names=[p.r,p.alt?.r].filter(Boolean).flatMap(r=>districtNames.get(normPlace(r))?.index||[normPlace(r)]);
   poiDistrictIndex.set(p,names);
 }
 return names.some(n=>n.includes(q));
}
function initLocalHelp(){
 const t=tripText,I=window.LEONIDA_I18N;
 const help=document.getElementById('help-modal');
 const title=help.querySelector('.lm-h1'),sub=help.querySelector('.lm-sub');
 for(const el of [title,sub]){el.removeAttribute('data-lm-en');el.removeAttribute('data-lm-es')}
 const keys=help.querySelector('button[data-hp="keys"]'),credits=help.querySelector('button[data-hp="credits"]');
 const pane=help.querySelector('.lm-pane[data-hp="keys"]'),authors=help.querySelector('.lm-pane[data-hp="credits"]');
 const update=()=>{
   title.textContent='ViceMeridian';
   const text=(id,value)=>document.getElementById(id).firstElementChild.textContent=value;
   text('act-waypoint',markInGame());
   const tab=(id,value)=>{const el=document.querySelector('#set-tab-btn-'+id+' span');if(el)el.textContent=value};
   tab('lang',t('General','Основные','通用','General'));
   tab('host',t('Wi-Fi sync','По Wi-Fi','无线同步','Por Wi-Fi'));
   text('act-marker',t('Personal pin','Своя метка','个人标记','Marcador personal'));
   text('act-center',t('Centre map','Центрировать','居中','Centrar mapa'));
   document.querySelector('#act-view .key-cap').textContent=t('Space','Пробел','空格','Espacio');
   for(const btn of document.querySelectorAll('.side-btn[data-tip]'))btn.setAttribute('aria-label',btn.dataset.tip);
   for(const btn of document.querySelectorAll('.lm-x,#ic-close,#fd-close'))btn.setAttribute('aria-label',t('Close','Закрыть','关闭','Cerrar'));
   document.getElementById('set-splash-toggle').setAttribute('aria-label',t('Intro animation','Заставка','启动动画','Animación de inicio'));
   sub.textContent=t('Map help','Справка по карте','地图帮助','Ayuda del mapa');
   keys.textContent=t('Controls','Управление','操作','Controles');
   credits.textContent=t('Sources and licences','Источники и лицензии','来源和许可','Fuentes y licencias');
   pane.replaceChildren();
   const bindings=[
    [t('RMB','ПКМ','右键','Botón der.'),t('Toggle found · category asks first','Поставить или снять отметку · для категории с подтверждением','切换标记，类别需确认','Cambiar marca · confirmar categoría')],
    ['C',t('Centre map','Центрировать','居中','Centrar')],
    ['G',t('Follow player','Следовать за игроком','跟随玩家','Seguir al jugador')],
    [t('Space','Пробел','空格','Espacio'),'2D / 3D'],['L',t('Filters','Фильтры','筛选','Filtros')],
    ['H',t('Hide found','Скрыть найденное','隐藏已找到','Ocultar encontrados')],
    ['M + '+t('Click','ЛКМ','单击','Clic'),t('Add personal pin','Поставить свою метку','添加个人标记','Añadir marcador')],
    ['R',t('Route planner','Планировщик маршрута','路线规划','Planificador de ruta')],
    ['F + '+t('Click','ЛКМ','单击','Clic'),markInGame()],
    ['Shift + F',t('Clear waypoint','Снять метку GPS','清除目标点','Borrar destino')],
    ['T',t('Player trail','След игрока','玩家轨迹','Rastro del jugador')],
    ['N',t('Face north','Север сверху','朝北','Orientar al norte')],
    [',',t('Settings','Настройки','设置','Ajustes')],
    ['Ctrl + Shift + M',t('Show or hide ViceMeridian','Показать или скрыть ViceMeridian','显示或隐藏 ViceMeridian','Mostrar u ocultar ViceMeridian')]
   ];
   const panel=vmPauseMap.shortcuts();
   if(panel.active){
     bindings.push(
       ['Alt + '+panel.key,t('Map panel over the game','Панель карты поверх игры','游戏上方的地图面板','Panel de mapa sobre el juego')],
       ['Ctrl + F',t('Search in panel','Поиск в панели','在面板中搜索','Buscar en el panel')],
       [panel.gps,t('Panel · send selected pin to GPS','Панель · отправить выбранную точку в GPS','面板 · 将所选点发送到 GPS','Panel · enviar punto al GPS')],
       [panel.found,t('Panel · toggle found','Панель · поставить или снять отметку','面板 · 切换找到状态','Panel · cambiar estado')],
       ['Esc',t('Close map panel','Закрыть панель карты','关闭地图面板','Cerrar el panel')]
     );
   }else bindings.push(['—',t('Enable the panel in Settings → Game','Включить панель можно в настройках на вкладке «Игра»','在设置 → 游戏中启用面板','Activa el panel en Ajustes → Juego')]);
   if(panel.quick)bindings.push(
     ['Alt + N',t('VISE quick menu · Enter for GPS, F8 to mark','Быстрое меню VISE · Enter для GPS, F8 для отметки','VISE 快捷菜单 · Enter 导航，F8 标记','Menú rápido VISE · Enter para GPS, F8 para marcar')]
   );
   for(const [code,caption] of bindings){
     const key=document.createElement('kbd'),desc=document.createElement('span');
     key.textContent=code;desc.textContent=caption;pane.append(key,desc);
   }
   authors.replaceChildren();
   const notice=document.createElement('p');
   notice.textContent=t('Third-party licences','Лицензии компонентов','第三方许可','Licencias de terceros')+' · NOTICE.txt';
   authors.append(notice);
   window.lmPlacePills?.();
   const input=document.getElementById('search');
   input.placeholder=t('Search places, streets, items…','Места, улицы, предметы…','搜索地点、街道、物品…','Buscar lugares, calles y objetos…');
   if(document.getElementById('search-results').style.display==='block')input.dispatchEvent(new Event('input'));
 };
 // Refresh the key hints when the user returns from game settings.
 let lastKeys=JSON.stringify(vmPauseMap.shortcuts());
 vmDlg.addEventListener('close',()=>{
   const keys=JSON.stringify(vmPauseMap.shortcuts());
   if(keys!==lastKeys){lastKeys=keys;update()}
 });
 I.onChange(update);update();
}
