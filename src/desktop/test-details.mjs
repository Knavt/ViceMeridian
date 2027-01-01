import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {merge,applyRevision} from './collections.mjs';
import {installPack} from './packs.mjs';
import {makeActionIndex} from './sync.mjs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const json=p=>JSON.parse(read(p));
const db=json('../../data/pois.json');
const tables=json('tracker/ids.json');
tables.weapons=json('tracker/weapons.json');
tables.safes=json('safes.json');
const {aliases}=merge(db,json('../../data/open-map.json'),tables.weapons);
const byId=new Map(db.items.map(i=>[i.id,i]));
const marker=id=>byId.get(aliases.get(id)||id);
tables.actions=makeActionIndex(db.items);
const ctx=vm.createContext({tables,T:(_,en)=>en,vt:s=>s.split('|')[0],isTracked:()=>true});
vm.runInContext(read('details.js'),ctx);
const names=read('game-names.js');
vm.runInContext(names.slice(names.indexOf('function labelHtml(')),ctx);
ctx.applyCodes(db.items);
assert.equal(ctx.trackingMode(marker('og6_scoop-container-002')),'Looted object');
assert.equal(ctx.trackingMode(marker('og6_scoop-container-013')),'Manual check');
assert.equal(ctx.trackingMode(marker('og6_vehicle-request-002')),'Vehicle delivery');
assert.equal(ctx.trackingMode(marker('og6_vehicle-request-001')),'Manual check');
assert.equal(marker('og6_safe-305').code,'031462');
assert.equal(marker('og6_safe-042').code,undefined);
assert.equal(ctx.trackingMode(marker(Object.values(tables.lookup)[0])),'Collection flag');
assert.equal(ctx.trackingMode(marker('og6_stunt-jump-003')),'Activity stat');
assert.equal(ctx.trackingMode(marker(Object.keys(tables.weapons)[0])),'Inventory check');
assert.equal(ctx.trackingMode({id:'other'}),'Manual check');
assert.equal(ctx.trackingMode(marker(Object.keys(tables.known).find(id=>tables.known[id][0]==='hoop'))),'Pickup event only');
assert.equal(db.items.filter(p=>p.code).length,131);
console.log('PASS code markers before revision and all tracking modes');

// Current catalog, including edits that change a marker's primary id.
const current=json('../../data/pois.json');
const live=merge(current,json('../../data/open-map.json'),tables.weapons);
applyRevision(current,live,json('../../data/revision2.json'));
installPack(current,json('../../updates/catalog-v2.json'),new Set());
ctx.applyCodes(current.items,current.categories);
// Some districts come from the lock detail, applied after the marker pack.
for(const p of current.items)assert(!/^[a-z]+$/.test(p.r||''),p.id);
const titleDb=json('../../data/game-names.json');
const locks=current.items.filter(ctx.lockCard);
const keyed=current.items.filter(p=>p.code);
assert.equal(locks.length,378);
assert(!locks.some(p=>p.sf==='cofres'||p.sf==='yellow'));
assert(!current.categories.some(c=>c.id==='og6_safe'));
const crates=current.items.filter(p=>p.c==='og6_loot');
assert(crates.every(p=>!ctx.lockCard(p)&&!ctx.codeFilterPoint(p)&&!p.code&&!p.doorCode));
const actions=makeActionIndex(crates);
assert.equal(actions.containers.size,1142);
for(const sf of current.categories.find(c=>c.id==='og6_loot').subfilters)
 assert.equal(sf.count,crates.filter(p=>p.sf===sf.id).length);
for(const p of crates){
 assert.equal(actions.containers.has(p.id),p.sf==='yellow');
 if(p.alt?.c==='og6_loot')assert(actions.isContainer(p.alt.id));
}
assert.equal(keyed.length,131);
const point=id=>current.items.find(p=>p.id===id);
for(const [id,code,store] of [['code_icegem_2532','2532','v_0xb349f375_-622_-183'],['code_covgari_0502','0502','v_0x89602855_-307_2308']]){
 assert.equal(point(id).code,code);
 assert.equal(point(store).codeHint,point(id).codeHint);
 assert.match(point(id).codeHint.split('|')[1],/Ясмани.+ограблении/);
 assert.match(ctx.codePanel(point(id)),/vm-code-hint/);
}
for(const [id,entry] of Object.entries(tables.safes)){
 const p=point(live.aliases.get(id)||id);
 assert.ok(p&&entry.source&&(entry.hint||entry.codes?.length||entry.door),id);
 for(const code of entry.codes||[]){
   assert(/^\d{4,6}$/.test(code));
   assert(ctx.codeOptions(p).includes(code),id);
 }
 if(entry.door){
   assert.match(entry.door,/^\d{4,7}$/);
   assert.equal(p.doorCode,entry.door,id);
   assert.ok(ctx.codeFilterPoint(p),id);
 }
 if(entry.hint){
   assert.equal(entry.hint.split('|').filter(Boolean).length,4,id);
   assert.equal(p.codeHint,entry.hint,id);
 }
}
for(const p of current.items){
 const html=ctx.codePanel(p);
 if(!p.code){
   if(p.codeHint)assert.match(html,/^<div class="vm-code-hint">[^<>]+<\/div>$/,p.id);
   else assert.equal(html,'',p.id);
   continue;
 }
 const list=String(p.code).split(' / ');
 const shown=[...html.matchAll(/class="ic-code-val">([^<]+)/g)].map(m=>m[1]);
 assert.deepEqual(shown,p.doorCode&&p.doorCode!==p.code?[p.doorCode,...list]:list,p.id);
 assert.doesNotMatch(html,/button|data-copy-code|clipboard/i);
 assert.equal(ctx.miniCode(p),ctx.lockCard(p)&&list.length===1?' · '+p.code:'',p.id);
 assert.equal(html.includes('<details'),list.length>1,p.id);
 if(!ctx.lockCard(p)){
   const labels=ctx.codeLabel(p).split('|');
   assert.equal(labels.length,4,p.id);
   assert.ok(labels.every(s=>s&&!/^(Code|Код|密码|Código)$/.test(s)),p.id);
   assert.ok(html.includes(labels[0]),p.id);
   continue;
 }
 assert.equal(ctx.codeLabel(p),'',p.id);
 const row=titleDb.pool[titleDb.ids[p.safeLabel?.id??p.id]];
 for(const title of row.slice(0,4)){
   const clean=ctx.lockName(p,p.obsoleteCode?title.replaceAll(p.obsoleteCode,p.code):title);
   assert.ok(clean&&!clean.startsWith(list[0]+' · '),[p.id,clean].join(' '));
 }
}
assert.equal(ctx.codePanel(point('safe_-306_2151')),'');
assert.equal(point('safe_-289_2214').code,'1632');
assert.equal(ctx.codePanel({d:'$1000',h:'3101 / 6823'}),'');
assert.equal(ctx.codePanel({code:'<img src=x>'}),'');
assert.doesNotMatch(ctx.codePanel({code:'0420',codeHint:'<img src=x>',doorCode:'<script>'}),/<img|<script/);
for(const code of ['0502','2404#','00-00-02','031462']){
 assert.ok(ctx.codePanel({code}).includes('>'+code+'<'));
}
console.log('PASS lock cards',locks.length,'codes',keyed.length,'display only, preserved formats');
const codeGroup=current.categories.find(p=>p.id==='cajas_fuertes');
const subset=current.items.filter(ctx.codeFilterPoint);
assert.equal(codeGroup.subfilters.find(p=>p.id==='claves').count,102);
assert.equal(subset.length,102);
assert.equal(subset.filter(ctx.lockCard).length,87);
assert.equal(keyed.filter(p=>ctx.codeLabel(p)).length,44);
for(const [id,title] of [
 ['og6_vehicle-request-011','Вход в паркинг'],
 ['og6_vehicle-request-001','Боковая дверь гаража'],
 ['og6_standout-vehicle-006','Вход в гараж'],
 ['og6_standout-vehicle-107','Задняя дверь гаража'],
 ['og6_standout-vehicle-294','Вход в гараж'],
 ['uveh_stallion_excon_prisontunnel_pres_-3591_3992','Вход в гараж'],
 ['og6_vehicle-spawn-030','Вход в гараж'],
 ['og6_weapon-spawn-050','Сейф'],
 ['og6_random-event-846','Сейф (по отзывам)']
])assert.equal(ctx.codeLabel(point(id)).split('|')[1],title,id);
const suite=read('suite.js');
Object.assign(ctx,{poiItems:current.items,catById:new Map(),vmI:{catName:()=>'Category'},
 vmAliases:[],districtSearch:()=>[],streetSearch:()=>[],catalogSearch:()=>[],placeTitle:p=>p.id,normPlace:s=>s});
vm.runInContext(names.slice(names.indexOf('function searchTag('),names.indexOf('function catalogSearch(')),ctx);
vm.runInContext(suite.slice(suite.indexOf('function vmSearch('),suite.indexOf('const vmShortcuts=')),ctx);
for(const [value,id] of [['5270','og6_vehicle-request-011'],['92665','og6_garage-016']]){
 const matches=ctx.vmSearch(value);
 assert.equal(matches[0].tag,value);
 assert.equal(matches.find(m=>m.poi.id===id)?.tag,'Category',id);
 assert.equal(ctx.searchTag(point(id)),'Category',id);
}
assert.equal(ctx.vmSearch('8554013')[0].tag,'8554013');
assert.equal(subset.filter(p=>ctx.codeOptions(p).length===1).length,88);
assert.equal(point('og6_safe-006').code,undefined);
assert.equal(point('og6_safe-004').code,'6823');
assert.equal(point('code_1010_storage_61484').code,'1010');
assert.equal(point('code_1010_storage_61484').r,'Salton');
const blackEagle=point('safe_-2610_1391');
assert.equal(blackEagle.code,'031462');
assert.equal(blackEagle.doorCode,'789987');
assert.match(ctx.codePanel(blackEagle),/Door[\s\S]+789987[\s\S]+Safe[\s\S]+031462/);
assert.equal(point('og6_hidden-package-331').doorCode,'0212');
assert.equal(point('og6_hidden-package-502').doorCode,'8651');
assert.equal(point('og6_easter-egg-325').doorCode,'085355');
assert.equal(point('og6_clothing-pickups-073').code,'0521');
assert.equal(point('og6_waink-curiosity-059').doorCode,'8554013');
assert.equal(point('uveh_stallion_excon_prisontunnel_pres_-3591_3992').sf,'zona');
for(const [code,garage,vehicle,district] of [
 ['code_vcpd_parking_5270','og6_parking-garage-007','og6_vehicle-request-011','Crosstown'],
 ['code_nancy_garage_6156','ec_garage_-4551_7520','og6_standout-vehicle-006','Moreau']
]){
 const pin=point(code),target=point(garage)||json('../../data/pois.json').items.find(p=>p.id===garage),car=point(vehicle);
 if(!point(garage))assert.equal(live.aliases.get(garage),code);
 assert.deepEqual([pin.x,pin.y,pin.mapZ??pin.z,pin.r],[target.x,target.y,target.mapZ??target.z,district]);
 assert.ok(Math.hypot(pin.x-car.x,pin.y-car.y)<22);
}
assert.equal(locks.filter(p=>p.alsoSf==='grandes'||p.sf==='grandes').length,76);
assert.equal(live.aliases.get('og6_safe-070'),'safe_-3953_-4097');
for(const [id,value] of Object.entries({'safe_-3953_-4097':'0072','safe_-8779_-6756':'80085','og6_safe-045':'731997','og6_safe-057':'0521','og6_safe-102':'955214','og6_safe-109':'02605','safe_-6368_3226':'0300'})){
 assert.equal(point(id).code,value);
 assert.ok(subset.includes(point(id)));
}
assert.ok(!point('og6_safe-136').code,'cash amount is not a code');
const withEdits=json('../../data/pois.json');
const edited=merge(withEdits,json('../../data/open-map.json'),tables.weapons);
applyRevision(withEdits,edited,json('../../data/revision2.json'),new Set(['og6_safe-070']));
assert.ok(withEdits.items.some(p=>p.id==='og6_safe-070'));

assert.equal(subset.filter(p=>p.reportedCode).length,12);
assert.ok(ctx.codePanel(point('og6_safe-062')).includes('Possible code'));
assert.equal(point('safe_-1176_1110').code,'5951');
assert.equal(point('og6_safe-132').code,'3681 / 2702');
assert.equal(ctx.codePanel(point('safe_-8354_-327')),'');
assert.equal(live.aliases.get('og6_safe-050'),'code_vanessa_lockup_92665');
assert.equal(point('code_vanessa_lockup_92665').y,1381);
assert.equal(live.aliases.get('og6_safe-151'),'safe_-1204_-1708');
assert.equal(live.aliases.get('og6_safe-157'),'safe_-333_2278');
assert.ok(point('og6_safe-166'),'separate multi-safe entry');
ctx.applyCodes(current.items,current.categories);
assert.equal(point('og6_safe-132').code,'3681 / 2702');
assert.equal(point('code_1010_storage_61484').code,'1010');
assert.equal(current.items.filter(ctx.codeFilterPoint).length,subset.length);
