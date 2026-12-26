import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const app=JSON.parse(read('../../updates/app.json'));
const html=read('ui/index.html');
assert.ok(html.includes(`<title>ViceMeridian ${app.release}</title>`));
assert.equal(JSON.parse(read('tauri.conf.json')).version,app.release);
assert.equal(read('Cargo.toml').match(/^version = "(.+)"$/m)[1],app.release);

// Exercise the generated UI with the same feed, then a newer build.
const installed=html.match(/const vmApp=.+?;/)[0];
const buttons=[],labels=[];
let feed=app;
const ctx={
 TextEncoder,vmPoints:new Map(),vt:s=>s.split('|')[0],vr:()=>({}),
 vx:(_,tag,text)=>{if(text)labels.push(text);return {replaceChildren(){}}},
 vb:(_,text,click)=>{buttons.push({text,click});return {}},
 invoke:async(name,{kind})=>{
   assert.equal(name,'fetch_component');
   assert.equal(kind,'app');
   return JSON.stringify(feed);
 }
};
runInNewContext(installed+'\n'+read('components.js')+`
 vmPacksState.photos=vmPacksState.translations={active:{version:0}};
 vmPacks({});
`,ctx);
assert.ok(labels.includes('Application · '+app.release));
const updates=buttons.filter(b=>b.text==='Check GitHub');
assert.equal(updates.length,3,'application, translations and photos');
const check=updates[0].click;
await check();
assert.ok(labels.includes('No newer version'));
assert.ok(!buttons.some(b=>b.text==='View releases'));
feed={...app,version:app.version+1};
await check();
assert.ok(buttons.some(b=>b.text==='View releases'));
console.log('PASS application update check',app.release,app.version);
