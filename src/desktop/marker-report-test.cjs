'use strict';
// Desktop form with a local transport stub. Never opens a network connection.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {sample}=require('./heights.mjs');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const suite=read('suite.js');
const source=[
 suite.slice(0,suite.indexOf('const vmDlg=')),
 read('beta.js').match(/^function vmBetaId\(.+$/m)[0],
 read('components.js'), 'vmReport'
].join('\n');
const jpeg='data:image/jpeg;base64,/9j/AAAB/9k=';

function open(lang='ru',missing=false){
 const controls=[],calls=[],images=[],vmDlg=new EventTarget();
 const main=element('main');
 const transport={gps:null,reply:async()=>({ok:true,id:27})};
 function element(tag){
   const el={tag,style:{},value:'',isConnected:true,classList:{toggle(){}},children:[],
     append(e){this.children.push(e)},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},
     replaceChildren(){this.children=[]},focus(){this.focused=true},
     click(){if(!this.disabled)return this.onclick?.()},
     getContext(){return {drawImage(){}}},
     toBlob(done,type){images.push([this.width,this.height]);done({type,size:images.length===1?540000:520000})}
   };
   controls.push(el);
   return el;
 }
 Object.assign(vmDlg,{open:true,close(){this.open=false;this.dispatchEvent(new Event('close'))}});
 const c=vm.createContext({
   vmDlg,window:{LEONIDA_I18N:{lang}},languageIndex:{en:0,ru:1,zh:2,es:3},document:{createElement:element},
   crypto:require('node:crypto').webcrypto,sample,
   placeTitle:p=>p.id,currentCheck:()=>missing?false:undefined,vmOpen:()=>main,
   vmError:e=>{throw e},showWpToast(){},
   createImageBitmap:async()=>({width:3840,height:2160,close(){}}),
   FileReader:class{readAsDataURL(blob){assert.equal(blob.type,'image/jpeg');this.result=jpeg;this.onload()}},
   invoke:async(name,args)=>{
     calls.push({name,args});
     if(name==='get_live_state')return transport.gps;
     assert.equal(name,'submit_marker_report');return transport.reply();
   }
 });
 const render=vm.runInContext(source,c);
 render({id:'some_marker',n:'Not sent',x:-11,y:12,note:'Not sent',img:'Not sent'});
 const byTag=t=>controls.filter(el=>el.tag===t);
 const [gps,photo,send]=byTag('button');
 return {vmDlg,main,calls,images,gps,photo,send,transport,kind:byTag('select')[0],note:byTag('textarea')[0],
   status:byTag('p')[0],preview:byTag('img')[0],file:byTag('input')[0],controls,
   sent:()=>calls.filter(x=>x.name==='submit_marker_report').map(x=>JSON.parse(JSON.stringify(x.args.report)))};
}
async function run(){
 for(const lang of ['en','ru','zh','es']){
   const r=open(lang);
   assert.equal(r.calls.length,0);
   assert.equal(r.kind.value,'position');
   assert.deepEqual(r.kind.children.map(o=>o.value),['position','missing','duplicate','code','text','other']);
   assert.ok(r.controls.every(e=>!e.textContent?.includes('|')));
   await r.send.click();
   const [payload]=r.sent();assert.match(payload.clientId,/^[a-f0-9]{32}$/);
   assert.deepEqual(payload,{markerId:'some_marker',kind:'position',comment:'',clientId:payload.clientId});
   assert.match(r.main.children[0].textContent,/27/);
   assert.equal(r.calls.length,1);
   r.main.children[1].click();assert.equal(r.vmDlg.open,false);
 }
 const r=open('ru',true);
 assert.equal(r.kind.value,'missing');
 r.kind.value='other';r.kind.onchange();r.note.value='    ';
 await r.send.click();assert.ok(r.note.focused);assert.equal(r.calls.length,0);
 r.note.value='Вход рядом с мостом';
 for(const code of ['network','fail','limited','invalid']){
   r.transport.reply=async()=>{throw code};
   await r.send.click();
   assert.equal(r.send.disabled,false);assert.equal(r.note.value,'Вход рядом с мостом');assert.ok(r.status.textContent);
 }
 assert.equal(new Set(r.sent().map(p=>p.clientId)).size,1);
 r.note.value+=' справа';await r.send.click();
 r.kind.value='position';r.kind.onchange();await r.send.click();
 assert.equal(new Set(r.sent().map(p=>p.clientId)).size,3);
 r.transport.gps={live:true,hasPos:true,updatedAt:Date.now()-5000,x:14,y:5,z:0,headingRad:2};
 await r.gps.click();await r.send.click();
 assert.equal(r.sent().at(-1).gps,undefined);
 r.transport.gps.updatedAt=Date.now();await r.gps.click();
 const before=r.sent().length;
 r.file.files=[{type:'image/svg+xml',size:100}];await r.file.onchange();
 assert.ok(r.preview.hidden);assert.match(r.status.textContent,/фото/i);
 r.file.files=[{type:'image/png',size:1500000}];await r.file.onchange();
 assert.equal(r.sent().length,before);assert.equal(r.preview.src,jpeg);
 assert.deepEqual(r.images,[[2048,1152],[2048,1152]]);
 await r.send.click();await r.send.click();
 const attached=r.sent().at(-1);
 assert.deepEqual(attached.gps,{x:14,y:5,z:0});assert.equal(attached.photo,jpeg);
 assert.equal(attached.clientId,r.sent().at(-2).clientId);
 assert.notEqual(attached.clientId,r.sent().at(-3).clientId);
 await r.gps.click();await r.photo.click();
 r.transport.reply=async()=>({ok:true,id:0});await r.send.click();
 assert.equal(r.sent().at(-1).gps,undefined);assert.equal(r.sent().at(-1).photo,undefined);
 assert.notEqual(r.sent().at(-1).clientId,attached.clientId);
 assert.equal(r.send.disabled,false);assert.equal(r.note.value,'Вход рядом с мостом справа');
 const paste=new Event('paste',{cancelable:true});
 paste.clipboardData={files:[{type:'image/webp',size:2400}]};
 r.vmDlg.dispatchEvent(paste);assert.ok(paste.defaultPrevented);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(r.preview.src,jpeg);
 let resolve;
 r.transport.reply=()=>new Promise(fn=>{resolve=fn});
 const count=r.sent().length,pending=r.send.click();
 await r.send.click();assert.equal(r.sent().length,count+1);assert.ok(r.note.disabled);
 resolve({ok:true,id:99});await pending;
 assert.match(r.main.children[0].textContent,/99/);
 console.log('Passed marker reports: locales, explicit send, privacy, GPS, photo, retries and receipt.');
}
run().catch(e=>{console.error(e);process.exitCode=1});
