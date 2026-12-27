import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {merge,applyRevision} from './collections.mjs';
import {installPack,loadPacks,empty} from './packs.mjs';
import {place} from './heights.mjs';

const read=name=>readFileSync(new URL(name,import.meta.url));
const snapshot=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
const loader=read('./updates.js').toString().split('let checkDatabase;')[0].replace(/^import .*;\r?\n/,'');
const load=new Function('bundle','translations','savedMarkers','vmDatabase','loadPacks','installPack','review',
  loader+'\nreturn installMarkers;');
const coords=p=>[p.x,p.y,p.mapZ??p.z,p.gameZ];
function run(personal,saved=null,remote=false){
 const {catalog:b,pois:db,descriptions,digest}=structuredClone(snapshot);
 const m=merge(db,b.layer,b.tracker.weapons,personal);
 applyRevision(db,m,b.revision,personal);
 load(b,descriptions,saved,{remote,digest},loadPacks,installPack,{})(db,personal,m.aliases);
 return new Map(db.items.map(p=>[p.id,p]));
}
const clean=run(new Set());
const pete='miss_cap3_pete_plane',rifle='miss_cap3_pete_rifle',crate='og6_scoop-container-049';
const linked='og6_scoop-container-420',atm='atm_-811_-1287';
const personal=new Set([pete,rifle,crate,atm,linked,'miss_cap2_gil_pistol']);
const noted=run(personal);
assert(!clean.has(linked)&&noted.has(linked));
for(const id of personal)if(id!==linked)assert.deepEqual(coords(noted.get(id)),coords(clean.get(id)),id);
assert.deepEqual(coords(noted.get(pete)).slice(0,2),[-780,4373.6]);
assert.equal(noted.get(atm).gameZ,3.8557751178741455);
const point=noted.get(rifle),base={...point};
const edit={x:1,y:2,mapZ:3,gameZ:4,headingRad:0,measuredAt:1};
place(point,base,edit);
assert.deepEqual(coords(point),[1,2,3,4]);
place(point,base,null);
assert.deepEqual(coords(point),coords(clean.get(rifle)));

// Old overlay ownership is checked even when the new database is embedded.
// A deliberate rollback inside the same database must not reuse the old Z.
const save=digest=>JSON.stringify({active:empty,previous:snapshot.catalog.patch,databaseDigest:digest});
for(const remote of [false,true]){
 const pins=run(personal,save('old-digest'),remote);
 assert.deepEqual(coords(pins.get(crate)),coords(clean.get(crate)));
}
const rollback=run(personal,save(snapshot.digest));
assert.notEqual(rollback.get(crate).x,clean.get(crate).x);
assert.equal(rollback.get(crate).gameZ,undefined);
console.log('PASS saved marker details, protected aliases, personal coordinates, reset and rollback');
