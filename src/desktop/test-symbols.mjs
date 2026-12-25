import fs from 'node:fs';
import assert from 'node:assert/strict';
import {symbolSvg} from './symbols.mjs';

const read=name=>fs.readFileSync(new URL(name,import.meta.url));
const ico=read('icons/icon.ico');
const sizes=[16,24,32,48,64,128,256];
assert.equal(ico.readUInt16LE(2),1);
assert.equal(ico.readUInt16LE(4),sizes.length);
for(const [i,n] of sizes.entries()){
  const k=6+i*16,offset=ico.readUInt32LE(k+12);
  assert.equal(ico[k]||256,n);
  assert.equal(ico[k+1]||256,n);
  const png=ico.subarray(offset,offset+ico.readUInt32LE(k+8));
  assert.equal(png.readUInt32BE(16),n);
  assert.equal(png.readUInt32BE(20),n);
  assert.equal(png[25],6,'transparent RGBA');
  if([32,128,256].includes(n))assert.deepEqual(png,read('icons/'+(n===256?'icon':n+'x'+n)+'.png'));
}
assert.deepEqual(read('icons/meridian.svg'),read('ui/meridian.svg'));
for(const file of ['pois','labels_es','streets','county_borders','i18n_en']){
  assert.deepEqual(read('ui/'+file+'.json'),read('../../data/'+file+'.json'));
}
const html=read('ui/index.html').toString();
assert(!html.includes('traceGtaPin(')&&!html.includes('ICON_BASE'));
assert(html.includes('const REF_BASE=')&&html.includes('await preloadIcons('));
assert.throws(()=>symbolSvg('card','red"/><script>'));
assert.throws(()=>symbolSvg('unknown','#abc123'));
console.log('Verified ICO sizes, SVG symbol renderer and embedded map tables');
