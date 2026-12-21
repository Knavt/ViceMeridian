import geometry from './geometry.cjs';
import {sample,surfaceAt,place} from './heights.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const d={live:true,hasPos:true,x:1,y:2,z:-12.25,headingRad:0,updatedAt:1000};
assert.equal(sample(d,1100).gameZ,-12.25);
assert.equal(sample({...d,z:0},1100).gameZ,0);
assert.equal(sample({...d,live:false},1100),null);
assert.equal(sample(d,4000),null);
const base={x:3,y:7,z:19},p={};
place(p,base,{...sample(d,1200),mapZ:0});
assert.equal(p.mapZ,0);assert.equal(p.gameZ,-12.25);
place(p,base,null);assert.equal(p.gameZ,null);assert.equal(p.mapZ,19);assert.equal(p.x,3);
const dir=process.argv[2];
if(dir){
 const m=JSON.parse(fs.readFileSync(dir+'/manifest.json'));
 const z=await surfaceAt(-4763.9,5973.4,[...m.base,...m.bld],t=>{
  const b=geometry.decode(fs.readFileSync(dir+'/'+t.file)),n=b.readUInt32LE(4);
  return [new Float32Array(b.buffer,b.byteOffset+16,3*n),new Uint32Array(b.buffer,b.byteOffset+16+24*n,b.readUInt32LE(8))];
 });
 assert.equal(z,251.163);console.log('Roof',z);
}
const js=fs.readFileSync('ui/index.html','utf8').split('<script type="module">')[1].split('</script>')[0];
const r=spawnSync(process.execPath,['--check','--input-type=module'],{input:js});
assert.equal(r.status,0,String(r.stderr));console.log('PASS');
