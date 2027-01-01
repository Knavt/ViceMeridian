// node src/desktop/beta-symbols-test.cjs
// Offline test: use the same marker merge and icon assignment as the desktop.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {merge,applyRevision}=require('./collections.mjs'),{installPack}=require('./packs.mjs');
const {assignSymbols}=require('./symbols.mjs');
const {groupMarkers}=require('./marker-groups.mjs'),{addFilterGroups}=require('./filter-groups.mjs');
const {catalog,pois:db}=require('../../.github/scripts/database.cjs').build(path.resolve(__dirname,'../..'),{});
const merged=merge(db,catalog.layer,catalog.tracker.weapons);
applyRevision(db,merged,catalog.revision);
installPack(db,catalog.patch,new Set());
const native=require('./native-icons.cjs')();
const desktop=groupMarkers(db.categories,db.items.map(p=>({...p})));
addFilterGroups(desktop.categories,desktop.items);
assignSymbols(db,native);

const code=fs.readFileSync(path.join(__dirname,'beta-symbols.js'),'utf8');
const {sprite,artwork,layers,details,clients,exceptions}=new Function('nativeIcons',code+
  ';return {sprite:vmBetaSprite,artwork:vmBetaArtwork,layers:vmBetaSpriteLayers,details:vmBetaSpriteDetails,clients:vmBetaSpriteClients,exceptions:vmBetaSpriteExceptions}')(native);
// Reviewed names from https://sixstarmods.com/wiki/blips/ beyond the
// project's existing stock icon filenames. These are identifiers only.
const extra=String.raw`
  activity_base_jump activity_basketball activity_fishing activity_golf activity_hunting
  activity_knife_flight activity_meditation activity_pool activity_racing activity_racing_drone
  activity_shooting_range activity_swimming_pool ambient_1010 ambient_ahol ambient_basketball_hoops
  ambient_collectible_magazine ambient_info ambient_landmark ambient_parachute ambient_wardrobe
  ambient_weapon attention bag_hunting car car_sports
  cash_robbery cell_tower collectible_bottle_message collectible_magazine collectible_playlist
  collectible_watch drugs_pack expires_soon garage health
  hunting_quality index_activities index_vehicles index_weapons investigation
  location_bus_stop location_car_rental location_synthetic_lab location_train_station
  lock mission_moses mission_randy mission_wyman parking
  robbery_atm store_car_showroom store_car_wash store_clothes_souvenir store_clothes_sports
  store_loans vehicle_cargo vehicle_key plane location_ferry emoji_fire ambient_tv emoji_paw_prints
`.trim().split(/\s+/);
const allowed=new Set([...Object.keys(native).map(f=>f.slice(0,-4)),...extra.map(s=>'blip_'+s)]);
for(const key of [...layers.values(),...details.values(),...clients.values(),...[...exceptions.values()].flat()]){
  assert(allowed.has('blip_'+key),'unreviewed GTA sprite '+key);
}
assert.deepEqual(new Set(layers.keys()),new Set(db.categories.map(c=>c.id)));
const names=new Set();
for(const p of db.items){
  const name=sprite(p);
  assert.match(name,/^blip_[a-z0-9_]{1,58}$/,p.id);
  assert(allowed.has(name),p.id+' → '+name);
  assert.equal(sprite({...p,n:'unrelated translated display name'}),name);
  names.add(name);
}
const rows=new Map(db.items.map(p=>[p.id,p]));
for(const [id,client] of clients){
  const p=rows.get(id);
  assert.equal(p.c,'og6_request');
  assert.match(p.n,client==='mission_moses'?/Moses|Мозес/i:/Randy|Рэнди/i);
  assert.equal(sprite(p),'blip_'+client);
}
for(const [c,key] of Object.entries({
  og6_scoop:'vehicle_cargo',og6_loot:'ambient_treasure_chest',og6_card:'collectible_card',
  og6_stunt:'activity_stunt_jump',og6_bridge:'activity_bridge_flight',og6_knife:'activity_knife_flight',
  og6_meteorite:'ambient_collectible_meteorite',og6_kittylab:'location_synthetic_lab',
  og6_mural:'ambient_1010',og6_streetart:'ambient_ahol',og6_towatm:'robbery_atm'
})){
  const points=db.items.filter(p=>p.c===c);
  assert(points.length);
  assert(points.every(p=>sprite(p)==='blip_'+key),c);
}
assert.equal(sprite({c:'propiedades',alt:{id:'og6_garage-004'}}),'blip_garage');
assert.equal(sprite({c:'og6_transport',id:'og6_bus-stop-211'}),'blip_location_bus_stop');
assert.equal(sprite({c:'og6_request',id:'og6_wyman-car-001'}),'blip_mission_wyman');
assert.equal(sprite({c:'og6_request',id:'og6_vehicle-request-999'}),'blip_vehicle_key');
assert.equal(sprite({c:'pesca_caza',sf:'pesca'}),'blip_activity_fishing');
assert.equal(sprite({c:'bares_comida',ic:'blip_store_food_burgershot-fff000.png'}),'blip_store_food_burgershot');
assert.equal(sprite({c:'og6_card',id:'og6_garage-001',ic:'blip_store_bar.png'}),'blip_collectible_card');
assert.equal(sprite({c:'og6_scoop',ic:'blip_not_in_game.png'}),'blip_vehicle_cargo');
assert.equal(sprite({c:'og6_scoop'},'blip_not_in_game.png'),'blip_vehicle_cargo');
assert.equal(sprite({c:'propiedades',sf:'garage'},'blip_house-AB1234.png'),'blip_house');
assert.equal(artwork('Mini-Golf-9EB6f4.svg'),'Mini-Golf-9EB6f4');
for(const file of [null,undefined,{},1,'','.svg','blip_house.png','../scan.svg','scan.svg.js','scan.svg?x=1']){
  assert.equal(artwork(file),'');
}
for(const p of [null,{}, {c:'constructor'}, {c:'__proto__'}, {c:'unknown',ic:'blip_store_bar.png'}])assert.equal(sprite(p),'');
console.log(db.items.length+' markers · '+layers.size+' categories · '+names.size+' stock sprite names');

// Run the exact desktop colour resolver, including per-item overrides and mapped icons.
const page=fs.readFileSync(path.join(__dirname,'ui/index.html'),'utf8');
const getSource=(a,b)=>{const start=page.indexOf(a),end=page.indexOf(b,start);assert.ok(start>=0&&end>start);return page.slice(start,end)};
const {symbolColor,displaySymbol}=require('./symbols.mjs');
const byCat=new Map(db.categories.map(c=>[c.id,c]));
const readRGB=new Function('foundSet','catById','displaySymbol','symbolColor',
 getSource('function pinIcon(item,cat','function getIconEntry(')+'\n'+getSource('function vmBetaColor(p)','function vmBetaSnapshot()')+'\nreturn vmBetaColor;')(new Set(),byCat,displaySymbol,symbolColor);
const colors=new Map();
for(const p of db.items){
 const rgb=readRGB(p);const cat=byCat.get(p.c);
 assert.equal(rgb,parseInt(symbolColor(displaySymbol(p.ic||cat.icon,false),p.fill||cat.color).slice(1),16),p.id);
 assert(Number.isInteger(rgb)&&rgb>0&&rgb<=0xffffff);
 colors.set(rgb,1+(colors.get(rgb)||0));
 if(['og6_card','og6_meteorite'].includes(p.c))assert.equal(rgb,0xffd464,p.id);
 if(['og6_stunt','og6_bridge','og6_knife'].includes(p.c))assert.equal(rgb,0xaa81de,p.id);
}
assert(colors.size>=10);
console.log('Verified RGB palette on all markers:',colors.size,'colours',Object.fromEntries([...colors].map(([rgb,count])=>[rgb.toString(16),count])));

// Check the Windows view after the two ATM layers have become subfilters.
const markerUI=fs.readFileSync(path.join(__dirname,'marker-ui.js'),'utf8');
const {assignFilterIcons}=require('./filter-groups.mjs');
const {icons,order}=new Function('assignSymbols','nativeIcons','assignFilterIcons',
 markerUI.slice(markerUI.indexOf('function vmDesktopSymbols('),markerUI.indexOf('async function preloadIcons('))+
 'return {icons:vmDesktopSymbols,order:vmOrderAtmPins}')(assignSymbols,native,assignFilterIcons);
const sources=icons(desktop.categories,desktop.items);
const desktopCats=new Map(desktop.categories.map(c=>[c.id,c]));
const scanPins=[],clues=[];
const stocks=new Set(),drawings=new Set();
let png=0,svg=0,corrected=0;
for(const p of desktop.items){
 const icon=displaySymbol(p.ic||desktopCats.get(p.c).icon,false);
 const fallback=sprite(p),name=sprite(p,icon);
 assert(allowed.has(name),p.id+' → '+name);
 // Jump reference markers are excluded by vmBetaSnapshot.
 if(p.c==='jump_reference')continue;
 if(icon.endsWith('.png')){
   const original=icon.replace(/-[0-9a-f]{6}\.png$/i,'.png');
   assert.equal(name+'.png',original,p.id);
   assert.equal(sources[icon],native[original],p.id);
   assert.equal(artwork(icon),'',p.id);
   if(name!==fallback)corrected++;
   stocks.add(name);
   png++;
 }else{
   const key=artwork(icon);
   assert.equal(key+'.svg',icon,p.id);
   assert.match(sources[icon],/^data:image\/svg\+xml;base64,/,p.id);
   assert.equal(name,fallback,p.id);
   drawings.add(key);
   svg++;
 }
 // The stock magnifier is only a fallback for scanners without custom art.
 assert.equal(name==='blip_discoverables',icon==='scan-70daf1.svg',p.id);
 if(icon==='scan-70daf1.svg')scanPins.push(p);
 if(p.c==='pistas'){
   const expected=icon==='package-ffd464.svg'?'blip_ambient_collectible':
     icon==='meteor-70daf1.svg'?'blip_ambient_collectible_meteorite':icon.replace(/\.png$/,'');
   assert.equal(name,expected,p.id+' → '+icon);
   clues.push(icon);
 }
}
assert.equal(desktop.items.find(p=>p.id==='og6_yellow-loot-box-219').c,'jump_reference');
assert.deepEqual([png,svg,png+svg],[6049,6013,12062]);
assert.deepEqual([stocks.size,drawings.size,corrected],[48,54,252]);
require('./render-game-icons.cjs')(drawings,sources).catch(err=>{console.error(err);process.exitCode=1});
console.log(png+' stock PNG markers · '+svg+' SVG markers · '+corrected+' corrected stock fallbacks');
assert.deepEqual(scanPins,desktop.items.filter(p=>p.c==='og6_waink'));
assert.equal(scanPins.length,131);
assert.equal(scanPins.filter(p=>p.sf==='no_flusher').length,4);
assert.equal(clues.length,25);
assert.equal(clues.filter(icon=>icon==='blip_ambient_collectible.png').length,10);
for(const [icon,expected] of Object.entries({
  'mini-golf':'activity_golf',drone:'activity_racing_drone',aircraft:'plane',ferry:'location_ferry',
  hospital:'health',fire:'emoji_fire',train:'location_train_station',paw:'emoji_paw_prints',
  cinema:'ambient_tv',swimming:'activity_swimming_pool',billiards:'activity_pool'
})){
  const pins=desktop.items.filter(p=>p.ic?.startsWith(icon+'-'));
  assert(pins.length,icon);
  for(const p of pins)assert.equal(sprite(p),'blip_'+expected,p.id);
}
const golf=desktop.categories.find(c=>c.id==='arcades').subfilters.find(s=>s.id==='mini_golf');
const courses=desktop.items.filter(p=>p.sf===golf.id||p.alsoSf===golf.id);
assert.equal(courses.length,3);
const dinoVenue=desktop.items.find(p=>p.id==='v_0x5b2f2226_-4510_3830');
assert.equal(dinoVenue.ic,golf.icon);
assert.equal(dinoVenue.sf,'site_other');
assert.equal(desktop.items.filter(p=>p.ic===golf.icon).length,courses.length+1);
assert.match(sources[golf.icon],/^data:image\/svg\+xml;base64,/);
for(const p of courses){
 assert.equal(p.ic,golf.icon,p.id);
 assert.equal(displaySymbol(p.ic,true),golf.icon,p.id);
 assert.equal(sprite(p),'blip_activity_golf',p.id);
 assert.equal(readRGB(p),0x9eb6f4,p.id);
}
const atm=desktop.categories.find(c=>c.id==='atms');
assert(!desktop.categories.some(c=>c.id==='og6_towatm'));
const standard=desktop.items.filter(p=>p.c==='atms'&&p.sf==='atm_standard');
const towable=desktop.items.filter(p=>p.c==='atms'&&p.sf==='atm_towable');
assert.deepEqual([atm.count,standard.length,towable.length],[473,340,133]);
assert.equal(towable.filter(p=>rows.get(p.id).c==='og6_towatm').length,121);
assert.notEqual(towable[0].ic,atm.icon);
assert.equal(sources[towable[0].ic],native['blip_ambient_atm.png']);
assert.equal(sources[atm.icon],native['blip_ambient_atm.png']);
for(const p of [...standard,...towable]){
 const tow=p.sf==='atm_towable';
 assert.equal(sprite(p),tow?'blip_robbery_atm':'blip_ambient_atm',p.id);
 assert.equal(readRGB(p),tow?0x49ac59:0xd9e6f9,p.id);
 assert.equal(symbolColor(displaySymbol(p.ic||atm.icon,true)),tow?'#49ac59':'#d9e6f9',p.id);
}
for(const key of ['poi','it']){
 const other={c:'bancos'},selected=standard[1],hovered=towable[1];
 const pins=[towable[0],other,selected,standard[0],hovered,towable[2],standard[2]].map(p=>({[key]:p}));
 order(pins,selected,hovered);
 assert.deepEqual(pins.map(row=>row[key]),[standard[0],other,selected,standard[2],hovered,towable[0],towable[2]]);
}
