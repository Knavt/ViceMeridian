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

// Object elevations with matching keys and XY. No rooftop
// height is substituted for an object, or vice versa. Older edits and newer
// catalogues with another XY or an explicit gameZ keep their own heights.
const objectHeights=new Map([
 // Leonida 2.0–3.1.1, matched by ID, model and XY. Optional fourth
 // value is the independent map surface at this pin (local mesh).
 ['safe_-510_533',[-509.8,533.3,36.2,41.6]],
 ['safe_-1157_-763',[-1157.2,-763.2,1.9,1.531]],
 ['safe_-835_-804',[-835.2,-804.5,2.2,28.732]],
 ['safe_-306_2151',[-305.6,2150.8,2.2,4.762]],
 ['safe_-320_2149',[-319.8,2149.1,2.9,4.533]],
 // Keep the current 3D clearance at the two roof edges.
 ['safe_1751_-218',[1751.2,-218,122.3]],
 ['safe_1799_-489',[1798.7,-489.2,3]],
 ['v_0xaba2f237_-4700_-2460',[-4700,-2460.5,2.2285919189453125]], // native-races: meeting points, not individual starts
 ['v_0x73e22a37_-2898_4820',[-2897.8,4820.3,23.290937423706055]],
 ['v_0xf13dbbb8_-4043_4690',[-4043.1,4690.2,32.863006591796875]],
 ['v_0x1b03afde_-3193_-3482',[-3193,-3481.8,5.672327995300293]],
 ['v_0x87db2458_673_-1839',[672.5,-1838.8,2.1082348823547363]],
 ['v_0xda361677_-6730_2340',[-6729.6,2339.7,17.617496490478516]],
 ['v_0x2b7c98dd_-637_1945',[-637,1944.5,2.43031907081604]],
 ['v_0x534de859_-3924_4988',[-3924.5,4988.3,18.471982955932617]],
 ['v_0x050b44da_-1448_6525',[-1448.5,6525.1,34.08365249633789]],
 ['v_0x09f8e7c5_-3136_6996',[-3136.3,6995.9,139.37245178222656]],
 ['v_0x4881b612_-1328_-424',[-1327.8,-423.7,3.636863946914673]],
 ['v_0xb0205e37_-6810_2245',[-6809.7,2244.6,18.649999618530273]],
 ['v_0xc36784c5_-6842_2203',[-6842,2203.1,18.74070167541504]],
 ['ec_snapmatic_mural_sb_1_1451_1338',[1451.3,1337.9,25.1]], // how_to: mural, ring and submerged body
 ['ec_bareknuckle_fight_01_-3063_4026',[-3054.1,4033.9,24.3]],
 ['ec_lighthouse_mystery_c_896_6336',[895.8,6335.9,-14.1]],
 ['og6_race-054',[-5766.703,6596.115,15.460344314575195]],
 ['og6_meteorite-092',[-8774.167,-6755.377,-43.16371154785156]], // underwater safe
 ['og6_treasure-011',[-7658.926,-854.645,-25.219480514526367]], // native-kenton-relics
 ['og6_treasure-012',[-7603.367,-865.973,-30.047306060791016]],
 ['og6_treasure-013',[-7623.073,-866.67,-31.947311401367188]],
 ['og6_treasure-014',[-7620.954,-878.253,-32.077301025390625]],
 ['og6_treasure-015',[-7090.714,-2542.023,-16.8970947265625]],
 ['og6_treasure-018',[-7100.774,-2574.639,-17.7390193939209]],
 ['og6_treasure-019',[-7076.669,-2578.723,-20.519166946411133]],
 ['og6_treasure-027',[-2795.174,-6888.559,-9.005938529968262]],
 ['og6_treasure-029',[-2782.992,-6900.339,-10.135479927062988]],
 ['og6_treasure-030',[-2796.338,-6904.019,-10.206244468688965]],
 ['og6_treasure-032',[-2763.622,-6920.155,-11.320533752441406]],
 ['og6_treasure-034',[-1870.834,-6998.302,-15.765254974365234]],
 ['og6_treasure-035',[-1880.925,-7013.382,-15.906311988830566]],
 ['og6_treasure-039',[-2641.497,-7152.968,-44.43618392944336]],
 ['og6_treasure-042',[-2650.88,-7159.928,-44.172847747802734]],
 ['og6_treasure-043',[-2614.238,-7159.771,-53.23601150512695]],
 ['og6_treasure-044',[-2625.067,-7165.522,-51.736572265625]],
 ['og6_treasure-045',[-2642.729,-7167.525,-48.22722244262695]],
 ['og6_treasure-046',[-3251.557,-7489.971,-10.930463790893555]],
 ['og6_treasure-047',[-3250.493,-7490.623,-10.993748664855957]],
 ['og6_treasure-048',[-3246.255,-7498.403,-11.041376113891602]],
 ['og6_treasure-049',[-3226.562,-7506.314,-10.985513687133789]],
 ['v_0xada38d42_-1988_-2161',[-1987.6,-2160.9,5.786980152130127]], // native_shop_region_f8877000_3164892382
 ['v_0xd8d1e843_-753_1783',[-752.7,1783.2,5.276994228363037]], // liquor_stores D8D1E843
 ['v_0x56b5fe57_1420_1321',[1419.7,1321,7.565281867980957]], // race_meet_ocean_beach
 ['safe_1770_677',[1769.7,677,3.2727200984954834]], // native_safe_45359d2b4680ade4
 ['arc_-2657_644',[-2657.2,643.9,3.20161509513855]], // native_world_entity_95ec1a3eb87bb6a1
]);
// [old X, old Y, new X, new Y, map surface, physical target].
// Retain the existing IDs, including the links to garage and save data.
const movedTargets=new Map([
 // Reviewed reading positions. The last value, when present, is the
 // previous pickup height of a pin that was on the wrong edition.
 ['og6_comics-007',[-631,1932,-628.318,1919.517,7.135,2.151396929519251]],
 ['og6_comics-008',[-5283,3586,-5287.39,3586.594,68.602,64.16799926757812]],
 ['og6_magazine-010',[1430.4,1747.2,1428.371,1746.726,20.093,6.2856950759887695]],
 ['og6_magazine-026',[-2348.8,-5520,-2350.699,-5517.653,4.944,5.473005771636963]],
 ['og6_magazine-027',[-2345.6,-5526.4,-2348.543,-5521.203,4.944,1.8539999723434448]],
 ['og6_magazine-040',[-2348.8,-5536,-2354.166,-5533.322,9.363,6.780832827091217]],
 ['og6_magazine-041',[-2361.6,-5529.6,-2348.922,-5526.094,9.921,6.730026841163635]],
 ['og6_magazine-045',[-2358.4,-5516.8,-2346.911,-5527.895,9.534,6.781321823596954]],
 ['og6_magazine-056',[-478,1218,-476.947,1236.336,26.85,7.643371820449829]],
 ['og6_magazine-057',[-476.947,1236.336,-469.313,1242.196,26.85,7.543767929077148,7.643371820449829]],
 ['og6_magazine-084',[-1414,2518,-1415.049,2520.427,18.969,13.739151954650879]],
 ['og6_magazine-102',[-1417,2518,-1415.881,2520.262,18.967,13.739151954650879]],
 ['og6_magazine-116',[-10,-952,-9.148,-920.047,193.256,183.78399255871773]],
 ['og6_magazine-128',[-6,-950,-15.34,-962.157,198.266,183.78361156582832]],
 ['og6_magazine-130',[1425,1745,1430.024,1746.55,20.093,7.05625307559967]],
 ['og6_magazine-142',[2013,1598,1992.937,1574.403,72.12,4.646153926849365]],
 ['og6_magazine-168',[-631.2,1926,-628.318,1919.517,7.135,2.151396929519251]],
 ['og6_random-event-916',[-6942,3530,-6948.7,3514,0.4,-0.2]],
 // Walkable deck at the camp, measured on the map mesh.
 ['ec_driftwood_tent_-5910_-6159',[-5909.9,-6159.2,-5927,-6148,2.252,null]],
 ['og6_street-food-191',[1590,298,1590.1,298.5,23.387,3.2]], // EBDE8FCE
 ['og6_yellow-loot-box-172',[-6388,4224,-6389.656253717162,4226.624006871498,15.775,11.892330646514893]],
 ['og6_yellow-loot-box-182',[-6390,4222,-6388.4277321885575,4224.468734589177,15.775,12.728721618652344]],
 ['code_nancy_garage_6156',[-4551.3,7519.9,-4547.1474609375,7527.3525390625,6.088,2.8942720890045166]],
 ['og6_meteorite-327',[-8767,-6798,-8796.01,-6758.852,0.2,-52.227386474609375]]
]);
// Two old event positions disagree with the verified court locations. The
// first also duplicates hoop 045, so neither end of that court matched.
const legacyHoops=new Map([
 ['og6_basketball-044',[1288.6,1063.47,1273.04,1063.47]],
 ['og6_basketball-047',[-2000,800,-2025.473,782.991]]
]);
// The desktop review applies to the original positions only. Keep the
// destination's game height separate from the visible map surface.
// Each pair is [X, Y, map Z, game Z] before and after the review.
const reviewedSites=new Map([
 ['v_0xa686a8f1_1963_-317',[[1963.2,-316.8,143.7,null],[1962.6673583984375,-315.1987609863281,131,128.64151000976562]]],
 ['v_0xd613e97e_-1154_-1995',[[-1154.4,-1995.1,96.7,null],[-1154.4,-1995.1,87.948,88.7]]],
 ['v_0xd4f31cf4_-1207_-1214',[[-1206.6,-1214.2,3,null],[-1206.6,-1214.2,9.853,3]]],
 ['v_0x169aaedf_-193_3995',[[-193.1,3994.7,19.2,null],[-193.1,3994.7,17.906,6.8]]],
 ['v_0xa86adefb_-2529_7934',[[-2529.1,7934,30.2,null],[-2529.1,7934,23.948,25.1]]],
 ['v_0xdcac365e_-2163_-772',[[-2163,-772,16.3,null],[-2163,-772,24.896,16.3]]],
 ['v_0x9d0866db_-2171_-700',[[-2170.6,-699.7,38.5,null],[-2170.6,-699.7,32.58,4.3]]],
 ['v_0x9d0866db_-2100_-700',[[-2100.4,-699.6,38.5,null],[-2100.4,-699.6,32.58,4.5]]],
 ['v_0xbcda90ec_-1100_947',[[-1100.2,947,6.6,null],[-1100.2,947,4.93,6.6]]],
 ['ec_tiger_cage_rooftop_0_-720_1319',[[-719.6,1320.6,13.5,null],[-719.6,1320.6,13.5,11.2]]],
 ['ec_snapmatic_mural_sb_1_1451_1338',[[1451.3,1337.9,44.1,25.1],[1451.3,1337.9,43.5,25.1]]],
 ['ec_rooftops_pigeon_keep_-1108_95',[[-1106,93.9,12.877,null],[-1106,93.9,12.877,14.3]]],
 ['ec_fairyhouse01_-5437_6592',[[-5436.8,6591.7,105,null],[-5436.8,6591.7,74.103,null]]],
 ['ec_res_holdout_shed_-3189_3751',[[-3189.2,3750.9,25.7,null],[-3189.2,3750.9,23.598,null]]],
 ['ec_apple_farm_main_dtl_-5834_5270',[[-5833.6,5269.5,69.7,null],[-5833.6,5269.5,77.8,null]]],
 ['ec_carving_-6956_3521',[[-6956.4,3520.8,1.8,null],[-6956.4,3520.8,0.498,null]]],
 ['ec_kudzu_house_02_vault_-4083_2037',[[-4082.7,2037,16.4,null],[-4082.7,2037,15.104,null]]],
 ['ec_sofaswing_-6459_3681',[[-6458.7,3679.7,7.77,null],[-6458.7,3679.7,7.77,9.7]]],
 ['ec_house_47_01_cloth_-3208_4077',[[-3207.9,4076.6,31.8,null],[-3207.9,4076.6,27.209,null]]],
 ['ec_homeless_gym_04_-4609_-3847',[[-4608.6,-3849.3,0.692,null],[-4608.6,-3849.3,0.692,1.1]]],
 ['ec_abandoned_car_ufo01_-4374_-2447',[[-4373.8,-2447.1,3.3,null],[-4373.8,-2447.1,2.926,null]]],
 ['ec_carg_cont_torture_01_-5298_-1781',[[-5297.4,-1780.7,1.669,null],[-5297.4,-1780.7,1.669,2]]],
 ['ec_backyard_wrestling_l_-2824_-3345',[[-2821.1,-3345.6,3.38,null],[-2821.1,-3345.6,3.38,4.9]]],
 ['ec_christmas_dog_house_-2788_-6145',[[-2788,-6144.6,16.4,null],[-2788,-6144.6,9.44,null]]],
 ['ec_drugisland_banner_do_-7973_-520',[[-7972.9,-519.9,4,null],[-7972.9,-519.9,1.495,null]]],
 ['ec_islands_camp_-4813_-4239',[[-4813.1,-4238.9,5.3,null],[-4813.1,-4238.9,5.081,null]]],
 ['ec_hunters01_-4129_-4843',[[-4128.8,-4843.2,1.6,null],[-4128.8,-4843.2,0.221,null]]],
 ['flt_283256267_-6727_-6579',[[-6727.1,-6579.4,5.1,null],[-6727.1,-6579.4,2.057,null]]],
 ['flt_1999414050_-2849_4304',[[-2849.5,4304,35.8,null],[-2849.5,4304,29.96,null]]],
 ['flt_3096208602_-1247_-1403',[[-1246.8,-1403,24.3,null],[-1246.8,-1403,23.188,null]]],
 ['flt_2192675947_1132_3255',[[1131.6,3254.6,4.1,null],[1131.6,3254.6,2.57,null]]],
 ['miss_cap3_pete_plane',[[-780,4373.6,20.4,null],[-780,4373.6,25.923,20.4]]],
 ['code_icegem_2532',[[-622.1,-182.7,16.4,null],[-614.304,-156.819,11.262,3.2975339889526367]]],
 ['code_covgari_0502',[[-306.8,2307.9,19,null],[-317.582,2306.969,6.904,3.468902111053467]]],
 ['og6_easter-egg-123',[[152,3381.1,2.496,null],[152,3381.1,2.496,2.7]]],
 ['og6_easter-egg-124',[[98.7,3566.9,2.387,null],[98.7,3566.9,6.964,2.8]]],
 ['og6_easter-egg-125',[[8,3414,2.717,null],[8,3414,2.717,2.6]]],
 ['v_0x4ac3eb03_-780_4374',[[-780,4373.6,20.4,null],[-780,4373.6,25.923,20.4]]],
 ['v_0xb349f375_-622_-183',[[-622.1,-182.7,16.4,null],[-622.1,-182.7,6.948,4.8]]],
 ['v_0x89602855_-307_2308',[[-306.8,2307.9,13.6,null],[-306.8,2307.9,9.41,5]]],
 ['og6_safe-149',[[-614.304,-156.819,1.569,3.2975339889526367],[-614.304,-156.819,11.262,3.2975339889526367]]],
]);
export function reviewMapPositions(items,known){
 locateMill(items,known);
 for(const p of items){
   const hoop=legacyHoops.get(p.id);
   if(hoop&&known?.[p.id]?.[0]==='hoop'){
     const [,x,y]=known[p.id];
     if(Math.hypot(x-hoop[0],y-hoop[1])<.01&&Math.hypot(p.x-hoop[2],p.y-hoop[3])<.01)
       known[p.id]=['hoop',p.x,p.y];
   }
   // The old catalogue pin was outside. GPS at the pickup is under the
   // roof, so map surface and in-game navigation need different heights.
   if(p.id==='og6_collectible-card-002'&&Math.hypot(p.x+3558.163,p.y-8148.71)<.01&&
      (p.gameZ==null||Math.abs(p.gameZ-83.28684)<.01)){
     Object.assign(p,{x:-3552.47,y:8150.44,z:84.053,mapZ:84.053,gameZ:81.12});
     if(known?.[p.id])known[p.id]=[known[p.id][0],p.x,p.y];
   }
   const target=movedTargets.get(p.id);
   if(target&&(p.gameZ==null||target[6]!=null&&Math.abs(p.gameZ-target[6])<.0001)&&
      Math.hypot(p.x-target[0],p.y-target[1])<.01){
     const [,,x,y,mapZ,gameZ]=target;
     Object.assign(p,{x,y,z:mapZ,mapZ,gameZ});
     if(known?.[p.id])known[p.id]=[known[p.id][0],x,y];
   }
   // The old Foiled trigger was attached to The Johnsons.
   if(p.id==='og6_magazine-077'&&known?.[p.id]&&
      Math.hypot(known[p.id][1]+5287.39,known[p.id][2]-3586.594)<.01)
     known[p.id]=['magazine',p.x,p.y];
   const row=objectHeights.get(p.id);
   if(row&&p.gameZ==null&&Math.hypot(row[0]-p.x,row[1]-p.y)<.01){
     p.gameZ=row[2];
     if(row[3]!=null)p.z=p.mapZ=row[3];
   }
   const pair=reviewedSites.get(p.id);
   if(pair){
     const [[oldX,oldY,surface,height],[x,y,mapZ,gameZ]]=pair;
     if(p.x===oldX&&p.y===oldY&&(p.mapZ??p.z)===surface&&(p.gameZ??null)===height){
       Object.assign(p,{x,y,z:mapZ,mapZ,gameZ});
       const hit=known?.[p.id];
       if(hit&&hit[1]===oldX&&hit[2]===oldY&&(x!==oldX||y!==oldY))known[p.id]=[hit[0],x,y];
     }
   }
   // A report without its own physical object must not win proximity matching.
   if(known&&p.id===unverifiedBox)delete known[p.id];
 }
}

// Preserve old IDs without counting or transmitting an unverified reward.
const unverifiedBox='og6_yellow-loot-box-219';
const forestEstimates=new Map([
 ['og6_hidden-package-139','og6_package'],['og6_meteorite-156','og6_meteorite']
]);
export function addFilterGroups(categories,items){
 const byId=new Map(categories.map(c=>[c.id,c]));
 const references=byId.get('jump_reference');
 if(references)for(const p of items){
   const forest=forestEstimates.has(p.id)&&forestEstimates.get(p.id)===p.c;
   const extraBox=p.id===unverifiedBox&&p.c==='og6_loot'&&p.sf==='yellow';
   if(!(forest||extraBox)||!byId.has(p.c))continue;
   const source=byId.get(p.c);
   source.count--;
   const child=source.subfilters?.find(s=>s.id===p.sf);
   if(child)child.count--;
   delete p.sf;
   references.count++;
   p.c=references.id;
   p.trackable=false;
   if(forest)p.forestEstimate=true;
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
