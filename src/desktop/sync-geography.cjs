// Run from src/desktop: node sync-geography.cjs <tsv-directory> <data-directory>
// Input: psviethoa/gta6-text-lang @ 932ac7cd076d67017eab4272c4fa7429243da638.
// English names identify candidates only. Resolve each translation by its full
// row ID, never by file order, spelling similarity or machine translation.
const fs=require('node:fs'),path=require('node:path');
const [source,data]=process.argv.slice(2);
if(!data)throw Error('Provide TSV directory and map data directory');
const read=f=>fs.readFileSync(f,'utf8');
const places=JSON.parse(read(path.join(data,'labels_es.json')));
const streets=JSON.parse(read(path.join(data,'streets.json'))).names;
const aliases=new Map(read('districts.txt').trim().split(/\r?\n/).map(x=>{
 const [en,,,alias='']=x.split('|');
 return [en,alias];
}));
const regionKeys=[...new Set(places.map(l=>l.en||l.name))];
const wanted=new Set([...regionKeys,...streets]);
const ids=new Map(),groups=new Map();
for(const lang of ['en-US','ru-RU','zh-CN','es-ES']){
 for(const line of read(path.join(source,lang+'.tsv')).split(/\r?\n/)){
   if(!line.startsWith('core/0898/'))continue;
   const [id,,,,label,,value]=line.split('\t');
   if(lang==='en-US'){
     if(!wanted.has(value))continue;
     if(!groups.has(value))groups.set(value,[]);
     groups.get(value).push({id,label});
     ids.set(id,[]);
   }
   if(ids.has(id))ids.get(id).push(value);
 }
}
function select(name,kind){
 const all=groups.get(name)||[];
 const named=all.filter(x=>x.label.startsWith(kind+'_')&&x.label.endsWith('_NAME'));
 const rows=named.length?named:all;
 if(new Set(rows.map(x=>JSON.stringify(ids.get(x.id)))).size!==1)throw Error('Missing/ambiguous '+name);
 const {id}=rows[0],texts=ids.get(id);
 if(texts.length!==4||texts.some(s=>!s||s.includes('|')))throw Error('Bad locale '+id);
 return [...texts,id.split('/').pop()];
}
const districts=regionKeys.map(n=>{
 const [en,ru,zh,es,hash]=select(n,'REGION');
 return [en,ru,zh,aliases.get(en)||'',es,hash];
});
const roads=streets.map(n=>select(n,'STREET'));
for(const [file,rows] of [['districts.txt',districts],['streets.txt',roads]]){
 fs.writeFileSync(file,rows.map(row=>row.join('|')).join('\n')+'\n');
 console.log(file,rows.length);
}
