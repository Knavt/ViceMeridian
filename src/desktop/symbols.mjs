// Shared by the Windows WebView and the ViceNav catalog builder.
// Each drawing has a tinted silhouette, optional ink details and a glint.
// Keep the negative space outside the object clear even at the smallest zoom.
const art = {
  card:['M3 7 17 3 23 23 9 28ZM12 4 28 7 24 29 8 26Z','M19 10 23 16 17 21 14 15Z M12 23l9 2','M14 7l10 2'],
  scoop:['M2 8 22 5 30 9V24L10 27 2 23Z','M2 8l8 4 20-3M10 12v15M6 11v12M15 14v8M20 13v8M25 12v8','M5 8l16-2'],
  crate:['M3 10 15 4 29 9V23L17 29 3 24Z','M3 10l14 5 12-6M17 15v14M7 15l6 8M7 21l6-4M22 16v6','M10 7l13 5'],
  safe:['M5 4H26Q28 4 28 6V25H25V28H20V25H11V28H6V25H3V6Q3 4 5 4Z','M9 9v11M23 15a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0M18.5 15l4-4','M8 7h15'],
  package:['M4 9 14 4 28 8 29 22 18 28 4 24Z','M4 9l14 5 10-6M18 14v14M11 12v6M11 12l10-6','M7 20l5 2'],
  car:['M3 14 7 7Q8 5 11 5H21Q24 5 25 7L29 14V26H23V23H9V26H3Z','M8 13l2-5h12l2 5ZM12 19h8','M6 17l3 1M26 17l-3 1'],
  gun:['M2 7H25V5H28V14L25 15 28 26H20L18 20H12L10 14H2Z','M12 14h6l1 5M7 8v4M23 10h2','M11 10h7'],
  target:['M16 4A12 12 0 1 1 15.99 4','M16 2v7M16 23v7M2 16h7M23 16h7M16 12a4 4 0 1 1-.01 0','M8 10l2-2'],
  treasure:['M3 15Q3 6 9 6H23Q29 6 29 15V25H3Z','M4 15h24M10 7v8M22 7v8M14 15v5h4v-5','M7 22h4'],
  bottle:['M21 2 29 10 26 13 24 12 21 15Q22 18 19 21L11 29 3 21 11 13Q14 10 17 11L20 8 18 6Z','M10 16l6 6M20 8l4 4','M7 21l3-3'],
  coin:['M16 3A13 13 0 1 1 15.99 3','M16 8l6 8-6 8-6-8Z','M7 14q1-6 7-7'],
  watch:['M11 2H21L22 9A9 9 0 0 1 22 23L21 30H11L10 23A9 9 0 0 1 10 9Z','M16 7a9 9 0 1 1-.01 0M16 11v5l4 2','M11 14l1-2'],
  book:['M2 6Q10 4 16 9 22 4 30 6V25Q23 23 16 28 9 23 2 25Z','M16 9v18M6 11l5 1M6 16l5 1M21 12l5-1','M21 17l5-1'],
  magazine:['M8 2 28 7 23 30 3 25Z','M11 9l12 3-2 6-12-3ZM8 20l7 2','M11 6l12 3'],
  music:['M11 7 27 3V22C27 28 16 30 16 24Q16 19 22 19V11L15 13V25C15 31 3 32 3 26Q3 21 11 21Z','','M14 9l9-2'],
  art:['M7 12H23V29H7ZM9 12 12 7H19L21 12ZM13 7V3H18V7','M8 18h14M12 21v4','M10 15h9','M24 5l5-2M25 9l4 1'],
  mural:['M5 4H27V28H5Z','M5 21l7-9 7 9 4-5 4 4M21 9h.1','M9 8h4'],
  scan:['M2 16Q16-3 30 16 16 35 2 16Z','M16 10a6 6 0 1 1-.01 0','M14 14h.1','M2 9V4h6M24 4h6v5M2 23v5h6M24 28h6v-5'],
  meteor:['M29 3 24 21C21 33 3 31 3 19Q3 13 10 10Z','M12 13a6 6 0 1 1-.01 0M18 10l5-3M22 15l3-4','M8 18l2-2'],
  secret:['M16 3C23 3 28 11 28 18A12 11 0 0 1 4 18C4 11 10 3 16 3Z','M5 17l5-3 5 5 6-5 6 3','M10 10l3-3'],
  alien:['M3 12C3-1 29-1 29 12Q29 22 16 29 3 22 3 12Z','M8 12q5 1 5 6-5-1-5-6M24 12q-5 1-5 6 5-1 5-6M15 23h2','M9 8l4-2'],
  flamingo:['M3 14Q9 16 17 13L16 8Q16 2 23 2 29 2 29 10L24 8 21 8Q26 22 14 22 6 22 3 14Z','M23 5h.1','M9 17h5','M11 19v10M16 20l6 4-5 5'],
  fish:['M3 9 10 13Q21 1 30 16 21 31 10 19L3 24Z','M22 10q-5 6 0 12M25 15h.1','M12 15l4-2'],
  hunt:['M10 12H22L29 10 25 17H22L19 27H13L10 17H7L3 10Z','M12 12 7 7V3M8 8 3 6M20 12l5-5V3M24 8l5-2M16 23h.1','M14 15h4'],
  anchor:['M14 12a5 5 0 1 1 4 0V22L23 20 21 17 29 15 28 22 26 21Q23 27 16 29 9 27 6 21L4 22 3 15 11 17 9 20 14 22Z','M16 7h.1M10 14h12'],
  diving:['M2 9Q15 6 26 9V16Q26 25 18 23L14 19 10 23Q2 24 2 16Z','M29 4v17q0 7-7 7h-5M5 14h18','M7 17v1M20 17v1'],
  plane:['M2 15 13 11 14 4 16 2 18 4 19 11 30 15V19L19 17 18 24 23 27V30L16 28 9 30V27L14 24 13 17 2 19Z','','M16 8v6'],
  chute:['M2 15A14 12 0 0 1 30 15Q26 12 22 15 16 12 10 15 6 12 2 15ZM12 24H20V30H12Z','M10 14q0-7 6-11 6 4 6 11','','M3 14l11 11M29 14 18 25M16 13v11'],
  ramp:['M3 25 24 14V25ZM6 8 21 5 20 2 29 6 23 14 22 10 7 13Z','','M15 22l6-3'],
  flag:['M6 4Q11 1 17 5T29 5V19Q23 23 17 19T6 18Z','M5 10q7-2 12 2t12 0M12 4v13M22 7v13','','M5 4v25'],
  drone:['M10 12H22V20H10ZM7 3a4 4 0 1 1-.01 0M25 3a4 4 0 1 1-.01 0M7 21a4 4 0 1 1-.01 0M25 21a4 4 0 1 1-.01 0','','M15 16h2','M7 7l18 18M25 7 7 25'],
  ball:['M16 3A13 13 0 1 1 15.99 3','M3 16h26M16 3v26M6 7q11 9 0 18M26 7q-11 9 0 18'],
  yoga:['M16 3a4 4 0 1 1-.01 0M12 13H20L28 21 23 24Q31 28 22 29H10Q1 28 9 24L4 21Z','M11 20l-2 4 10 3M21 20l2 4-6 1'],
  lab:['M11 3H21V7H20V12L29 26Q30 29 26 29H6Q2 29 3 26L12 12V7H11Z','M9 18h14M13 23h.1M19 25h.1','M15 9v5'],
  pin:['M16 30Q4 19 4 13A12 11 0 1 1 28 13Q28 19 16 30Z','M16 8a5 5 0 1 1-.01 0'],
  bolt:['M18 2 4 19H14L11 30 28 12H18L22 2Z'],
  warning:['M14 4Q16 1 18 4L30 26H2Z','M16 11v6M16 22h.1'],
  star:['M16 2 20 11 30 12 22 19 25 29 16 23 7 29 10 19 2 12 12 11Z'],
  cash:['M2 8H30V24H2Z','M16 11a5 5 0 1 1-.01 0M6 15v2M26 15v2','M5 11h3'],
  atm:['M4 3H26V29H4Z','M9 8h12v7H9ZM9 21h13M11 25h8','M12 11h3'],
  bank:['M2 11 16 3 30 11V14H2ZM4 24H28V28H4ZM7 14H25V24H7Z','M12 15v8M20 15v8M16 9h.1'],
  shop:['M5 12H27V27H5ZM3 12 6 4H26L29 12Q29 19 23 15 17 19 16 15 11 19 9 15 3 19 3 12Z','M10 27v-7h6v7M10 12l1-7M22 12l-1-7','M19 20h4'],
  bag:['M6 10H26L29 28H3ZM11 10Q11-3 21 10Z','M11 10V8Q16-2 21 8V10','M9 15v6'],
  house:['M2 15 16 3 30 15H26V28H6V15Z','M13 27v-9h6v9','M7 14l9-7'],
  tower:['M5 29V8H15V3H25V29Z','M10 13v2M10 20v2M16 13v2M16 20v2M21 8v2M21 15v2M21 22v2'],
  arcade:['M6 11Q16 8 26 11L30 24Q29 30 22 24L19 21H13L9 25Q1 30 2 23Z','M7 16h6M10 13v6M21 17h.1M25 14h.1','M13 10l2-4h5'],
  gym:['M2 12H6V7H11V14H21V7H26V12H30V20H26V25H21V18H11V25H6V20H2Z','M6 11v10M26 11v10'],
  gang:['M5 8Q16-2 27 8L29 18 23 22 22 28H10L9 22 3 18Z','M9 13l4 2-3 2ZM23 13l-4 2 3 2ZM14 24v3M18 24v3','M10 8l4-2'],
  jewel:['M2 12 9 4H23L30 12 16 28Z','M2 12h28M10 12l6 16 6-16-6-8Z'],
  wrench:['M27 4 21 10 16 6 20 2Q10 1 11 13L3 22Q0 28 8 29L19 18Q30 20 27 4Z','M7 24h.1','M11 19l5-5'],
  shirt:['M3 9 11 4Q16 11 21 4L29 9 26 16 23 14V28H9V14L6 16Z','','M12 23h8'],
  scissors:['M8 18a5 5 0 1 1-.01 0M24 18a5 5 0 1 1-.01 0M11 19 25 3 22 11 14 22ZM21 19 7 3 10 11 18 22Z'],
  heart:['M16 28 4 16Q-1 5 10 5 14 5 16 10 22 0 28 8 32 14 26 19Z','','M7 13q0-4 3-4'],
  burger:['M3 13Q4 4 16 4T29 13ZM4 21H28Q28 28 23 28H9Q4 28 4 21ZM3 15H29V20H3Z','M10 15l5 4 5-4','M10 9l2-1M18 8h2'],
  bar:['M3 5H29L16 20ZM15 20H17V26H23V29H9V26H15Z','M9 11h14M16 10l6-8'],
  fuel:['M5 27V6Q5 3 8 3H18Q21 3 21 6V27Z','M9 8h8v6H9ZM21 16q4 0 4 5t4 0V11L25 7M3 28h20','M9 20h4'],
  camera:['M3 9H10L12 5H20L22 9H29V26H3Z','M16 12a5.5 5.5 0 1 1-.01 0M25 13h.1','M14 16l1-1'],
  police:['M4 6 16 2 28 6V15Q28 24 16 30 4 24 4 15Z','M16 8l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1Z'],
  key:['M15 14A7 7 0 1 1 19 18L9 28H3V22H7V18H11Z','M21 9h.1'],
  bus:['M5 5Q16 1 27 5V26H24V29H20V26H12V29H8V26H5Z','M9 9h14v8H9ZM10 22h.1M22 22h.1','M11 6h10'],
  mask:['M3 7Q16 12 29 7V16Q29 24 21 21L16 18 11 21Q3 24 3 16Z','M8 14l4 1M24 14l-4 1'],
  hammer:['M3 9 11 2 21 12 13 19ZM14 17 18 13 30 25 26 29Z','M6 7l10 10']
};

const categories = {
  portal:'bolt',perdibles:'warning',armas_unicas:'gun',jump_reference:'warning',helipads:'plane',saltos_base:'chute',
  secretos:'secret',submarino:'diving',pistas:'meteor',cajas_fuertes:'safe',guaridas:'gang',veh_raros:'car',
  pesca_caza:'fish',atms:'atm',arcades:'arcade',armerias:'gun',bancos:'bank',empeno:'jewel',talleres:'wrench',
  propiedades:'house',ropa:'shirt',barberias:'scissors',tatuajes:'heart',gimnasios:'gym',bares_comida:'burger',
  comercios:'shop',combustible:'fuel',botes:'anchor',clubes:'bar',misiones:'star',lugares:'tower',zonas_poi:'pin',
  og6_shop:'shop',og6_safehouse:'house',og6_food:'burger',og6_building:'tower',og6_transport:'bus',
  og6_leisure:'ball',og6_civic:'police',og6_bank:'bank',og6_store:'mask',og6_fence:'jewel',
  og6_card:'card',og6_package:'package',og6_event:'warning',og6_gang:'gang',og6_payday:'cash',
  og6_smash:'hammer',og6_race:'flag',og6_arcade:'arcade',og6_spawn:'car',og6_pickup:'gun',
  og6_stunt:'ramp',og6_easteregg:'secret',og6_bottle:'bottle',og6_clothing:'shirt',og6_safe:'safe',
  og6_meteorite:'meteor',og6_treasure:'treasure',og6_basejump:'chute',og6_hoop:'ball',og6_bookswap:'book',
  og6_drone:'drone',og6_fishing:'fish',og6_knife:'plane',og6_magazine:'magazine',og6_mural:'mural',
  og6_playlist:'music',og6_range:'target',og6_special:'car',og6_towatm:'atm',og6_bridge:'plane',
  og6_request:'key',og6_waink:'scan',og6_flamingo:'flamingo',og6_hunting:'hunt',og6_other:'pin',
  og6_loot:'crate',og6_meditation:'yoga',og6_streetart:'art',og6_watch:'watch',og6_unique:'gun',
  og6_scoop:'scoop',og6_doubloon:'coin',og6_underwater:'diving',og6_kittylab:'lab',og6_bret:'target'
};
const overrides = {
  store_gun_range:'target',store_gun:'gun',store_mod_vehicle:'wrench',store_mod_bike:'wrench',
  store_paynspray:'wrench',store_convenience:'shop',store_barber:'scissors',store_clothes:'shirt',
  store_food:'burger',store_bar:'bar',store_shoe:'bag',activity_gym:'gym',store_tattoo:'heart',
  store_pawn:'jewel',store_jewelry:'jewel',location_bank:'bank',store_liquor:'bottle',store_gas_station:'fuel',
  store_food_burgershot:'burger',store_food_pollodiablo:'burger',store_food_tacobomb:'burger',
  store_electronics:'shop',location_monument:'tower',location_strip_club:'heart',location_nightclub:'bar',
  location_charge_station:'bolt',location_gang_hideout:'gang',impounded:'car',location_hotel:'house',
  location_police_station:'police',ambient_collectible:'package',collectible_photo_op:'camera',
  ambient_collectible_meteorite:'meteor',secret:'secret',ambient_treasure_chest:'treasure',
  rarecar:'car',ufo:'alien',flamingo:'flamingo',collectible_kentons_treasure:'treasure',
  fishing:'fish',hunting:'hunt',legendary:'star',collectible_card:'card',robbery_safe:'safe'
};

export function symbolSvg(name, color) {
  if(!Object.hasOwn(art,name)||!/^#[0-9a-f]{6}$/i.test(color))throw Error('Invalid map symbol '+name+' '+color);
  const [shape,detail,light,lines]=art[name];
  return '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="-1 -1 34 34" stroke-linejoin="round" stroke-linecap="round" stroke="#101626">'+
    // Thin parts outside the silhouette need both coloured ink and an outline.
    (lines?'<path d="'+lines+'" fill="none" stroke-width="4.4"/><path d="'+lines+'" fill="none" stroke="'+color+'" stroke-width="2"/>':'')+
    '<path d="'+shape+'" fill="'+color+'" stroke-width="2.6"/>'+
    (detail?'<path d="'+detail+'" fill="none" stroke-width="2.4"/>':'')+
    (light?'<path d="'+light+'" fill="none" stroke="white" stroke-width="2" opacity=".9"/>':'')+'</svg>';
}

// Use an exact game pictogram when available. A generic source icon
// (e.g. the gym for a race) is not a match. Keep the SVG for those groups.
const gameCategories=new Map([
  ['ambient_arcade','arcades'],
  ['store_gun','armerias'],
  ['ambient_atm','atms og6_towatm'],
  ['location_bank','bancos og6_bank'],
  ['store_barber','barberias'],
  ['activity_gym','gimnasios'],
  ['location_gang_hideout','guaridas og6_gang'],
  ['index_story','misiones'],
  ['activity_bridge_flight','og6_bridge'],
  ['location_helipad','helipads'],
  ['collectible_card','og6_card'],
  ['ambient_collectible_doubloons','og6_doubloon'],
  ['secret','og6_easteregg secretos'],
  ['ambient_treasure_chest','og6_loot'],
  ['ambient_collectible_meteorite','og6_meteorite'],
  ['store_gun_range','og6_range'],
  ['robbery_safe','og6_safe cajas_fuertes'],
  ['activity_stunt_jump','og6_stunt'],
  ['collectible_kentons_treasure','og6_treasure'],
  ['ambient_collectible_underwater','og6_underwater submarino'],
  ['store_clothes','ropa'],
  ['store_tattoo','tatuajes'],
  ['location_dock','botes'],
  ['store_paynspray','talleres'],
  ['store_pawn','empeno og6_fence'],
  ['store_gas_station','combustible'],
  ['store_convenience','comercios og6_store'],
  ['store_food','bares_comida og6_food'],
  ['house','propiedades og6_safehouse'],
  ['location_nightclub','clubes'],
].flatMap(([file,keys])=>keys.split(' ').map(key=>[key,'blip_'+file+'.png'])));
const gameTypes=new Map([
  ['store_gun','ammu-nation'],
  ['ambient_arcade','arcade'],
  ['ambient_atm','atm towable-atm'],
  ['location_bank','bank'],
  ['store_bar','bar'],
  ['store_food','cafe-takeout food-and-drink street-food'],
  ['collectible_card','collectible-card'],
  ['store_convenience','convenience-store'],
  ['ambient_collectible_doubloons','doubloon'],
  ['store_electronics','electronics phone-store'],
  ['location_charge_station','ev-charger'],
  ['store_shoe','footwear'],
  ['location_gang_hideout','gang-compound'],
  ['store_gas_station','gas-station'],
  ['activity_gym','gym'],
  ['store_barber','haircut'],
  ['location_helipad','helipad'],
  ['store_liquor','liquor-store'],
  ['location_dock','marina'],
  ['ambient_collectible_meteorite','meteorite'],
  ['location_nightclub','nightclub'],
  ['store_paynspray','pay-n-spray'],
  ['location_police_station','police-station'],
  ['store_gun_range','shooting-range'],
  ['index_story','side-mission'],
  ['activity_stunt_jump','stunt-jump'],
  ['store_tattoo','tattoo'],
  ['activity_bridge_flight','under-the-bridge'],
  ['ambient_collectible_underwater','underwater'],
  ['store_mod_vehicle','vehicle-mod-shop'],
].flatMap(([file,keys])=>keys.split(' ').map(key=>[key,'blip_'+file+'.png'])));
const gameItems=new Map([
  ['robbery_safe','code_belpoint_dock_1578 code_blanc_giroux_1632 code_burg_pelican_80085'],
  ['robbery_safe','code_burg_sub_80085 code_casa_empeno_1680 code_covgari_0502 code_donovan_0104'],
  ['robbery_safe','code_fleeca_oceanbeach_9283 code_icegem_2532 code_kingfishers_dock_6769'],
  ['robbery_safe','code_kowalski_1282 code_legendary_jewelry_7468 code_richardson_jewelry_6815'],
  ['robbery_safe','code_rococo_rich_5853 code_roval_7256 code_shady_grove_mall_0161 code_skala_2407'],
  ['store_clothes','og6_clothing-007 og6_clothing-008 og6_clothing-009 og6_clothing-014 og6_clothing-015'],
  ['store_clothes','og6_clothing-016 og6_clothing-017 og6_clothing-018 og6_clothing-019 og6_clothing-020'],
  ['store_clothes','og6_clothing-022 og6_clothing-024 og6_clothing-025 og6_clothing-026 og6_clothing-027'],
  ['store_clothes','og6_clothing-028 og6_clothing-029 og6_clothing-030 og6_clothing-031 og6_clothing-033'],
  ['store_clothes','og6_clothing-034 og6_clothing-035 og6_clothing-036 og6_clothing-037 og6_clothing-038'],
  ['store_clothes','og6_clothing-039 og6_clothing-040 og6_clothing-041 og6_clothing-042'],
  ['store_food_burgershot','og6_food-and-drink-016 og6_food-and-drink-024 og6_street-food-192'],
  ['store_food_pollodiablo','og6_food-and-drink-020 og6_food-and-drink-025 og6_food-and-drink-029 og6_food-and-drink-033'],
  ['store_food_pollodiablo','og6_street-food-184'],
  ['store_food_tacobomb','og6_food-and-drink-026 og6_food-and-drink-028 og6_food-and-drink-032'],
  ['location_hotel','og6_landmark-007 og6_landmark-063 og6_safehouse-004 v_0x105bf018_1772_-201'],
  ['location_hotel','v_0x3bb760c3_1928_1867 v_0x3d215ac2_1960_1571 v_0x43ba6882_1673_1812 v_0x4a7523ba_1915_416'],
  ['location_hotel','v_0x60bccb4d_-4238_7338 v_0x6764947f_-3028_-4114 v_0x70c234ce_1964_-270'],
  ['location_hotel','v_0x716df5c8_-5152_-3125 v_0xa6c23ac3_1916_575 v_0xa9bf2eb0_-947_-930'],
  ['location_hotel','v_0xaf41f043_1926_969 v_0xb0dbc094_-6809_3962 v_0xb5adc506_-1140_-972'],
  ['location_hotel','v_0xca9f8abe_-735_-462 v_0xcb7bfc2a_1929_1821 v_0xda19f32c_-4952_-3526'],
  ['location_hotel','v_0xdc06d4ef_-5326_3443 v_0xdc06d4ef_-5366_3490 v_0xdcc3d74d_1952_862'],
  ['location_hotel','v_0xe407b875_-2806_4514 v_0xfc486849_-4059_741'],
  ['store_mall','og6_landmark-013 v_0x5b2dda9c_-792_-253'],
  ['location_strip_club','og6_nightclub-002 og6_nightclub-003'],
  ['house','og6_safehouse-003 og6_safehouse-005 v_0x33d5374f_-467_1232 v_0x4fdf20e8_-2350_-5537'],
  ['house','v_0xe8e19f36_-29_-939'],
  ['store_pawn','og6_smash-n-grab-004 og6_smash-n-grab-005 og6_smash-n-grab-009 og6_smash-n-grab-014'],
  ['store_pawn','og6_smash-n-grab-018 og6_smash-n-grab-020 og6_smash-n-grab-027'],
  ['store_jewelry','og6_smash-n-grab-007 og6_smash-n-grab-012 og6_smash-n-grab-013 og6_smash-n-grab-015'],
  ['store_jewelry','og6_smash-n-grab-025 og6_smash-n-grab-026 og6_smash-n-grab-029 og6_smash-n-grab-030'],
  ['store_jewelry','og6_smash-n-grab-032'],
  ['store_mod_bike','og6_vehicle-mod-shop-008 og6_vehicle-mod-shop-013'],
  ['location_police_station','v_0x045d4402_-2645_-3518 v_0xaeda53cf_-1276_-1415 v_0xfefda97b_-793_804'],
].flatMap(([file,keys])=>keys.split(' ').map(key=>[key,'blip_'+file+'.png'])));
// Legacy blips that describe a different service.
const preferDrawing=new Set([
  'v_0x73d70265_-278_-44','v_0xac8494b7_-2767_769','v_0x4c89ea30_-6859_297',
  'v_0x9d8ef090_-280_51','v_0xd6e83e46_-322_3960','v_0x1fb0d2b1_275_512',
  'v_0x885bc2a2_-2793_792','v_0x2535651f_-307_5','v_0x8a812fb9_-269_-49',
  'v_0xe5e040a8_-1778_-82','v_0x34ac0d68_-2032_1147','v_0xab510062_-56_1934',
  'v_0x290b13ef_-1985_198','v_0x6f238bcf_-596_1886','v_0xad1f8b5c_-1705_-2177',
  'v_0x220f3734_1570_1310','v_0x198039bd_-2388_-5858','v_0x0213e27a_1807_505',
  'v_0x03d58b59_-303_-15','v_0x2cf35049_-2782_736','v_0x557589b8_1689_1243',
  'v_0x41638674_-266_-44','v_0xbe78ee15_-2178_-5768','v_0xfc09488a_1845_1312',
  'v_0xe5780132_-3171_-6654','v_0x5fe498ba_-1212_17','v_0x32799967_-6250_-690',
  'v_0x2cd14432_-310_32','v_0xa12e9333_-2780_787','v_0x47bd0bef_-312_3',
  'v_0xec515c51_-308_-6','v_0xb1015c40_-322_154','v_0x380b7111_-2942_-6400',
  'v_0x3cc94b50_-214_-69','v_0x9263f619_1845_1349','v_0x36847191_-6372_3572',
  'ec_failed_launch_debris_-5420_7892','ec_failed_launch_debris_-5927_7658','ec_failed_launch_debris_-4831_7892',
  'ec_failed_launch_debris_-4225_7815','ec_yardsale_signs_01a_-6328_2823','ec_yardsale_signs_01b_-6456_3289',
  'ec_yardsalekeys_poster__-2120_-5585','ec_yardsalekeys_poster__-2138_-5398','ec_yardsalekeys_poster__-2319_-5804',
  'og6_street-food-190'
 ]);

// Normal HUD colours: https://kerosene.gg/research/world/blip-styles/
// Specific uses on the map take precedence over generic styles. The last
// accents are for guide-only places, alerts and codes with no distinct blip.
const purple='#aa81de',blue='#9eb6f4',pink='#ff74a6',teal='#22e8cd',
  yellow='#ffd464',gold='#fab708',service='#d9e6f9',white='#f9f9f9',
  money='#49ac59',mint='#b9e6b9',car='#5ecdff',secret='#a6edaf',
  code='#54edb1',landmark='#ffad79',flamingo='#ff80b7';
const layers=new Map(),masks=new Map();
function group(color,ids,blips=''){
  for(const id of ids.split(' '))layers.set(id,color);
  for(const name of blips.split(' '))if(name)masks.set('blip_'+name+'.png',color);
}
group(purple,'saltos_base og6_stunt og6_knife og6_bridge og6_basejump',
  'activity_stunt_jump activity_bridge_flight');
group(purple,'submarino pesca_caza og6_underwater og6_hunting og6_fishing og6_bret og6_kittylab og6_meditation og6_event',
  'ambient_collectible_underwater collectible_kentons_treasure');
group(blue,'gimnasios arcades og6_arcade og6_race og6_drone og6_hoop og6_leisure og6_range',
  'activity_gym ambient_arcade store_gun_range');
group(yellow,'og6_card og6_meteorite og6_doubloon og6_package og6_scoop og6_magazine og6_treasure og6_bottle og6_bookswap og6_playlist og6_watch',
  'collectible_card ambient_collectible_meteorite ambient_collectible_doubloons ambient_collectible discoverables');
group(yellow,'guaridas og6_gang veh_raros og6_special','location_gang_hideout');
group(gold,'armas_unicas og6_unique og6_loot','ambient_treasure_chest');
group(teal,'propiedades botes og6_safehouse helipads','ambient_house house location_dock location_helipad waypoint');
group(pink,'portal misiones og6_streetart og6_mural','index_story mission_unknown collectible_photo_op');
group(pink,'ropa tatuajes barberias og6_clothing','store_barber store_clothes store_shoe store_tattoo');
group(money,'bancos og6_bank og6_payday og6_smash og6_store og6_towatm','location_bank store_jewelry');
group(mint,'empeno og6_fence cajas_fuertes og6_safe','store_pawn robbery_safe ambient_safe');
group(service,'armerias talleres bares_comida comercios combustible clubes atms og6_food og6_shop',
  'ambient_atm location_charge_station location_hotel location_nightclub location_strip_club store_bar store_convenience store_electronics store_food store_food_burgershot store_food_pollodiablo store_food_tacobomb store_gas_station store_gun store_liquor store_mall store_mod_bike store_mod_boat store_mod_vehicle store_paynspray');
group(white,'og6_transport og6_pickup','impounded marker_diamond');
group(car,'og6_spawn og6_request');
group(secret,'secretos og6_easteregg','secret');
group(landmark,'lugares og6_building og6_civic','location_monument location_police_station');
group(flamingo,'og6_flamingo');
group('#ff8189','perdibles');
group('#70daf1','pistas og6_waink');
group('#bdcde1','zonas_poi og6_other jump_reference');

// A single mask may represent both an ordinary ATM and a towable one, or
// a dive site and a treasure. Include the tint in the cache key in that case.
const variant=(file,color)=>file.replace(/(-[0-9a-f]{6})?\./,'-'+color.slice(1)+'.');
const completed=new Map();
for(const file of ['blip_activity_stunt_jump.png','blip_activity_bridge_flight.png',
  variant('plane.svg',purple),variant('chute.svg',purple),variant('ramp.svg',purple)]){
  completed.set(file,variant(file,white));
}
for(const file of ['blip_location_bank.png',variant('cash.svg',money)]){
  completed.set(file,variant(file,mint));
}
export function displaySymbol(file,found){
  return found&&completed.get(file)||file;
}
export function symbolColor(file,fallback){
  if(!file)return fallback;
  const color=masks.get(file);
  if(color)return color;
  const hex=/-([0-9a-f]{6})\.(?:svg|png)$/.exec(file);
  if(!hex)return fallback;
  masks.set(file,'#'+hex[1]);
  return '#'+hex[1];
}

function itemColor(p,file,name,base){
  if(file==='blip_ambient_atm.png'&&p.c==='og6_towatm')return money;
  if(file==='blip_collectible_kentons_treasure.png'&&p.c==='og6_treasure')return yellow;
  if(file==='blip_store_convenience.png'&&p.c==='og6_store')return money;
  if(file==='blip_robbery_safe.png'&&p.sf==='claves')return code;
  if(file==='blip_store_pawn.png'&&(p.c==='og6_smash'||p.alt?.id?.startsWith('og6_smash-n-grab-')))return money;
  if(file)return symbolColor(file,base);
  if(name==='flamingo')return flamingo;
  if(name==='alien')return secret;
  if(name==='package')return yellow;
  if(p.c==='pesca_caza'&&p.sf==='legendario')return gold;
  if((p.c==='og6_special'||p.c==='veh_raros')&&p.id.startsWith('og6_vehicle-spawn-'))return car;
  if(p.c==='og6_other'){
    if(/^og6_(car-meet|shipwreck|strangers)-/.test(p.id))return purple;
    if(p.id.startsWith('og6_wyman-car-'))return car;
    if(p.id.startsWith('og6_car-dealership-'))return service;
    if(p.id.startsWith('og6_waink-'))return layers.get('og6_waink');
  }
  return base;
}

// The catalog contains 64px transparent blips, some with their own outline.
// Add contrast only to silhouettes that otherwise disappear over roads.
export function symbolCanvas(img,file){
  const canvas=document.createElement('canvas');
  const size=96;
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(img,0,0,size,size);
  if(!file.endsWith('.png'))return canvas;
  const pixels=ctx.getImageData(0,0,size,size),rgba=pixels.data;
  const color=symbolColor(file),tint=color?parseInt(color.slice(1),16):0xffffff;
  const r=(tint>>16)/255,g=((tint>>8)&255)/255,b=(tint&255)/255;
  let dark=0,light=0;
  for(let i=0;i<rgba.length;i+=4){
    // Check the original ink, before teal or purple reduces the red channel.
    if(rgba[i+3]>=140){
      if(rgba[i]<55)dark++;
      if(rgba[i]>180)light++;
    }
    rgba[i]*=r;rgba[i+1]*=g;rgba[i+2]*=b;
  }
  if(color)ctx.putImageData(pixels,0,0);
  if(dark>45&&light>20)return canvas;
  const mask=document.createElement('canvas');
  mask.width=mask.height=size;
  const ink=mask.getContext('2d');
  ink.drawImage(canvas,0,0);
  ink.globalCompositeOperation='source-in';
  ink.fillStyle=dark>light?'white':'#101626';
  ink.fillRect(0,0,size,size);
  ctx.globalCompositeOperation='destination-over';
  for(let i=0;i<16;i++){
    const angle=Math.PI*i/8;
    ctx.drawImage(mask,4*Math.cos(angle),4*Math.sin(angle));
  }
  ctx.globalCompositeOperation='source-over';
  return canvas;
}

function nativeItem(p){
  if(preferDrawing.has(p.id)||p.ic?.startsWith('custom_'))return;
  const item=gameItems.get(p.id)||gameItems.get(p.alt?.id);
  if(item)return item;
  if(p.ic?.startsWith('blip_'))return p.ic;
  if(p.c==='cajas_fuertes'&&p.sf==='cofres')return 'blip_ambient_treasure_chest.png';
  const type=id=>id?.startsWith('og6_')&&gameTypes.get(id.slice(4).replace(/-\d+$/,''));
  return type(p.id)||type(p.alt?.id)||gameCategories.get(p.c);
}

export function assignSymbols(db,native) {
  const icons=Object.create(null), cats=new Map();
  function register(file,name,fill){
    if(file&&Object.hasOwn(native,file)){
      const key=fill===symbolColor(file,fill)?file:variant(file,fill);
      icons[key]=native[file];
      return key;
    }
    const key=name+'-'+fill.slice(1)+'.svg';
    icons[key]??='data:image/svg+xml;base64,'+btoa(symbolSvg(name,fill));
    return key;
  }
  const override=file=>overrides[file?.replace(/^(blip|custom)_|\.(png|svg)$/g,'')];
  for(const cat of db.categories){
    const name=categories[cat.id],color=layers.get(cat.id)??cat.color;
    cat.color=color;
    cat.icon=register(gameCategories.get(cat.id),name,color);
    cats.set(cat.id,{name,color,icon:cat.icon});
  }
  for(const p of db.items){
    const cat=cats.get(p.c);
    const file=nativeItem(p);
    const name=override(p.ic)||cat.name;
    const fill=itemColor(p,file,name,cat.color);
    const key=register(file,name,fill);
    if(fill!==cat.color)p.fill=fill;
    else delete p.fill;
    if(key!==cat.icon)p.ic=key;
    else delete p.ic;
    if(p.inc)p.inc=p.inc.map(file=>register(file,override(file)||'pin',symbolColor(file,fill)));
  }
  register('blip_waypoint.png','pin',teal);
  // Only a handful of icons change colour with progress. Prepare each once.
  for(const [file,done] of completed){
    if(!icons[file])continue;
    if(file.endsWith('.png'))icons[done]=icons[file];
    else register(null,file.split('-')[0],symbolColor(done));
  }
  return icons;
}
