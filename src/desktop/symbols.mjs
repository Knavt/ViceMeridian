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
  art:['M7 12H23V29H7ZM9 12 12 7H19L21 12ZM13 7V3H18V7','M8 18h14M12 21v4M24 5l5-2M25 9l4 1','M10 15h9'],
  mural:['M5 4H27V28H5Z','M5 21l7-9 7 9 4-5 4 4M21 9h.1','M9 8h4'],
  scan:['M2 16Q16-3 30 16 16 35 2 16Z','M16 10a6 6 0 1 1-.01 0M2 9V4h6M24 4h6v5M2 23v5h6M24 28h6v-5','M14 14h.1'],
  meteor:['M29 3 24 21C21 33 3 31 3 19Q3 13 10 10Z','M12 13a6 6 0 1 1-.01 0M18 10l5-3M22 15l3-4','M8 18l2-2'],
  secret:['M16 3C23 3 28 11 28 18A12 11 0 0 1 4 18C4 11 10 3 16 3Z','M5 17l5-3 5 5 6-5 6 3','M10 10l3-3'],
  alien:['M3 12C3-1 29-1 29 12Q29 22 16 29 3 22 3 12Z','M8 12q5 1 5 6-5-1-5-6M24 12q-5 1-5 6 5-1 5-6M15 23h2','M9 8l4-2'],
  flamingo:['M3 14Q9 16 17 13L16 8Q16 2 23 2 29 2 29 10L24 8 21 8Q26 22 14 22 6 22 3 14Z','M11 21v8M16 22l5 2-5 5M23 5h.1','M9 17h5'],
  fish:['M3 9 10 13Q21 1 30 16 21 31 10 19L3 24Z','M22 10q-5 6 0 12M25 15h.1','M12 15l4-2'],
  hunt:['M10 12H22L29 10 25 17H22L19 27H13L10 17H7L3 10Z','M12 12 7 7V3M8 8 3 6M20 12l5-5V3M24 8l5-2M16 23h.1','M14 15h4'],
  anchor:['M14 12a5 5 0 1 1 4 0V22L23 20 21 17 29 15 28 22 26 21Q23 27 16 29 9 27 6 21L4 22 3 15 11 17 9 20 14 22Z','M16 7h.1M10 14h12'],
  diving:['M2 9Q15 6 26 9V16Q26 25 18 23L14 19 10 23Q2 24 2 16Z','M29 4v17q0 7-7 7h-5M5 14h18','M7 17v1M20 17v1'],
  plane:['M2 15 13 11 14 4 16 2 18 4 19 11 30 15V19L19 17 18 24 23 27V30L16 28 9 30V27L14 24 13 17 2 19Z','','M16 8v6'],
  chute:['M2 15A14 12 0 0 1 30 15Q26 12 22 15 16 12 10 15 6 12 2 15ZM12 24H20V30H12Z','M10 14q0-7 6-11 6 4 6 11M3 15l10 9M29 15l-10 9M10 15l5 9M22 15l-5 9'],
  ramp:['M3 25 24 14V25ZM6 8 21 5 20 2 29 6 23 14 22 10 7 13Z','','M15 22l6-3'],
  flag:['M6 4Q11 1 17 5T29 5V19Q23 23 17 19T6 18Z','M5 3v26M5 10q7-2 12 2t12 0M12 4v13M22 7v13'],
  drone:['M10 12H22V20H10ZM7 3a4 4 0 1 1-.01 0M25 3a4 4 0 1 1-.01 0M7 21a4 4 0 1 1-.01 0M25 21a4 4 0 1 1-.01 0','M10 10l3 3M22 10l-3 3M10 22l3-3M22 22l-3-3','M15 16h2'],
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
  portal:'bolt',perdibles:'warning',armas_unicas:'gun',saltos:'ramp',vuelo:'plane',saltos_base:'chute',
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
  const [shape,detail,light]=art[name];
  return '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="-1 -1 34 34" stroke-linejoin="round" stroke-linecap="round" stroke="#101626">'+
    '<path d="'+shape+'" fill="'+color+'" stroke-width="2.6"/>'+
    (detail?'<path d="'+detail+'" fill="none" stroke-width="2.4"/>':'')+
    (light?'<path d="'+light+'" fill="none" stroke="white" stroke-width="2" opacity=".9"/>':'')+'</svg>';
}

// Materialize the same small set of SVGs for both renderers. Only the in-memory
// presentation model changes. Personal pins, pack IDs and source data stay intact.
export function assignSymbols(db,categoryFill,itemFill) {
  const icons=Object.create(null), cats=new Map();
  function register(name,fill){
    const key=name+'-'+fill.slice(1)+'.svg';
    icons[key]??='data:image/svg+xml;base64,'+btoa(symbolSvg(name,fill));
    return key;
  }
  const override=file=>overrides[file?.replace(/^(blip|custom)_|\.(png|svg)$/g,'')];
  for(const cat of db.categories){
    const name=categories[cat.id],color=categoryFill(cat.id,cat.color);
    cat.icon=register(name,color);
    cats.set(cat.id,{name,color,icon:cat.icon});
  }
  for(const p of db.items){
    const cat=cats.get(p.c);
    const fill=p.c==='og6_safe'&&p.sf==='claves'?'#34d399':itemFill(p,cat.color);
    const key=register(override(p.ic)||cat.name,fill);
    if(key!==cat.icon)p.ic=key;
    else delete p.ic;
    if(p.inc)p.inc=p.inc.map(file=>register(override(file)||'pin',fill));
  }
  icons['waypoint.svg']='data:image/svg+xml;base64,'+btoa(symbolSvg('pin','#5aeafa'));
  return icons;
}
