// Run from src/desktop with @resvg/resvg-js available on NODE_PATH.
const fs=require('node:fs'),{Resvg}=require('@resvg/resvg-js');
const svg=fs.readFileSync('icons/meridian.svg','utf8');
const sizes=[16,24,32,48,64,128,256],header=Buffer.alloc(6+sizes.length*16),chunks=[header];
header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4);
let offset=header.length;
for(const [i,n] of sizes.entries()){
 const png=new Resvg(svg,{fitTo:{mode:'width',value:n}}).render().asPng();
 const k=6+i*16;header[k]=header[k+1]=n%256;
 header.writeUInt16LE(1,k+4);header.writeUInt16LE(32,k+6);header.writeUInt32LE(png.length,k+8);header.writeUInt32LE(offset,k+12);
 chunks.push(png);offset+=png.length;
 if([32,128,256].includes(n))fs.writeFileSync('icons/'+(n===256?'icon':n+'x'+n)+'.png',png);
}
fs.writeFileSync('icons/icon.ico',Buffer.concat(chunks));
