// Run from any directory: node src/desktop/beta-album-test.cjs
// Exercises the same source fragment and catalogue as the desktop build.
// Uses anonymous, in-memory profiles only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..');
const {merge,applyRevision}=require('./collections.mjs'),{installPack}=require('./packs.mjs');
const {catalog,pois:db}=require('../../.github/scripts/database.cjs').build(root,{});
const merged=merge(db,catalog.layer,catalog.tracker.weapons);
applyRevision(db,merged,catalog.revision);
installPack(db,catalog.patch,new Set());
const canonical=id=>merged.aliases.get(id)||id;
const lookup={...catalog.tracker.lookup,...catalog.revision.lookup};
const weapons={...catalog.tracker.weapons,...catalog.tracker.inventory};
const data=require('./beta-album.json');
const facts=require('./beta-facts.json');
const src=fs.readFileSync(path.join(__dirname,'beta-album.js'),'utf8')
 .replace('__VM_ALBUM_DATA__',()=>JSON.stringify(data)).replace('__VM_BETA_FACTS__',()=>JSON.stringify(facts));
let profile={unrelated:'unchanged'},writes=0;
const api=new Function('vmBetaRead','vmBetaSave','vmDlg',src+
 ';return {id:vmAlbumId,pending:vmAlbumPendingVehicles,apply:vmAlbumApplyVehicles,manual:vmAlbumToggleVehicle,index:vmAlbumIndex,complete:vmAlbumComplete,search:vmAlbumSearch,records:vmAlbumRecords,mark:vmAlbumMark,local:vmAlbumLocal,progress:vmAlbumProgress,missions:vmAlbumMissions}')(
 k=>{assert.equal(k,'album');return profile},
 (k,v)=>{assert.equal(k,'album');profile=structuredClone(v);writes++},
 {querySelector:()=>null});
const {vehicles,cards,items,weapons:arsenal,places,trophies,animals}=api.index(db.items,lookup,weapons,canonical);
const unique=xs=>new Set(xs).size;
assert.equal(vehicles.length,280);
assert.equal(unique(vehicles.map(v=>v.group)),25);
assert.equal(unique(vehicles.map(v=>v.name)),280);
assert.equal(unique(vehicles.map(v=>v.id)),280);
const points=vehicles.flatMap(v=>v.points).filter(p=>p.id);
assert.equal(points.length,302);
assert.equal(unique(points.map(p=>p.id)),302);
assert.equal(vehicles.filter(v=>v.points.some(p=>p.img||p.alt?.img)).length,279);
for(const [id,name,set,refs] of data.variants){
 assert.match(id,/^[0-9a-f]{8}$/);
 assert(name&&set);
 const entry=vehicles.find(v=>v.id===id);
 assert(entry.points.length>0);
 if(!refs.length)assert(entry.points[0].approx);
 for(const p of entry.points){
   assert(Number.isFinite(p.x)&&Number.isFinite(p.y));
   if(!p.approx)assert.equal(p.c,'veh_raros');
 }
 assert.equal(api.id(id),id);
 assert.equal(api.id('0x'+id.toUpperCase()),id);
 assert.equal(api.id(parseInt(id,16)|0),id);
}
assert.equal(unique(Object.values(data.aliases)),280);
for(const [alias,id] of Object.entries(data.aliases)){
 assert.notEqual(alias,id);assert.equal(api.id(alias),id);
}
const gold=vehicles.find(x=>x.id==='6a3806d9');
assert.equal(gold.points.length,3);
const visits=new Set(gold.points.map(p=>p.id));
assert(!api.complete(gold,new Set(),visits),'visiting a spawn is not a vehicle unlock');
assert.deepEqual(api.pending(['55d2367e','0x6A3806D9','6a3806d9']),[gold.id]);
assert.equal(api.apply([gold.id,'55d2367e']),1);
assert.equal(api.apply(['55d2367e']),0);
assert.equal(writes,1);
assert(api.complete(gold,new Set(profile.vehicles),new Set()));
api.manual(gold.id);
assert.equal(api.apply([gold.id,'55d2367e']),0,'manual exclusion must survive subsequent sync');
assert.deepEqual(profile.vehicles,[]);
assert.deepEqual(profile.excludedVehicles,[gold.id]);
api.manual(gold.id);
assert.deepEqual(profile.vehicles,[gold.id]);
assert.equal(profile.unrelated,'unchanged');
assert.deepEqual(api.pending(['8316534f','6aac2796','og6_standout-vehicle-090','bad',null,-0x80000001,0x100000000]),[]);
const first=profile;profile={};
assert.deepEqual(api.pending([gold.id]),[gold.id]);
assert.equal(api.apply(Object.keys(data.aliases)),280);
assert.equal(api.apply(vehicles.map(v=>v.id)),0);
assert.equal(first.vehicles.length,1,'profiles stay separate');
assert.equal(cards.length,480);
assert.equal(unique(cards.map(c=>c.group)),18);
assert.equal(cards.filter(c=>c.points.length>1).length,2);
const card=cards.find(c=>c.points.length>1);
assert(api.complete(card,new Set(),new Set([card.points[1].id])));
assert.equal(places.filter(x=>x.group==='reports').length,111);
assert.equal(places.filter(x=>x.group==='og6_scoop').length,434);
assert.equal(places.filter(x=>x.group==='yellow').length,1142);
assert.equal(arsenal.filter(x=>x.group==='kit').length,129);
assert.equal(arsenal.filter(x=>x.group==='manual').length,11);
assert.equal(items.length,912);
assert.equal(items.filter(p=>p.id.startsWith('og6_book-swap-')).length,7);
for(const id of ['og6_luxury-watch-019','og6_luxury-watch-011','og6_luxury-watch-034',
  'og6_treasure-059','og6_waink-curiosity-063','og6_underwater-024']){
  assert.equal(items.filter(p=>p.id===id).length,1,id);
}
// A shared reading counter cannot confirm one particular copy.
assert(!items.some(p=>p.id==='og6_magazine-065'));
const burg=items.find(row=>row.id==='og6_meteorite-327');
assert.equal(burg.group,'og6_meteorite');
assert(!Object.values(lookup).includes(burg.id));
assert(!api.complete(burg,new Set(),new Set(['og6_meteorite-326','og6_meteorite-092'])));
assert(api.complete(burg,new Set(),new Set([burg.id])));
assert.equal(items.filter(x=>x.group==='og6_request').length,15);
const placesIds=[...cards,...arsenal,...items,...places].flatMap(x=>x.points.map(p=>p.id));
assert.equal(unique(placesIds),placesIds.length);
assert.equal(api.search("Übermacht 4×4 · Ёж"),'ubermacht44еж');
assert.equal(api.local('Sedan|Седан',1),'Седан');
assert.equal(api.local('Sedan|Седан',3),'Sedan');
assert.equal(api.local('Plain text',1),'Plain text');
assert.equal(api.local(null,1),'');
assert(vehicles.every(v=>v.facts));
const carsWithScores=vehicles.filter(v=>v.facts.scores);
assert.equal(carsWithScores.length,240);
const weaponDetails=arsenal.flatMap(w=>w.facts?.kits||[w.facts]).filter(Boolean);
assert(weaponDetails.filter(d=>d.scores).length>=100);
for(const [list,n] of [[carsWithScores.map(v=>v.facts),5],[weaponDetails,4]]){
 for(const row of list)if(row.scores){
   assert.equal(row.scores.length,n);
   assert(row.scores.every(score=>Number.isFinite(score)&&score>=0&&score<=10));
 }
}
assert.equal(trophies.length,55);
assert.equal(animals.length,244);
assert.equal(unique(animals.flatMap(a=>[a.id,...(a.facts.aliases||[])])),245);
assert.equal(animals.filter(r=>r.points.length).length,69);
assert.equal(unique(animals.flatMap(r=>r.points.map(p=>p.id))),137);
assert.equal(animals.filter(r=>r.facts.name.startsWith('Karkinos|')).length,1);
assert(arsenal.every(w=>w.facts?.hint||w.facts?.kits?.every(k=>k.hint)));
for(const rows of [animals,trophies]){
 assert.equal(unique(rows.map(r=>r.id)),rows.length);
 assert(rows.every(r=>r.facts.name&&r.group));
}
assert(trophies.every(r=>r.facts.hint&&r.points.length===0));
for(const id of Object.keys(api.missions))assert(trophies.some(t=>t.id===id),id);
const state=()=>api.records(profile,{flags:{m03da4607:1,m9b42c930:2},percent:99.99});
const trophy=trophies.find(t=>t.id==='just_like_paradise');
const initial=state();
assert.equal(initial.get('trophies/just_like_paradise'),'save');
assert.equal(initial.get('trophies/trust'),'','Manual story status is not trophy evidence');
assert.equal(initial.get('trophies/you_gotta_know'),'');
assert.equal(api.records({},{percent:100}).get('trophies/you_gotta_know'),'save');
assert.deepEqual(api.progress('dont_touch_my_deck',{13:2}),[2,3]);
assert.deepEqual(api.progress('cunning_stunts',{29:282}),[250,250]);
assert.equal(api.progress('just_like_paradise',{}),null);
assert.equal(api.progress('cunning_stunts',{29:-1}),null);
assert.equal(api.progress('cunning_stunts',{}),null);
const allPins=new Set(db.items.map(p=>p.id));
assert(animals.every(a=>!api.complete(a,new Set(),allPins,initial)),'Hunting grounds do not prove study');
const oldProfile=profile,oldVehicles=[...profile.vehicles];
api.mark('animals',animals[0].id,true);
api.mark('trophies',trophy.id,false);
assert.equal(state().get('animals/'+animals[0].id),'manual');
assert(!api.complete(trophy,new Set(),allPins,state()),'User veto survives save flags');
assert.deepEqual(profile.vehicles,oldVehicles);
const before=writes;
api.mark('trophies','unknown',true);
api.mark('anything',animals[0].id,true);
assert.equal(before,writes);
api.mark('trophies',trophy.id,null);
assert(api.complete(trophy,new Set(),allPins,state()));
profile=oldProfile;
assert.equal(state().get('animals/'+animals[0].id),'','Profile isolation');
console.log('PASS album: 280 variants, 25 sets, 302 independent locations, 480 cards, 140 weapons, 912 other collectibles');
console.log('PASS album details: 240 vehicle ratings, '+weaponDetails.filter(w=>w.scores).length+' weapon ratings, 244 animals (245 IDs), 55 trophies');
