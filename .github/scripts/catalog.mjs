// The public Windows repository owns the data. Web builds validate the actual
// compressed payload against this same desktop snapshot, not just row counts.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import bundle from './database.cjs';
import {merge,applyRevision} from '../../src/desktop/collections.mjs';
import {installPack} from '../../src/desktop/packs.mjs';
import nativeIcons from '../../src/desktop/native-icons.cjs';
import {assignSymbols} from '../../src/desktop/symbols.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const desktop=files=>files.map(f=>'src/desktop/'+f);
const data=[
  ...['pois','open-map','revision2','descriptions','game-names','labels_es',
    'streets','county_borders','manifest','i18n_en'].map(n=>'data/'+n+'.json'),
  'updates/catalog-v2.json',
  ...desktop(['categories.txt','districts.txt','item-labels.txt','labels.txt','streets.txt',
    'safes.json','tracker/ids.json','tracker/weapons.json','tracker/inventory.json'])
];
const logic=['data/mobile_ui.html',...desktop(['collections.mjs','packs.mjs','details.js',
  'symbols.mjs','native-icons.cjs','journal.js','road-links.mjs','portal.mjs'])];
const lock='data/catalog.lock.json';
const read=(file,dir=root)=>fs.readFileSync(path.join(dir,file),'utf8').replaceAll('\r\n','\n');
const json=(file,dir)=>JSON.parse(read(file,dir));
const sha=text=>createHash('sha256').update(text).digest('hex');
const files=(list,dir)=>Object.fromEntries(list.map(f=>[f,sha(read(f,dir))]));

// Stable shape shared with web/tests/check.mjs. Normalize null and omitted values.
export function fingerprint({items,categories,aliases,icons}){
  const points=items.map(p=>[p.id,p.c,p.extraCat,p.x,p.y,p.z,p.step,p.ic,p.fill,p.codes,
    p.doorCode,p.codeHint,!!p.codeFilter,p.c==='og6_card'?p.sf:null,p.cardKey,p.requires,p.unlocks,p.rewardFor]);
  const groups=categories.map(c=>[c.id,c.icon,c.color,c.id==='og6_card'?c.subfilters:null]);
  return sha(JSON.stringify([points,groups,Object.entries(aliases).sort(),Object.entries(icons).sort()]));
}
function snapshot(){
  const db=json('data/pois.json'),pack=json('updates/catalog-v2.json');
  const tables={weapons:json('src/desktop/tracker/weapons.json'),
    safes:json('src/desktop/safes.json'),lookup:{},stat:{}};
  const merged=merge(db,json('data/open-map.json'),tables.weapons);
  applyRevision(db,merged,json('data/revision2.json'));
  installPack(db,pack,new Set());
  const ctx=vm.createContext({tables});
  vm.runInContext(read('src/desktop/details.js'),ctx);
  ctx.applyCodes(db.items,db.categories);
  const icons=assignSymbols(db,nativeIcons());
  const ids=new Set();
  for(const p of db.items){
    assert(p.id&&!ids.has(p.id)&&Number.isFinite(p.x)&&Number.isFinite(p.y),p.id);
    ids.add(p.id);
    p.z=p.mapZ??p.z;
    if(p.c!=='portal')delete p.step;
    const codes=ctx.codeOptions(p);
    p.codes=codes.length?codes:undefined;
    p.codeFilter=ctx.codeFilterPoint(p);
  }
  for(const [alias,id] of merged.aliases)assert(!ids.has(alias)&&ids.has(id),alias);
  return {version:'2.'+pack.version,points:ids.size,categories:db.categories.length,
    aliases:merged.aliases.size,symbols:Object.keys(icons).length,
    codes:db.items.filter(p=>p.codes).length,codeFilter:db.items.filter(p=>p.codeFilter).length,
    digest:fingerprint({...db,aliases:Object.fromEntries(merged.aliases),icons}),
    data:files(data),logic:files(logic)};
}

function run(command,from){
  if(command==='sync'){
    assert(from,'Supply the checked-out ViceMeridian repository');
    const source=path.resolve(from),expected=json(lock,source);
    // Never copy executable code, arbitrary manifest paths, secrets or profiles.
    // A changed merge rule requires a coordinated application update.
    assert.deepEqual(files(logic),expected.logic,'Shared code differs. Update both applications together.');
    assert.deepEqual(files(data,source),expected.data,'Source catalog is not sealed');
    assert.deepEqual(files(data),json(lock).data,'Local data has edits. Resolve before syncing.');
    assert.deepEqual(bundle.published(root),json(lock).published,'Local published database was edited');
    assert.deepEqual(bundle.database(source,expected),expected.published,'Unverified remote database');
    for(const f of bundle.entries)if(expected.published[f]!==json(lock).published[f])fs.copyFileSync(path.join(source,f),path.join(root,f));
    for(const f of [...data,lock]){
      if(read(f)!==read(f,source))fs.copyFileSync(path.join(source,f),path.join(root,f));
    }
  }
  const result=snapshot();
  result.published=bundle.database(root,result,command==='seal');
  if(command==='seal')fs.writeFileSync(path.join(root,lock),JSON.stringify(result,null,2)+'\n');
  else {
    assert(['sync','check'].includes(command),'Use seal, check or sync <source>');
    assert.deepEqual(result,json(lock),'Catalog changed. Verify it and regenerate the desktop snapshot.');
  }
  console.log('Catalog',result.version,result.points,'points',result.aliases,'aliases',result.digest);
}
if(path.resolve(process.argv[1]||'')===fileURLToPath(import.meta.url))run(...process.argv.slice(2));
