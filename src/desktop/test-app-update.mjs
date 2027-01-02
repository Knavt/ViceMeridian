import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const app=JSON.parse(read('../../updates/app.json'));
const html=read('ui/index.html');
assert.ok(html.includes(`<title>ViceMeridian ${app.release}</title>`));
assert.match(app.release,/^\d+\.\d+\.\d+$/);
if(app.release==='2.2.3')assert.equal(app.version,22008);
if(app.release==='2.2.4')assert.equal(app.version,22009);
if(app.release==='2.2.5')assert.equal(app.version,22010);
if(app.release==='2.2.6')assert.equal(app.version,22011);
if(app.release==='3.0.0')assert.equal(app.version,30000);
const config=JSON.parse(read('tauri.conf.json'));
assert.equal(config.version,app.release);
assert.equal(read('Cargo.lock').match(/^name = "leonida-knavt"\r?\nversion = "([^"]+)"/m)?.[1],app.release);
assert.equal(config.identifier,'com.knavt.vicemeridian');
assert.equal(config.productName,'ViceMeridian');
assert.equal(config.app.windows[0].title,'ViceMeridian');
assert.match(html,/Ctrl\s*\+\s*Shift\s*\+\s*M\b/);
assert.doesNotMatch(html,/Ctrl\s*\+\s*Shift\s*\+\s*B\b|ViceMeridian Beta|β/);
assert.equal(read('Cargo.toml').match(/^version = "(.+)"$/m)[1],app.release);

// Exercise the panel without network, a live profile or a browser.
const installed=html.match(/const vmApp=.+?;/)[0];
assert.deepEqual(JSON.parse(installed.slice('const vmApp='.length,-1)),{release:app.release,version:app.version});
const registry=new Map(),calls=[],writes=[];
const language={lang:'ru',onChange(f){this.change=f}};
function element(tag){
 return {tag,children:[],classList:{toggle(){}},setAttribute(key,value){this[key]=value},
   append(child){this.children.push(child)},replaceChildren(){this.children=[]},
   set id(key){registry.set(key,this)}};
}
assert.equal((html.match(/id='vm-app-check'/g)||[]).length,1);
assert.equal((html.match(/id='vm-database-check'/g)||[]).length,1);
assert(!/function vmPacks\(|vm-pack-check'|Открыть JSON|Пакет меток/.test(html));
assert(!/id='vm-app-check'|invoke\('check_database'/.test(read('ui/lan-mobile.html')));
const root=element('div');
root.id='set-tab-upd';
const get=id=>registry.get(id);
const feeds={app};
for(const kind of ['photos','translations'])feeds[kind]={schema:1,version:0,kind,items:[],notes:''};
let digest='same',reloads=0,saved=0,failSave=false;
const ctx={
 TextEncoder,vmPoints:new Map(),vt:s=>s.split('|')[language.lang==='ru'?1:0],vmError:e=>{throw e},
 window:{LEONIDA_I18N:language},languageIndex:{ru:1,en:0},vmDatabase:{points:JSON.parse(read('../../data/catalog.lock.json')).points,digest},
 document:{getElementById:get,createElement:element},location:{reload(){reloads++}},
 flushProgress:async()=>{if(failSave)throw Error('disk');saved++},
 invoke:async(name,args={})=>{
   calls.push([name,args.kind]);
   if(name==='check_database')return {digest};
   if(name==='open_external_url')return;
   if(name==='write_component'){writes.push(JSON.parse(args.json));return}
   if(name!=='fetch_component')throw Error('Unexpected command '+name);
   return JSON.stringify(feeds[args.kind]);
 }
};
const source=read('updates.js');
assert(!/vm-pack-|requestPack|fetch_markers|save_marker_state|Пакет меток|Открыть JSON/.test(source));
assert(!/function vmPacks\(|Открыть JSON/.test(read('components.js')));
runInNewContext(installed+'\n'+read('components.js')+'\n'+source.slice(source.indexOf('let checkDatabase;'))+`
 for(const kind of ['photos','translations'])vmPacksState[kind]={active:{version:0}};
 markerPanel();
`,ctx);
assert.equal(root.children.length,2);
const check=get('vm-app-check'),getApp=get('vm-app-get'),apply=get('vm-app-apply');
const db=get('vm-database-check'),reload=get('vm-database-apply');
assert.deepEqual(calls,[]);
assert.equal(check['aria-label'],'Проверить приложение');
assert.equal(db['aria-label'],'Проверить базу');
assert.equal(check.textContent,check['aria-label']);
assert.equal(db.textContent,db['aria-label']);
assert(getApp.hidden&&apply.hidden&&reload.hidden);
await Promise.all([db.onclick(),db.onclick()]);
assert.deepEqual(calls.map(c=>c[0]),['check_database']);
assert.equal(get('vm-database-status').textContent,'База актуальна');
await Promise.all([check.onclick(),check.onclick()]);
assert.deepEqual(calls.slice(1).map(c=>c[1]),['app','translations','photos']);
assert.equal(get('vm-app-status').textContent,'Приложение актуально');
assert(getApp.hidden&&apply.hidden);
feeds.app={...app,version:app.version+1,release:'9.0.0-beta.1'};
await check.onclick();
assert(getApp.hidden,'never offer pre-release builds on the stable channel');
feeds.app={...app,version:app.version+1,release:'9.0.0'};
feeds.photos={...feeds.photos,version:1};
feeds.translations={...feeds.translations,version:2};
await check.onclick();
assert(!getApp.hidden&&!apply.hidden);
assert(!writes.length);
await getApp.onclick();
assert.equal(calls.at(-1)[0],'open_external_url');
failSave=true;
await apply.onclick();
assert(!writes.length&&!reloads);
assert.equal(get('vm-app-status').textContent,'Не удалось применить');
failSave=false;
await apply.onclick();
assert.deepEqual(writes.map(s=>[s.active.kind,s.previous.version]),[['translations',0],['photos',0]]);
assert.equal(saved,1);
assert.equal(reloads,1);
// Mimic the fresh panel constructed by the reload.
runInNewContext('markerPanel()',ctx);
digest='newer';
await get('vm-database-check').onclick();
assert(!get('vm-database-apply').hidden);
assert.equal(get('vm-database-status').textContent,'Обновится при следующем запуске');
language.lang='en';language.change();
assert.equal(get('vm-app-check')['aria-label'],'Check application');
assert.equal(get('vm-database-check')['aria-label'],'Check database');
await get('vm-database-apply').onclick();
assert.equal(saved,2);
assert.equal(reloads,2);
console.log('PASS unified database, app, translations and photos',app.release,app.version);
