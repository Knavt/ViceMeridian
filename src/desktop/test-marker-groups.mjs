import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {merge,applyRevision,cardProgress,resolveFound} from './collections.mjs';
import {installPack} from './packs.mjs';
import {groupMarkers,groupLayers,isProgressPoint} from './marker-groups.mjs';
import {markerIndex} from './map-index.mjs';
import {addFilterGroups} from './filter-groups.mjs';

const read=path=>readFileSync(new URL(path,import.meta.url));
const {pois,catalog}=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
const merged=merge(pois,catalog.layer,catalog.tracker.weapons);
applyRevision(pois,merged,catalog.revision);
installPack(pois,catalog.patch,new Set());
const byId=rows=>new Map(rows.map(row=>[row.id,row]));
const before=byId(pois.categories);
const {items,categories}=groupMarkers(pois.categories,pois.items);
const after=byId(categories),points=byId(items);
const tracked=p=>isProgressPoint(p,after),index=markerIndex(items,tracked);
const cards=items.filter(p=>p.c==='og6_card');
const member=(p,id)=>p.c===id||p.extraCat===id;
assert.equal(before.get('og6_other').count,63);
assert.equal(pois.items.filter(p=>member(p,'og6_other')).length,63);
assert(!after.has('og6_other'));
assert.equal(points.size,12159);
assert.equal(categories.length,69);
const legacy=groupLayers(['og6_other','portal'],categories);
assert.deepEqual(groupLayers(legacy,categories),legacy);
assert.deepEqual(groupLayers([],categories),[]);
for(const p of pois.items){
 const q=points.get(p.id);
 assert.equal(isProgressPoint(p,before),tracked(q),p.id);
 assert.equal(q.x,p.x);assert.equal(q.y,p.y);
 if(!member(p,'og6_other'))continue;
 assert(legacy.includes(q.c),p.id);
 assert(!q.extraCat,p.id);
}
for(const c of categories){
 assert.equal(c.count,items.filter(p=>member(p,c.id)).length,c.id);
 for(const sf of c.subfilters||[]){
   assert.equal(sf.count,items.filter(p=>p.c===c.id&&(p.sf===sf.id||p.alsoSf===sf.id)).length,sf.id);
 }
}
assert.equal(after.get('portal').count,12);
assert.equal(points.get('og6_vice-city-portal-001').c,'secretos');
assert.equal(points.get('og6_vice-city-portal-014').c,'secretos');
assert.equal(points.get('og6_side-mission-042').c,'misiones');
assert.equal(points.get('og6_animal-spawn-001').sf,'animals');
assert.equal(points.get('og6_armor-spawn-001').c,'og6_pickup');
assert.deepEqual([...resolveFound(new Set(['portal_01','og6_vice-city-portal-002']),merged.aliases)],['portal_01']);

// Exercise the exact counter and bulk-action selection used by the drawer.
const ui=read('collection-ui.js').toString(),found=new Set();
const {collectionCounts,progressItems}=Function('spatial','poiItems','catById','foundSet','cardPoints','cardProgress',
 ui.slice(ui.indexOf('function collectionCounts('),ui.indexOf('function codeViewActive('))+
 'return {collectionCounts,progressItems};')(index,items,after,found,cards,cardProgress);
assert.equal(items.filter(p=>!tracked(p)).length,943);
assert.equal(cards.length,593);
assert.equal(after.get('og6_card').size,480);
assert.equal(collectionCounts().trackTotal,11103);
const readme=read('../../README.md').toString();
const view=structuredClone({categories,items});
addFilterGroups(view.categories,view.items);
const viewCats=byId(view.categories);
const shownGoals=markerIndex(view.items,p=>isProgressPoint(p,viewCats)).counts(new Set()).trackTotal-cards.length+after.get('og6_card').size;
for(const [count,label] of [[points.size,'map locations'],[shownGoals,'progress goals'],[after.get('og6_card').size,'card editions']]){
 assert.ok(readme.includes(count.toLocaleString('en-US')+' '+label),'Check README totals: '+label);
}
assert.equal(collectionCounts().trackFound,0);
const goals=[...progressItems()];
assert.equal(goals.filter(tracked).length,11103);
assert.equal(goals.filter(p=>p.c==='og6_card').length,480);
for(const p of goals)if(member(p,'misiones'))found.add(p.id);
assert.equal(collectionCounts().catFoundCounts.misiones,after.get('misiones').count);
assert.equal(collectionCounts().trackFound,found.size-2);
for(const p of items)found.add(p.id);
assert.equal(collectionCounts().trackFound,11103);
assert.equal(collectionCounts().catFoundCounts.og6_card,480);
console.log('PASS 12159 map locations, 11103 goals, 69 filter categories, legacy aliases and manual marks');
