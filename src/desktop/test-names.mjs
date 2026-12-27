import {readFileSync,writeFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {runInNewContext} from 'node:vm';
import {merge,applyRevision} from './collections.mjs';
import {installPack} from './packs.mjs';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
const json=f=>JSON.parse(read(f));
const db=json('../../data/pois.json'),extra=json('../../data/open-map.json');
const rev=json('../../data/revision2.json'),pack=json('../../updates/catalog-v2.json');
const kit=json('tracker/weapons.json'),titles=json('../../data/game-names.json');
const raw=[...db.items,...extra.items,...rev.items,...pack.add];
const entry=p=>titles.pool[titles.ids[p.safeLabel?.id||p.id]];
const result=merge(db,extra,kit);
applyRevision(db,result,rev);
installPack(db,pack,new Set());
const items=db.items;
const catalogText=json('../../data/descriptions.json');
for(const row of catalogText.descriptions)assert.doesNotMatch(row[1],/моисе|недоступная ссылка|\bmoses\b/iu);
const requests=items.filter(p=>p.c==='og6_request'&&/Moses/i.test(p.n));
assert.equal(requests.length,7);
for(const p of requests){
 assert.match(entry(p)[1],/Мозес/u);
 assert.match(catalogText.descriptions[catalogText.textIndex[p.id][0]][1],/Мозес/u);
}
const byKind={},byGroup={};
for(const p of items){
 const r=entry(p);
 assert.ok(r,p.id);
 const section=byGroup[p.c]??={};
 section[r[6]]=(section[r[6]]||0)+1;
 byKind[r[6]]=(byKind[r[6]]||0)+1;
}
const missionTable=new Map(read('../../docs/mission-names.tsv').trim().split(/\r?\n/).slice(1).map(s=>s.split('\t')).map(([kind,key,...values])=>[key,values]));
for(const p of items.filter(p=>p.c==='misiones'))assert.deepEqual(entry(p).slice(0,4),missionTable.get(entry(p)[5][0]));
// The progress menu uses team names verbatim, even in the Russian locale.
const sets=new Map(read('../../docs/card-sets.tsv').trim().split(/\r?\n/).slice(1).map(line=>{
 const [id,key,ref,size,...names]=line.split('\t');
 assert.match(key,/^PROG_COLLECT_(CHAR_)?CARD_/);
 assert.equal(names.length,4);
 return [id,{ref,size:Number(size),names}];
}));
assert.equal(sets.size,18);
const filters=db.categories.find(c=>c.id==='og6_card').subfilters;
const editions=new Map();
for(const [id,{names,size}] of sets){
 const filter=filters.find(f=>f.id===id);
 assert.deepEqual(filter.names,names,id);
 assert.equal(filter.size,size,id);
 const cards=items.filter(p=>p.c==='og6_card'&&p.sf===id&&p.cardKey);
 assert.equal(new Set(cards.map(p=>p.cardKey)).size,size,id);
}
for(const p of items.filter(p=>p.c==='og6_card')){
 if(!p.cardKey){assert.equal(p.sf,'unassigned',p.id);continue}
 const set=sets.get(p.sf),row=entry(p);
 assert.ok(set,p.id);
 assert.equal(row[5][0],set.ref,p.id);
 for(const [i,title] of set.names.entries())assert.ok(row[i]===title||row[i].startsWith(title+' · '),p.id);
 const title=row.slice(0,4);
 if(editions.has(p.cardKey))assert.deepEqual(editions.get(p.cardKey),title,p.id);
 editions.set(p.cardKey,title);
}
assert.equal(editions.size,480);
for(let i=0;i<4;i++)assert.equal(new Set([...editions.values()].map(row=>row[i])).size,editions.size);
assert.equal(entry({id:'og6_card-vice-city-club-de-futbol-001'})[1],'Vice City Club de Fútbol · Сью Притимен');
assert.equal(items.length,json('../../data/catalog.lock.json').points);
assert.equal(Object.keys(titles.ids).length,raw.length);
for(const p of raw){
 const r=entry(p);
 assert.ok(r,p.id);
 assert.ok(r.slice(0,4).every(s=>typeof s==='string'&&s.trim()&&!/[<>]/.test(s)),p.id);
 const id=p.id.match(/^v_0x([a-f0-9]{8})_/)?.[1];
 if(id)assert.equal(r[5][0].slice(-8),id,p.id);
 if(p.c==='veh_raros')assert.equal(r[6],'vehicle',p.id);
 if(p.c==='og6_scoop')assert(r.slice(0,4).every(s=>/scoop/i.test(s)),p.id);
 if(p.id.startsWith('code_'))assert.ok(r.slice(0,4).every(s=>s.startsWith(p.n.split(' ')[1])),p.id);
 if(p.c==='misiones')assert.equal(r[6],'mission',p.id);
 if(p.c==='armas_unicas'||p.c==='og6_unique')assert.ok(['kit','weapon'].includes(r[6]),p.id);
}
assert.equal(Object.values(kit).flat().length,165);
for(const [id,keys] of Object.entries(kit))assert.deepEqual(entry({id})[5].map(x=>x.slice(-8)),keys,id);
const itemLabels=Object.fromEntries(read('item-labels.txt').trim().split(/\r?\n/).map(s=>{
 const [es,en,ru,zh]=s.split('|');
 assert.ok([es,en,ru,zh].every(Boolean),s);
 return [es,[en,ru,zh,es]];
}));
const lang={en:0,ru:1,zh:2,es:3},context={
 bundle:{titles,itemLabels},poiItems:items,vmI:{lang:'ru',catName:()=>''},
 languageIndex:lang,vmTextById:new Map(),catById:new Map(),districtRows:new Map(),
 normPlace:s=>String(s).toLowerCase().replaceAll('ё','е'),
 vmTranslation:p=>context.vmTextById.get(p.id)?.title[lang[context.vmI.lang]],
 T_POI:x=>{throw Error('Missing badge '+x)},tripText:(...a)=>a[lang[context.vmI.lang]]
};
runInNewContext(read('game-names.js'),context);
context.placeTitle=context.catalogName;
const {catalogName,catalogSearch,namedText,itemText}=context;
// A match beyond the normal result cap must survive a favorites filter.
const late=items.findLast(p=>p.c==='og6_scoop');
assert.equal(catalogSearch('scoop').length,24);
assert.ok(!catalogSearch('scoop').some(m=>m.poi===late));
assert.deepEqual(Array.from(catalogSearch('scoop',null,p=>p===late),m=>m.poi.id),[late.id]);
for(const [id,words] of [['ec_trash_island_01a_-7797_-3407',['Garbage Island','Остров из мусора','Island of Debris']],
 ['og6_easter-egg-064',['Бункер с клонированными телами','Cloned Bodies Bunker','3612']]]){
 for(const word of words)assert.deepEqual(Array.from(catalogSearch(word).filter(m=>m.poi.id===id),m=>m.poi.id),[id],word);
}
const pete=items.find(p=>p.id==='miss_cap3_pete_rifle');
assert.equal(catalogName(pete),'KZ-59 Пита');
assert.equal(namedText('Lucía, Jason, Raúl, The Last Mile'),'Лусия, Джейсон, Рауль, Последняя миля');
assert.equal(namedText('slam dunk'),'slam dunk');
assert.equal(catalogName({id:'uw_sec_knife_hardin'}),'Проклятый нож');
assert.equal(catalogName({id:'og6_scoop-container-320'}),'Контейнер SCOOP');
assert.equal(catalogName({id:'og6_scoop-container-107'}),'Ящики SCOOP · 2');
assert.equal(catalogName({id:'safe_-2610_1391'}),'Сейф на складе Black Eagle · Бальсеро');
assert.equal(catalogName({id:'og6_safe-305'}),catalogName({id:'safe_-2610_1391'}));
assert.equal(catalogName({id:'miss_cap4_raul_yacht_1'}),'556 Рауля для ограблений');
assert.equal(catalogName({id:'miss_cap4_raul_yacht_2'}),'556 Рауля для ближнего боя');
assert.equal(catalogName({id:'og6_hidden-package-005'}).replace(/\s+/g,' '),'Звезды NINE1NINE · Серена (серебряная)');
for(const locale of Object.keys(lang)){
 context.vmI.lang=locale;
 for(const p of raw)for(const tag of [p.sub,p.ch,p.tier])if(tag)assert.ok(itemText(tag),tag);
 for(const word of ["Pete's KZ-59",'Пит Возняк','KZ-59 Пита','皮特的KZ-59','KZ-59 de Pete',pete.n,pete.alt.n]){
   assert.ok(catalogSearch(word).some(x=>x.poi===pete),word);
 }
}
context.vmTextById.set(pete.id,{title:['A','B','C','D']});
assert.equal(catalogName(pete),'D');
assert.equal(catalogName({id:'unknown'}),undefined);
const keyed=items.filter(p=>entry(p)[5].length>0).length;
const single=items.filter(p=>['id','mission','name','kit','weapon','vehicle'].includes(entry(p)[6])&&entry(p)[5].length===1).length;
if(process.argv.includes('--report')){
 const headers=['id','mission','kit','weapon','name','vehicle','edition','card','partial','pickup','family','parts','template','source'];
 const rows=Object.keys(byGroup).sort().map(c=>[c,...headers.map(k=>byGroup[c][k]||0)]);
 assert.equal(headers.length,Object.keys(byKind).length);
 const report=[['category',...headers],...rows,['TOTAL',...headers.map(k=>byKind[k]||0)]];
 writeFileSync(new URL('../../docs/name-coverage.tsv',import.meta.url),report.map(row=>row.join('\t')).join('\n')+'\n');
 const issues=[['reason','id','original','game_or_display','x','y']];
 const conflict=new Set(titles.conflicts);
 const weak=items.filter(p=>p.c==='og6_card'&&!['edition','card'].includes(entry(p)[6]));
 const check=(reason,p)=>issues.push([reason,p.id,p.n,entry(p)[1],p.x,p.y]);
 for(const p of raw){
   if(conflict.has(p.id))check('id vs source label',p);
   if(weak.some(i=>i.id===p.id))check('card identification',p);
   if(p.c==='og6_pickup'&&['source','family'].includes(entry(p)[6]))check('model unknown',p);
   if(['uw_sec_smg_yacht_wreck','uw_sec_knife_hardin','miss_cap4_raul_yacht_1','miss_cap4_raul_yacht_2'].includes(p.id))check('verify position',p);
 }
 writeFileSync(new URL('../../docs/name-review.tsv',import.meta.url),issues.map(row=>row.join('\t')).join('\n')+'\n');
}
console.log({catalog:items.length,raw:raw.length,keyed,single,byKind,names:titles.actors.length});
console.log('PASS');
