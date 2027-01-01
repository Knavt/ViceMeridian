import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {merge,applyRevision,collect,resolveFound} from './collections.mjs';
import {place} from './heights.mjs';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const rev=json('../../data/revision2.json'),weapons=json('tracker/weapons.json'),layer=json('../../data/open-map.json');
const {descriptions,textIndex}=json('../../data/descriptions.json');
function load(version,personal=new Set()){
 const db=json('../../data/pois.json');
 const result=merge(db,layer,weapons,personal);
 if(version===2)applyRevision(db,result,rev,personal);
 return {...result,db,byId:new Map(db.items.map(i=>[i.id,i]))};
}
const old=load(1),now=load(2);
const duplicates=Object.entries(rev.duplicates);
assert.equal(duplicates.length,1071);
const sites=Object.entries(rev.sites);
assert.equal(sites.length,716);
// One backyard table, one depot box, one box on barrels, two more chests and one camp.
// Older profiles may have either ID, both IDs, or a custom location.
for(const [from,to] of [
 ['og6_yellow-loot-box-1091','og6_yellow-loot-box-1125'],
 ['safe_-2088_720','og6_yellow-loot-box-545'],
 ['safe_-2090_779','og6_yellow-loot-box-1036'],
 ['safe_-2449_6455','og6_yellow-loot-box-379'],
 ['safe_750_-2021','og6_yellow-loot-box-817'],
 ['ec_meteorshower_-3153_6297','og6_easter-egg-294']
]){
 assert.equal(now.aliases.get(from),to,from);
 assert(!now.byId.has(from)&&now.byId.has(to));
 assert.deepEqual([...resolveFound([from],now.aliases)],[to]);
 assert.deepEqual([...resolveFound([from,to],now.aliases)],[to]);
}
assert(!rev.known['og6_yellow-loot-box-1091']);
const courtyard=now.byId.get('og6_yellow-loot-box-1125');
assert.deepEqual([courtyard.x,courtyard.y,courtyard.gameZ],[-2607.193,617.18,3.0974559783935547]);
assert(!now.db.items.some(p=>p.c==='og6_loot'&&Math.hypot(p.x+2614,p.y-725)<1));
for(const [id,x,y,g] of [
 ['og6_treasure-009',837.041,5484.821,-36.30137252807617],
 ['og6_magazine-043',-1998.688,-5345.291,5.230668007628992],
 ['og6_magazine-055',-4248.935,6546.372,296.90399169921875],
 ['og6_waink-noflusher-001',1318.731,2565.646,1.4285900592803955]
]){
 const p=now.byId.get(id);
 assert.deepEqual([p.x,p.y,p.gameZ],[x,y,g],id);
 assert.notEqual(p.mapZ,g,id);
 assert.deepEqual(rev.known[id].slice(1),[x,y],id);
}
assert.equal(now.byId.get('og6_treasure-009').mapZ,.17);
assert.notEqual(now.byId.get('og6_yellow-loot-box-050').c,now.byId.get('safe_-2700_-6141').c);

const documentedSites=readFileSync(new URL('../../docs/reviewed-sites.tsv',import.meta.url),'utf8').trim()
 .split(/\r?\n/).slice(1).map(line=>line.split('\t'));
assert.equal(documentedSites.length,sites.length);
assert.deepEqual(new Map(documentedSites),new Map(sites));
assert.equal(now.byId.get('og6_public-transport-012').r,'Condado de Kelly');
assert.equal(now.byId.get('og6_public-transport-014').r,'Condado de Lummox');
for(const [id,primary] of [
 ['og6_vehicle-spawn-029','og6_standout-vehicle-290'],
 ['og6_cocaine-flamingo-022','og6_cocaine-flamingo-020'],
 ['miss_cap2_dwnply_car','uveh_schutzen_mis_club_viral_video_pr_-464_1741'],
 ['miss_cap2_sfb1000','uveh_sfb1000_mis_club_heli_preset1_-1117_1211'],
 ['miss_cap4_tempesta_raul','uveh_tempesta_mis_robber_gtvhcl_after_-1825_442']
]){
 assert.equal(rev.sites[id],primary,id);
 assert.equal(now.aliases.get(id),primary,id);
 assert.deepEqual([...resolveFound([id],now.aliases)],[primary],id);
 assert.deepEqual([...resolveFound([id,primary],now.aliases)],[primary],id);
}
{
 const plane=now.byId.get('miss_cap3_pete_plane'),mission=now.byId.get('v_0x4ac3eb03_-780_4374');
 const coords=p=>[p.x,p.y,p.z];
 assert.deepEqual(coords(plane),coords(mission));
 for(const point of [plane,now.byId.get('miss_cap3_pete_rifle')]){
  assert.equal(point.ch,'Cap. 4',point.id);
  assert.equal(point.sf,'Cap. 4',point.id);
 }
}
assert.equal(now.aliases.get('og6_random-event-032'),'og6_easter-egg-005');
for(const id of ['ec_circle_hell_spire_01_-7516_6468','ec_circle_hell_spire_03_-7506_6535']){
 assert.equal(rev.withdrawn[id],null);
 assert(!now.byId.has(id)&&!now.aliases.has(id));
}
assert.equal(now.byId.get('og6_easter-egg-005').img,'og6_random-event-032.webp');
const protectedSites=load(2,new Set(Object.keys(rev.sites)));
for(const [id,primary] of sites){
 assert.equal(now.aliases.get(id),primary);
 assert(protectedSites.byId.has(id)&&protectedSites.byId.has(primary));
}
const reviewed=duplicates.length+sites.length;
// Database 8 moved 17 entries out of the optional pack so GPS can use gameZ.
assert.equal(now.byId.size,13919+17-reviewed);
assert.equal(now.byId.size,now.db.total);
assert.equal(old.byId.size,13528);
assert.equal(now.aliases.size,1078+reviewed+now.db.packAliases.size);
assert.equal(rev.audit.length,1062);
assert.equal(now.ambiguous.length,363);
assert.equal(now.aliases.get('og6_random-event-1132'),'og6_random-event-862');
assert.equal(now.byId.get('og6_random-event-862').x,-6335);
assert.equal(now.byId.get('og6_random-event-862').y,4558);
assert.match(descriptions[textIndex['og6_random-event-862'][0]][1],/водонапорной башни/);
for(const id of ['v_0x40523e2e_-2676_3249','v_0x40523e2e_-1336_-422','v_0x6a226e4e_-1336_-422']){
 assert(!now.byId.has(id)&&!now.aliases.has(id));
}
for(const [id,oldId] of [['og6_native-card-6f06a3da','og6_card-vice-city-narcos-007'],['og6_native-card-02d39699','og6_hidden-package-007']]){
 const card=now.byId.get(id);
 assert.equal(card.img,oldId+'.webp');
 assert.equal(card.d,card.alt.d);
 assert.equal(card.alt.sf,card.sf);
 assert.ok(card.cardKey);
}
const legacy=loadWithoutPairs();
function loadWithoutPairs(){
 const db=json('../../data/pois.json');
 return applyRevision(db,merge(db,layer,weapons),{...rev,duplicates:{},sites:{}});
}
for(const [id,target] of legacy.aliases)assert.equal(now.aliases.get(id),rev.sites[target]||target,id);
const protectedPairs=load(2,new Set([...duplicates,...sites].map(([id])=>id)));
const checklist=readFileSync(new URL('../../docs/marker-merges.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1);
assert.deepEqual(checklist.map(line=>line.split('\t').slice(1,3).reverse()),duplicates);
for(const [id,target] of duplicates){
 if(rev.sites[target]){
   assert.equal(now.aliases.get(id),rev.sites[target],id);
   assert(protectedPairs.byId.has(id)&&protectedPairs.byId.has(target),id);
   continue;
 }
 const primary=now.byId.get(target);
 assert.equal(now.aliases.get(id),target,id);
 assert.equal(primary.alt.id,id);
 if(primary.c==='og6_event'&&['secretos','og6_easteregg'].includes(primary.alt.c)||primary.c==='og6_package'&&primary.alt.c==='pistas'||primary.yellowBox||primary.c==='armas_unicas'&&primary.alt.c==='og6_pickup'){
   assert(!primary.extraCat,id);
 }else assert(primary.c===primary.alt.c||primary.extraCat===primary.alt.c||primary.c==='saltos_base'&&id.startsWith('og6_base-jump-'),id);
 assert(protectedPairs.byId.has(id)&&protectedPairs.byId.has(target),id);
 assert.deepEqual([...resolveFound([id,target],now.aliases)],[target]);
}
for(let i=1;i<=12;i++){
 const station=now.byId.get(now.aliases.get('og6_vice-city-portal-'+String(i+1).padStart(3,'0')));
 assert.equal(station.step,i);
 assert.equal(station.c,'portal');
}
assert.equal(now.aliases.get('og6_easter-egg-068'),'og6_easter-egg-064');
assert.equal(now.aliases.get('og6_easter-egg-308'),'ec_trash_island_01a_-7797_-3407');
assert.equal(json('safes.json')['og6_easter-egg-064'].door,'3612');
assert.equal(now.aliases.get('og6_scoop-container-312'),'og6_scoop-container-209');
assert(!now.byId.has('og6_scoop-container-312'));
assert(!layer.categories.some(c=>/Open GTA 6 Map/.test(c.guide)));
assert.equal(now.aliases.get('og6_weapon-spawn-024'),'uw_sec_smg_blood');
assert.equal(now.aliases.get('og6_easter-egg-036'),'og6_hidden-package-018');
const vehicles=duplicates.filter(([,id])=>id.startsWith('uveh_')&&id.includes('_scoop_'));
assert.equal(vehicles.length,12);
for(const [id,primary] of vehicles){
 const car=now.byId.get(primary);
 assert.equal(car.sf,'scoop');
 assert.equal(car.extraCat,'og6_special');
 assert.equal(car.x,car.alt.x);
 assert.equal(car.y,car.alt.y);
 assert.equal(car.z,car.alt.z);
}
assert.equal([...now.db.items,...json('../../updates/catalog-v2.json').add].filter(x=>x.c==='og6_scoop'&&!now.db.packAliases.has(x.id)).length,434);
for(const [a,b,,,,reason] of rev.audit){
 if(a==='v_0x36847191_-6372_3572'&&b==='og6_nightclub-002'){
   // The pool table now belongs to the arcade layer. Keep the nightclub separate.
   assert.equal(now.byId.get(a).c,'og6_arcade');
   assert.equal(now.aliases.get('og6_pool-005'),a);
   assert.notEqual(now.aliases.get(b),a);
 }else assert(old.ambiguous.some(x=>x[0]===a&&x[1]===b));
 for(const id of [a,b]){
   // The historical audit includes two ATM midpoints and one script trigger.
   if(['atm_-687_1213','atm_-311_246','ec_killerkaren_confront_-4_3513'].includes(id)){
     assert.equal(rev.withdrawn[id],null);
     assert(!now.aliases.has(id)&&!now.byId.has(id));
   }else assert(now.byId.has(now.aliases.get(id)||id),id);
 }
 if(reason.startsWith('weapon_')){
   assert.deepEqual(weapons[a],weapons[b]);
   assert.equal(now.byId.get(a).x,rev.positions[a].x);
 }
}
for(const [k,v] of old.aliases)assert.equal(now.aliases.get(k),rev.sites[v]||v);
const same=now.merged.filter(t=>t[3]==='identical');
assert.equal(same.length,11);
// A source signature used to collapse unrelated bars onto the Hotel Bello pin.
const igigi='v_0x6ded9d8f_-331_860',bello='v_0x287d8848_-331_860';
assert.equal(now.aliases.get(igigi),'og6_bar-063');
assert.equal(load(2,new Set(['og6_bar-063'])).byId.has(igigi),true);
const bar=now.byId.get(bello);
assert.deepEqual([bar.r,bar.x,bar.y,bar.mapZ,bar.gameZ],['Capri',-6736.853,265.149,16,18.277]);
assert.equal(now.aliases.get('safe_116_360'),'og6_safe-028');
for(const id of ['arc_1609_-2384','v_0x6a3e84ad_1300_1600']){
 assert(!now.byId.has(id)&&!now.aliases.has(id));
 assert(load(2,new Set([id])).byId.has(id));
}
const kept=load(2,new Set(same.map(t=>t[1])));
for(const [,id] of same)assert(kept.byId.has(id));
const protectedIds=new Set([...Object.keys(rev.positions),...Object.keys(rev.links),...Object.keys(rev.withdrawn)]);
const edited=load(2,protectedIds);
const added=new Map(rev.items.map(p=>[p.id,p]));
for(const id of protectedIds)assert.equal(edited.byId.get(id).x,(old.byId.get(id)||added.get(id)||layer.items.find(p=>p.id===id)).x,id);
for(const id of Object.keys(rev.withdrawn))assert(!now.byId.has(id));
assert(!now.aliases.has('og6_gang-compound-002'));
assert.equal(now.aliases.get('og6_weapon-spawn-096'),'uw_sec_sniper_kalaga');
assert.equal(now.aliases.get('og6_treasure-062'),'og6_treasure-009');
for(const id of ['og6_meteorite-116','og6_meteorite-311'])assert(now.byId.has(id));
for(const [from,to] of now.aliases)assert(now.byId.has(to)&&!now.byId.has(from),from);
const linkedBoxes=Object.entries(rev.links).filter(([id])=>added.has(id)&&added.get(id).c==='og6_loot');
assert.equal(linkedBoxes.length,18);
for(const [from,to] of linkedBoxes){
 const a=added.get(from),b=now.byId.get(to);
 assert.equal(now.aliases.get(from),to);
 assert.equal(b.sf,'cofres');
 assert(Math.hypot(a.x-b.x,a.y-b.y)<=4&&Math.abs(a.z-b.z)<=6,from);
}
const pos={x:1,y:2,mapZ:3,gameZ:4,headingRad:0,measuredAt:1},p={};
place(p,now.byId.get(Object.keys(rev.positions)[0]),pos);assert.deepEqual(p,pos);
const tables=json('tracker/ids.json');tables.weapons=weapons;
Object.assign(tables.weapons,json('tracker/inventory.json'));
const flights=readFileSync(new URL('../../docs/flight-coordinates.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1);
assert.equal(new Set(flights.map(line=>line.split('\t')[0])).size,242);
assert.equal(new Set(flights.map(line=>line.split('\t')[2])).size,242);
for(const line of flights){
 const [id,key,stat,,,x,y,z]=line.split('\t'),p=now.byId.get(id);
 assert.equal(parseInt(key.slice(-8),16),+stat,id);
 assert.equal(tables.stat[stat],id);
 assert.deepEqual([p.x,p.y,p.mapZ],[+x,+y,+z],id);
 assert.deepEqual(tables.known[id].slice(1),[+x,+y],id);
}
for(const [id,count] of [['og6_bridge',202],['og6_knife',40],['helipads',68],['og6_stunt',130],['saltos_base',25],['og6_basejump',64],['jump_reference',150]]){
 const c=now.db.categories.find(c=>c.id===id);
 assert.equal(c.count,count,id);
 if(['og6_stunt','saltos_base','og6_bridge','og6_knife'].includes(id))assert(c.group==='secretos'&&c.defaultOn,id);
 if(id==='jump_reference')assert(!c.trackable&&!c.defaultOn);
}
assert(!now.db.categories.some(c=>c.id==='vuelo'));
for(const k of Object.keys(rev.lookup))assert(!tables.lookup[k]);
Object.assign(tables.lookup,rev.lookup);
const ids=new Set([...now.byId.keys(),...now.aliases.keys()]);
const run=(found,done=[])=>resolveFound(collect({playing:true,events:[],found,done},tables,ids),now.aliases);
assert.equal(run(Object.fromEntries(Object.keys(rev.lookup).map(k=>[k,1]))).size,41);
assert.equal(run(Object.fromEntries(Object.keys(tables.lookup).map(k=>[k,1])),[...Object.keys(tables.stat).map(h=>(+h).toString(16).padStart(8,'0')),...Object.values(weapons).flat()]).size,2066);
for(const c of now.db.categories)assert.equal(c.count,now.db.items.filter(i=>i.c===c.id||i.extraCat===c.id).length);
for(const item of rev.items)assert([item.x,item.y,item.z].every(Number.isFinite)&&!item.estimated);
for(const item of [...json('../../data/pois.json').items,...layer.items,...rev.items]){
 const d=rev.sourceLabels[item.id]?.d??item.d;
 if(d)assert(descriptions[textIndex[item.id][0]],item.id);
 if(rev.sourceLabels[item.id]?.d==='')assert(!now.byId.get(item.id).d&&!textIndex[item.id],item.id);
}
for(const row of descriptions)assert(row.length===4&&row.every(s=>s.trim()&&!/[<>]/.test(s)));
console.log('PASS v1/v2, 1062 decisions, protected edits, category counts, 2066 direct checks, 4 languages');
