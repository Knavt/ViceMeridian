import fs from 'node:fs';
import assert from 'node:assert/strict';
import nativeIcons from './native-icons.cjs';
import {symbolSvg,assignSymbols,symbolColor} from './symbols.mjs';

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
const native=nativeIcons();
const yellow=['blip_ambient_collectible_meteorite.png','blip_collectible_card.png'];
assert.deepEqual(Object.keys(native).filter(file=>symbolColor(file)),yellow);
for(const file of yellow)assert.equal(symbolColor(file,'#fff'),'#ffda29');
assert.equal(symbolColor('meteor-d8b8ff.svg','#d8b8ff'),'#d8b8ff');
assert.equal(symbolColor('blip_ambient_treasure_chest.png','#123456'),'#123456');
assert.equal(read('ui/native-icons.js').toString(),'export default '+JSON.stringify(native)+';');
const categories=['og6_card','og6_flamingo','og6_scoop','og6_loot','cajas_fuertes','og6_shop','og6_food','og6_event','og6_stunt'].map(id=>({id}));
const items=[{c:'og6_shop',id:'og6_haircut-002'},{c:'og6_food',id:'og6_food-and-drink-016'},{c:'cajas_fuertes',sf:'cofres'},{c:'og6_event',ic:'custom_ufo.svg'}];
const files=assignSymbols({categories,items},()=>'#ffd166',()=>'#ffd166',native);
assert.equal(categories[0].icon,'blip_collectible_card.png');
assert.match(categories[1].icon,/^flamingo-/);
assert.match(categories[2].icon,/^scoop-/);
assert.equal(categories[3].icon,'blip_ambient_treasure_chest.png');
assert.equal(items[0].ic,'blip_store_barber.png');
assert.equal(items[1].ic,'blip_store_food_burgershot.png');
assert.equal(items[2].ic,'blip_ambient_treasure_chest.png');
assert.match(items[3].ic,/^alien-/);
for(const [name,url] of Object.entries(files)){
 if(name.endsWith('.png'))assert.deepEqual(Buffer.from(url.split(',')[1],'base64'),read('../../data/icons/'+name));
}
console.log('Verified ICO, native GTA blips, SVG fallback and embedded map tables');
