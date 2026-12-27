const assert = require('node:assert/strict');
const {versionFor, newerThan, releaseNotes} = require('./release.cjs');
assert.deepEqual(versionFor(1), {release:'2.1.1',version:3});
assert.deepEqual(versionFor(2), {release:'2.1.2',version:4});
assert.deepEqual(versionFor(23), {release:'2.1.23',version:25});
assert.deepEqual(versionFor(24), {release:'2.2.0',version:22005});
assert.deepEqual(versionFor(25), {release:'2.2.1',version:22006});
assert.deepEqual(versionFor(26), {release:'2.2.2',version:22007});
assert.deepEqual(versionFor(27), {release:'2.2.3',version:22008});
assert.deepEqual(versionFor(10024), {release:'2.3.0',version:32005});
assert(newerThan('v2.2.0', 'v2.1.23'));
const body = releaseNotes('Knavt/ViceMeridian','v2.2.0','abc123',24);
assert.match(body,/ViceMeridian-2\.2\.0-Portable\.zip/);
assert.match(body,/ViceMeridian-2\.2\.0-Setup\.exe/);
assert.doesNotMatch(body,/vicenav|веб|web version|beta|бета/i);
const patch = releaseNotes('Knavt/ViceMeridian','v2.2.1','abc123',25);
assert(newerThan('v2.2.1', 'v2.2.0'));
assert.match(patch,/ViceMeridian-2\.2\.1-Portable\.zip/);
assert.match(patch,/ViceMeridian-2\.2\.1-Setup\.exe/);
assert.match(patch,/550 названий.*76 меток/);
assert.match(patch,/12 220 мест.*11 164 цели/);
assert.doesNotMatch(patch,/vicenav|веб|web version|beta|бета|12 231|11 174/i);
const filters = releaseNotes('Knavt/ViceMeridian','v2.2.2','abcdef12',26);
assert(newerThan('v2.2.2', 'v2.2.1'));
for (const file of ['ViceMeridian-2.2.2-Setup.exe','ViceMeridian-2.2.2-Portable.zip','ViceMeridian.exe','SHA256SUMS.txt']) {
  assert(filters.includes('/releases/download/v2.2.2/' + file + ')'),file);
}
assert.match(filters,/выберите несколько пунктов.*выбор восстановится/);
assert.match(filters,/43 места.*по группам/);
assert.match(filters,/352 обычных банкомата.*121 буксируемый.*зелёный/);
assert.match(filters,/68 категорий.*12 220 мест.*11 164 цели/);
assert.doesNotMatch(filters,/vicenav|веб|web version|beta|бета|2\.2\.[01]\b/i);
const gps = releaseNotes('Knavt/ViceMeridian','v2.2.3','abcdef12',27);
assert(newerThan('v2.2.3', 'v2.2.2'));
for (const file of ['ViceMeridian-2.2.3-Setup.exe','ViceMeridian-2.2.3-Portable.zip','ViceMeridian.exe','SHA256SUMS.txt']) {
  assert(gps.includes('/releases/download/v2.2.3/' + file + ')'),file);
}
assert.match(gps,/«Построить» и «Перестроить».*GPS/);
assert.match(gps,/56 названий.*81 значка.*473 меток.*133/);
assert.doesNotMatch(gps,/vicenav|сайт|веб|web version|beta|бета|агент|ИИ\b|2\.2\.[012]\b/i);
assert.throws(() => versionFor(0));
assert(newerThan('v2.1.1', undefined));
assert(newerThan('v2.1.10', 'v2.1.9'));
assert(!newerThan('v2.1.9', 'v2.1.10'));
assert(!newerThan('v2.1.1', 'v2.1.1'));
assert(!newerThan('v2.1.12', 'v2.2.1'));
console.log('Release numbering and ordering passed');
