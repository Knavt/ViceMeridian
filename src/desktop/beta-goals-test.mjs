// node src/desktop/beta-goals-test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import bundleJournal from './beta-journal.cjs';
import {raiseGoals} from './session.mjs';
import {previewSaveImport} from './save-import.mjs';

const text=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const journal=bundleJournal(text('journal.js'));
function node(parent,tag,textContent=''){
 const n={tag,children:[],textContent,classList:{toggle(_class,yes){n.done=yes},add(){}}};
 parent?.children.push(n);
 return n;
}
const disk={goals:{1:100,2:17},found:['manual'],trackedV2:{manual:['manual']}};
const ctx={disk,document:{},writeProgress(){},vx:node,vr:host=>node(host,'row'),
 vb:(host,text,fn)=>Object.assign(node(host,'button',text),{click:fn}),vt:t=>t.split('|')[1]};
runInNewContext(journal+'\nthis.targets=vmTargets;this.refresh=()=>vmUpdateCounters();',ctx);
const host=node(null,'main');host.isConnected=true;
ctx.vmGoals(host);
const row=host.children.find(r=>r.children[0]?.textContent==='Любые дополнительные задания');
const [,field,limit,done,restore]=row.children;
assert.equal(field.value,100);assert.equal(limit.textContent,'/ 102');
assert.equal(done.done,false);assert.equal(restore.hidden,true);
const state=ctx.vmOptionalTasks();
const live=v=>{raiseGoals(disk.goals,{1:v},ctx.targets,state);ctx.refresh()};
live(100);assert.equal(done.done,false);
live(67);assert.equal(field.value,67);
assert.equal(restore.textContent,'Вернуть 100');
restore.click();assert.equal(field.value,100);
live(42);assert.equal(field.value,100);
restore.click();assert.equal(field.value,42);
live(101);assert.equal(done.done,false);
live(102);assert.equal(done.done,true);
assert.match(host.children[0].textContent,/^1 \/ 35/);
field.value='23';field.onchange();
live(102);assert.equal(field.value,23);assert.equal(done.done,false);
restore.click();assert.equal(field.value,102);
field.value='27';field.onchange();restore.click();assert.equal(field.value,102);
assert.deepEqual(disk.found,['manual']);assert.deepEqual(disk.trackedV2.manual,['manual']);
assert.equal(disk.goals[2],17);
const other=ctx.vmProfileChange(structuredClone(disk),'different','Another');
assert.equal(other.goals[1],undefined);
assert.equal(other.betaV1.optionalTasks,undefined);
assert.equal(ctx.vmProfileChange(other,'default').goals[1],102);

const parse=(input,overrides={})=>previewSaveImport(input,{
 items:[],tables:{lookup:{},weapons:{},stat:{}},optionalTasks:{},...overrides
}).goals[1];
const stats=(n,group='IntData',owner=0x5b5eeffe)=>({Stats:{
 UniqueBaseIds:[0x2494118a],UniqueItemIds:[0],UniqueScopes:[owner],
 [group]:{baseIds:[0],itemIds:[0],scopes:[0],DataValues:[n]}
}});
for(const n of [1,99,100,101,102,120]){
 const expected=Math.min(n,102);
 assert.equal(parse(stats(n)),expected);
 const record={key:'optionaltasks',of:100,value:n,shown:Math.min(100,n),source:'counter'};
 assert.equal(parse({feature:'checklist',lines:[record]}),expected);
 assert.equal(parse({feature:'checklist',lines:[{...record,counterMatchesPercent:false}]}),undefined);
}
assert.equal(parse(stats(100,'FloatData')),undefined);
assert.equal(parse(stats(100,'IntData',123)),undefined);
assert.equal(parse(stats(48),{goals:{1:100}}),48);
assert.equal(parse(stats(48),{goals:{1:100},optionalTasks:{measured:true}}),undefined);
assert.equal(parse(stats(102),{goals:{1:11},optionalTasks:{manual:true}}),undefined);
assert.equal(parse({done_json:'[]',verified_json:'[[],[]]',goals_json:'{"1":102}',goals_rev:'2'}),102);
console.log('PASS pooled optional tasks: old 100, current 102, manual overrides, profile isolation and imports');
