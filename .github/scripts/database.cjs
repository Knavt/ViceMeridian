// Public marker data only. Both the portable build and published update use this shape.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {createHash}=require('node:crypto'),assert=require('node:assert/strict');
const sha=v=>createHash('sha256').update(v).digest('hex');
const text=(dir,name)=>fs.readFileSync(path.join(dir,name),'utf8').replaceAll('\r\n','\n');
function build(root,meta){
 const json=f=>JSON.parse(text(root,f+'.json'));
 const lines=f=>text(root,'src/desktop/'+f+'.txt').trim().split('\n').map(s=>s.split('|'));
 const dict=f=>Object.fromEntries(lines(f).map(([k,...v])=>[k,v]));
 const revision=json('data/revision2');
 delete revision.audit;
 const tracker=json('src/desktop/tracker/ids');
 for(const k of ['safes','weapons','inventory'])tracker[k]=json('src/desktop/'+(k==='safes'?'':'tracker/')+k);
 const itemLabels=Object.fromEntries(lines('item-labels').map(([es,en,ru,zh])=>{
   assert(es&&en&&ru&&zh,'Incomplete translation');
   return [es,[en,ru,zh,es]];
 }));
 const words={names:dict('categories'),labels:dict('labels'),areas:lines('districts').map(r=>r.slice(0,5)),roads:lines('streets').map(r=>r.slice(0,4))};
 const catalog={layer:json('data/open-map'),tracker,revision,patch:json('updates/catalog-v2'),titles:json('data/game-names'),itemLabels,words};
 const result={...meta,catalog};
 for(const k of ['descriptions','pois','labels_es','streets','county_borders','i18n_en'])result[k]=json('data/'+k);
 return result;
}
const entries=['updates/map-db.json','updates/map-db.br'];
function published(root){
 return Object.fromEntries(entries.map(f=>[f,sha(f.endsWith('.br')?fs.readFileSync(path.join(root,f)):text(root,f))]));
}
function database(root,lock,seal=false){
 const [info,file]=entries.map(f=>path.join(root,f));
 const last=fs.existsSync(info)?JSON.parse(text(root,entries[0])):null;
 const compat=sha(JSON.stringify(lock.logic)),digest=sha(JSON.stringify(lock.data));
 const changed=!last||last.digest!==digest||last.compat!==compat||last.schema!==1;
 const revision=(last?.revision||0)+Number(changed);
 assert(Number.isSafeInteger(revision)&&revision>0);
 const meta={schema:1,revision,digest,compat,points:lock.points,categories:lock.categories};
 const body=Buffer.from(JSON.stringify(build(root,meta)));
 if(seal&&(changed||!fs.existsSync(file))){
   const packed=zlib.brotliCompressSync(body,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:5}});
   fs.writeFileSync(file,packed);
   fs.writeFileSync(info,JSON.stringify({...meta,bytes:packed.length,sha256:sha(packed)},null,2)+'\n');
 }
 const packed=fs.readFileSync(file);
 assert(packed.length<8*1024*1024&&body.length<32*1024*1024);
 assert.deepEqual(JSON.parse(text(root,entries[0])),{...meta,bytes:packed.length,sha256:sha(packed)},'Reseal database manifest');
 assert(zlib.brotliDecompressSync(packed,{maxOutputLength:32*1024*1024}).equals(body),'Published database differs from source');
 return published(root);
}
module.exports={build,database,entries,published};
