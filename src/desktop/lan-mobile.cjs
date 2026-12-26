// Build a browser client from the same rendered map as the Windows app.
// Never serve the Tauri entry point or assume an external copy of mobile_ui.html.
const fs=require('node:fs'),path=require('node:path');
module.exports=function buildMobile(output){
 const file=name=>path.join(output,name);
 let html=fs.readFileSync(file('index.html'),'utf8').replaceAll('\r\n','\n');
 function cut(start,end,value=''){
   const a=html.indexOf(start),b=html.indexOf(end,a+start.length);
   if(a<0||b<0)throw Error('LAN template: '+start);
   html=html.slice(0,a)+value+'\n'+html.slice(b);
 }
 function edit(from,to){
   if(!html.includes(from))throw Error('LAN template: '+from);
   html=html.replace(from,()=>to);
 }
 edit('<head>','<head><base href="/"><script>window.vmLan=true;</script>');
 edit('</head>',`<style>
 #set-tab-btn-upd,#set-tab-upd,#mob-upd-toast,#btn-help,#mob-fab-help,
 #btn-reset-prog,#btn-import-prog,#btn-export-prog,#set-tab-host .sm-row,#sm-discover{display:none!important}
 #settings-modal .set-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}
 #set-tab-lang>.vmx-row{grid-template-columns:1fr}
 #set-tab-host .sm-body{gap:10px}
 #vm-lan-source{overflow-wrap:anywhere;color:#90dccc;font-size:12px}
 #settings-modal #vm-sync-result:not(:empty){display:block!important;overflow-wrap:anywhere;color:#8deedb}
 #settings-modal #vm-sync-result.err{color:#ffb8b8}
 #settings-modal #vm-lan-sync{width:100%;min-height:42px;background:#73f1d6!important;color:#0e2430!important;box-shadow:none!important}
 #settings-modal #vm-lan-sync:active{background:#4fdac0!important}
 </style></head>`);
 html=html.replaceAll('http://mapdata.localhost/','/data/');
 cut('const {invoke}=window.__TAURI__.core;', 'const progressKeys=',fs.readFileSync(path.join(__dirname,'lan-mobile.js'),'utf8'));
 // Do not ship the native event loop or the optional Windows screenshot harness.
 cut('async function startNativeSync(){','import {sample,surfaceAt,place}',`async function startNativeSync(){
   if(!poiData)throw Error('Missing map');
   for(const id of ['account','imports','profiles','setup','packs','goals'])delete vmTabs[id];
   catalogSettings();initTrips();initLocalHelp();initSuite();
   readyToSave=true;
   vmLanStart();
 }`);
 cut('async function requestPack(){','function catalogSettings(){');
 edit(' markerPanel();','');
 edit(' initWindowPin();','');
 edit(' initDesktopSync();','');
 edit(' checkSettings();','');
 edit("[['lang',['setup','profiles','account','imports','stats']],['upd',['packs']]]","[['lang',['stats']]]");
 edit(" vb(box,vt('Report|Уточнить|反馈|Informar'),()=>vmReport(p),'vmx-link');",'');
 edit("vmOpen('setup');return}","window.openSettingsModal('host');return}");
 cut('const DEFAULT_LAN_SERVER =','const GH_UPD_BASE', 'const lanServerUrl=location.origin;');
 // The embedded host provides snapshots, not EventSource or Android discovery.
 cut('  // On non-Android mobile browsers, also attach SSE','document.addEventListener(\'visibilitychange\', () => {','}');
 cut('  const saveServerUrl = () => {','  // ===== MOBILE TOUCH SWIPE GESTURES');
 fs.writeFileSync(file('lan-mobile.html'),html);
};
