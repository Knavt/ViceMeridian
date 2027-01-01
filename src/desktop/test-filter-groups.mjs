import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {merge,applyRevision,collect} from './collections.mjs';
import {installPack} from './packs.mjs';
import {groupMarkers,isProgressPoint} from './marker-groups.mjs';
import {addFilterGroups,assignFilterIcons,lookoutDetails,reviewMapPositions} from './filter-groups.mjs';
import {reviewedText,reviewedIds} from './marker-notes.mjs';
import {shirleyDetails} from './mission-groups.mjs';
import {assignSymbols,displaySymbol,symbolColor} from './symbols.mjs';
import nativeIcons from './native-icons.cjs';
import {toggleChoice,migrateAtms,restoreChoices} from './filter-selection.mjs';
import {markerIndex} from './map-index.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url));
const {pois,catalog}=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
const {aliases}=mergeAndInstall();
function mergeAndInstall(){
 const result=merge(pois,catalog.layer,catalog.tracker.weapons);
 applyRevision(pois,result,catalog.revision);
 installPack(pois,catalog.patch,new Set());
 return result;
}
const byId=rows=>new Map(rows.map(p=>[p.id,p]));
const {categories,items}=groupMarkers(pois.categories,pois.items);
const source=byId(categories),tracked=new Map(items.map(p=>[p.id,isProgressPoint(p,source)]));
const original=items.map(p=>[p.id,p.x,p.y,p.mapZ??p.z]);
const dual=items.filter(p=>p.c==='og6_towatm'&&p.extraCat==='atms');
const towIds=new Set(items.filter(p=>p.c==='og6_towatm').map(p=>p.id));
assert.equal(dual.length,8);
assert.equal(towIds.size,121);
for(const id of ['atm_-319_-1024','atm_-904_-108','atm_-665_-792','atm_-854_-989',
 'atm_1500_1827','atm_1515_1809','atm_1709_1348','atm_1595_418',
 'atm_1730_63','atm_1355_508','atm_-6965_325','atm_-1450_2783'])towIds.add(id);

addFilterGroups(categories,items);
const cats=byId(categories),points=byId(items);
assert.equal(cats.size,68);
assert(!cats.has('og6_towatm'));
assert.equal(points.size,12159);
assert.equal(aliases.size,2867);
{
 const known={...catalog.tracker.known,...catalog.revision.known};
 const tables={...catalog.tracker,lookup:{...catalog.tracker.lookup,...catalog.revision.lookup},known};
 const hoops=items.filter(p=>known[p.id]?.[0]==='hoop'),ids=new Set(points.keys());
 assert.equal(hoops.length,100);
 reviewMapPositions(hoops,known);
 const score=(hash,x,y,n=1)=>[...collect({playing:true,found:{[hash]:n},events:[[hash,x,y,['hoop']]]},tables,ids)];
 for(const [hash,num] of [[0xd5655260,'044'],[0xebbb7f0c,'045'],[0x37211822,'047']]){
   const p=points.get('og6_basketball-'+num);
   assert.deepEqual(score(hash,p.x,p.y),[p.id]);
   assert.deepEqual(score(hash,p.x,p.y,0),[]);
 }
 assert.deepEqual(score(0xd5655260,1281,1063.47),[],'Two possible hoops must stay ambiguous');
 for(const p of hoops)assert.deepEqual(score(0x12345678,p.x,p.y),[p.id],p.id);
 const id='og6_basketball-044';
 known[id]=['hoop',102,203];
 reviewMapPositions(hoops,known);
 assert.deepEqual(known[id],['hoop',102,203],'Keep a newer tracker position');
}
assert.deepEqual(items.map(p=>[p.id,p.x,p.y,p.mapZ??p.z]),original);
for(const id of reviewedIds()){
  const change=reviewedText(id);
  assert(points.has(id),id);
  for(const row of [change.notes,change.names,change.hints].filter(Boolean)){
    assert.equal(row.length,4,id);
    assert(row.every(v=>typeof v==='string'&&!v.includes('|')),id);
    assert(row.every(Boolean)||row===change.notes&&row.every(v=>v===''),id);
  }
}
for(const id of ['og6_magazine-124','og6_magazine-127','og6_magazine-136']){
  const {links,notes,names}=lookoutDetails(id);
  assert.equal(links.length,2);
  assert.equal(new Set([id,...links]).size,3);
  assert(links.every(k=>points.has(k)&&lookoutDetails(k).links.includes(id)));
  assert.equal(names.length,4);assert.equal(notes.length,4);
}
{
  const b='og6_easter-egg-044',t='og6_clothing-pickups-096';
  const mill=[{...points.get(b)},{...points.get(t)}],known={[b]:['easteregg',-4082.517,7389.588]};
  reviewMapPositions(mill,known);
  assert(mill[0].searchAliases.includes('Блок Марио'));
  assert(mill[1].searchAliases.includes('Стол Марио'));
  const pos=p=>[p.x,p.y,p.mapZ,p.gameZ,p.millLink,p.img];
  assert.deepEqual(pos(mill[0]),[-4067.74,7404.71,34.156,35.38,t,undefined]);
  assert.deepEqual(pos(mill[1]),[-4072.89,7405.87,27.253,28.17,b,b+'.webp']);
  assert.deepEqual(known[b],['easteregg',-4067.74,7404.71]);
  mill[0].x+=20;
  reviewMapPositions(mill,known);
  assert.equal(mill[0].x,-4047.74,'keep newer coordinates');
  assert.match(reviewedText(b).notes[1],/подпрыгните/);
  assert.match(reviewedText(t).notes[1],/фиолетовой/);
  const id='og6_collectible-card-002',card={...points.get(id)},at={[id]:['card',card.x,card.y]};
  const movedCard={...card,x:card.x+1},customZ={...card,gameZ:87.12};
  reviewMapPositions([card],at);
  reviewMapPositions([movedCard,customZ]);
  assert.deepEqual([card.x,card.y,card.mapZ,card.gameZ],[-3552.47,8150.44,84.053,81.12]);
  assert.deepEqual(at[id],['card',card.x,card.y]);
  assert.equal(movedCard.x,points.get(id).x+1);
  assert.equal(customZ.gameZ,87.12);
  assert.match(reviewedText(id).notes[1],/справа от стула/);
  const garage={...points.get('safe_1770_677')},moved={...garage,x:0},measured={...garage,gameZ:38};
  reviewMapPositions([garage,moved,measured]);
  assert.equal(garage.gameZ,3.2727200984954834);
  assert.equal(garage.mapZ,points.get(garage.id).mapZ);
  assert.equal(measured.gameZ,38);
  assert(moved.gameZ==null);
}
{
 const rows=items.map(p=>({...p})),testById=byId(rows);
 const known=structuredClone(catalog.tracker.known);
 reviewMapPositions(rows,known);
 const snapshot=rows.map(p=>[p.id,p.x,p.y,p.mapZ??p.z,p.gameZ]);
 reviewMapPositions(rows,known);
 assert.deepEqual(rows.map(p=>[p.id,p.x,p.y,p.mapZ??p.z,p.gameZ]),snapshot);
 for(const [id,x,y,mapZ,z] of [
   ['code_nancy_garage_6156',-4547.1474609375,7527.3525390625,6.088,2.8942720890045166],
   ['og6_meteorite-327',-8796.01,-6758.852,.2,-52.227386474609375],
   ['og6_meteorite-092',-8774.167,-6755.377,20.693,-43.16371154785156],
   ['og6_treasure-011',-7658.926,-854.645,.2,-25.219480514526367],
   ['v_0xaba2f237_-4700_-2460',-4700,-2460.5,1.5,2.2285919189453125],
   ['ec_lighthouse_mystery_c_896_6336',895.8,6335.9,1.5,-14.1]
 ]){
   const p=testById.get(id),old=points.get(id);
   assert.deepEqual([p.x,p.y,p.mapZ??p.z,p.gameZ],[x,y,mapZ,z],id);
   const custom=[{...old,x:old.x+1},{...old,gameZ:88}];
   const copy=structuredClone(custom);
   reviewMapPositions(custom);
   assert.deepEqual(custom,copy,id);
 }
 assert.deepEqual(known['og6_meteorite-327'],['meteorite',-8796.01,-6758.852]);
 assert.equal(testById.get('og6_meteorite-326').gameZ,points.get('og6_meteorite-326').gameZ);
}
for(const id of ['og6_hidden-package-139','og6_meteorite-156']){
 const p=points.get(id);
 assert.equal(p.c,'jump_reference');
 assert(p.forestEstimate&&!p.img&&!isProgressPoint(p,cats));
 assert(tracked.get(id));
 tracked.set(id,false);
}
const legacyBox=points.get('og6_yellow-loot-box-219');
assert.equal(legacyBox.c,'jump_reference');
assert(!legacyBox.sf&&!isProgressPoint(legacyBox,cats));
tracked.set(legacyBox.id,false);
assert.equal(cats.get('jump_reference').count,153);
assert.equal(cats.get('og6_loot').subfilters.find(row=>row.id==='yellow').count,1141);
{
 const checked=items.map(p=>({...p})),known=structuredClone(catalog.tracker.known);
 reviewMapPositions(checked,known);
 assert(!known[legacyBox.id]);
 const at=byId(checked);
 for(const [id,z] of Object.entries({'safe_-510_533':36.2,'safe_-1157_-763':1.9,'safe_-835_-804':2.2,
   'safe_-306_2151':2.2,'safe_-320_2149':2.9,'safe_1751_-218':122.3,'safe_1799_-489':3,
   'og6_random-event-916':-.2,'og6_street-food-191':3.2,'og6_yellow-loot-box-172':11.892330646514893,'og6_yellow-loot-box-182':12.728721618652344})){
   assert.equal(at.get(id).gameZ,z,id);
 }
 const deck=at.get('ec_driftwood_tent_-5910_-6159');
 assert.deepEqual([deck.x,deck.y,deck.mapZ],[-5927,-6148,2.252]);
}
for(const id of ['jump_reference','og6_package','og6_meteorite'])assert.equal(cats.get(id).count,items.filter(p=>p.c===id||p.extraCat===id).length);
assert.equal(points.get('og6_meteorite-072').c,'og6_meteorite');
assert.equal(points.get('og6_hidden-package-345').c,'og6_package');
const missions=cats.get('misiones');
const house=points.get('og6_random-event-075'),shop=points.get('v_0x0eb9c7e8_-2479_-5973');
const warning=points.get('miss_cap1_keys_side');
assert.equal(missions.count,197);
assert.equal(missions.subfilters.find(row=>row.id==='side_shirley').count,2);
assert.deepEqual([house.shirley,shop.shirley,warning.shirley],['home','rum','warning']);
assert.equal(house.extraCat,'og6_event');
assert.equal(house.c,'misiones');
assert.equal(house.sf,'side_shirley');
assert.equal(shop.sf,'side_shirley');
assert(!warning.img);
assert.equal(house.img,'og6_random-event-075.webp');
assert.equal(warning.c,'perdibles');
for(const p of [house,shop,warning]){
  const details=shirleyDetails(p.shirley);
  for(const texts of [details.names,details.notes,details.aliases])assert(texts.length===4&&texts.every(t=>t.trim()));
}
const houseCounts=markerIndex(items,p=>isProgressPoint(p,cats)).counts(new Set([house.id]));
assert.equal(houseCounts.trackFound,1);
assert.equal(houseCounts.catFoundCounts.og6_event,1);
assert.equal(houseCounts.catFoundCounts.misiones,1);
for(const [branch,groups,count] of [['main',5,99],['side',25,98]]){
 const rows=missions.subfilters.filter(sf=>sf.branch===branch);
 assert.equal(rows.length,groups);
 assert.equal(rows.reduce((n,s)=>n+s.count,0),count);
 for(const sf of rows){
   assert(sf.names.length===4&&sf.names.every(name=>name.trim()));
   assert.equal(items.filter(p=>p.c===missions.id&&p.sf===sf.id).length,sf.count);
 }
}
assert.deepEqual(items.map(p=>isProgressPoint(p,cats)),[...tracked.values()]);
const progress=markerIndex(items,p=>isProgressPoint(p,cats)).counts(new Set());
const cards=items.filter(p=>p.c==='og6_card');
assert.equal(progress.trackTotal-cards.length+cats.get('og6_card').size,11100);
assert.equal(items.length-progress.trackTotal,946);

const sizes=id=>Object.fromEntries(cats.get(id).subfilters.map(s=>[s.id,s.count]));
const old={cats:['og6_towatm']};
migrateAtms(old);migrateAtms(old);
assert.deepEqual(old,{cats:['atms'],sub:[['atms','atm_towable']]});
const both={cats:['atms','og6_towatm'],sub:[]};
migrateAtms(both);assert.deepEqual(both,{cats:['atms'],sub:[]});
const selected=new Set(old.cats),choices=restoreChoices([...old.sub,['guaridas',['unknown']]],cats);
assert.deepEqual([...choices],old.sub);
toggleChoice(selected,choices,'atms','atm_standard');
const snapshot=new Map(choices);
toggleChoice(selected,choices,'atms','atm_towable');
assert.deepEqual(snapshot.get('atms'),['atm_standard','atm_towable']);
assert.equal(choices.get('atms'),'atm_standard');
toggleChoice(selected,choices,'atms','atm_standard');
assert(!selected.has('atms')&&!choices.has('atms'));
assert.deepEqual(sizes('atms'),{atm_standard:340,atm_towable:133});
assert.deepEqual(sizes('guaridas'),{
 gang_king:3,gang_kolt:5,gang_m7:2,gang_polilla:2,gang_final:4,
 gang_s4s:5,gang_ptt:3,gang_guardia:3,gang_criminal:13,gang_other:3
});
for(const id of ['atms','guaridas']){
 const cat=cats.get(id),rows=items.filter(p=>p.c===id);
 assert.equal(cat.count,rows.length);
 assert.equal(cat.subfilters.reduce((n,s)=>n+s.count,0),rows.length);
 for(const s of cat.subfilters){
   assert.equal(s.names.length,4);
   assert(s.names.every(name=>name.trim()));
   assert.equal(s.count,rows.filter(p=>p.sf===s.id).length);
 }
}
assert.equal(cats.get('atms').count,473);
assert.equal(cats.get('guaridas').count,43);
assert.equal(sizes('arcades').mini_golf,3);
assert.equal(sizes('armas_unicas').other_weapon,69);
assert.equal(sizes('zonas_poi').site_race,30);
for(const id of ['arcades','armas_unicas','zonas_poi']){
 const all=items.filter(p=>p.c===id||p.extraCat===id);
 for(const p of all)assert(cats.get(id).subfilters.some(s=>s.id===p.sf||s.id===p.alsoSf),p.id);
 for(const s of cats.get(id).subfilters)assert.equal(s.count,all.filter(p=>p.sf===s.id||p.alsoSf===s.id).length,s.id);
}
assert.equal(points.get('v_0xa89e2559_-279_3736').sf,'site_other');
const lucia=points.get('miss_prol_lucia_pistol');
assert.deepEqual([lucia.ch,lucia.c,lucia.sf],['Prólogo','armas_unicas','other_weapon']);
for(const id of ['miss_prol_lucia_pistol','miss_cap2_roxy_smg','miss_cap2_baeluxe_smg','miss_cap2_baeluxe_bat','miss_cap4_raul_yacht_1','miss_cap4_raul_yacht_2']){
 const p=points.get(id);
 assert.equal(p.c,'armas_unicas',id);
 assert(!p.miss&&p.extraCat!==p.c,id);
}
assert.equal(points.get('miss_cap3_pete_rifle').sf,'Cap. 4');
assert.equal(points.get('miss_cap3_pete_plane').sf,'Cap. 4');
assert(!items.some(p=>p.c==='og6_towatm'||p.extraCat==='og6_towatm'||p.extraCat==='atms'));
for(const p of items.filter(p=>p.c==='atms')){
 assert.equal(p.trackable,tracked.get(p.id));
 assert.equal(p.sf,towIds.has(p.id)?'atm_towable':'atm_standard',p.id);
}
assert(dual.every(p=>p.sf==='atm_towable'&&!p.extraCat));

const [groups,operations]=Function(read('beta-story.js')+';return [vmStoryGroups,vmStoryOperations]')();
assert.equal(operations.length,39);
for(const [,key,,pin] of operations){
 const p=points.get(aliases.get(pin)||pin);
 assert.equal(p.sf,'gang_'+key.toLowerCase(),pin);
 assert.equal(cats.get('guaridas').subfilters.find(s=>s.id===p.sf).names.join('|'),groups[key]);
}
assert.equal(points.get('cmp_cmp_ptty_illegal_goods_store').sf,'gang_ptt');
assert.equal(points.get('v_0x8649cd48_-2951_-6370').trackable,false);
assert.equal(points.get('og6_gang-operation-046').sf,'gang_other');

// Confirm the same faction when a personal edit keeps a source pin separate.
const separate=[...aliases].filter(([id])=>id.startsWith('og6_gang-operation-'))
 .map(([id,primary])=>({id,primary,c:'guaridas'}));
addFilterGroups([{id:'guaridas'}],separate);
for(const p of separate)assert.equal(p.sf,points.get(p.primary).sf,p.id);

const before=JSON.stringify([categories,items]);
addFilterGroups(categories,items);
assert.equal(JSON.stringify([categories,items]),before);
// Check the displayed symbols after grouping, including every found variant.
const tow={id:'og6_towatm'};
const images=assignSymbols({categories:[...categories,tow],items},nativeIcons());
Object.assign(images,assignFilterIcons(categories,items,tow));
const icon=p=>p.ic||cats.get(p.c).icon;
for(const cat of categories){
 assert(images[cat.icon],cat.id);
 for(const section of cat.subfilters||[])if(section.icon)assert(images[section.icon],section.id);
}
for(const p of items){
 const file=icon(p);
 assert(images[file]&&images[displaySymbol(file,true)],p.id);
 assert.equal(symbolColor(file),p.fill||cats.get(p.c).color,p.id);
}
for(const [id,sf,count,prefix] of [
 ['arcades','pool',17,'billiards-'],['arcades','mini_golf',3,'mini-golf-'],
 ['pesca_caza','pesca',71,'fish-'],['pesca_caza','caza',14,'hunt-'],
 ['pesca_caza','legendario',111,'star-'],['pesca_caza','animals',9,'paw-'],
 ['zonas_poi','site_court',23,'ball-'],['zonas_poi','site_range',42,'blip_store_gun_range.']
]){
 const rows=items.filter(p=>p.c===id&&p.sf===sf||p.extraCat===id&&p.alsoSf===sf);
 const file=cats.get(id).subfilters.find(s=>s.id===sf).icon;
 assert.equal(rows.length,count,sf);
 assert(file.startsWith(prefix),sf);
 for(const row of rows)assert.equal(icon(row),file,row.id);
}
const raceSites=items.filter(p=>p.c==='zonas_poi'&&p.sf==='site_race');
assert.equal(raceSites.filter(p=>icon(p)===cats.get('og6_drone').icon).length,13);
for(const p of raceSites){
 const title=catalog.titles.pool[catalog.titles.ids[p.id]][0];
 assert.equal(icon(p),cats.get(/^Top Fun drones/i.test(title)?'og6_drone':'og6_race').icon,p.id);
}
for(const [id,totals] of [
 ['og6_civic',{blip_location_police_station:25,hospital:9,fire:18}],
 ['og6_transport',{bus:307,train:31,aircraft:12,ferry:2,blip_location_dock:19,rental:8,parking:42,showroom:8}],
 ['og6_leisure',{'golf-club':3,swimming:1,cinema:1}]
]){
 const counts={};
 for(const row of items.filter(p=>p.c===id)){
   const name=icon(row).replace(/(-[a-f0-9]{6})?\.(svg|png)$/,'');
   counts[name]=(counts[name]||0)+1;
 }
 assert.deepEqual(counts,totals,id);
}
assert.equal(icon(points.get('og6_public-transport-005')),'aircraft-f9f9f9.svg');
assert.equal(icon(points.get('og6_public-transport-009')),'train-f9f9f9.svg');
assert.equal(icon(points.get('v_0x8f0fd7f0_1463_1754')),'blip_store_bar.png');
assert.deepEqual(items.map(p=>[p.id,p.x,p.y,p.mapZ??p.z]),original);
const fixtures=[
 {id:'standard',c:'atms',x:1,y:2},
 {id:'tow',c:'og6_towatm',x:1,y:2},
 {id:'manual',c:'og6_towatm',trackable:false},
 {id:'unknown',c:'guaridas',n:'Kingfishers'}
];
addFilterGroups([{id:'guaridas'},{id:'atms',trackable:false},{id:'og6_towatm',trackable:true}],fixtures);
assert.deepEqual(fixtures.map(p=>p.sf),['atm_standard','atm_towable','atm_towable','gang_other']);
assert.deepEqual(fixtures.slice(0,3).map(p=>p.trackable),[false,true,false]);
console.log('PASS 197 mission pins, 153 optional locations, 43 gang locations, 39 operations, 340 regular and 133 towable ATM pins, 11100 goals');
