// VISE GameUI.blip takes a stock fallback as sprite = vise.joaat(name).
// Custom SVG artwork has a separate key that includes its desktop tint.
// https://github.com/letilav0/VISE/blob/main/docs/ui/map.md
// https://github.com/letilav0/VISE/blob/main/scripts/lib/game_ui.luau
// Cross-checked names against https://sixstarmods.com/wiki/blips/ and data/icons.
// These are our choices for each layer, not a claim that GTA assigns a blip
// to every collectible. In particular SCOOP uses the game's cargo symbol.
const vmBetaSpriteLayers=new Map(Object.entries({
  og6_card:'collectible_card',og6_meteorite:'ambient_collectible_meteorite',
  og6_bottle:'collectible_bottle_message',og6_doubloon:'ambient_collectible_doubloons',
  og6_treasure:'collectible_kentons_treasure',og6_watch:'collectible_watch',
  og6_playlist:'collectible_playlist',og6_magazine:'collectible_magazine',
  og6_bookswap:'ambient_collectible_magazine',og6_clothing:'ambient_wardrobe',
  og6_package:'ambient_collectible',og6_flamingo:'drugs_pack',og6_loot:'ambient_treasure_chest',
  og6_scoop:'vehicle_cargo',og6_mural:'ambient_1010',og6_streetart:'ambient_ahol',
  og6_waink:'discoverables',secretos:'secret',pistas:'investigation',portal:'cell_tower',
  submarino:'ambient_collectible_underwater',perdibles:'expires_soon',
  veh_raros:'index_vehicles',og6_request:'vehicle_key',og6_transport:'location_train_station',
  og6_pickup:'ambient_weapon',armas_unicas:'index_weapons',armerias:'store_gun',
  og6_stunt:'activity_stunt_jump',jump_reference:'activity_stunt_jump',
  og6_bridge:'activity_bridge_flight',og6_knife:'activity_knife_flight',
  saltos_base:'activity_base_jump',og6_basejump:'ambient_parachute',
  og6_range:'activity_shooting_range',og6_race:'activity_racing',og6_drone:'activity_racing_drone',
  og6_hoop:'ambient_basketball_hoops',og6_meditation:'activity_meditation',
  og6_leisure:'index_activities',og6_bret:'bag_hunting',pesca_caza:'activity_hunting',
  arcades:'ambient_arcade',gimnasios:'activity_gym',misiones:'index_story',og6_event:'attention',
  og6_fence:'store_pawn',og6_smash:'cash_robbery',og6_kittylab:'location_synthetic_lab',
  guaridas:'location_gang_hideout',cajas_fuertes:'robbery_safe',og6_towatm:'robbery_atm',
  atms:'ambient_atm',bancos:'location_bank',empeno:'store_pawn',comercios:'store_convenience',
  talleres:'store_mod_vehicle',bares_comida:'store_food',clubes:'location_nightclub',
  ropa:'store_clothes',tatuajes:'store_tattoo',barberias:'store_barber',
  propiedades:'house',botes:'location_dock',combustible:'store_gas_station',
  helipads:'location_helipad',lugares:'ambient_landmark',zonas_poi:'index_activities',
  og6_civic:'ambient_info',og6_other:'marker_diamond'
}));
// A subcategory or source ID is meaningful only within its current layer.
// For example, several old hidden-package IDs now represent cards or SCOOP.
const vmBetaSpriteDetails=new Map(Object.entries({
  'atms/atm_towable':'robbery_atm',
  'talleres/motos':'store_mod_bike','talleres/paynspray':'store_paynspray','talleres/lavado':'store_car_wash',
  'empeno/joyeria':'store_jewelry','bancos/loan':'store_loans','ropa/zapatos':'store_shoe',
  'combustible/ev':'location_charge_station','botes/deposito':'impounded',
  'bares_comida/bar':'store_bar','bares_comida/licoreria':'store_liquor',
  'arcades/pool':'activity_pool','arcades/mini_golf':'activity_golf',
  'zonas_poi/site_race':'activity_racing','zonas_poi/site_range':'activity_shooting_range',
  'zonas_poi/site_court':'activity_basketball','og6_leisure/golf':'activity_golf',
  'og6_leisure/v_0xb7c4c9dc_2015_1596':'activity_swimming_pool',
  'propiedades/garage':'garage','og6_civic/police-station':'location_police_station',
  'og6_civic/hospital':'health','og6_transport/bus-stop':'location_bus_stop',
  'og6_transport/marina':'location_dock','og6_transport/vehicle-rental':'location_car_rental',
  'og6_transport/parking-garage':'parking','veh_raros/standout':'car_sports',
  'veh_raros/vehicle_spawn':'car','veh_raros/garaje':'garage',
  'pesca_caza/pesca':'activity_fishing','pesca_caza/legendario':'hunting_quality',
  'submarino/kenton':'collectible_kentons_treasure','pistas/snapmatic':'collectible_photo_op',
  'pistas/meteoritos':'ambient_collectible_meteorite','cajas_fuertes/claves':'lock',
  'og6_event/car-meet':'car_sports','og6_transport/car-dealership':'store_car_showroom',
  'misiones/side-mission':'index_story',
  'misiones/strangers':'mission_unknown','secretos/vice-city-portal':'cell_tower',
  'og6_clothing/clothing-souvenir':'store_clothes_souvenir','ropa/clothing-sportswear':'store_clothes_sports',
  'og6_request/wyman-car':'mission_wyman'
}));
// The current catalogue has 7 Moses and 19 Randy deliveries. Do not infer
// the client of a new delivery from the localized title or its model.
const vmBetaSpriteClients=new Map([
  ...['001','003','004','005','007','009','010'].map(id=>['og6_vehicle-request-'+id,'mission_moses']),
  ...['002','006','008','011','012','013','014','015','016','017','020','021','022','023','024','025','026','027','028']
    .map(id=>['og6_vehicle-request-'+id,'mission_randy'])
]);
// Preserve the reviewed per-point exceptions in symbols.mjs, e.g. shoe
// shops and branded restaurants. Do not forward arbitrary downloaded names.
const vmBetaSpriteExceptions=new Map(Object.entries({
  propiedades:['location_hotel'],armerias:['store_gun_range'],talleres:['store_mod_bike'],
  comercios:['store_electronics'],ropa:['store_shoe'],empeno:['store_jewelry'],
  bares_comida:['store_bar','store_liquor','store_food_burgershot','store_food_pollodiablo','store_food_tacobomb'],
  clubes:['store_bar','location_strip_club'],combustible:['location_charge_station'],botes:['impounded'],
  lugares:['location_hotel','store_mall','location_police_station'],
  pistas:['collectible_photo_op','ambient_collectible','ambient_treasure_chest','secret'],
  submarino:['collectible_kentons_treasure'],og6_civic:['location_police_station'],og6_transport:['location_dock']
}));
function vmBetaArtwork(file){
  return typeof file==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]*\.svg$/.test(file)?file.slice(0,-4):'';
}
function vmBetaSprite(p,file){
  const category=p?.c;
  const base=vmBetaSpriteLayers.get(category);
  if(!base)return '';
  // Only the explicit argument is the final desktop icon, after grouping
  // and tinting. Check the bundled PNGs rather than trusting a catalogue ID.
  const stock=typeof file==='string'&&/^(blip_[a-z0-9_]+)(?:-[A-Fa-f0-9]{6})?\.png$/.exec(file)?.[1];
  if(stock&&Object.hasOwn(nativeIcons,stock+'.png'))return stock;
  if(p.extraCat==='arcades'&&p.alsoSf==='mini_golf')return 'blip_activity_golf';
  // The desktop has already split the mixed race and transit groups by ID.
  // Forward only reviewed stock symbols, never the downloaded artwork name.
  if(category==='zonas_poi'){
    if(p.id==='v_0x5b2f2226_-4510_3830')return 'blip_activity_golf';
    if(p.sf==='site_race'&&p.ic==='drone-9eb6f4.svg')return 'blip_activity_racing_drone';
  }
  if(category==='og6_transport'){
    if(p.ic==='aircraft-f9f9f9.svg')return 'blip_plane';
    if(p.ic==='ferry-f9f9f9.svg')return 'blip_location_ferry';
  }
  if(category==='og6_civic'&&p.ic==='fire-ffad79.svg')return 'blip_emoji_fire';
  // Five clues use the same parcel drawing as hidden packages.
  if(category==='pistas'&&p.ic==='package-ffd464.svg')return 'blip_ambient_collectible';
  if(category==='og6_leisure'&&p.ic==='cinema-9eb6f4.svg')return 'blip_ambient_tv';
  if(category==='pesca_caza'&&p.sf==='animals')return 'blip_emoji_paw_prints';
  const id=typeof p.id==='string'?p.id:'';
  const source=id.startsWith('og6_')?id:p.alt?.id;
  const type=typeof source==='string'&&source.startsWith('og6_')?source.slice(4).replace(/-\d+$/,''):id;
  const client=category==='og6_request'&&vmBetaSpriteClients.get(id);
  const detail=vmBetaSpriteDetails.get(category+'/'+p.sf)||vmBetaSpriteDetails.get(category+'/'+type);
  const icon=typeof p.ic==='string'&&/^blip_([a-z0-9_]+)(?:-[a-f0-9]{6})?\.png$/.exec(p.ic)?.[1];
  const exact=vmBetaSpriteExceptions.get(category)?.includes(icon)&&icon;
  return 'blip_'+(client||detail||exact||base);
}
