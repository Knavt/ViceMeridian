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
assert.equal(db.items.filter(p=>p.code).length,104);
console.log('PASS: 104 code markers after pairing, including 68 added links and all tracking modes');

// Current catalog, including edits that change a marker's primary id.
const current=json('../../data/pois.json');
const live=merge(current,json('../../data/open-map.json'),tables.weapons);
applyRevision(current,live,json('../../data/revision2.json'));
installPack(current,json('../../updates/catalog-v2.json'),new Set());
ctx.applyCodes(current.items);
const titleDb=json('../../data/game-names.json');
const locks=current.items.filter(ctx.lockCard);
const keyed=current.items.filter(p=>p.code);
assert.equal(locks.length,1574);
assert.equal(keyed.length,102);
for(const p of current.items){
 const html=ctx.codePanel(p);
 if(!p.code){
   assert.equal(html,'',p.id);
   continue;
 }
 const list=String(p.code).split(' / ');
 const attrs=[...html.matchAll(/data-copy-code="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(attrs,list,p.id);
 assert.equal(ctx.miniCode(p),list.length===1?' · '+p.code:'',p.id);
 assert.equal(html.includes('<details'),list.length>1,p.id);
 if(!ctx.lockCard(p))continue;
 const row=titleDb.pool[titleDb.ids[p.safeLabel?.id??p.id]];
 for(const title of row.slice(0,4)){
   const clean=ctx.lockName(p,title);
   assert.ok(clean&&!clean.startsWith(list[0]+' · '),[p.id,clean].join(' '));
 }
}
const point=id=>current.items.find(p=>p.id===id);
assert.equal(ctx.codePanel(point('safe_-306_2151')),'');
assert.equal(point('safe_-289_2214').code,'1632');
assert.equal(ctx.codePanel({d:'$1000',h:'3101 / 6823'}),'');
assert.equal(ctx.codePanel({code:'<img src=x>'}),'');
const copied=[];
ctx.navigator={clipboard:{writeText:async code=>copied.push(code)}};
ctx.setTimeout=()=>0;ctx.clearTimeout=()=>{};
for(const code of ['0502','2404#','00-00-02','031462']){
 const b={dataset:{copyCode:code},textContent:'Copy',id:'ic-copy-code'};
 ctx.bindCodes({querySelectorAll:()=>[b]});
 await b.onclick();
 assert.equal(copied.at(-1),code);
}
console.log('PASS isolated lock cards',locks.length,'codes',keyed.length,'preserved formats and independent copy');
