// Keep the portable, hot-reloadable script aligned with the direct lookup.
// Do not include proximity groups, inventory IDs or manual coordinates.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const file = new URL('../../mod/leonida_stats.luau', import.meta.url);
const json = path => JSON.parse(fs.readFileSync(new URL(path,import.meta.url),'utf8'));
const tracker = json('./tracker/ids.json'), revision = json('../../data/revision2.json');
const lookup = {...tracker.lookup,...revision.lookup};
const hashes = Object.keys(lookup).map(Number).sort((a,b)=>a-b);
assert(hashes.length>0 && hashes.length<=1800);
assert(hashes.every(k=>Number.isSafeInteger(k)&&k>0&&k<0xffffffff&&!tracker.multi[k]));
const cards = hashes.filter(k=>revision.cards.keys[lookup[k]]);
assert.equal(cards.length,480);
assert.equal(new Set(cards.map(k=>revision.cards.keys[lookup[k]])).size,480);
const rows = [];
for(let i=0;i<hashes.length;i+=8){
  rows.push('    '+hashes.slice(i,i+8).map(k=>'0x'+k.toString(16).padStart(8,'0').toUpperCase()).join(', ')+',');
}
const text = fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
const range = /local COLLECTIBLES: \{ number \} = \{\n[\s\S]*?\n\}/;
assert.match(text,range);
const current=text.replace(range,'local COLLECTIBLES: { number } = {\n'+rows.join('\n')+'\n}');
if(process.argv.includes('--write')) fs.writeFileSync(file,current);
else assert(text===current,'Refresh VISE IDs with node test-vise-lookup.mjs --write');
console.log('Checked',hashes.length,'direct VISE counters and',cards.length,'card editions');
