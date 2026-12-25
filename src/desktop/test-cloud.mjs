import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mergeProfile,updateWeb,projection,linkedIndex} from './cloud.mjs';
import {makeProgressSync} from './sync.mjs';

const known=new Set(['aa','bb','cc','dd']),canonical=id=>id==='old'?'aa':id;
const start=()=>({found:[],favorites:[],notes:{},pins:[],goals:{},route:[]});
const pin={id:'pin-12345678-1234-1234-1234-123456789abc',name:'<img>',x:56,y:7,c:'pin'};
const original={...start(),found:['old','missing'],route:['aa',pin.id],pins:[pin],notes:{[pin.id]:'a',old:'b'},filters:{ch:5},syncId:'test'};
const base=projection(original,known,canonical);
assert.deepEqual(base.found,['aa']);
assert.deepEqual(base.notes,{aa:'b'});
assert.deepEqual(base.route,['aa']);
const local={...base,found:['bb'],goals:{1:4},favorites:['cc']};
const remote={...base,found:['aa','cc'],notes:{aa:'web'},goals:{2:8}};
const merged=mergeProfile(base,local,remote);
assert.deepEqual(merged.found,['cc','bb']);
assert.deepEqual(merged.notes,{aa:'web'});
assert.deepEqual(merged.goals,{1:4,2:8});
const out=updateWeb(original,merged,known,canonical);
assert.deepEqual(out.route,original.route);
assert.deepEqual(out.found,['cc','bb','missing']);
assert.deepEqual(out.notes,{aa:'web',[pin.id]:'a'});
assert.deepEqual(out.filters,{ch:5});
assert.deepEqual(projection(out,known,canonical),merged);
assert.deepEqual(mergeProfile(merged,merged,merged),merged);
// Same cases as ViceNav's migrateMarkers. A sync that changes only another
// field must not quietly discard one note from a newly merged pair.
const overflow={aa:'Я'.repeat(1800),old:'文'.repeat(1800)};
for(const [notes,expected] of [
 [{old:'old',aa:'current'},{aa:'current\n\nold'}],
 [{aa:'current',old:'old'},{aa:'current\n\nold'}],
 [{aa:'same',old:'same'},{aa:'same'}],
 [{aa:'',old:'old'},{aa:'old'}],
 [{aa:'current',old:''},{aa:'current'}],
 [{aa:'a'.repeat(1797),old:'b'},{aa:'a'.repeat(1797)+'\n\nb'}],
 [{aa:'a'.repeat(1798),old:'b'},{aa:'a'.repeat(1798),old:'b'}],
 [overflow,overflow],
 [{old:overflow.old,aa:overflow.aa},overflow],
]){
 const source={...start(),pins:[pin],found:['aa','old'],route:['old','bb','aa'],
   favorites:['old','aa'],notes:{...notes,[pin.id]:'personal',future:'unrecognized'}};
 const first=projection(source,known,canonical);
 assert.deepEqual(first.notes,expected);
 assert.deepEqual(first.found,['aa']);
 assert.deepEqual(first.favorites,['aa']);
 assert.deepEqual(first.route,['aa','bb']);
 const linked=mergeProfile(null,start(),first);
 const next=mergeProfile(linked,{...linked,found:['aa','bb']},first);
 const saved=updateWeb(source,next,known,canonical);
 assert.deepEqual(saved.notes,{...expected,[pin.id]:'personal',future:'unrecognized'});
 const reread=projection(saved,known,canonical);
 assert.deepEqual(reread,next);
 assert.deepEqual(updateWeb(saved,mergeProfile(next,next,reread),known,canonical),saved);
}
// Where personal edits kept both IDs visible, the two notes remain independent.
const protectedNotes={old:'first',aa:'second'};
assert.deepEqual(projection({...start(),notes:protectedNotes},new Set([...known,'old']),id=>id).notes,protectedNotes);
const separate=projection({...start(),notes:overflow},known,canonical);
const edit=mergeProfile(separate,{...separate,notes:{...overflow,aa:'changed'}},separate);
assert.deepEqual(updateWeb({...start(),notes:overflow},edit,known,canonical).notes,{aa:'changed',old:overflow.old});
assert.deepEqual(updateWeb(original,{...merged,pins:[]},known,canonical).route,['aa']);
assert.throws(()=>mergeProfile(base,{...local,notes:{aa:'pc'}},remote),/collision/);
assert.equal(mergeProfile(base,{...local,notes:{aa:'pc'}},remote,'local').notes.aa,'pc');
assert.deepEqual(mergeProfile(null,{...local,goals:{2:5}},remote,'remote').goals,{2:8});
assert.throws(()=>mergeProfile(null,{...start(),route:Array.from({length:121},(_,i)=>String(i))},start()),/size/);
const state={profiles:[{},original]},link={syncId:'test',owner:1};
assert.equal(linkedIndex(state,link,{id:1}),1);
assert.throws(()=>linkedIndex(state,link,{id:2}),/account/);
assert.throws(()=>linkedIndex({profiles:[original,original]},link,{id:1}),/unlinked/);
assert.throws(()=>linkedIndex({profiles:[{}]},link,{id:1}),/unlinked/);
const disk={trackedV2:{excluded:['bb']}},found=new Set(['cc']);
let sync=makeProgressSync(disk,found,canonical,{lookup:{},stat:{},weapons:{}},known,()=>new Set());
assert.deepEqual(sync.importSave(['old','bb','aa','cc','missing']),['aa']);
found.delete('aa');sync.manual(found);
assert.deepEqual(sync.importSave(['aa','bb']),[]);
assert.deepEqual([...found],['cc']);
const html=readFileSync(new URL('ui/index.html',import.meta.url),'utf8');
assert.ok(html.includes('el.firstElementChild.textContent=m.name;'));
assert.ok(html.includes('vmStartSaveImport();')&&html.includes('vmStartAccount();'));
console.log('Cloud profile isolation, merges, conflicts, aliases and save exclusions OK');
