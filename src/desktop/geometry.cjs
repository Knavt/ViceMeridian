// GM3D lossless storage v1. Preserve all IEEE-754 bits, vertex order, color
// channels and indices. The 16-byte header stays readable by offline tools.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const limit=32*1024*1024;
function layout(buf){
 const vertices=buf.readUInt32LE(4),indices=buf.readUInt32LE(8),size=16+24*vertices+4*indices;
 if(!vertices||indices%3||size>limit)throw Error('Invalid mesh lengths');
 return {vertices,indices,size};
}
// For positions and indices, difference successive words in each lane
// modulo 2^32. Transpose bytes to keep similar high bytes together.
function transform(src,dst,{vertices,indices},encode){
 let start=0;
 function section(count,width,delta){
   for(let lane=0;lane<width;lane++){
     let last=0;
     const base=start+lane*count*4;
     for(let i=0,offset=start+lane*4;i<count;i++,offset+=width*4){
       if(encode){
         const value=src.readUInt32LE(offset);
         const d=delta?(value-last)>>>0:value;last=value;
         for(let j=0;j<4;j++)dst[base+j*count+i]=d>>>(8*j);
       }else{
         let d=0;
         for(let j=0;j<4;j++)d|=src[base+j*count+i]<<(8*j);
         last=delta?(last+d)>>>0:d>>>0;
         dst.writeUInt32LE(last,offset);
       }
     }
   }
   start+=count*width*4;
 }
 section(vertices,3,true);section(vertices,1,false);section(vertices,1,false);
 section(vertices,1,false);section(indices,1,true);
}
function decode(buf){
 const info=layout(buf),magic=buf.toString('ascii',0,4);
 if(magic==='GM3D'&&buf.length===info.size)return buf;
 if(magic!=='VMG1')throw Error('Unknown geometry format');
 const bytes=zlib.brotliDecompressSync(buf.subarray(16),{maxOutputLength:info.size-16});
 if(bytes.length!==info.size-16)throw Error('Truncated geometry');
 const out=Buffer.alloc(info.size);
 buf.copy(out,0,0,16);out.write('GM3D');transform(bytes,out.subarray(16),info,false);
 return out;
}
function encode(buf){
 const raw=decode(buf);
 if(raw!==buf)return buf;
 const bytes=Buffer.alloc(buf.length-16);
 transform(buf.subarray(16),bytes,layout(buf),true);
 const head=Buffer.from(buf.subarray(0,16));head.write('VMG1');
 const body=zlib.brotliCompressSync(bytes,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:8}});
 const result=Buffer.concat([head,body]);
 if(!decode(result).equals(buf))throw Error('Mesh round trip failed');
 return result.length<buf.length?result:buf;
}
module.exports={encode,decode};
if(require.main===module){
 const [src,dest,mode]=process.argv.slice(2);
 if(!dest||fs.existsSync(dest))throw Error('Provide input data directory and a new output directory');
 const manifest=JSON.parse(fs.readFileSync(path.join(src,'manifest.json')));
 let original=0,packed=0,files=0;
 for(const t of [...manifest.base,...manifest.bld]){
   if(!/^(base|bld)\/c_-?\d+_-?\d+\.bin$/.test(t.file))throw Error(t.file);
   const p=path.join(dest,t.file),a=fs.readFileSync(path.join(src,t.file)),b=mode==='--decode'?decode(a):encode(a);
   if(decode(b).length!==t.bytes)throw Error('Manifest '+t.file);
   fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,b,{flag:'wx'});
   original+=a.length;packed+=b.length;files++;
 }
 fs.copyFileSync(path.join(src,'manifest.json'),path.join(dest,'manifest.json'));
 console.log({files,original,packed});
}
