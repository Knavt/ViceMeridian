import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {mergeProfile,pinId,projection} from './cloud.mjs';
import {resolveFound} from './collections.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n');
const section=(text,start,end)=>{
 const i=text.indexOf(start),j=text.indexOf(end,i+start.length);
 assert(i>=0&&j>i,start);
 return text.slice(i,j);
};
const noop=()=>{},id='miss_cap2_candy_bat',ids=new Set([id]);
const desktop=read('progress.js'),mobile=read('lan-mobile.js');
{
 const blobUrl='blob:presets',json='{"type":"ViceMeridian.filters","version":1,"views":[]}';
 let saved,downloaded,removed,cleanup,revoked;
 const ctx=createContext({
   Blob,URL:{createObjectURL:b=>{saved=b;return blobUrl},revokeObjectURL:u=>revoked=u},
   document:{createElement:tag=>({tag,click(){downloaded=this},remove(){removed=true}}),body:{append(){}}},
   setTimeout:fn=>{cleanup=fn}
 });
 runInContext(section(mobile,'async function invoke(','function vmLanStart()'),ctx);
 assert.equal(await ctx.invoke('export_settings',{json}),true);
 assert.equal(downloaded.download,'ViceMeridian-filters.json');
 assert.equal(downloaded.href,blobUrl);
 assert.equal(await saved.text(),json);
 assert(removed);cleanup();assert.equal(revoked,blobUrl);
}
const desktopCtx=createContext({
 disk:{activeRun:'A'},vmSwitching:false,readyToSave:true,selectedPoi:null,
 customMarkers:[],foundSet:new Set(),userNotes:{[id]:'original'},canonical:x=>x,
 saveFound:noop,saveMarkers:noop,saveNotes:noop,updateProgressUI:noop,markRenderDirty:noop,
 flushProgress:async()=>{},document:{},rebuildMarkerDOM:noop,hideNewFinds:added=>assert.deepEqual([...added],[id])
});
runInContext(desktop.slice(desktop.indexOf('async function applyLanProgress(')),desktopCtx);
const delta={found:[id],notes:{[id]:null},prior:{[id]:'original'},markers:[]};
const send=(run,expires=Date.now()+5000)=>desktopCtx.applyLanProgress({run,delta,expires},ids);
assert.equal(await send('B'),'profile');
desktopCtx.vmSwitching=true;
assert.equal(await send('A'),'profile');
desktopCtx.vmSwitching=false;
assert.equal(await send('A',0),'failed');
desktopCtx.userNotes[id]='PC edit';
assert.equal(await send('A'),'notes');
assert.equal(desktopCtx.userNotes[id],'PC edit');
assert.equal(desktopCtx.foundSet.size,0,'rejected request must not partially apply');
desktopCtx.userNotes[id]='original';
desktopCtx.selectedPoi={id};
desktopCtx.document.activeElement={id:'ic-note-input'};
assert.equal(await send('A'),'notes');
desktopCtx.selectedPoi=null;
let release;
desktopCtx.flushProgress=()=>new Promise(resolve=>{release=resolve});
const accepted=send('A');
assert.equal(await Promise.race([accepted,'waiting']),'waiting');
release();
assert.equal(await accepted,'ok');
assert.equal(desktopCtx.foundSet.size,1);
assert(!Object.hasOwn(desktopCtx.userNotes,id));

// Simulate a paired browser. A newer desktop edit must survive a stale
// phone delete, while the user can retry against the original playthrough.
const nodes=[],baseline={run:'A',found:[],notes:{[id]:'original'},markers:[]};
let run='B',posted;
const phone=createContext({
 vx(){const n={classList:{toggle:noop,contains:()=>false},setAttribute:noop};nodes.push(n);return n},
 document:{getElementById:k=>k==='set-tab-host'?{replaceChildren:noop}:null},
 location:{host:'test'},vt:s=>s.split('|')[0],vmI:{onChange:noop},
 lanBaseline:structuredClone(baseline),availableIds:ids,aliasMap:new Map(),canonical:x=>x,
 resolveFound,foundSet:new Set(),customMarkers:[],userNotes:{...baseline.notes},
 saveFound:noop,saveNotes:noop,saveMarkers:noop,rebuildMarkerDOM:noop,updateProgressUI:noop,
 markRenderDirty:noop,selectedPoi:null,setInterval:noop,connectLiveFeed:noop,
 async lanSnapshot(path,body){
   posted=body;
   if(body?.run!==run)throw Error('profile');
   return {run,ok:true,found:[],markers:[],notes:{}};
 }
});
runInContext(section(mobile,'function lanValues(p)','async function invoke(')+mobile.slice(mobile.indexOf('function vmLanStart(){'))+'\nvmLanStart();',phone);
const sync=nodes.find(n=>n.id==='vm-lan-sync').onclick;
delete phone.userNotes[id];
await sync();
assert.equal(posted.run,'A');
assert.equal(posted.notes[id],null);
assert.equal(posted.prior[id],'original');
assert.equal(phone.lanBaseline.run,'A');
assert.equal(phone.userNotes[id],undefined);
assert.match(nodes.find(n=>n.id==='vm-sync-result').textContent,/Different PC profile/);
run='A';await sync();
assert.equal(phone.lanBaseline.notes[id],undefined);
assert.equal(phone.userNotes[id],undefined);

// A JSON export carries the original cloud identity and the map height.
const account=read('account.js');
const importPin=new Function('pinId',section(account,'function vmImportPin(','function vmSnapshot(')+';return vmImportPin')(pinId);
const pins=[],point={x:61,y:114,z:79,name:'Roof',cloudId:'pin-00000000-0000-0000-0000-000000000001'};
assert(importPin(pins,JSON.parse(JSON.stringify(point))));
assert.deepEqual(pins,[point]);
assert(!importPin(pins,{...point,x:30,z:14}));
assert.deepEqual(pins,[point]);
const profile=points=>projection({found:[],favorites:[],route:[],pins:points.map(p=>({...p,id:p.cloudId}))},ids,x=>x);
assert.equal(mergeProfile(null,profile(pins),profile([point])).pins.length,1);
const legacy=[{x:61,y:114,name:'Roof'}];
assert(!importPin(legacy,point));
assert.deepEqual(legacy,[point]);
const invalid=[];
assert(importPin(invalid,{...point,z:Infinity,cloudId:'invalid'}));
assert.deepEqual(invalid,[{x:61,y:114,name:'Roof'}]);
assert(importPin(invalid,{...point,x:70,z:0}));
assert.equal(invalid[1].z,0);
assert(read('ui/index.html').includes('if(vmImportPin(customMarkers,m))addedMarkers++'));
assert(read('ui/index.html').includes('await writeChain;\n   if(backup)'));
console.log('PASS LAN profile binding, note deletion, conflicts, pending writes, pin height and cloud identity');
