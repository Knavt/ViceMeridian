import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {merge,applyRevision,resolveFound} from './collections.mjs';
import {installPack} from './packs.mjs';
import {makeProgressSync} from './sync.mjs';

const read=file=>readFileSync(new URL(file,import.meta.url));
const ui=read('./collection-ui.js').toString();
const methods=ui.slice(ui.indexOf('function profileCatalog('),ui.indexOf('async function integrate('));
const {profileCatalog,profileFinds}=new Function('merge','applyRevision','resolveFound',
  methods+'\nreturn {profileCatalog,profileFinds}')(merge,applyRevision,resolveFound);
const snapshot=JSON.parse(brotliDecompressSync(read('../../updates/map-db.br')));
function run(personal){
 const {pois:db,catalog:b}=structuredClone(snapshot);
 const {aliases}=profileCatalog(db,b.layer,b.tracker.weapons,b.revision,personal);
 installPack(db,b.patch,new Set());
 return {aliases,ids:new Set(db.items.map(p=>p.id)),count:db.items.length};
}
const clean=run(new Set()),targets=new Set(clean.aliases.values());
const noted=run(targets);
assert.deepEqual(noted,clean,'personal data on visible pins cannot split a catalog alias');
const bat='miss_cap2_candy_bat',old='og6_unique-weapon-082';
assert.equal(clean.aliases.get(old),bat);
const links=[...clean.aliases.keys()];
for(const [retired,active] of [['og6_vehicle-spawn-029','og6_standout-vehicle-290'],['og6_cocaine-flamingo-022','og6_cocaine-flamingo-020']]){
 assert.equal(noted.aliases.get(retired),active);
 const protectedId=run(new Set([retired]));
 assert(protectedId.ids.has(active)&&protectedId.ids.has(retired)&&!protectedId.aliases.has(retired));
 assert.deepEqual(profileFinds(new Set([retired]),clean.aliases),new Set([active]));
 assert.equal(profileFinds(new Set([retired]),clean.aliases,{excluded:[active]}).size,0);
}
const compatibility=new Set([...targets,...links]);
assert.deepEqual(profileFinds(compatibility,noted.aliases),targets);
assert.deepEqual(profileFinds(new Set(links),clean.aliases),targets,'old-only progress must migrate');
assert.equal(profileFinds(new Set(links),clean.aliases,{excluded:[...targets]}).size,0);
assert.deepEqual(profileFinds(new Set([bat,old]),clean.aliases,{excluded:[old]}),new Set([bat]));
const disk={},before=new Set([bat,old]);
const tracker=makeProgressSync(disk,before,id=>id,{lookup:{},stat:{},weapons:{}},before,()=>new Set());
before.delete(bat);
tracker.manual(before);
assert.deepEqual(disk.trackedV2.excluded,[bat]);
const restored=profileFinds(before,noted.aliases,disk.trackedV2);
assert.equal(restored.size,0,'orphaned compatibility ID cannot reinstate an explicit unmark');
const again=makeProgressSync(disk,restored,id=>noted.aliases.get(id)||id,
  {lookup:{},stat:{},weapons:{}},new Set([bat,old]),()=>new Set());
assert.deepEqual(again.importSave([old,bat]),[]);
restored.add(bat);again.manual(restored);
assert.deepEqual(disk.trackedV2.excluded,[]);
const extra='og6_scoop-container-420',primary=clean.aliases.get(extra);
assert(primary);
for(const edits of [new Set([old,extra]),new Set([old,bat,extra,primary])]){
 const legacy=run(edits);
 for(const id of [old,bat,extra,primary])assert(legacy.ids.has(id)&&!legacy.aliases.has(id),id);
 assert.equal(legacy.count,clean.count+2);
}
console.log('PASS active and historical IDs, manual exclusions, save import and legacy edits',targets.size,links.length);
