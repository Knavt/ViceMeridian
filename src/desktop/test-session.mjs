import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {holdFix,hasClock,raiseGoals} from './session.mjs';

const sample={live:false,hasPos:true,updatedAt:200,gameHour:0,gameMin:0};
for(const session of [null,0,NaN,undefined,201]){
 assert(!holdFix(sample,session));
 assert(!hasClock(sample,session));
}
assert(holdFix(sample,100)&&hasClock(sample,100));
assert(!holdFix({...sample,hasPos:false},100));
assert(!holdFix({...sample,live:true},100));
assert(hasClock({...sample,live:true},100));
for(const gameHour of [-1,24,NaN,undefined,null,4.5,'3']){
 assert(!hasClock({...sample,gameHour},100));
}
const goals={0:1,1:35},targets=[[1],[100],[39]];
assert(raiseGoals(goals,{1:44,2:39},targets));
assert(!raiseGoals(goals,{0:2,1:14,2:45,3:1,'01':70},targets));
assert.deepEqual(goals,{0:1,1:44,2:39});

// Exercise the actual local watcher with fake native reads and two slots.
const source=readFileSync(new URL('save-panel.js',import.meta.url),'utf8').replace(/^import .*;$/gm,'');
const fixture={id:'a',format:'json',stamp:'2'};
const link={fileId:'a',stamp:'1',slotId:'game1',format:'json',kind:'open-save'};
let rows=[{...fixture,id:'b'}],reads=0,writes=0,found=0;
let slot='game1',mode='open-save',beforeRead=()=>{};
const ctx={
 ArrayBuffer,TextDecoder,TextEncoder,disk:{saveLink:link},vmCloud:{busy:false},
 vmDlg:{open:false},vmSwitching:false,vmHold:false,vmPause:false,
 invoke:async(cmd,body)=>{
   if(cmd==='watched_save'){assert.equal(body.id,'a');return rows.find(s=>s.id===body.id)}
   assert.equal(cmd,'read_open_save');assert.equal(body.id,'a');assert.equal(body.stamp,fixture.stamp);
   reads++;beforeRead();return new TextEncoder().encode('{"a":1}').buffer;
 },
 showWpToast(){},flushProgress:async()=>{writes++},vt:s=>s
};
runInNewContext(source,ctx);
ctx.vmPreview=input=>{assert.equal(JSON.parse(input).a,1);return {format:mode,slotId:slot,ids:['one']}};
ctx.vmAcceptSave=async()=>++found;
await ctx.vmWatchSlot();
rows=[fixture];
for(const key of ['vmPause','vmSwitching','vmHold']){
 ctx[key]=true;await ctx.vmWatchSlot();ctx[key]=false;
}
await ctx.vmWatchSlot();assert.equal(reads,0);
await ctx.vmWatchSlot();assert.equal(link.stamp,'2');
await ctx.vmWatchSlot();assert.equal(reads,1);assert.equal(found,1);assert.equal(writes,1);
fixture.stamp='3';slot='game2';
await ctx.vmWatchSlot();fixture.stamp='4';await ctx.vmWatchSlot();assert.equal(reads,1);
await ctx.vmWatchSlot();assert.equal(link.stamp,'2');assert.equal(found,1);
slot='game1';mode='vise';await ctx.vmWatchSlot();assert.equal(found,1);
mode='open-save';beforeRead=()=>ctx.disk.saveLink=null;
await ctx.vmWatchSlot();await ctx.vmWatchSlot();assert.equal(found,1);assert.equal(writes,1);
ctx.disk.saveLink=link;fixture.format='asav';const before=reads;
await ctx.vmWatchSlot();await ctx.vmWatchSlot();assert.equal(reads,before);
console.log('PASS paused position and clock, monotonic goals, watcher stability and slot isolation');
