// Offline integrity checks for the Beta 3 reference data, independent of UI markup.
const assert = require('node:assert/strict');
const {vehicles, weapons, trophies, animals} = require('./beta-facts.json');
const {variants} = require('./beta-album.json');
const bilingual = value => typeof value === 'string' && value.split('|').length === 2 &&
  value.split('|').every(part => part.trim().length && part.trim() === part && !/[<>\x00-\x1f]/.test(part));
const unique = values => assert.equal(new Set(values).size, values.length);

assert.deepEqual(new Set(Object.keys(vehicles)), new Set(variants.map(([id]) => id)));
for (const v of Object.values(vehicles)) {
  assert(bilingual(v.type));
  if (v.year) assert(/^\d{4}$/.test(v.year) && Number(v.year) > 1900);
  if (v.seats) assert(Number.isInteger(Number(v.seats)) && Number(v.seats) >= 1);
  if (v.drive) assert(['FWD','RWD','AWD'].includes(v.drive));
  if (v.hint) assert(bilingual(v.hint));
}
assert.deepEqual(vehicles['01cbdef4'].scores, [7.2,7.8,4.9,5.7,3]);
assert.equal(vehicles['2f56bea2'].year, undefined);
assert.match(vehicles['62d89a6a'].hint, /SCOOP/);

const arms = Object.values(weapons);
assert.equal(arms.length, 140);
const pairs = arms.filter(row => row.kits);
assert.equal(pairs.length, 6);
for (const {kits} of pairs) {
  assert.equal(kits.length, 2);
  unique(kits.map(kit => kit.name));
  assert(kits.every(kit => kit.name && kit.scores));
}
const details = arms.flatMap(row => row.kits || [row]);
assert(details.every(w => bilingual(w.hint)));
assert.equal(details.filter(w => w.scores).length, 120);
assert.deepEqual(weapons['miss_prol_lucia_pistol'].scores, [2.8,3.5,8.7,2.7]);
const start = weapons['og6_unique-weapon-078'], end = weapons['og6_unique-weapon-097'];
assert.deepEqual(start.scores, end.scores);
assert.match(start.hint, /сдаться/);
assert.match(end.hint, /багажник/);

unique(trophies.map(t => t.id));
unique(trophies.map(t => t.name));
assert(trophies.every(t => bilingual(t.hint)));
for (const [grade, count] of Object.entries({bronze:46, silver:6, gold:2, platinum:1})) {
  assert.equal(trophies.filter(t => t.grade === grade).length, count);
}
assert.equal(trophies.filter(t => t.hidden).length, 28);
assert.match(trophies.find(t => t.id === 'dont_touch_my_deck').hint, /3 полных набора/);

unique(animals.flatMap(a => [a.id, ...(a.aliases || [])]));
for (const lang of [0,1]) unique(animals.map(a => a.name.split('|')[lang]));
for (const a of animals) {
  assert(bilingual(a.name) && bilingual(a.kind));
  assert(['rare','unique','named'].includes(a.grade));
  if (a.environment) assert(bilingual(a.environment));
  if (a.price) assert(/^\$\d{1,3}(,\d{3})*$/.test(a.price));
  unique(a.pins || []);
  assert((a.pins || []).every(pin => /^og6_(hunting|fishing|animal-spawn)-\d{3}$/.test(pin)));
}
assert.equal(animals.filter(a => a.grade === 'unique').length, 8);
assert.equal(animals.filter(a => a.grade === 'rare').length, 18);
assert.equal(animals.filter(a => a.environment && a.price).length, 24);
const crab = animals.find(a => a.id === '9d60cdcb');
assert.deepEqual(crab.aliases, ['9fa41c79']);
assert.deepEqual(crab.pins, ['og6_hunting-018']);
const shared = animals.filter(a => a.pins?.includes('og6_hunting-068'));
assert.equal(shared.length, 2);
assert(shared.every(a => a.name.includes('Iguana')));
console.log('PASS Beta 3 facts · ratings, mixed weapon locations, trophy conditions, animal names and aliases');
