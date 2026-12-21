import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const rows=file=>fs.readFileSync(file,'utf8').trim().split(/\r?\n/).map(line=>line.split('|'));
const areas=rows('districts.txt'),roads=rows('streets.txt');
for(const [data,n,cols] of [[areas,136,6],[roads,391,5]]){
 assert.equal(new Set(data.map(row=>row[0])).size,n);
 for(const row of data){
   assert.equal(row.length,cols);
   assert.match(row.at(-1),/^[0-9a-f]{8}$/);
   assert.ok(row.filter(Boolean).length>=5);
 }
}
const code=fs.readFileSync('districts.js','utf8').replace('/* VM_AREAS */',JSON.stringify(areas)).replace('/* VM_ROADS */',JSON.stringify(roads));
const I={lang:'ru'},labels=areas.map(([en,,,,es])=>({en,nameEn:en,name:es}));
const ctx={window:{LEONIDA_I18N:I},streetNames:roads.map(r=>r[0]),streetLookupPos:new Map(roads.map((_,i)=>[i,[i,0]])),labelObjs:labels,tripText:s=>s};
vm.runInNewContext(code+'\nregisterDistricts(labelObjs);this.normPlace=normPlace;',ctx);
for(const [lang,pos] of [['en',0],['ru',1],['zh',2],['es',3]]){
 I.lang=lang;
 for(const row of areas)assert.equal(ctx.districtName(row[0]),row[pos===3?4:pos],row[0]);
 for(const row of roads)assert.equal(ctx.streetName(row[0]),row[pos]);
}
I.lang='ru';
for(const [input,name] of [['Panos Plaza','Пейнос Плаза'],['Downtown','Деловой район'],['Rockridge','Рокридж'],['Little Cuba','Маленькая Куба'],['округ люмокс','Округ Ламмокс']]){
 assert.equal(ctx.districtSearch(ctx.normPlace(input))[0].name,name);
}
assert.equal(ctx.streetSearch(ctx.normPlace('Шоссе Санбелт'))[0].name,'Шоссе Санбелт');
console.log('PASS: 136 place names and 391 streets in four languages, aliases and search');
