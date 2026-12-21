// Run from the desktop source tree after cargo build --release.
const fs=require('node:fs'),path=require('node:path');
const [source,out]=process.argv.slice(2).map(p=>path.resolve(p));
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
copy('target/release/leonida-knavt.exe','ViceMeridian.exe');
for(const f of ['leonida_stats.luau','leonida_tracker.luau'])copy('../../mod/'+f,'Tracker/'+f);
write('payload/vm-installed.flag','2.0.0');
const text=p=>fs.readFileSync(p,'utf8');
write('payload/NOTICE.txt',['ViceMeridian 2.0.0 | Windows x64 | WebView2 required',
'For GPS and full statistics, install the optional Tracker scripts in your VISE scripts folder. Back up existing scripts before replacing them.',
'Map and reference media redistribution pending clearance.',
'Additional marker data from Open GTA 6 Map (fbritoferreira) https://github.com/fbritoferreira/gta6',
'CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ - Marker reconciliation and coordinate adjustments.',
'Game labels for places, streets, characters and inventory: https://github.com/psviethoa/gta6-text-lang (Xbox 1.0.2.1, dump by CyberLeek).',
text('COLLECTIONS.md'),text('tracker/LICENSE'),text('tracker/THIRD_PARTY_NOTICES.md'),
'Safe hints: https://jeanropke.github.io/GTAVIMap/locales/en.json and Open GTA 6 Map'].join('\r\n'));
const install=[],remove=[],dirs=new Set();
let currentDir=null;
function data(file,from=path.join(source,file)){
 if(!/^[a-zA-Z0-9_ .()\/-]+$/.test(file)||file.includes('..'))throw Error(file);
 const name='data\\'+file.replaceAll('/','\\'),dir=path.dirname(name);
 copy(from,name);
 dirs.add(dir);
 if(currentDir!==dir){currentDir=dir;install.push('SetOutPath "$INSTDIR\\'+dir+'"')}
 install.push('File "payload\\'+name+'"');
 remove.push('Delete "$INSTDIR\\'+name+'"');
}
data('pois.json','../../data/pois.json');
for(const file of ['manifest.json','labels_es.json','county_borders.json','streets.json','i18n_en.json','data_version.txt'])data(file);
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
// Switching back to an already visited directory still needs SetOutPath.
let outputDir;
for(const line of install){
 if(line.startsWith('SetOutPath '))outputDir=line.slice('SetOutPath "$INSTDIR\\'.length,-1);
 else if(path.dirname(line.slice('File "payload\\'.length,-1))!==outputDir)throw Error('Incorrect NSIS destination '+line);
}
for(const dir of [...dirs].reverse())remove.push('RMDir "$INSTDIR\\'+dir+'"');
write('payload.nsh',install.join('\r\n'));
write('remove.nsh',remove.join('\r\n'));
write('setup.nsi',text('setup.nsi'));
write('meridian.ico',fs.readFileSync('icons/icon.ico'));
console.log('Packaged files',install.filter(line=>line.startsWith('File ')).length);
