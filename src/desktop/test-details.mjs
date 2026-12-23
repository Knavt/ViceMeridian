import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {merge,applyRevision} from './collections.mjs';
import {installPack} from './packs.mjs';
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
const ctx=vm.createContext({tables,T:(_,en)=>en,isTracked:()=>true});
vm.runInContext(read('details.js'),ctx);
ctx.applyCodes(db.items);
for(const [id,entry] of Object.entries(tables.safes)){
 const p=marker(id);
 for(const code of entry.codes){
   assert(/^\d{4,6}$/.test(code));
   assert(ctx.codeOptions(p).includes(code),id);
 }
}
assert.equal(marker('og6_safe-305').code,'031462');
assert.equal(marker('og6_safe-042').code,undefined);
assert.equal(ctx.trackingMode(marker(Object.values(tables.lookup)[0])),'Collection flag');
assert.equal(ctx.trackingMode(marker('og6_stunt-jump-003')),'Activity stat');
assert.equal(ctx.trackingMode(marker(Object.keys(tables.weapons)[0])),'Inventory check');
assert.equal(ctx.trackingMode({id:'other'}),'Manual check');
assert.equal(ctx.trackingMode(marker(Object.keys(tables.known).find(id=>tables.known[id][0]==='hoop'))),'Pickup event only');
assert.equal(db.items.filter(p=>p.code).length,110);
console.log('PASS: 110 code markers after pairing, including 75 added links and all tracking modes');

// Current catalog, including edits that change a marker's primary id.
const current=json('../../data/pois.json');
const live=merge(current,json('../../data/open-map.json'),tables.weapons);
applyRevision(current,live,json('../../data/revision2.json'));
installPack(current,json('../../updates/catalog-v2.json'),new Set());
ctx.applyCodes(current.items,current.categories);
const titleDb=json('../../data/game-names.json');
const locks=current.items.filter(ctx.lockCard);
const keyed=current.items.filter(p=>p.code);
assert.equal(locks.length,1570);
assert.equal(keyed.length,107);
for(const p of current.items){
 const html=ctx.codePanel(p);
 if(!p.code){
   assert.equal(html,'',p.id);
   continue;
 }
 const list=String(p.code).split(' / ');
 const shown=[...html.matchAll(/class="ic-code-val">([^<]+)/g)].map(m=>m[1]);
 assert.deepEqual(shown,list,p.id);
 assert.doesNotMatch(html,/button|data-copy-code|clipboard/i);
 assert.equal(ctx.miniCode(p),list.length===1?' · '+p.code:'',p.id);
 assert.equal(html.includes('<details'),list.length>1,p.id);
 if(!ctx.lockCard(p))continue;
 const row=titleDb.pool[titleDb.ids[p.safeLabel?.id??p.id]];
 for(const title of row.slice(0,4)){
   const clean=ctx.lockName(p,p.obsoleteCode?title.replaceAll(p.obsoleteCode,p.code):title);
   assert.ok(clean&&!clean.startsWith(list[0]+' · '),[p.id,clean].join(' '));
 }
}
const point=id=>current.items.find(p=>p.id===id);
assert.equal(ctx.codePanel(point('safe_-306_2151')),'');
assert.equal(point('safe_-289_2214').code,'1632');
assert.equal(ctx.codePanel({d:'$1000',h:'3101 / 6823'}),'');
assert.equal(ctx.codePanel({code:'<img src=x>'}),'');
for(const code of ['0502','2404#','00-00-02','031462']){
 assert.ok(ctx.codePanel({code}).includes('>'+code+'<'));
}
console.log('PASS lock cards',locks.length,'codes',keyed.length,'display only, preserved formats');
const codeGroup=current.categories.find(p=>p.id==='cajas_fuertes');
const subset=locks.filter(p=>p.sf==='claves');
assert.equal(codeGroup.subfilters.find(p=>p.id==='claves').count,88);
assert.equal(subset.length,88);
assert.equal(subset.filter(p=>ctx.codeOptions(p).length===1).length,74);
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

assert.equal(subset.filter(p=>p.reportedCode).length,2);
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
