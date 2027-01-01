import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {merge,applyRevision,inSubfilter} from './collections.mjs';
import {installPack} from './packs.mjs';
import {groupMarkers} from './marker-groups.mjs';
import {addFilterGroups} from './filter-groups.mjs';
import {hasChoice} from './filter-selection.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url));
const {pois,catalog}=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
const merged=merge(pois,catalog.layer,catalog.tracker.weapons);
applyRevision(pois,merged,catalog.revision);
installPack(pois,catalog.patch,new Set());
const {categories,items}=groupMarkers(pois.categories,pois.items);
addFilterGroups(categories,items);
const cats=new Map(categories.map(c=>[c.id,c])),points=new Map(items.map(p=>[p.id,p]));
const {applyCodes,codeFilterPoint}=Function('tables',read('details.js')+'\nreturn {applyCodes,codeFilterPoint}')(catalog.tracker);
applyCodes(items,categories);
function section(file,start,end){
 const source=read(file).toString(),a=source.indexOf(start),b=source.indexOf(end,a);
 assert(a>=0&&b>a,start);
 return source.slice(a,b);
}

// The extra chapter selector must include every main mission in its drawer
// chapter, as well as non-mission markers with a separately recorded chapter.
const criteria={};
const allows=Function('vmCriteria','vmHasFilter','vmShowReferences','vmBetaAllows',
 section('suite.js','const vmCh=','function vmRefresh(')+'return vmAllows;')(criteria,true,true,()=>true);
for(const group of cats.get('misiones').subfilters.filter(s=>s.branch==='main')){
 criteria.ch=group.id.slice(5);
 const visible=items.filter(allows);
 assert.equal(visible.filter(p=>p.c==='misiones'&&p.sf===group.id).length,group.count,group.id);
 assert(visible.every(p=>p.c==='misiones'&&p.sf===group.id||p.ch==='Cap. '+criteria.ch||
    criteria.ch==='1'&&p.ch==='Prólogo'),group.id);
 for(const p of items)if(p.ch==='Cap. '+criteria.ch)assert(allows(p),p.id);
}
criteria.ch='1';
assert(allows(points.get('miss_prol_lucia_pistol')));
assert(!allows(points.get('miss_cap3_pete_rifle')));
criteria.ch='4';
assert(allows(points.get('miss_cap3_pete_rifle')));
criteria.miss='1';
assert(items.filter(allows).every(p=>p.miss&&p.ch==='Cap. 4'));

// Compare each individual search hit against the same filters used to plot
// markers. A union over several search hits must not double count any child.
const {member,visible}=Function('matchesOne','hasChoice','codeFilterPoint','localStorage',
 section('collection-ui.js','function inSubfilter(','function revealCategory(')+
 section('collection-ui.js','function codeViewActive(','import {markerIndex')+
 'return {member:filterMember,visible:visibleInGroup};')(inSubfilter,hasChoice,codeFilterPoint,{getItem:()=>'1'});
const record=Function('catById','filterMember',
 section('groups.js','function recordDrawerHit(','function initDrawerSearch(')+'return recordDrawerHit;')(cats,member);
const totals=new Map(),counts=new Map();
for(const p of items){
 const hits=new Map();
 record(hits,p);
 const expected=new Set([p.c]);
 if(p.extraCat)expected.add(p.extraCat);
 if(p.doorCode)expected.add('cajas_fuertes');
 assert.deepEqual(new Set(hits.keys()),expected,p.id);
 for(const [id,children] of hits){
   const c=cats.get(id);
   assert(c,id);
   if(p.c===id||p.extraCat===id)totals.set(id,(totals.get(id)||0)+1);
   const rows=(c.subfilters||[]).filter(s=>member(p,id,s.id));
   assert.deepEqual(children,new Set(rows.map(s=>s.id)),p.id);
   for(const s of rows)counts.set(s,(counts.get(s)||0)+1);
 }
}
for(const c of categories){
 assert.equal(totals.get(c.id)||0,c.count,c.id);
 const enabled=new Set([c.id]),choices=new Map();
 const count=()=>items.filter(p=>visible(p,enabled,choices)).length;
 if(c.id==='og6_card')choices.set(c.id,'allLocations');
 assert.equal(count(),c.count,c.id);
 for(const s of c.subfilters||[]){
   choices.set(c.id,s.id);
   assert.equal(counts.get(s)||0,s.count,c.id+'/'+s.id);
   assert.equal(count(),s.count,c.id+'/'+s.id);
 }
}
const hits=new Map();
for(const id of ['miss_cap4_francisco_lmg','og6_safe-053','og6_safe-053','v_0xc4a0fdad_-1881_7021'])record(hits,points.get(id));
assert.deepEqual(hits,new Map([
 ['perdibles',new Set(['Cap. 4'])],['armas_unicas',new Set(['other_weapon'])],
 ['cajas_fuertes',new Set(['claves','grandes'])],['lugares',new Set()]
]));
console.log('PASS chapter selection, search memberships and counters for',items.length,'markers and',categories.length,'categories');
