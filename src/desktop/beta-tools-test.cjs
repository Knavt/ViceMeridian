'use strict';
// Run directly with Node. No live GPS, user profiles, browser or network.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {brotliDecompressSync}=require('node:zlib');
const {pois:db,catalog,labels_es:labels,county_borders:countyData}=JSON.parse(brotliDecompressSync(fs.readFileSync(path.join(__dirname,'../../updates/map-db.br'))));
const {merge,applyRevision}=require('./collections.mjs');
const res=merge(db,catalog.layer,catalog.tracker.weapons);
applyRevision(db,res,catalog.revision);
require('./packs.mjs').installPack(db,catalog.patch,new Set());
const catById=new Map(db.categories.map(c=>[c.id,c]));
const vmPoints=new Map(db.items.map(p=>[p.id,p]));
let saved,settings={},events=[];
function element(host,tag,text='',cls=''){
 const e={host,tag,text,cls,children:[],style:{setProperty(){}},dataset:{},setAttribute(){},
   get childElementCount(){return this.children.length},
   get firstElementChild(){return this.children[0]},
   replaceChildren(){this.children=[]},
   remove(){this.host.children=this.host.children.filter(x=>x!==this)},
   querySelector(){return this.children.find(x=>x.cls==='vmt-stack')}};
 host?.children.push(e);return e;
}
const c=vm.createContext({...require('./filter-selection.mjs'),disk:{views:[]},catById,vmPoints,poiItems:db.items,enabledCats:new Set(),activeSubFilters:new Map(),
 vmReady:true,vmSwitching:false,vmCriteria:{},hideFound:false,vmDlg:{open:false},activeKey:null,
 vmRefresh(){},setHideFound(on){c.hideFound=on},dropHiddenSelection(){},buildFilterDrawer(){},showWpToast(){},
 vmArea:p=>p.county,districtNames:new Map([['centre',{en:'Center'}]]),normPlace:s=>s.toLowerCase(),
 labelObjs:[{x:0,y:0,nameEn:'Centre',county:'A'},{x:3,y:0,name:'Wrong',county:'B'},{x:1,y:0,name:'Ocean',county:'A',cls:'lbl-ocean'}],
 foundSet:new Set(),vmBetaSave:(key,data)=>{assert.equal(key,'tools');saved=data},vmBetaRead:()=>settings,
 document:{getElementById:()=>null,body:element(null,'body')},vx:element,vt:text=>text.split('|')[1],
 vmI:{catName:cat=>cat.id,sfLabel:sf=>sf.id},placeTitle:p=>p.id,
 vmBetaNotify:ev=>events.push(ev),setTimeout(){},canonical:s=>s});
const rules=vm.runInContext(fs.readFileSync(path.join(__dirname,'beta-tools.js'),'utf8')+';vmToolsRules',c);
const filters=fs.readFileSync(path.join(__dirname,'suite.js'),'utf8');
c.vmHasFilter=true;c.vmFav=new Set();
vm.runInContext(filters.slice(filters.indexOf('function vmAllows('),filters.indexOf('function vmRefresh(')),c);
const cards=db.items.filter(p=>p.c==='og6_card'&&p.cardKey);
const editions=new Map(cards.map(p=>[p.cardKey,p]));
const visits=db.items.filter(p=>rules.venues.has(p.c));
assert.equal(editions.size,480);
assert.ok(visits.length>100);
assert.equal(rules.settings({seconds:-1,size:'evil',track:'true'}).track,false);
assert.equal(rules.settings({distance:1000}).distance,9);
const options=new Map([['fav',new Set(['1'])],['region',new Set(['center'])],['visit',new Set(['yes','no'])]]);
const a={name:'Карточки',cats:['og6_card'],filters:{fav:'1',region:'center'},sub:[['og6_card','allLocations']],hideFound:true,pinned:true};
const b={name:'Заведения',cats:[visits[0].c],filters:{visit:'no'},sub:[],hideFound:false,pinned:true};
const packet={type:'ViceMeridian.filters',version:1,views:[a,b]};
const multi={...a,sub:[['og6_card',['unassigned',cards[0].sf]]]};
const imported=rules.view(JSON.parse(JSON.stringify(multi)),catById,options);
assert.deepEqual(imported.sub[0][1].slice().sort().join(','),[cards[0].sf,'unassigned'].sort().join(','));
for(const ids of [[],['unknown','unassigned'],['allLocations','unassigned'],['unassigned','unassigned']]){
 assert.equal(rules.view({...a,sub:[['og6_card',ids]]},catById,options),null);
}
c.disk.views=[imported,b];c.vmToolsApply(JSON.parse(JSON.stringify(imported)));
assert.equal(c.vmBetaCyclePreset(1),b.name);
c.disk.views=[];
const merged=rules.mergeViews([a],JSON.parse(JSON.stringify(packet)),catById,options);
assert.equal(merged.length,3);assert.equal(merged[1].name,'Карточки (2)');
for(const bad of [{cats:['missing']},{filters:{visit:'ok'}},{sub:[['og6_card','missing']]},{hideFound:1},{name:' '}])
 assert.equal(rules.mergeViews([],{...packet,views:[a,{...b,...bad}]},catById,options),null);
assert.equal(rules.mergeViews([], {...packet,version:2},catById,options),null);
assert.equal(rules.mergeViews(new Array(39).fill(a),packet,catById,options),null);
assert.equal(c.vmBetaCyclePreset(1),'');
c.disk.views=[a,{...a,name:'Skip',pinned:false},b];
assert.equal(c.vmBetaCyclePreset(1),a.name);
assert.equal(c.activeSubFilters.get('og6_card'),'allLocations');
assert.equal(c.hideFound,true);
assert.equal(c.vmBetaCyclePreset(1),b.name);
assert.equal(c.hideFound,false);
assert.equal(c.vmCriteria.visit,'no');
assert.equal(c.vmBetaCyclePreset(-1),a.name);
c.vmSwitching=true;assert.equal(c.vmBetaCyclePreset(1),'');c.vmSwitching=false;
const point={id:'favorite',x:2,y:1,county:'A'};
assert.equal(c.vmToolsRegion(point),'center');
assert.equal(c.vmBetaHit({poi:point}),false);
c.vmFav.add(point.id);
assert.ok(c.vmBetaHit({poi:point}));
assert.equal(c.vmToolsRegion({...point,r:'Beach'}),'beach');
assert.equal(c.vmToolsRegion({...point,alt:{r:'Beach'}}),'beach');
point.x=19000;assert.equal(c.vmToolsRegion(point),'?');assert.equal(c.vmBetaHit({poi:point}),false);
const shop={id:'1',x:0,y:0,gameZ:2,c:visits[0].c};
const gps={live:true,hasPos:true,x:1,y:1,z:2,speedKmh:0};
const observer=rules.visits();
const tick=(t,extra={},points=[shop],entrances={})=>observer.sample({...gps,updatedAt:t,...extra},t,points,entrances,rules.settings());
for(let i=0;i<5000;i+=500)assert.equal(tick(i),null);
assert.equal(tick(5000),shop);
for(const invalid of [{updatedAt:0},{hasPos:false},{live:false},{x:NaN},{speedKmh:6},{z:10},{x:12}]){
 assert.equal(tick(5500,invalid),null);assert.equal(tick(6000),null);
}
assert.equal(tick(13000),null);
for(let i=14000;i<=20000;i+=1000){
 assert.equal(tick(i,{},[shop,{...shop,id:'2',x:1}]),null);
 assert.equal(tick(i,{},[{...shop,c:'og6_card'}]),null);
}
for(let i=21000;i<=26000;i+=1000)assert.equal(tick(i,{x:50},[shop],{1:{x:50,y:0}}),i===26000?shop:null);
c.vmToolsSetVisit(visits[0],true);assert.equal(saved.visited.length,1);
assert.ok(c.vmBetaAllows(visits[0],{visit:'yes'}));assert.equal(c.vmBetaAllows(cards[0],{visit:'no'}),false);
c.vmToolsSetVisit(visits[0],false);assert.equal(saved.excluded[0],visits[0].id);
c.vmToolsSetVisit(cards[0],true);assert.equal(saved.visited.length,0);
assert.equal(c.foundSet.size,0);
const completion=rules.collectionIndex(db.items);
const found=new Set([...editions.values()].map(p=>p.id));
const alias=cards.find(p=>!found.has(p.id));
const changed=[{id:alias.id,on:true}];found.add(alias.id);
assert.equal(completion(changed,found).length,0);
found.delete(editions.get(alias.cardKey).id);
assert.equal(completion(changed,found).find(g=>g.key==='og6_card').size,480);
c.foundSet=found;c.vmBetaFound(changed);
assert.ok(events.some(e=>e.kind==='collection'&&e.text.endsWith('480/480')));
vm.runInContext('vmToolsPrefs().enabled=false',c);
events=[];c.vmBetaToast({title:'Off'});assert.equal(events.length,0);
c.vmBetaToast({title:'Preview'},true);assert.equal(events[0].preview,true);
console.log('Passed presets, GPS, venue visits, filters and alerts.',visits.length,'venues,',editions.size,'editions,',cards.length,'known card locations.');

// Check the row index at every marker against the desktop's reference lookup.
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const suite=read('suite.js'),mobile=read('../../data/mobile_ui.html');
const districtData=read('districts.txt').trim().split(/\r?\n/).map(r=>r.split('|'));
const lookup=vm.createContext({districtData,labels,countyData,poiItems:db.items,vt:x=>x,vmI:{lang:'en'},vmNames:{other:'other'},districtName:x=>x});
const result=vm.runInContext([
 read('districts.js').split('const districtTags=')[0].replace('/* VM_AREAS */','districtData'),
 'const vmAreas=new WeakMap();',suite.slice(suite.indexOf('function vmArea('),suite.indexOf('function vmAreaLabel(')),
 mobile.slice(mobile.indexOf('function classifyLabel('),mobile.indexOf('function initLabels(')),
 'const labelObjs=labels.map(l=>({...l,nameEn:l.en||l.name,...classifyLabel(l)}));',
 read('beta-tools.js'),
 'const ref=poiItems.map(vmArea);vmToolsRegionOptions();',
 '({ref,regions:vmToolsRegions,cached:poiItems.map(vmArea),groups:vmToolsRegionIndex})'
].join('\n'),lookup);
assert.deepEqual(result.ref,result.cached);
assert.equal([...result.groups.values()].reduce((n,v)=>n+v.count,0),db.items.length);
const explicit=db.items.filter(p=>p.r||p.alt?.r);
assert.ok(explicit.every(p=>!result.regions.get(p).approx));
const nearby=db.items.filter(p=>result.regions.get(p).approx);
const waters=new Set(labels.filter(l=>[838826452,600431977].includes(l.tier)).map(l=>l.en||l.name));
assert.ok(nearby.length>1000);
assert.equal(nearby.filter(p=>rules.venues.has(p.c)&&waters.has(result.regions.get(p).name)).length,0);
console.log('Passed all county lookups.',explicit.length,'explicit areas,',nearby.length,'estimated,',result.groups.get('?')?.count||0,'unassigned.');
