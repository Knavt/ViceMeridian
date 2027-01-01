import {missionGroup} from './mission-groups.mjs';
// Desktop filters are applied after groupMarkers. The journal groups are checked
// against beta-story.js by test-filter-groups.mjs, without loading the journal
// into the phone client. Bind by stable IDs, never by a translated title.
const gangSections=[
 ['king','Kingfishers|Зимородки|翠鸟帮|Kingfishers',[
   'cmp_cmp_kingfishersfishingshacks','cmp_cmp_kingfishers_seedy_motel','cmp_cmp_kingfishers_breedingcamp'],[1,2,3]],
 ['kolt','Kolt & Associates|Кольты и партнеры|寇特联帮|Kolt & Associates',[
   'og6_gang-operation-007','og6_gang-operation-005','cmp_cmp_koltbowlingalley',
   'cmp_cmp_koltabandonedhotel','cmp_cmp_koltstashhousebase'],[4,6,8]],
 ['m7','M7|М7|M7|M7',['cmp_cmp_m7junkyard','cmp_cmp_m7weedgrow'],[9,10]],
 ['polilla','La Polilla Negra|Черные мотыльки|黑蛾帮|La Polilla Negra',[
   'og6_gang-operation-011','cmp_cmp_lapolillanegra_safehouse'],[42]],
 ['final','Final Chapter|Последний чаптер|终章帮|Final Chapter',[
   'og6_gang-operation-013','cmp_cmp_finalchaptermethfacility',
   'cmp_cmp_finalchaptercarwash','cmp_cmp_finalchapterclubhouse'],[12,14,34]],
 ['s4s','San4San|Кровь за кровь|血寨|San4San',[
   'v_0x35846d38_-1001_1489','cmp_cmp_san4san_import_garage','cmp_cmp_san4sandrughouse',
   'cmp_cmp_san4santowerblock','cmp_cmp_san4sanrecordingstudio'],[15,16,17,18,19]],
 // All three enterprises have faction 0x0F9C45D3. The Ultimate Edition store
 // is a map location, not an extra journal operation.
 ['ptt','PTT Youngin$|Зеленые курки|扣扳机青年帮$|PTT Youngin$',[
   'cmp_cmp_pttyabandonedcommunitycenter','cmp_cmp_ptty_houselockup','cmp_cmp_ptty_illegal_goods_store'],[20,21,39]],
 ['guardia','The Guardia Brothers|«Братья Гуардиа»|瓜迪亚兄弟|Guardia Brothers',[
   'cmp_cmp_guardiabrothersstagingpoint','cmp_cmp_guardiadistributioncenter','cmp_cmp_boatyardbase'],[22,23,24]],
 ['criminal','Criminals|Преступники|罪犯|Delincuentes',[
   'og6_gang-operation-031','cmp_cmp_criminalnarbr','cmp_cmp_criminalcartheftring','og6_gang-operation-029',
   'og6_gang-operation-025','og6_gang-operation-030','cmp_cmp_criminalindustrialweedgrow',
   'cmp_cmp_criminalweaponsexport','cmp_cmp_criminalgrlab','cmp_cmp_criminalecstasygarage',
   'cmp_cmp_criminalvehiclechopshop','cmp_cmp_criminaldrugkingpin','cmp_cmp_criminalmushroomgrow'],[26,27,28,32,33,36,37,38,41]],
 ['other','Other locations|Прочие места|其他地点|Otros lugares',[]]
];
// Personal edits may keep an original operation ID outside its merged site.
const gangByPin=new Map();
for(const [key,,pins,aliases=[]] of gangSections){
 for(const id of pins)gangByPin.set(id,'gang_'+key);
 for(const n of aliases)gangByPin.set('og6_gang-operation-'+String(n).padStart(3,'0'),'gang_'+key);
}

// A group pin can mark a row of ATMs. These twelve positions match a
// towable unit in the world, activity and robbery tables (within 7 cm).
// Keep the original group IDs and their independent completion states.
const groupsWithTowable=new Set([
 'atm_-319_-1024','atm_-904_-108','atm_-665_-792','atm_-854_-989',
 'atm_1500_1827','atm_1515_1809','atm_1709_1348','atm_1595_418',
 'atm_1730_63','atm_1355_508','atm_-6965_325','atm_-1450_2783'
]);
function section(id,label){
 return {id,names:label.split('|'),count:0};
}

// An activity may share its pin with a landmark or a mission. Preserve
// the primary filter (e.g. chapter) when indexing the second category.
function indexSharedPlaces(byId,items){
 const golf=byId.get('arcades')?.subfilters?.find(s=>s.id==='mini_golf');
 const guns=byId.get('armas_unicas')?.subfilters?.find(s=>s.id==='other_weapon');
 const races=byId.get('zonas_poi')?.subfilters?.find(s=>s.id==='site_race');
 if(!golf&&!guns&&!races)return;
 for(const p of items){
   if(golf&&p.extraCat==='arcades'&&p.alt?.id?.startsWith('og6_mini-golf-')&&!p.alsoSf){
     p.alsoSf=golf.id;golf.count++;
   }
   if(guns&&p.extraCat==='armas_unicas'&&!p.alsoSf&&!byId.get('armas_unicas').subfilters.some(s=>s.id===p.sf)){
     p.alsoSf=guns.id;guns.count++;
   }
   if(races&&p.c==='zonas_poi'&&!p.sf&&p.id.startsWith('og6_race-')){
     p.sf=races.id;races.count++;
   }
 }
}

// These are independent locations. Visiting another logbook is optional.
const logTitles=['Watch Guard Logbook','Журнал поста наблюдения','警卫日志','Registro de vigilante'];
const lookoutLogs=new Map([
 ['og6_magazine-124',{
  towers:['Stone Hills','Каменные холмы','石山','Stone Hills'],
  notes:[
    'The logbook is in the shed at the foot of Stone Hills Tower. The door code is written in the cabin at the top. Once you’ve read the logbook, you’re done here. There’s no need to wait for fog. The other two logbooks are at the tops of Switchback and Kalaga towers.',
    'Журнал лежит в сарае у подножия башни «Каменные холмы». Код от двери записан наверху в кабине. Прочитали журнал — здесь всё. Ждать тумана не нужно. Ещё два журнала лежат наверху башен «Свитчбек» и «Калага».',
    '日志在石山瞭望塔脚下的小屋里。门锁密码写在塔顶的值班室里。读完日志就可以离开，不用等起雾。另外两本日志分别在折返点瞭望塔和卡拉加瞭望塔的塔顶。',
    'El registro está en el cobertizo al pie de la torre de Stone Hills. El código de la puerta está escrito en la cabina de arriba. Cuando lo leas, habrás terminado aquí. No hace falta esperar a que haya niebla. Los otros dos registros están en lo alto de las torres de Switchback y Kalaga.'
  ]
 }],
 ['og6_magazine-127',{
  towers:['Kalaga','Калага','卡拉加','Kalaga'],
  notes:['The logbook is at the top of Kalaga Tower.','Журнал лежит наверху вышки «Калага».','日志在卡拉加瞭望塔的塔顶。','El registro está en lo alto de la torre de Kalaga.']
 }],
 ['og6_magazine-136',{
  towers:['Switchback','Свитчбек','折返点','Switchback'],
  notes:['The logbook is at the top of Switchback Tower.','Журнал лежит наверху вышки «Свитчбек».','日志在折返点瞭望塔的塔顶。','El registro está en lo alto de la torre de Switchback.']
 }]
]);
for(const [id,log] of lookoutLogs){
 log.names=logTitles.map((title,i)=>title+' · '+log.towers[i]);
 log.links=[...lookoutLogs.keys()].filter(other=>other!==id);
}
export function lookoutDetails(id){return lookoutLogs.get(id)}

// GPS at the table and on the pillar where both caps were collected.
// Use the mesh for the map and the standing position for the game. Apply
// before personal corrections, only to the two old catalogue coordinates.
function locateMill(items,known){
 const block=items.find(p=>p.id==='og6_easter-egg-044');
 const table=items.find(p=>p.id==='og6_clothing-pickups-096');
 if(!block||!table)return;
 block.millLink=table.id;
 table.millLink=block.id;
 block.searchAliases=['Блок Марио','Блок из Супер Марио','Кепки Марио'];
 table.searchAliases=['Стол Марио','Кепки Марио','Стол с бонгом'];
 for(const [p,oldX,oldY,x,y,mapZ,gameZ] of [
   [block,-4082.517,7389.588,-4067.74,7404.71,34.156,35.38],
   [table,-4082,7401,-4072.89,7405.87,27.253,28.17]
 ]){
   if(Math.hypot(p.x-oldX,p.y-oldY)>.01)continue;
   Object.assign(p,{x,y,z:mapZ,mapZ,gameZ,millGPS:true});
   if(known?.[p.id])known[p.id]=[known[p.id][0],x,y];
 }
 // Only transfer the catalogue illustration. Personal photos stay with their ID.
 if(block.img==='og6_easter-egg-044.webp'&&!table.img){
   table.img=block.img;
   delete block.img;
 }
}

// Only the five object elevations with matching keys and XY. No rooftop
// height is substituted for an object, or vice versa. Older edits and newer
// catalogues with another XY or an explicit gameZ keep their own heights.
const objectHeights=new Map([
 ['v_0xada38d42_-1988_-2161',[-1987.6,-2160.9,5.786980152130127]], // native_shop_region_f8877000_3164892382
 ['v_0xd8d1e843_-753_1783',[-752.7,1783.2,5.276994228363037]], // liquor_stores D8D1E843
 ['v_0x56b5fe57_1420_1321',[1419.7,1321,7.565281867980957]], // race_meet_ocean_beach
 ['safe_1770_677',[1769.7,677,3.2727200984954834]], // native_safe_45359d2b4680ade4
 ['arc_-2657_644',[-2657.2,643.9,3.20161509513855]] // native_world_entity_95ec1a3eb87bb6a1
]);
export function reviewMapPositions(items,known){
 locateMill(items,known);
 for(const p of items){
   // The old catalogue pin was outside. GPS at the pickup is under the
   // roof, so map surface and in-game navigation need different heights.
   if(p.id==='og6_collectible-card-002'&&Math.hypot(p.x+3558.163,p.y-8148.71)<.01&&
      (p.gameZ==null||Math.abs(p.gameZ-83.28684)<.01)){
     Object.assign(p,{x:-3552.47,y:8150.44,z:84.053,mapZ:84.053,gameZ:81.12});
     if(known?.[p.id])known[p.id]=[known[p.id][0],p.x,p.y];
   }
   const row=objectHeights.get(p.id);
   if(row&&p.gameZ==null&&Math.hypot(row[0]-p.x,row[1]-p.y)<.01)p.gameZ=row[2];
 }
}

// These two map estimates have no matching game position. Keep saved IDs
// and coordinates intact, separate from the confirmed pickups at the truck.
const forestEstimates=new Map([
 ['og6_hidden-package-139','og6_package'],['og6_meteorite-156','og6_meteorite']
]);
export function addFilterGroups(categories,items){
 const byId=new Map(categories.map(c=>[c.id,c]));
 const references=byId.get('jump_reference');
 if(references)for(const p of items){
   if(!forestEstimates.has(p.id)||forestEstimates.get(p.id)!==p.c||!byId.has(p.c))continue;
   byId.get(p.c).count--;
   references.count++;
   p.c=references.id;
   p.trackable=false;
   p.forestEstimate=true;
   delete p.img;
 }
 indexSharedPlaces(byId,items);
 const missions=byId.get('misiones');
 if(missions){
   const groups=new Map();
   for(const p of items){
     if(p.id==='og6_random-event-075'&&p.c==='og6_event'){
       // Keep the original event visible in old presets. Both categories
       // refer to the same saved location and the same in-game icon.
       p.extraCat=p.c;p.c=missions.id;
       missions.count++;
       p.shirley='home';
     }else if(p.id==='v_0x0eb9c7e8_-2479_-5973'&&p.c===missions.id){
       p.shirley='rum';
     }else if(p.id==='miss_cap1_keys_side'&&p.c==='perdibles'){
       p.shirley='warning';
       // The old photo shows Stefanie Gates. Keep the player's own photos.
       if(p.img==='bbda1297f664fa4a.jpg')delete p.img;
     }
     if(p.c!==missions.id)continue;
     const row=missionGroup(p.id)||missionGroup(p.alt?.id);
     if(!row)continue;
     if(!groups.has(row.id))groups.set(row.id,{...row,count:0});
     p.sf=row.id;
     groups.get(row.id).count++;
   }
   missions.subfilters=[...groups.values()].sort((a,b)=>a.order-b.order||a.id.localeCompare(b.id));
 }
 const gangs=byId.get('guaridas'),atm=byId.get('atms'),tow=byId.get('og6_towatm');
 if(gangs){
   const sections=new Map(gangSections.map(([key,label])=>{
     const id='gang_'+key;
     return [id,section(id,label)];
   }));
   for(const p of items)if(p.c==='guaridas'){
     p.sf=gangByPin.get(p.id)||gangByPin.get(p.alt?.id)||'gang_other';
     sections.get(p.sf).count++;
   }
   gangs.subfilters=[...sections.values()].filter(s=>s.count);
 }
 if(!atm||!tow)return;
 const standard=section('atm_standard','Standard ATMs|Обычные|普通取款机|Cajeros normales');
 const towable=section('atm_towable','Towable ATMs|Буксируемые|可拖走的取款机|Cajeros remolcables');
 // An ATM group and a towing action may share coordinates. Keep their IDs
 // and completion states independent. A dual-category pin counts only once.
 for(const p of items){
   if(p.c!=='atms'&&p.c!=='og6_towatm')continue;
   const sf=p.c==='og6_towatm'||p.extraCat==='og6_towatm'||groupsWithTowable.has(p.id)?towable:standard;
   p.trackable??=!!(byId.get(p.c)?.trackable||byId.get(p.extraCat)?.trackable);
   p.c='atms';
   if(p.extraCat==='atms'||p.extraCat==='og6_towatm')delete p.extraCat;
   p.sf=sf.id;
   sf.count++;
 }
 atm.count=standard.count+towable.count;
 atm.subfilters=[standard,towable];
 categories.splice(categories.indexOf(tow),1);
}

// Keep display-only artwork outside the published data. Both clients load
// these drawings alongside the native blips and the shared symbol palette.
export const filterIcons={};
function drawing(name,color,body){
 const icon=name+'-'+color.slice(1)+'.svg';
 filterIcons[icon]='data:image/svg+xml;base64,'+btoa(
   '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 32 32" stroke="#101626" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" fill="'+color+'">'+body+'</svg>');
 return {icon,color};
}
const blue='#9eb6f4',white='#f9f9f9',orange='#ffad79';
const golf=drawing('mini-golf',blue,
 '<ellipse cx="15" cy="25" rx="13" ry="5"/><path d="M11 25V2L29 8 15 14V25Z"/><circle cx="22" cy="21" r="3.5" fill="white"/>');
const pool=drawing('billiards',blue,
 '<circle cx="16" cy="16" r="14"/><circle cx="16" cy="16" r="10" fill="white"/><circle cx="16" cy="13" r="2.8"/><circle cx="16" cy="19" r="3.3"/>');
const wildlife=drawing('paw','#aa81de',
 '<path d="M16 13C12 13 4 22 6 26Q8 30 16 27Q24 30 26 26C28 22 20 13 16 13Z"/><ellipse cx="5" cy="13" rx="3" ry="4"/><ellipse cx="12" cy="7" rx="3" ry="4"/><ellipse cx="20" cy="7" rx="3" ry="4"/><ellipse cx="27" cy="13" rx="3" ry="4"/>');
const leisure=new Map([
 ['golf',drawing('golf-club',blue,'<path d="M22 2h5L15 25Q14 29 10 29H4V21H13Z"/><circle cx="24" cy="24" r="5" fill="white"/>')],
 ['cinema',drawing('cinema',blue,'<path d="M3 12V28H29V12ZM3 12 2 6 27 2 28 8ZM9 5l5 5M18 4l5 5M12 16l8 4-8 4Z"/>')]
]);
const swim=drawing('swimming',blue,'<circle cx="24" cy="10" r="5"/><path d="M3 19 13 13 7 10 2 12 4 6 10 4 25 19ZM2 23q4 4 7 0 4 4 7 0 4 4 7 0 4 4 7 0v5H2Z"/>');
const civic=new Map([
 ['hospital',drawing('hospital',orange,'<path d="M11 2H21V11H30V21H21V30H11V21H2V11H11Z"/>')],
 ['fire-station',drawing('fire',orange,'<path d="M13 2Q22 6 23 16L27 11C36 33 3 36 4 20L7 11 10 16Q16 10 13 2Z"/><path d="M16 16Q26 27 16 29Q7 27 16 16Z" fill="white"/>')]
]);
const train=drawing('train',white,'<path d="M9 22 4 30M23 22 28 30M7 27H25M6 5Q16 0 26 5V23H6ZM10 8H22V15H10ZM11 19H12M20 19H21"/>');
const ferry=drawing('ferry',white,'<path d="M8 15V7H24V15ZM16 7V2M2 17 16 12 30 17 25 26H7ZM16 13V22M3 29H29"/>');
const aircraft=drawing('aircraft',white,'<path d="M2 15 13 11 14 4 16 2 18 4 19 11 30 15V19L19 17 18 24 23 27V30L16 28 9 30V27L14 24 13 17 2 19Z"/>');
const transit=new Map([
 ['parking-garage',drawing('parking',white,'<rect x="3" y="3" width="26" height="26" rx="5"/><path d="M12 23V9H18A4 4 0 1 1 18 17H12" stroke-width="4" fill="none"/>')],
 ['vehicle-rental',drawing('rental',white,'<path d="M16 17a8 8 0 1 1 3 3L11 28H4V22H8V18H12Z"/><circle cx="22" cy="10" r="2"/>')],
 ['car-dealership',drawing('showroom',white,'<path d="M3 14 7 6H25L29 14V26H23V23H9V26H3ZM7 14H25M8 18H10M22 18H24"/>')]
]);
for(const n of [1,2,3,4,6,7,8,9,10,20,21,22,23,24,25,26,27,28,29,30,31,32,33,35,36,37,38,39,40,41,44]){
 transit.set('public-transport-'+String(n).padStart(3,'0'),train);
}
for(const n of ['005','011','012','013','014','015','016','017','018','019','047','048'])transit.set('public-transport-'+n,aircraft);
for(const n of ['034','045'])transit.set('public-transport-'+n,ferry);

// The race-site filter also contains the Top Fun drone starts. IDs stay
// identical in all languages, including the entry from Open GTA6 Map.
const droneSites=new Set([
 'v_0xe5a6d40c_-2677_3249','v_0xd8bb47df_-2864_781','v_0xc6b06619_-4225_923',
 'v_0x0112749f_-6477_490','v_0xaf48437d_1772_-887','v_0xcb58092b_36_135',
 'v_0xaa003741_-7413_5068','v_0xa412baa1_-2238_-3329','v_0x7363d940_-735_6164',
 'v_0x00ad684e_-3520_7559','v_0x5d0888ef_-5613_5045','v_0x99cb7e2c_1353_2246','og6_race-056'
]);
export function assignFilterIcons(categories,items,tow){
 const byId=new Map(categories.map(c=>[c.id,c]));
 // Reuse the exact registered drawings, including the tint, for records
 // imported without a hunting or legendary-animal symbol.
 function existing(sf,prefix){
   const p=items.find(p=>p.c==='pesca_caza'&&p.sf===sf&&p.ic?.startsWith(prefix));
   return p&&{icon:p.ic,color:p.fill||byId.get(p.c).color};
 }
 const sections=new Map([
   ['atms',{atm_standard:byId.get('atms'),atm_towable:tow}],
   ['arcades',{machines:byId.get('arcades'),pool,mini_golf:golf}],
   ['pesca_caza',{pesca:byId.get('pesca_caza'),caza:existing('caza','hunt-'),legendario:existing('legendario','star-'),animals:wildlife}],
   ['zonas_poi',{site_race:byId.get('og6_race'),site_range:byId.get('og6_range'),site_court:byId.get('og6_hoop')}]
 ]);
 for(const [key,group] of sections){
   for(const s of byId.get(key)?.subfilters||[])if(group[s.id]?.icon)s.icon=group[s.id].icon;
 }
 function artwork(p){
   // The Dino Golf venue and its challenge have separate progress. Two
   // other courses also belong to the landmark and activity filters.
   if(p.id==='v_0x5b2f2226_-4510_3830'||p.extraCat==='arcades'&&p.alsoSf==='mini_golf')return golf;
   if(p.c==='zonas_poi'&&p.sf==='site_race'&&droneSites.has(p.id))return byId.get('og6_drone');
   if(p.c==='bares_comida'&&p.id==='v_0x8f0fd7f0_1463_1754')return {icon:'blip_store_bar.png',color:byId.get(p.c).color};
   if(p.c==='og6_transport'){
     const code=p.id.slice(4);
     return transit.get(code)||transit.get(code.replace(/-\d+$/,''));
   }
   if(p.c==='og6_civic')return civic.get(p.id.slice(4).replace(/-\d+$/,''));
   if(p.c==='og6_leisure')return p.id==='v_0xb7c4c9dc_2015_1596'?swim:leisure.get(p.id.slice(4).replace(/-\d+$/,''));
   return sections.get(p.c)?.[p.sf];
 }
 for(const p of items){
   const style=artwork(p);
   if(style?.icon&&style!==byId.get(p.c)){
     p.ic=style.icon;
     p.fill=style.color;
   }
 }
 return filterIcons;
}
