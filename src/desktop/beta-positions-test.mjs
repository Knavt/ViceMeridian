// node src/desktop/beta-positions-test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {runInNewContext} from 'node:vm';
import {makeActionIndex,makeCalibration,makeProgressSync} from './sync.mjs';
import {merge,applyRevision} from './collections.mjs';
import {installPack} from './packs.mjs';
import {place} from './heights.mjs';
import {previewSaveImport} from './save-import.mjs';
import bundleJournal from './beta-journal.cjs';

const file=path=>readFileSync(new URL(path,import.meta.url));
const scoop='30c4edff75b22870',yellow='1beed6bac0323ac3';
const pin={id:'crate',c:'og6_scoop',x:-32,y:64,z:18};
const box={id:'box',c:'og6_loot',sf:'yellow',x:-32,y:64,z:11};
const live={kind:'loot',model:scoop,x:-29,y:63.5,z:14.44,fresh:true};
const save={...live,z:14.46,fresh:false};
const entry={x:live.x,y:live.y,gameZ:live.z};
const rows=[pin,box];
const init=(items=rows,profile={},manual=new Map(),refs={})=>makeCalibration(items,makeActionIndex(items,refs),refs,profile,manual);
const serial=c=>JSON.parse(JSON.stringify(c.snapshot()));
const event=(cal,e=live,source='live',session=1,preview=false)=>cal.observe([e],source,session,preview);
const both=c=>{event(c);event(c,save,'save');return c.point(pin.id)};
for(const e of [null,{}, {...live,kind:'randy'},{...live,kind:'proximity'},{...live,fresh:1},
 {...live,model:'deadbeef75b22870'},{...live,x:Infinity},{...live,y:NaN},{...live,z:9999},
 {...live,x:0,y:0},{...live,x:-23},{...live,z:null}]){
 assert.equal(event(init(),e).count,0);
}
assert.equal(event(init(),live,'external').count,0);
for(const p of [{...pin,id:'also',x:-44},{...pin,id:'upstairs',z:25},{...pin,id:'other',x:-22}]){
 assert.equal(both(init([pin,p])),undefined);
}
assert.equal(both(init([{...pin,n:'Containers (2)'}])),undefined);
assert.equal(both(init([{...pin,gameZ:14}])),undefined);
assert.equal(both(init(rows,{},new Map(),{crate:[-32,64,14,'known']})),undefined);
assert.equal(both(init(rows,{},new Map([['crate',entry]]))),undefined);
assert.equal(both(init([pin,{...pin,id:'other',x:100}],{},new Map([['other',entry]]))),undefined);
for(const p of [{...box,sf:'special'},{...box,code:'9999'},{...box,doorCode:'99'}]){
 assert.equal(event(init([p]),{...live,model:yellow}).count,0);
}
const c=init();
assert.deepEqual(event(c,save,'save',null,true),{count:1,moved:[]});
assert.deepEqual(c.ids(),[]);
event(c,save,'save');
assert.equal(event(c,save,'save').count,0);
assert.equal(c.point('crate'),undefined);
assert.deepEqual(event(c,live,'live',1,true),{count:1,moved:['crate']});
assert.equal(c.point('crate'),undefined);
assert.deepEqual(event(c).moved,['crate']);
assert.deepEqual(c.point('crate'),entry);
assert.equal(c.point('box'),undefined);
assert.deepEqual(init(rows,serial(c)).point('crate'),entry);
assert.equal(init([{...pin,x:-31}],serial(c)).point('crate'),undefined);
assert.equal(init(rows,serial(c),new Map([['crate',entry]])).point('crate'),undefined);
assert.equal(init().point('crate'),undefined);
c.disable('crate',true);
assert.equal(init(rows,serial(c)).point('crate'),undefined);
assert.equal(both(c),undefined);
c.disable('crate',false);
assert.deepEqual(c.point('crate'),entry);
c.toggle(false);
assert.equal(event(c,{...live,z:52}).count,0);
assert.equal(c.point('crate'),undefined);
c.toggle(true);
assert.deepEqual(event(c,{...live,z:52}).moved,['crate']);
assert.equal(both(init(rows,serial(c))),undefined);
const batch=init();
event(batch);
assert.deepEqual(batch.observe([save,{...save,x:save.x+1}],'save').moved,[]);
assert.equal(batch.point('crate'),undefined);
const game=init();
event(game);
event(game,save);
assert.equal(game.point('crate'),undefined,'single session');
assert.deepEqual(event(game,save,'live',2).moved,['crate']);
assert.deepEqual(init(rows,serial(game)).point('crate'),entry);
const log=init();
event(log,save,'history');
event(log,save,'live',1);
event(log,save,'live',2);
assert.equal(log.point('crate'),undefined,'old log or repeated sight of opened container');
event(log,save,'save');
assert.equal(log.point('crate').gameZ,save.z);
const fixed=init();
for(const source of ['live','save'])event(fixed,{...live,model:yellow},source);
assert.deepEqual(fixed.point('box'),entry);
assert.equal(fixed.point('crate'),undefined);

// Check watcher acceptance and manual profile isolation using the desktop functions.
const items=structuredClone(rows),tables={actions:makeActionIndex(items),lookup:{},stat:{},weapons:{}};
const foundSet=new Set(['crate']),disk={};
const progressSync=makeProgressSync(disk,foundSet,x=>x,tables,new Set(['crate','box']),()=>new Set());
const frame={playing:true,actions:[live],found:{},events:[],ramValid:true,done:[]};
assert.deepEqual(progressSync.apply({...frame,baseline:true}).observations,[]);
assert.deepEqual(progressSync.apply(frame).observations,[live]);
assert.equal(progressSync.apply(frame).changed,false);
const ctx={disk,window:{},makeCalibration,place,tables,revision:{},vmSwitching:false,
 vmBetaRead:(k,d)=>disk.betaV1?.[k]??d,vmBetaSave:(k,v)=>{(disk.betaV1??={})[k]=v},
 vmPoints:new Map(items.map(p=>[p.id,p])),vmToolsRegions:new WeakMap(),vmToolsRegionIndex:null,
 spatial:{rebuild(){}},pinVersion:0,markRenderDirty(){},trip:null,selectedPoi:null,refreshCheckSettings(){},
 poiItems:items,foundSet,collect:()=>new Set(),canonical:x=>x,previewSaveImport,progressSync,
 readyToSave:true,vmCheckpoint:async()=>true,vmRefresh(){},flushProgress:async()=>{},vt:x=>x};
runInNewContext(['positions.js','save-panel.js'].map(k=>file(k).toString().replace(/^import .*;$/gm,'')).join('\n'),ctx);
ctx.registerPositions(items);
ctx.vmMeasureObjects([live],'live',1);
const doc={Persistence:{ClearData:[{Archetype:'0x'+scoop,Position:save}]}};
const preview=ctx.vmPreview(doc);
assert.equal(preview.positions.count,1);
assert.equal(preview.ids.length,0);
assert.equal(ctx.vmPreview({savedContainers:[{...save,subcat:'scoops'}]}).positions,undefined);
assert.equal(ctx.vmPreview(frame).positions,undefined);
assert.equal(items[0].x,pin.x);
assert.equal(await ctx.vmAcceptSave(preview),0);
assert.equal(ctx.vmPreview(doc).positions,undefined);
assert.deepEqual([...foundSet],['crate']);
assert.equal(items[0].x,live.x);
assert.equal(items[0].mapZ,pin.z);
assert.equal(items[0].gameZ,live.z);
assert.equal(ctx.pinVersion,1);
assert.equal(disk.positionEditsV1,undefined);
assert.equal(disk.betaV1.positions.records.length,1);
const journal=bundleJournal(file('journal.js').toString());
runInNewContext(journal.slice(journal.indexOf('const vmBlank='),journal.indexOf('async function vmCheckpoint')),ctx);
disk.cats=['atms','guaridas'];
disk.betaV1.subFilters=[['guaridas',['gang_king','gang_kolt']]];
const other=ctx.vmProfileChange(structuredClone(disk),'other','Another save');
assert.equal(other.betaV1.positions,undefined);
assert.equal(other.cats,null);
assert.equal(other.betaV1.subFilters,undefined);
const original=ctx.vmProfileChange(other,'default');
assert.deepEqual(original.cats,disk.cats);
assert.deepEqual(original.betaV1.subFilters,disk.betaV1.subFilters);
assert.deepEqual(init(rows,original.betaV1.positions).point('crate'),entry);
// Use the actual card and settings callbacks on a minimal DOM.
const byName=new Map();
function element(){
  return {cloneNode:element,after(){},before(){},append(){},remove(){byName.delete(this.id)},
    set id(n){this.name=n;byName.set(n,this)},get id(){return this.name}};
}
ctx.document={getElementById:id=>byName.get(id),querySelector:()=>null};
ctx.vx=element;ctx.vb=(host,text,fn)=>Object.assign(element(),{onclick:fn});
ctx.vmI={onChange(){}};ctx.markerState=null;
byName.set('vm-gps-tools',{parentElement:element()});
byName.set('vm-sound',{parentElement:element()});
runInNewContext(file('location-checks.js').toString(),ctx);
ctx.checkSettings();
const option=byName.get('vm-auto-position');
ctx.selectedPoi=items[0];
option.checked=false;option.onchange();
assert.equal(items[0].x,pin.x);
option.checked=true;option.onchange();
assert.equal(items[0].x,live.x);
byName.get('vm-undo-position').onclick();
assert.equal(items[0].x,pin.x);
assert.equal(init(rows,disk.betaV1.positions).point('crate'),undefined);
byName.get('vm-undo-position').onclick();
assert.equal(items[0].x,live.x);
ctx.vmMeasureObjects([{...live,z:15.9}],'live',2);
assert.equal(items[0].x,pin.x);
assert.equal(items[0].gameZ,null);
assert.equal(ctx.pinVersion,6);

// A synthetic observation on every published marker. Never open a real profile.
const {pois:db,catalog:b}=JSON.parse(brotliDecompressSync(file('../../updates/map-db.br')));
const merged=merge(db,b.layer,b.tracker.weapons);
applyRevision(db,merged,b.revision);installPack(db,b.patch,new Set());
const refs=b.revision.scoopObjects;
const all=init(db.items,{},new Map(),refs);
const fixtures=db.items.filter(p=>p.c==='og6_scoop'||p.c==='og6_loot'&&p.sf==='yellow')
 .map(p=>({...live,x:p.x,y:p.y,z:p.z,model:p.c==='og6_scoop'?scoop:yellow}));
assert.equal(all.observe(fixtures,'live',123).moved.length,0);
const matched=all.observe(fixtures,'save').moved;
const byId=new Map(db.items.map(p=>[p.id,p]));
const counts={og6_scoop:0,og6_loot:0};
for(const id of matched){
 const p=byId.get(id);
 assert.equal(refs[id],undefined);
 assert.deepEqual(all.point(id),{x:p.x,y:p.y,gameZ:p.z});
 counts[p.c]++;
}
assert.ok(counts.og6_scoop>0&&counts.og6_loot>0);
console.log('PASS object calibration, profiles, replays, conflicts, undo and import. Isolated test candidates at catalogue XY:',counts);
