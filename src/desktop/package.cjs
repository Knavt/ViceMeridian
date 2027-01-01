// Run from the desktop source tree after cargo build --release.
const fs=require('node:fs'),path=require('node:path');
const {release}=require('../../updates/app.json');
const [source,out,binDir='target/release']=process.argv.slice(2).map(p=>path.resolve(p));
const geometry=require('./geometry.cjs');
const dest=path.join(out,'payload');
if(fs.existsSync(dest))throw Error('Use a clean output folder');
fs.mkdirSync(dest,{recursive:true});
const write=(p,s)=>fs.writeFileSync(path.join(out,p),s);
const copy=(from,to)=>{
 const file=path.join(dest,to);
 fs.mkdirSync(path.dirname(file),{recursive:true});
 if(/^data[\\\\/](base|bld)[\\\\/].+\.bin$/i.test(to))fs.writeFileSync(file,geometry.encode(fs.readFileSync(from)));
 else fs.copyFileSync(from,file);
};
copy(path.join(binDir,'leonida-knavt.exe'),'ViceMeridian.exe');
// MSVC links the loader statically. Tauri puts it next to the GNU executable.
const loader=path.join(binDir,'WebView2Loader.dll');
if(fs.existsSync(loader))copy(loader,'WebView2Loader.dll');
for(const f of ['leonida_stats.luau','leonida_tracker.luau','vicemeridian_safes.luau'])copy('../../mod/'+f,'Tracker/'+f);
write('payload/vm-installed.flag',release);
const text=p=>fs.readFileSync(p,'utf8');
write('payload/NOTICE.txt',[`ViceMeridian ${release} | Windows x64 | WebView2 required`,
'For GPS and full statistics, install the optional Tracker scripts in your VISE scripts folder. Back up existing scripts before replacing them.',
'Map and reference media redistribution pending clearance.',
'WebView2 Loader | Microsoft Corporation | https://aka.ms/webview2',
'Three.js r160 | Copyright 2010-2023 Three.js Authors | MIT license reproduced below.',
'Additional marker data from Open GTA 6 Map (fbritoferreira) https://github.com/fbritoferreira/gta6',
'CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ - Marker reconciliation and coordinate adjustments.',
'Game labels for places, streets, characters and inventory: https://github.com/psviethoa/gta6-text-lang (Xbox 1.0.2.1, dump by CyberLeek).',
text('COLLECTIONS.md'),text('tracker/LICENSE'),text('tracker/THIRD_PARTY_NOTICES.md'),
'Safe hints: https://jeanropke.github.io/GTAVIMap/locales/en.json and Open GTA 6 Map'].join('\r\n'));
const remove=[],dirs=new Set();
function data(file,from=path.join(source,file)){
 if(!/^[a-zA-Z0-9_ .()\/-]+$/.test(file)||file.includes('..'))throw Error(file);
 const name='data\\'+file.replaceAll('/','\\'),dir=path.win32.dirname(name);
 copy(from,'data/'+file);
 dirs.add(dir);
 remove.push('Delete "$INSTDIR\\'+name+'"');
}
for(const file of ['pois.json','manifest.json','labels_es.json','county_borders.json','streets.json','i18n_en.json'])data(file,'../../data/'+file);
data('data_version.txt');
const media=new Set(['../../data/pois.json','../../data/open-map.json','../../data/revision2.json'].flatMap(p=>JSON.parse(text(p)).items.map(i=>i.img).filter(Boolean)));
for(const dir of ['base','bld','icons','refs','vendor']){
 for(const file of fs.readdirSync(path.join(source,dir),{recursive:true})){
  const rel=dir+'/'+file.replaceAll('\\','/');
  if(!fs.statSync(path.join(source,rel)).isFile())continue;
  if(dir==='refs'&&!media.has(file))continue;
  if(!/\.(bin|svg|png|jpg|webp|js|mjs|json|woff2|css)$/i.test(file))throw Error(rel);
  data(rel,rel==='icons/leonida_logo.png'?'icons/icon.png':path.join(source,rel));
 }
}
console.log('Packaged data files',remove.length);
for(const dir of [...dirs].reverse())remove.push('RMDir "$INSTDIR\\'+dir+'"');
write('remove.nsh',remove.join('\r\n'));
write('setup.nsi',`!define VM_VERSION "${release}"\r\n`+text('setup.nsi'));
write('meridian.ico',fs.readFileSync('icons/icon.ico'));
