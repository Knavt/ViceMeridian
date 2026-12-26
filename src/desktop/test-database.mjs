import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {brotliDecompressSync} from 'node:zlib';

const read=name=>fs.readFileSync(new URL(name,import.meta.url));
const loader=read('./database.js').toString('utf8');
const manifest=JSON.parse(read('../../updates/map-db.json'));
const db=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
const keys=['catalog','pois','descriptions','labels_es','county_borders','i18n_en','streets'];
const older={...manifest,revision:manifest.revision-1,digest:'0'.repeat(64)};
async function session(reply,embedded=older){
 const urls=[];
 const ctx=vm.createContext({vmBuiltin:embedded,DATA_BASE:'/data/',fetch:async url=>{
   urls.push(url);
   if(url==='/data/catalog/current.json')return reply();
   return {ok:true,json:async()=>url};
 }});
 const result=await vm.runInContext(loader+'\nPromise.all([databaseInfo,...'+JSON.stringify(keys)+'.map(vmData)])',ctx);
 assert.equal(urls.filter(u=>u==='/data/catalog/current.json').length,1);
 return {info:result[0],tables:Array.from(result.slice(1)),urls};
}
const response=d=>()=>({status:200,json:async()=>d});
const remote=await session(response(db));
assert.deepEqual(remote.urls,['/data/catalog/current.json']);
assert.equal(remote.info.digest,manifest.digest);
assert.equal(remote.info.remote,true);
for(const [i,k] of keys.entries())assert.equal(remote.tables[i],db[k]);
for(const [reply,base] of [
 [()=>({status:204})],[()=>{throw Error('offline')}],
 [()=>({status:200,json:()=>JSON.parse('bad')})],
 [response({...db,compat:'incompatible'})],[response({...db,streets:null})],
 [response({...db,schema:2})],[response(db),manifest],
 [response(db),{...manifest,revision:manifest.revision+1}]
]){
 const local=await session(reply,base);
 assert.equal(local.info.remote,false);
 assert.equal(local.info.digest,(base||older).digest);
 assert.deepEqual(local.tables,keys.map(k=>'./'+k+'.json'));
}
// An offline build must render exactly the same data as its published snapshot.
for(const key of keys)assert.equal(read('./ui/'+key+'.json').toString(),JSON.stringify(db[key]),key);
console.log('Verified one source per session, offline fallback and all seven embedded tables.');
