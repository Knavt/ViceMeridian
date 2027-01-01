import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {brotliDecompressSync} from 'node:zlib';
import {merge,applyRevision} from './collections.mjs';
import {installPack} from './packs.mjs';
import {readOpenJsav} from './open-jsav.mjs';
import {previewSaveImport} from './save-import.mjs';
import {missionHint,missionJournalKeys} from './mission-hints.mjs';
import {sideStoryGroup,sideStoryRank} from './mission-groups.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url));
const {pois,catalog}=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
const merged=merge(pois,catalog.layer,catalog.tracker.weapons);
applyRevision(pois,merged,catalog.revision);
installPack(pois,catalog.patch,new Set());
const canonical=id=>merged.aliases.get(id)||id;
const byId=new Map(pois.items.map(p=>[p.id,p]));
let stored={},writes=0;
let language=0;
const api=new Function('sideStoryGroup','sideStoryRank','vt','vmBetaRead','vmBetaSave',read('beta-story.js')+
  '\nreturn {vmStoryChapters,vmStoryExtras,vmStoryManualExtras,vmStorySideGroups,vmStoryOperations,vmStoryRewards,vmStoryImport,vmStoryApply,vmStoryPercent,vmStoryLive};')(
  sideStoryGroup,sideStoryRank,s=>s.split('|')[language],
  (name,fallback)=>{assert.equal(name,'story');return stored??fallback},
  (name,value)=>{assert.equal(name,'story');writes++;stored=structuredClone(value)});
const {vmStoryChapters:chapters,vmStoryExtras:extras,vmStoryOperations:ops,vmStoryApply:apply}=api;
assert.equal(chapters.length,5);
assert.equal(new Set(chapters.flat().map(([id])=>id)).size,101);
assert.equal(extras.length,32);
const ids=rows=>rows.map(([id])=>id);
const original=ids(extras);
const shirley=['906b8d31','ed7417da'],manualKeys=shirley.map(id=>'o'+id);
assert.deepEqual(ids(api.vmStoryManualExtras),shirley);
assert.equal(new Set([...ids(chapters.flat()),...original,...shirley]).size,135);
const errands=[
 ["Get Shirley's Rum","Забрать ром для Ширли","拿到雪莉的朗姆酒","Consigue el ron de Shirley"],
 ["Steal the Scooter","Угнать скутер","偷走代步车","Roba la scooter"]
];
for(language=0;language<4;language++){
 const groups=api.vmStorySideGroups();
 assert.equal(groups.length,14);
 assert.equal(new Set(groups.map(g=>g.title)).size,groups.length);
 assert.deepEqual(groups.flatMap(g=>ids(g.rows)).sort(),[...original,...shirley].sort());
 assert.deepEqual(ids(extras),original,'grouping must not reorder import records');
 const tasks=groups.find(g=>g.id==='side_shirley').rows;
 assert.deepEqual(ids(tasks),shirley);
 for(const [i,[,name,link]] of tasks.entries()){
   assert.equal(name.split('|')[language],errands[i][language]);
   assert.equal(link.pin,['v_0x0eb9c7e8_-2479_-5973','og6_random-event-075'][i]);
   assert(byId.has(canonical(link.pin)));
   assert(link.hint.split('|')[language]?.trim());
   assert(link.label.split('|')[language]?.trim());
 }
 assert.equal(tasks[1][2].label.split('|')[language],['Start point','Место старта','起点','Punto de inicio'][language]);
 for(const [index,g] of groups.entries()){
   assert(g.title&&(!index||g.order>=groups[index-1].order));
   for(const [i,[id,name]] of g.rows.entries()){
     assert.equal(sideStoryGroup(id).id,g.id);
     assert.equal(sideStoryRank(id),i+1);
     assert.notEqual(g.title,name.split('|')[language],id);
   }
 }
 const pete=ids(groups.find(g=>g.id==='side_pete').rows);
 assert.equal(pete[0],'4ac3eb03');
 assert.equal(pete.at(-1),'74ed2fe5');
 assert.deepEqual(new Set(pete.slice(1,3)),new Set(['ee5fe964','8d14cfe4']));
}
const everySide={missions:original.map(id=>[id,2]),medals:[],cleared:[],tags:[],labels:[],taken:[]};
assert.deepEqual(api.vmStoryImport(everySide).keys,original.map(id=>'o'+id));
// A matching UI text ID is insufficient evidence, even if the document
// labels these as missions, optional tasks, medals or operation rewards.
for(const id of shirley){
 const facts={...everySide,missions:[1,2,3].map(type=>[id,type]),medals:[id],cleared:[id]};
 assert.deepEqual(api.vmStoryImport(facts).keys,[]);
 assert.equal(api.vmStoryLive([[id,'28c1baf5','c8134591']]),0);
}
for(const source of [1,3]){
 assert.equal(apply({keys:manualKeys},source),0);
 for(const key of manualKeys){
   stored={flags:{[key]:2}};
   assert.equal(apply({keys:manualKeys},source),0);
   assert.deepEqual(stored,{flags:{[key]:2}});
 }
 stored={};
}
const veto=api.vmStoryImport(everySide,{flags:{o4ac3eb03:0,o74ed2fe5:2}});
assert.equal(veto.count,30);
assert(!veto.keys.includes('o4ac3eb03')&&!veto.keys.includes('o74ed2fe5'));
assert.equal(writes,0);
const keys=missionJournalKeys(pois.items,chapters,extras);
assert.equal(keys.size,105);
assert.equal(keys.get('v_0x62131f35_-1783_-1913'),'m62131f35');
for(const [id,key] of keys){
  const rows=key.startsWith('m')?chapters.flat():extras;
  assert.equal(byId.get(id).n,rows.find(r=>r[0]===key.slice(1))[1].split('|')[0]);
}
const flags=new Set();
const message=(id,done=false)=>missionHint(byId.get(id),flags,done).split('|')[1];
assert.match(message('og6_easter-egg-123'),/блокнот/);
flags.add('og6_easter-egg-127');
assert.match(message('og6_easter-egg-123'),/Гараж уже отмечен/);
assert.doesNotMatch(message('og6_random-event-922'),/Гараж|Шахта/);
flags.add('og6_random-event-687');
assert.match(message('og6_random-event-922'),/Шахта уже отмечена/);
assert.match(message('og6_random-event-1133'),/Зак пропал/);
assert.match(message('og6_clothing-pickups-094'),/гардероб/);
assert.equal(missionHint(byId.get('og6_random-event-1118'),flags),'');
assert.equal(missionHint(byId.get('miss_cap2_gil_pistol'),flags),'');
assert.equal(missionHint({id:'og6_easter-egg-123',c:'pin'},flags),'');
assert.match(message('v_0x62131f35_-1783_-1913',true),/журнале/);
assert.doesNotMatch(message('v_0x62131f35_-1783_-1913'),/журнале/);
for(const p of pois.items){
  if(/^v_0x(8b35b6cc|5c00d590)_/.test(p.id))assert(!keys.has(p.id));
  for(const text of [missionHint(p,flags),missionHint(p,new Set(),keys.has(p.id))]){
    if(!text)continue;
    assert.equal(text.split('|').filter(s=>s.trim()).length,4,p.id);
  }
}
assert.deepEqual([...flags],['og6_easter-egg-127','og6_random-event-687']);
console.log('Mission hints:',pois.items.filter(p=>missionHint(p,flags)).length,'markers,',keys.size,'journal links');
for(const [id,name] of [...chapters.flat(),...extras]){
  assert.match(id,/^[a-f0-9]{8}$/);
  assert.equal(name.split('|').filter(s=>s.trim()).length,4);
}
assert.equal(new Set(ops.map(op=>op[0])).size,39);
assert.equal(new Set(ops.map(op=>op[3])).size,39);
assert.equal(ops.flatMap(op=>Object.keys(op[4])).length,96);
for(const [owner,,title,pin,values] of ops){
  assert.equal(byId.get(pin)?.c,'guaridas',owner);
  assert.equal(title.split('|').length,4);
  for(const id of Object.values(values))if(id)assert(byId.has(id),id);
}
const allowed=new Set(['ef1d450a','aaaabbbb']);
const preview=(doc,opts={})=>previewSaveImport(doc,{items:pois.items,canonical,tables:catalog.tracker,
  pendingVehicles:ids=>ids.filter(id=>allowed.has(id)),story:api.vmStoryImport,...opts});
assert.deepEqual(preview({ScriptGameCompletion:{Records:[
  {ContentId:0x906b8d31,CompletionType:2},{ContentId:0xed7417da,CompletionType:3},
  {ContentId:0x028f9e1c,CompletionType:2}
]}}).story.keys,['o028f9e1c']);
const story={'$0x45a134ec':{'$0x7ed0c5af':[
  {'$0xea0ddfb4':{$data:'0x98c85f2a'},'$0x56a4ee91':1},
  {ContentId:0x5cb7db5c,CompletionType:1},{ContentId:0xab5b5242|0,CompletionType:1},
  {ContentId:0x03da4607,CompletionType:2},{ContentId:0x11609837,CompletionType:3},
  {ContentId:0x028f9e1c,CompletionType:2},{ContentId:0x3ad0562c,CompletionType:1},
  {ContentId:0x37108ffc,CompletionType:0}
]}};
const stats={
  UniqueBaseIds:[0x0e3a164e,0x6112a557,0x88b7a27f,0xd3526971,0x7b9f9321],
  UniqueItemIds:[0,0x1a4b1e08,0x28c1baf5,0xae6e9c22,1234],
  UniqueScopes:[0xab25ee93|0,0x43449fd5,0x5b5eeffe,0x56e1500e],
  BoolData:{baseIds:[0,0,0,0,4],itemIds:[1,2,1,4,0],scopes:[0,0,3,0,0],DataValues:[true,false,true,true,true]},
  IntData:{baseIds:[1,1,1,1],itemIds:[1,2,1,4],scopes:[0,0,3,0],DataValues:[0x15c91700,0x6a3946ae,0x3825210a,0xc8134591|0]},
  UInt8Data:{baseIds:[2],itemIds:[0],scopes:[1],DataValues:[1]},
  FloatData:{baseIds:[3],itemIds:[3],scopes:[2],DataValues:[17.82001]}
};
const raw={CodeSaveBlocks:[
  {'$0x7a47cb05':{'$0x0635cbd9':stats}},
  {'$0x7a47cb05':{'$0x8496351d':{'$0x87fcfc4b':[{'$0x964561c1':0x35c1167e}]}}},
  {'$0x7a47cb05':{'$0xdee848ca':{Data:[{Id:0x8e304ce4,Status:0x8be},{Id:0x56e1500e,Status:0x80}]}}}
],ScriptSaveBlocks:[{'$0x24d043f2':{'$0x5299e475':story}}]};
const result=preview(raw);
assert.equal(writes,0);
assert.deepEqual(new Set(result.story.keys),new Set([
 'm62131f35','mcc31ef42','m11609837','m43449fd5','o028f9e1c','p5c00d590','gab25ee93','g8e304ce4','vab25ee93w'
]));
assert.equal(result.story.chapter,3);
assert.equal(result.story.percent,17.82001);
assert.equal(result.goals[0],undefined);
assert.equal(api.vmStoryPercent(99.999), '99.99%');
assert.deepEqual(new Set(result.ids),new Set(['cmp_cmp_m7junkyard','cmp_cmp_koltbowlingalley']));
assert.equal(preview(raw,{excluded:['cmp_cmp_m7junkyard']}).ids.includes('cmp_cmp_m7junkyard'),false);

// Synthetic JSAV, one UTF-8 document, independent lengths and offsets for each block.
const text=JSON.stringify(raw),blocks=[...raw.CodeSaveBlocks,...raw.ScriptSaveBlocks];
const start=Math.ceil((16+20*blocks.length)/16)*16;
const bytes=Buffer.alloc(Math.ceil((start+Buffer.byteLength(text))/16)*16);
bytes.write('JSAV');bytes.writeUInt32LE(3,4);bytes.writeUInt32LE(3,8);bytes.writeUInt32LE(1,12);
bytes.write(text,start);
blocks.forEach((row,i)=>{
 const value=JSON.stringify(row),id=Object.keys(Object.values(row)[0])[0].slice(3);
 [parseInt(id,16),1,0,bytes.indexOf(value,start),Buffer.byteLength(value)].forEach((v,j)=>bytes.writeUInt32LE(v,16+20*i+4*j));
});
assert.deepEqual(preview(readOpenJsav(bytes)),result);
assert.equal(apply(result.story),8);
assert.equal(apply(result.story),0);
assert.equal(writes,1);
assert.equal(preview(raw).story,undefined);
stored.flags.mcc31ef42=0;
assert(!preview(raw).story);
const other=preview({ScriptGameCompletion:{Records:[{ContentId:0xf17f1279,CompletionType:1},{ContentId:0xde5b4ebf,CompletionType:1}]}});
assert(other.story.keys.includes('m5c00d590'));
assert.equal(preview({Stats:{...stats,FloatData:{...stats.FloatData,DataValues:[100]}}}).goals[0],1);
assert.equal(preview({Stats:{...stats,FloatData:{...stats.FloatData,DataValues:[99.9]}}}).goals[0],undefined);

const cars={DiscoverableMemoryData:{DiscoverableMemoryData:[
 {DiscoverableType:3,NameHashes:{$data:[0xef1d450a|0,0xaaaabbbb,1234]},Flags:{$data:[3,0,1]}},
 {DiscoverableType:5,NameHashes:[0xaaaabbbb],Flags:[1]}
]}};
const inventory={Inventory:{Inventories:[{InventoryId:0xc0000002|0,Items:{$data:[2,18]},
 Vehicles:{OriginalPresets:[0xaaaabbbb,0xef1d450a,0xef1d450a],SerialNumbers:[1,2,3],ItemIds:[7,7,7],Quantities:[1,0,1]}}]}};
assert.deepEqual(preview(cars).variants,['ef1d450a']);
assert.deepEqual(preview(inventory).variants,['aaaabbbb']);
assert.deepEqual(new Set(preview({...cars,...inventory}).variants),allowed);
const vehicle={source:'save_parser',category:'vehicles',collected:true,item_hash:'0xef1d450a'};
const sync={appVersion:'1.7.0',slotId:'abc',items:[vehicle,{...vehicle,slotId:'xyz',item_hash:'aaaabbbb'}]};
assert.deepEqual(preview(sync).variants,['ef1d450a']);
assert.equal(preview({...sync,items:[{...vehicle,collected:false}]}).variants,undefined);
assert.equal(preview({...sync,items:[{...vehicle,source:'manual'}]}).variants,undefined);
assert.equal(preview({...sync,items:[],extendedProgress:{standouts:['aaaabbbb']}}).variants[0],'aaaabbbb');
assert.equal(preview(sync,{pendingVehicles:()=>[]}).variants,undefined);
assert.throws(()=>preview({ScriptSaveBlocks:[...raw.ScriptSaveBlocks,...raw.ScriptSaveBlocks]}),e=>e.code==='UNSUPPORTED');
// Several explicitly chosen, independently evolving slots. No real saves.
const slot=id=>({fileId:id,label:id,format:'json',stamp:'old',kind:'open-save',slotId:id});
const files=new Map(['a','b','c'].map(id=>[id,{id,label:id,format:'json',stamp:'first'}]));
const received=[],reads=[];
const context={
 ArrayBuffer,TextDecoder,disk:{saveLink:slot('a')},vmCloud:{busy:false},vmDlg:{open:false},
 vmHold:false,vmPause:false,vmSwitching:false,vt:s=>s.split('|')[1],showWpToast(){},flushProgress:async()=>{},
 invoke:async(cmd,{id,stamp})=>{
   const file=files.get(id);
   if(cmd==='watched_save')return file;
   assert.equal(cmd,'read_open_save');assert.equal(file.stamp,stamp);
   reads.push(id);return new TextEncoder().encode(id).buffer;
 }
};
runInNewContext(read('save-panel.js').toString().replace(/^import .*;$/gm,''),context);
context.vmPreview=id=>({format:'open-save',slotId:id,ids:[id]});
context.vmAcceptSave=async(change,root)=>{
 assert.equal(root,context.disk.saveLink);
 received.push(change.slotId);return 1;
};
context.vmSetLocalLinks([context.disk.saveLink,slot('b')]);
await context.vmWatchSlot();
assert.deepEqual(received,[]);
files.get('a').stamp='rewrite';
await context.vmWatchSlot();
assert.deepEqual(received,['b']);
await context.vmWatchSlot();
assert.deepEqual(received,['b','a']);
files.delete('a');files.get('b').stamp='second';
await context.vmWatchSlot();await context.vmWatchSlot();
assert.deepEqual(received,['b','a','b']);
context.vmSetLocalLinks(context.vmLocalLinks().filter(s=>s.fileId==='b'));
assert.equal(context.disk.saveLink.fileId,'b');
assert(!context.disk.saveLink.otherSlots);
files.get('b').format='asav';files.get('b').stamp='third';
await context.vmWatchSlot();await context.vmWatchSlot();
assert.deepEqual(reads,['b','a','b']);
context.vmSetLocalLinks([]);
assert.equal(context.disk.saveLink,null);
// A cleared operation and the 96 individual valuables have separate state.
stored={flags:{g56e1500e:1,v56e1500ew:0},chapter:4,percent:62};
const live=api.vmStoryLive;
assert.equal(ops.find(([id])=>id==='5fe3c3ea')[4].t,'og6_luxury-watch-019');
const safe=['56e1500e','28c1baf5','c8134591'];
const weapon=['56e1500e','1a4b1e08','15c91700'];
assert.equal(live([safe,weapon]),1);
assert.equal(stored.flags.v56e1500ea,3);
assert.equal(stored.flags.v56e1500ew,0,'manual undo');
assert.equal(stored.flags.v56e1500eb,undefined);
assert.equal(stored.percent,62);
assert.equal(live([safe,weapon]),0);
assert.equal(live([['0043448f','1a4b1e08','15c91700']]),1);
assert.equal(stored.flags.v0043448fw,3);
assert.equal(stored.flags.g0043448f,undefined);
assert.equal(live([['56e1500e','8544f3fa','af92fd7c']]),1);
assert.equal(stored.flags.v56e1500eb,3);
stored={};
for(const bad of [null,[],[true],[safe.slice(1)],[safe,['56e1500e','28c1baf5','15c91700']],
                  [['ffffffff','28c1baf5','15c91700']],[['56e1500e','11111111','15c91700']],
                  [['56e1500e','28c1baf5','ffffffff']]])assert.equal(live(bad),0);
assert.deepEqual(stored,{});
assert.equal(live([['2c2805fa','1a4b1e08','3825210a']]),0,'ambiguous safe');
assert.equal(live([['2c2805fa','1a4b1e08','3825210a'],['2c2805fa','8544f3fa','15475845']]),2);
assert.equal(stored.flags.v2c2805faa,3);
assert.equal(stored.flags.v2c2805fab,3);
const lua=read('../../mod/leonida_stats.luau').toString().toLowerCase();
for(const row of ops)assert(lua.includes('0x'+row[0]),row[0]);
// Every configured reward must work regardless of its runtime slot number.
const slots=['8544f3fa','76fb5767','1a4b1e08','28c1baf5'];
assert.equal(Object.keys(api.vmStoryRewards).length,39);
for(let offset=0;offset<4;offset++){
  stored={};
  const packets=[];
  for(const [owner,,,,items] of ops){
    const labels=api.vmStoryRewards[owner];
    assert.deepEqual(new Set(Object.keys(labels)),new Set(Object.keys(items)));
    Object.values(labels).forEach((id,i)=>packets.push([owner,slots[(i+offset)%4],id]));
  }
  assert.equal(live(packets),96);
  assert.equal(live(packets.reverse()),0);
  for(const [owner,,,,items] of ops)for(const kind of Object.keys(items))
    assert.equal(stored.flags['v'+owner+kind],3,owner+kind);
}
stored={};
for(const [owner,label,kind] of [
  ['0199cf00','9e0d9d1c','s'],['06f093e8','62594b3e','s'],['28173bc2','9ca9a3d6','s'],
  ['2c2805fa','207afff4','c'],['2c2805fa','b28b2416','w'],['2e7a0f25','111243ee','w'],
  ['3953cce8','b6fb4e0f','s'],['7bdf2ca6','e5b9646b','w'],['ae66d898','71611173','s'],
  ['ae66d898','35c2bad6','w'],['f7cab3c1','883fe265','w'],['ca5c31e9','83e256d7','d']
]){
  assert.equal(live([[owner,slots[0],label]]),1);
  assert.equal(stored.flags['v'+owner+kind],3);
}
stored={};
assert.equal(live([['0043448f',slots[0],'111243ee']]),0);
for(const [owner,label] of [['2c2805fa','a0cc8099'],['4058221e','c0e4c7ba']]){
  const packet=[owner,slots[0],label];
  assert.equal(live([packet,packet]),0);
  assert.equal(live([packet,[owner,slots[2],label]]),2);
}
console.log('PASS story: 101 chapter entries, 32 importable and 2 manual tasks, 39 operations, 96 individual valuables, JSAV/JSON, vehicle album and independent watched slots, live loot evidence');
