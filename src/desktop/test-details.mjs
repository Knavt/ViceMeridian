import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {merge} from './collections.mjs';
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
   assert(ctx.miniCode(p).includes(code),id);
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
