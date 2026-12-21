// Build an offset index for the pinned Open GTA 6 Map PMTiles v3 WebP archives.
// Game square origin and span from https://github.com/fbritoferreira/gta6/blob/main/src/coords.ts
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dir=process.argv[2];
const hashes={day:'1bcd0b702f064d2ffd138df18d129ebd5e696735aad24d0dd37084afd9f82df8',night:'5001d8857ddd0309e15e1db839cc1add20b249972667a116583920ff69f7547e'};
function xyz(id){
 let z=0;
 while(id>=4**z){id-=4**z;z++}
 let x=0,y=0;
 for(let side=1;side<(1<<z);side*=2){
  const u=(id>>1)&1,v=(id^u)&1;
  if(!v){
   if(u){x=side-1-x;y=side-1-y}
   [x,y]=[y,x];
  }
  x+=u*side;y+=v*side;id>>=2;
 }
 return [z,x,y].join('/');
}
function index(style){
 const b=fs.readFileSync(dir+'/leonida-'+style+'.pmtiles');
 assert.equal(createHash('sha256').update(b).digest('hex'),hashes[style]);
 const offset=i=>Number(b.readBigUInt64LE(i));
 assert.equal(offset(48),0);
 const table=gunzipSync(b.subarray(offset(8),offset(8)+offset(16)));
 let p=0;
 function read(){
   let n=0,shift=0;
   for(;;){
     const x=table[p++];assert(x!==undefined&&shift<35);
     n+=(x&127)*2**shift;if(x<128)return n;shift+=7;
   }
 }
 const count=read(),list=Array.from({length:count},()=>({})),out={};
 let id=0,end=0;
 for(const e of list)e.id=id+=read();
 for(const e of list)e.run=read();
 for(const e of list)e.size=read();
 for(const e of list){
   const code=read(),start=code?code-1:end;
   end=start+e.size;
   const at=offset(56)+start;
   assert(e.run>0&&e.size<2**21&&b.toString('ascii',at+8,at+12)==='WEBP');
   for(let i=0;i<e.run;i++)out[xyz(e.id+i)]=[at,e.size];
 }
 assert.equal(Object.keys(out).length,offset(72));
 assert(out['3/3/3']);
 console.log(style,Object.keys(out).length,'WebP tiles, root',out['3/3/3']);
 return out;
}
fs.writeFileSync(dir+'/tiles.json',JSON.stringify({day:index('day'),night:index('night')}));
