const assert = require('node:assert/strict');
const {versionFor, newerThan, releaseNotes} = require('./release.cjs');
assert.deepEqual(versionFor(1), {release:'2.1.1',version:3});
assert.deepEqual(versionFor(2), {release:'2.1.2',version:4});
assert.deepEqual(versionFor(23), {release:'2.1.23',version:25});
assert.deepEqual(versionFor(38), {release:'2.2.14',version:22019});
assert.deepEqual(versionFor(43), {release:'3.0.0',version:30000});
assert.deepEqual(versionFor(44), {release:'3.0.1',version:30001});
assert.deepEqual(versionFor(10043), {release:'3.1.0',version:40000});

const repo = 'Knavt/ViceMeridian';
const url = 'https://github.com/' + repo;
const support = ['https://app.lava.top/vicemeridian', 'https://hipolink.net/vicemeridian'];
const nonEnglishScripts = /[\p{Script=Cyrillic}\p{Script=Han}]/u;
const changelog = require('node:fs').readFileSync(require.resolve('../../CHANGELOG.md'), 'utf8');
assert.doesNotMatch(changelog, nonEnglishScripts);
const expected = [
  ['Alt + M', '12,231 locations', '11,174 progress goals', '480 card editions', '39 gang operations', '96 loot items', '/abcdef12/docs/screens/atlas-22.jpg'],
  ['550 map labels', '76 pin locations', '12,220 locations', '11,164 progress goals', '101 SCOOP pins'],
  ['select multiple items', 'Selections return', '43 locations by gang', '352 standard', '121 towable', 'Green towable', '68 filter categories', '12,220 locations', '11,164 progress goals'],
  ['plan or rebuild a route', 'GPS', '56 names', '81 map pin heights', '473 ATM pins', '133'],
  ['Pete’s mission', 'Database 9', '4,621 new in-game elevations'],
  ['Manual unmarks', 'more than two metres'],
  ['Database 10', 'F7 and F8'],
  [support[0]],
  support,
  ['Database 11', '12,215 locations', '11,159 progress goals', '39 GPS heights', '213 locations', '368 locations', 'mini-golf', ...support],
  ['11,157 progress goals', '12,215 locations', '150 older jump landmarks', 'Search', ...support],
  ['109 of 112', 'Container 415', 'WAiNK', 'Database 12', ...support],
  ['327 manually', '11,156 progress goals', 'Database 14', ...support],
  ['seven book swaps', '12,159 locations', '11,100 progress goals', '/blob/v2.2.13/docs/coordinates-20.tsv', '/blob/v2.2.13/docs/coordinates-19.md', '/blob/v2.2.13/mod/README.md'],
  ['Tequila', 'Native', 'active VISE folder', 'across drives', 'custom executable names', 'manual VISE folder setting', '.exe', 'Save discovery', 'watched slot'],
  ['Tequila', '1,405 individual game counters', '480 card editions', 'two matching scans', 'Manual marks and exclusions', 'GPS destination'],
  ['Hide found', 'three basketball hoops', 'personal pin', 'Rapid waypoint changes', 'Switching saves', 'VISE loot event'],
  ['17 reading markers', 'Remote Strike', 'unrelated counter', 'VISE snapshot', '99 main missions', 'door codes'],
  ['46 disputed markers', 'Manatee', 'ICEGEM', 'Covgari', '17 two-way links', 'Waning Sands']
];
for (const [patch, details] of expected.entries()) {
  const release = '2.2.' + patch;
  const tag = 'v' + release;
  const run = 24 + patch;
  assert.deepEqual(versionFor(run), {release, version:22005 + patch});
  assert(newerThan(tag, patch ? 'v2.2.' + (patch - 1) : 'v2.1.23'));
  const body = releaseNotes(repo, tag, 'abcdef12', run);
  assert(body.includes('### What’s new in ' + release + '\n'));
  assert.equal(body.match(/^### What’s new/gm)?.length, 1);
  assert.doesNotMatch(body, nonEnglishScripts);
  assert.doesNotMatch(body, /vicenav|web version|beta|\]\((?:docs|mod)\//i);
  assert.deepEqual([...new Set(body.match(/2\.2\.\d+/g))], [release]);
  for (const detail of details) assert(body.includes(detail), tag + ' missing ' + detail);
  for (const file of ['ViceMeridian-' + release + '-Setup.exe', 'ViceMeridian-' + release + '-Portable.zip', 'ViceMeridian.exe', 'SHA256SUMS.txt']) {
    assert(body.includes(url + '/releases/download/' + tag + '/' + file + ')'), tag + ' missing ' + file);
  }
  if (patch >= 9) assert(body.includes('/blob/' + tag + '/docs/gallery/README.md'));
  assert(body.includes('/blob/' + tag + '/docs/start-ru.md'));
  assert(body.includes('/commit/abcdef12'));
  assert(body.includes('/actions/runs/' + run + ')'));
  assert(body.includes('### Installation and updates'));
  assert(body.includes('Microsoft Edge WebView2'));
}
const native = releaseNotes(repo, 'v3.0.0', 'abcdef12', 43);
assert(newerThan('v3.0.0','v2.2.18'));
assert(!newerThan('v2.2.18','v3.0.0'));
assert(native.includes('### What’s new in 3.0.0'));
assert(native.includes('Rust') && native.includes('terrain'));
assert(native.includes('Update and restart') && native.includes('SHA-256 checksum'));
assert(native.includes('Check updates') && native.includes('rounded corners'));
assert(native.includes('480 trading cards') && native.includes('57 native GTA VI icons'));
for (const file of ['route', 'album1', 'night']) {
  assert(native.includes('https://raw.githubusercontent.com/' + repo + '/abcdef12/docs/gallery/' + file + '.jpg'));
}
assert(!releaseNotes(repo,'v3.0.0','abcdef12').includes('/actions/runs/'));
assert.doesNotMatch(native, /2\.2\.\d+/);
for(const file of ['ViceMeridian-3.0.0-Setup.exe','ViceMeridian-3.0.0-Portable.zip','ViceMeridian.exe','SHA256SUMS.txt']){
  assert(native.includes(url + '/releases/download/v3.0.0/' + file));
}
const fallback = releaseNotes(repo, 'v3.1.0', 'abcdef12', 10043);
assert(fallback.includes('/blob/v3.1.0/CHANGELOG.md'));
assert.doesNotMatch(fallback, /2\.2\.\d+/);
assert.throws(() => versionFor(0));
assert(newerThan('v2.1.1', undefined));
assert(newerThan('v2.1.10', 'v2.1.9'));
assert(!newerThan('v2.1.9', 'v2.1.10'));
assert(!newerThan('v2.1.1', 'v2.1.1'));
assert(!newerThan('v2.1.12', 'v2.2.1'));
console.log('Release numbering and ordering passed');
