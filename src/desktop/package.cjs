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
const sources=text('COLLECTIONS.md').split(/^## Sources\s*$/m)[1]?.split(/^## /m)[0].trim();
if(!sources)throw Error('Missing Sources section in COLLECTIONS.md');
const credits=sources.replace(/\[([^\]]+)\]\(([^)]+)\)/g,(_,label,url)=>url.startsWith('https://')?label+' ('+url+')':label);
write('payload/NOTICE.txt',[`ViceMeridian ${release} by Knavt | Windows x64 | WebView2 required`,
 'Sources and licenses',credits,text('tracker/LICENSE').trim(),text('tracker/THIRD_PARTY_NOTICES.md').trim()
].join('\n\n').replace(/\r?\n/g,'\r\n'));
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
