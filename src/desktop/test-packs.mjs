import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {validatePack,installPack,previewPack,loadPacks,empty,currentLayers,currentView} from './packs.mjs';
import {merge,applyRevision,cardProgress,inSubfilter,cardStops,selectedCardKeys} from './collections.mjs';
const read=f=>JSON.parse(readFileSync(new URL(f,import.meta.url)));
const db=read('../../data/pois.json'),pack=read('../../updates/catalog-v2.json');
const result=merge(db,read('../../data/open-map.json'),read('tracker/weapons.json'));
applyRevision(db,result,read('../../data/revision2.json'));
const index=new Map(db.items.map(p=>[p.id,{...p}]));
for(const id of result.aliases.keys())if(!db.packAliases.has(id))index.set(id,null);
assert.equal(loadPacks(null,pack,index).active.version,5);
const change=fn=>{const p=structuredClone(pack);fn(p);return p};
assert.equal(previewPack(pack,empty,index).length,pack.moves.length+pack.add.length);
// Reconstruct the pre-database-8 overlay for both historic upgrade paths.
// The four long-range corrections and 17 new object heights now live in
// the full database. Older overlays may still have the same IDs in add.
const legacy=structuredClone(pack),legacyIndex=new Map(index);
for(const [id,point] of index){
 if(/^og6_scoop-container-4(?:0[1-9]|1\d)$/.test(id)){
   const {x,y,z,n,c}=point;
   legacy.add.push({id,x,y,z,n,c});legacyIndex.delete(id);
 }
}
assert.equal(legacy.add.length,29);
const folded=['uw_sec_knife_occult','miss_cap2_gil_pistol','miss_cap3_pete_rifle','miss_cap1_brian_pistol'];
const oldHeights=[59.945,9.049,26.259,13.937];
for(const [i,id] of folded.entries()){
 const {x,y,z}=index.get(id);
 legacyIndex.set(id,{...index.get(id),z:oldHeights[i]});
 legacy.moves.push({id,x,y,z});
}
const v22=structuredClone(legacy);v22.version=2;v22.moves=v22.moves.slice(0,409);
Object.assign(v22.add.find(p=>p.id==='og6_scoop-container-417'),{x:1969,y:-1034,z:0.18});
const v21=structuredClone(v22);
v21.version=1;v21.moves=v21.moves.filter(m=>m.id!=='og6_card-right-wing-005');
assert.equal(pack.version,5);
const moved=previewPack(legacy,v22,legacyIndex);
assert.equal(moved.length,2003);
assert(moved.some(({p})=>p.id==='og6_scoop-container-417'));
assert.equal(v21.moves.length,408);
assert.deepEqual(previewPack(v22,v21,legacyIndex).map(m=>m.p.id),['og6_card-right-wing-005']);
assert.deepEqual(loadPacks(JSON.stringify({active:v21,previous:empty}),legacy,legacyIndex).active,v21);
for(const active of [legacy,v22,v21]){
 const recovered=loadPacks(JSON.stringify({active,previous:empty}),pack,index);
 assert.equal(recovered.active,pack);
 assert(recovered.recovered);
}
// Notes, photos and personal corrections suppress the underlying revision.
// None of them may invalidate all moves by exposing a distant original pin.
{
 const personal=new Set([...pack.moves.map(p=>p.id),...folded]);
 const data=read('../../data/pois.json');
 const m=merge(data,read('../../data/open-map.json'),read('tracker/weapons.json'),personal);
 applyRevision(data,m,read('../../data/revision2.json'),personal);
 const protectedIndex=new Map(data.items.map(p=>[p.id,p]));
 for(const id of m.aliases.keys())if(!data.packAliases.has(id))protectedIndex.set(id,null);
 assert.equal(loadPacks(null,pack,protectedIndex).active,pack);
}
for(const bad of [
 p=>p.base='old',p=>p.moves[0].x=NaN,p=>p.moves[0].x+=125,
 p=>p.moves.push(p.moves[0]),p=>p.moves[0].id='missing',p=>delete p.moves[0].z,
 p=>p.add[0].id=index.keys().next().value,p=>p.add[0].n='<b>bad</b>',
 p=>p.add[0].c='bogus',p=>p.add[0].gameZ=5,p=>p.add[0].z=-100,
 p=>p.add[0].id='../file',p=>p.extra=true,p=>p.version=-1
])assert.throws(()=>validatePack(change(bad),index));
const next=change(p=>{p.version++;p.moves[1].x+=1});
assert.throws(()=>previewPack(pack,pack,index));
assert.throws(()=>previewPack(change(p=>{p.version++;p.add.pop()}),pack,index));
assert.equal(previewPack(next,pack,index).length,1);
for(const [active,previous] of [[next,pack],[pack,next],[empty,pack]]){
 const saved=JSON.stringify({active,previous});
 assert.deepEqual(loadPacks(saved,pack,index),{active,previous});
 assert(loadPacks(saved.slice(0,-2),pack,index).recovered);
}
const mismatch=new Map(index);
mismatch.delete(pack.moves[0].id);
assert.equal(loadPacks(null,pack,mismatch).active.version,0);
const protectedId=pack.moves[0].id;
const combined=[
 ['secretos','og6_easteregg'],['armas_unicas','og6_unique'],['veh_raros','og6_special','og6_spawn']
];
const expected=combined.map(ids=>new Set([...db.items,...pack.add.filter(p=>!db.packAliases.has(p.id))].filter(p=>ids.includes(p.c)||ids.includes(p.extraCat)).map(p=>p.id)));
const uniqueWeapons=expected[combined.findIndex(([id])=>id==='armas_unicas')];
for(const id of ['miss_cap2_roxy_smg','miss_cap2_baeluxe_smg','miss_cap2_baeluxe_bat',
 'og6_weapon-spawn-020','og6_weapon-spawn-028','og6_weapon-spawn-033','og6_weapon-spawn-037','og6_weapon-spawn-050'])uniqueWeapons.add(id);
const kept=installPack(db,pack,new Set([protectedId]));
for(const n of ['055','094','549','669','1089','1094','1097']){
 const box=db.items.find(p=>p.id==='og6_yellow-loot-box-'+n);
 assert.equal(box.c,'og6_loot');assert.equal(box.sf,'cofres');
}
for(const n of ['054','056'])assert.equal(db.items.find(p=>p.id==='og6_race-'+n).c,'zonas_poi');
assert.equal(kept,1);
for(const [i,[id,...old]] of combined.entries()){
 assert.deepEqual(currentLayers([...old,id]),[id]);
 assert.deepEqual(currentLayers(old),[id]);
 assert(!db.categories.some(c=>old.includes(c.id)));
 assert(!db.items.some(p=>old.includes(p.c)||old.includes(p.extraCat)));
 assert.deepEqual(new Set(db.items.filter(p=>p.c===id||p.extraCat===id).map(p=>p.id)),expected[i]);
 assert.equal(db.categories.find(c=>c.id===id).group,id==='veh_raros'?'og6g1':'secretos');
}
assert.deepEqual(currentLayers([]),[]);
for(const legacy of ['og6_food','og6_shop','og6_building','og6_store','og6_gang','og6_safehouse','og6_bank','og6_fishing','og6_hunting']){
 const layers=currentLayers([legacy]);
 assert.deepEqual(currentLayers(layers),layers);
 for(const id of layers)assert(db.categories.some(c=>c.id===id),id);
}
assert(db.items.filter(p=>p.c==='clubes').every(p=>!p.id.startsWith('cmp_')));
for(const p of db.items)assert(db.categories.some(c=>c.id===p.c)&&(!p.extraCat||db.categories.some(c=>c.id===p.extraCat)),p.id);
const view={cats:['cajas_fuertes','og6_loot','og6_safe'],sub:[['cajas_fuertes','cofres'],['pistas','snapmatic']]};
currentView(view);
assert.deepEqual(view,{cats:['og6_loot','cajas_fuertes'],sub:[['pistas','snapmatic']]});
assert.deepEqual(currentLayers(['vuelo','og6_bridge','saltos']),['og6_bridge','og6_knife','og6_stunt']);
assert(!db.items.some(p=>p.extraCat===p.c));
const cards=db.items.filter(p=>p.c==='og6_card'),cardCat=db.categories.find(c=>c.id==='og6_card');
const sets=cardCat.subfilters.filter(sf=>sf.size);
assert.equal(sets.length,18);
assert.equal(cardCat.size,480);
assert.equal(cards.length,593);
assert.equal(cards.filter(p=>p.cardKey).length,482);
const possible=cards.filter(p=>!p.cardKey),confirmed=cards.filter(p=>p.cardKey);
assert.equal(possible.length,111);
const scans=db.categories.find(c=>c.id==='og6_waink');
assert.deepEqual(Object.fromEntries(scans.subfilters.map(s=>[s.id,s.count])),{Landmarks:31,Curiosities:35,Sculptures:23,other:38});
assert.equal(db.items.find(p=>p.id==='og6_waink-curiosity-007').sf,'Landmarks');
assert.equal(db.items.find(p=>p.id==='og6_waink-landmark-029').sf,'Curiosities');
assert.deepEqual(cards.filter(p=>inSubfilter(p)),confirmed);
assert.deepEqual(cards.filter(p=>inSubfilter(p,'all')),confirmed);
assert.deepEqual(cards.filter(p=>inSubfilter(p,'unassigned')),possible);
assert.deepEqual(cards.filter(p=>inSubfilter(p,'allLocations')),cards);
assert.equal(cardCat.subfilters.find(s=>s.id==='unassigned').count,possible.length);
assert.equal(cardProgress(cards,new Set(possible.map(p=>p.id))).get('all'),0);
assert.equal(cardStops(cards,new Set(),'allLocations').length,480);
assert.deepEqual(cardStops(possible,new Set(),'unassigned'),possible);
const twin=cards.find(p=>p.id==='og6_card-right-wing-035');
const owned=selectedCardKeys(cards,new Set([twin.id]));
assert(!cardStops(cards,owned,'all').some(p=>p.cardKey===twin.cardKey));
assert(cardStops(cards,new Set(),'all',twin).includes(twin));
const flags={...read('tracker/ids.json').lookup,...read('../../data/revision2.json').lookup};
const rows=readFileSync(new URL('../../docs/card-collections.tsv',import.meta.url),'utf8').trim().split(/\r?\n/).slice(1);
assert.equal(rows.length,480);
const allCards=new Set();
for(const line of rows){
 const [series,edition,flag,id,x,y]=line.split('\t');
 const card=cards.find(p=>p.id===id);
 assert.equal(flags[Number(flag)],id);
 const position=id===protectedId?index.get(id):{x:+x,y:+y};
 assert.deepEqual([card.sf,card.cardKey,card.x,card.y],[series,edition,position.x,position.y]);
 allCards.add(id);
}
assert.equal(allCards.size,480);
for(const sf of sets){
 assert.equal(sf.names.length,4);
 assert.equal(cards.filter(p=>p.sf===sf.id).length,sf.count);
 assert(!possible.some(p=>inSubfilter(p,sf.id)));
 assert.equal(cardProgress(cards,allCards).get(sf.id),sf.size);
}
assert.equal(cardProgress(cards,new Set(cards.map(p=>p.id))).get('all'),480);
assert.equal(cardProgress(cards,new Set(['og6_card-right-wing-004','og6_card-right-wing-035'])).get('all'),1);
assert.equal(cardProgress(cards,new Set(['og6_collectible-card-118'])).get('all'),0);
assert.equal(db.items.filter(p=>p.sf==='paynspray').length,19);
assert(!db.items.some(p=>p.c==='lugares'&&/Pay.*Spray/.test(p.n)));
const ambrosia=db.items.find(p=>p.id==='v_0xbed5a563_-2704_4013');
assert(Math.hypot(ambrosia.x+2699.8,ambrosia.y-4014.7)<.1);
const pointsById=new Map(db.items.map(p=>[p.id,p]));
const visiting=new Set(),verified=new Set();
function visit(p){
 assert(!visiting.has(p.id),p.id);
 if(verified.has(p.id))return;
 visiting.add(p.id);
 for(const id of p.requires||[]){
   const start=pointsById.get(id);
   assert(start,id);
   if(!p.rewardFor)assert(start.unlocks?.includes(p.id),p.id);
   else assert.equal(start.c,p.rewardFor);
   visit(start);
 }
 visiting.delete(p.id);verified.add(p.id);
}
for(const p of db.items)visit(p);
assert.equal(db.items.filter(p=>p.rewardFor).length,6);
assert.equal(db.items.filter(p=>p.requires&&!p.rewardFor).length,364);
assert.deepEqual(pointsById.get('uveh_tempesta_mis_robber_gtvhcl_after_-1825_442').requires,['v_0x69804b7d_-2642_826']);
assert.deepEqual(pointsById.get('og6_random-event-862').requires,['og6_random-event-922']);
assert.equal(pointsById.get('og6_random-event-687').requires.length,3);
assert.equal(pointsById.get('uveh_maverick_stunts_underthebridge_p_-814_4400').requires.length,202);
const vehicles=db.items.filter(p=>p.c==='veh_raros');
for(const sf of db.categories.find(c=>c.id==='veh_raros').subfilters)
 assert.equal(sf.count,vehicles.filter(p=>p.sf===sf.id).length);
assert.deepEqual(db.items.find(p=>p.id===protectedId),index.get(protectedId));
assert.equal(db.total,read('../../data/catalog.lock.json').points);
assert.equal(db.items.filter(p=>p.c==='og6_scoop').length,434);
assert.equal(new Set(db.items.map(p=>p.id)).size,db.total);
for(const c of db.categories)assert.equal(c.count,db.items.filter(i=>i.c===c.id||i.extraCat===c.id).length);

// A second map pin at the finish once placed the Rallycross start 351 m away.
const race=pointsById.get('og6_race-055');
assert.deepEqual([race.x,race.y],[-6952.436,2089.692]);
assert.equal(result.aliases.get('v_0x12c461ad_-6952_2090'),race.id);
assert.equal(result.aliases.get('og6_vehicle-spawn-414'),'og6_vehicle-spawn-058');
assert(!pointsById.has('og6_vehicle-spawn-414'));
assert.equal(pointsById.get('og6_vehicle-spawn-058').x,-4512.368);
for(const n of [170,175,192])assert.equal(pointsById.get('og6_hidden-package-'+n).c,'og6_basejump');
for(const id of ['og6_hidden-package-116','og6_hidden-package-243','og6_yellow-loot-box-039'])
 assert.equal(pointsById.get(id).c,'og6_scoop',id);
const drones=db.items.filter(p=>p.c==='og6_drone');
assert.equal(drones.length,42);
assert.equal(drones.filter(p=>p.requires?.length).length,28);
assert.deepEqual(pointsById.get('og6_drone-race-004').requires,['og6_drone-race-005']);
assert.deepEqual(pointsById.get('og6_drone-race-005').requires,['og6_drone-race-006']);
assert.equal(pointsById.get('og6_yellow-loot-box-301').img,'og6_yellow-loot-box-939.webp');
assert.equal(pointsById.get('og6_yellow-loot-box-019').img,'og6_yellow-loot-box-273.webp');
for(const pair of [['172','182'],['927','928'],['760','822'],['476','669']]){
 const keys=pair.map(n=>'og6_yellow-loot-box-'+n).map(id=>result.aliases.get(id)||id);
 assert(keys.every(id=>pointsById.has(id))&&keys[0]!==keys[1],pair.join('/'));
}
assert.equal(pointsById.get(result.aliases.get('og6_yellow-loot-box-927')).mapZ,8.262);
assert.equal(pointsById.get('og6_yellow-loot-box-928').mapZ,1.99);
for(const id of ['og6_vehicle-spawn-414','og6_vehicle-spawn-058']){
 const personal=new Set([id]),separate=read('../../data/pois.json');
 const links=merge(separate,read('../../data/open-map.json'),read('tracker/weapons.json'),personal);
 applyRevision(separate,links,read('../../data/revision2.json'),personal);
 installPack(separate,pack,personal);
 assert(!links.aliases.has('og6_vehicle-spawn-414'));
 for(const key of ['og6_vehicle-spawn-414','og6_vehicle-spawn-058'])assert(separate.items.some(p=>p.id===key));
}
console.log('PASS marker pack, preview, corrupted data, rollback, protected positions',db.total);
