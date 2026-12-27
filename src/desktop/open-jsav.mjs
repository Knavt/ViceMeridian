// Plain JSAV v3 only. The file begins with a little-endian index over one
// UTF-8 document. No scan for embedded data, recovery or writes.
// https://github.com/Cappi1998/LONDBackup/blob/a2c2ba878853106d69ae023695d913cf7509d7cd/docs/saves.md#L22-L54
// https://github.com/ragetools/openrage/blob/5f5c0d5dd4e38c6938434a289377b9694ededafc/crates/io/or-io/src/gta6/save/tests.rs#L3-L33
export function readOpenJsav(input){
 const fail=(code='INVALID_JSAV')=>{throw Object.assign(new Error(code),{code})};
 const bytes=input instanceof ArrayBuffer?new Uint8Array(input):input;
 if(!(bytes instanceof Uint8Array))fail('UNSUPPORTED');
 const size=bytes.byteLength;
 if(size>64*1024*1024)fail('TOO_LARGE');
 if(size<4||bytes[0]!==74||bytes[1]!==83||bytes[2]!==65||bytes[3]!==86)fail('UNSUPPORTED');
 if(size<16)fail();
 const view=new DataView(bytes.buffer,bytes.byteOffset,size);
 const word=offset=>view.getUint32(offset,true);
 if(word(4)!==3)fail('UNSUPPORTED');
 const codeCount=word(8),count=codeCount+word(12);
 if(count>2000)fail('TOO_LARGE');
 const tableEnd=16+count*20;
 let cursor=Math.ceil(tableEnd/16)*16;
 if(!codeCount||size%16||cursor>=size)fail();
 for(let i=tableEnd;i<cursor;i++)if(bytes[i]!==0)fail();
 const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
 const text=(from,to)=>{
   try{return decoder.decode(bytes.subarray(from,to))}catch{fail()}
 };
 const token=(end,expected)=>{
   if(end<=cursor||end-cursor>256)fail();
   // Allow insignificant JSON whitespace but never extra values between
   // indexed blocks. In particular, offsets must refer to this document.
   const glue=text(cursor,end);
   const compact=glue.replace(/[ \t\r\n]/g,'');
   if(!expected.includes(compact)||!/^([ \t\r\n\[\]\{\},:]|"CodeSaveBlocks"|"ScriptSaveBlocks")+$/.test(glue))fail();
 };
 const oneField=value=>{
   if(!value||typeof value!=='object'||Array.isArray(value))fail();
   const names=Object.keys(value);
   if(names.length!==1||!/^\$0x[0-9a-f]{8}$/i.test(names[0]))fail();
   return names[0];
 };
 const allowed=new Set(['5399d3f4','e4fcc5fa','0635cbd9','dee848ca','8496351d','dbf71c51','d3f59a5e']);
 const CodeSaveBlocks=[],ScriptSaveBlocks=[],seen=new Set();
 for(let i=0;i<count;i++){
   const at=16+20*i;
   const id=word(at).toString(16).padStart(8,'0'),offset=word(at+12),length=word(at+16);
   if(word(at+4)!==1||word(at+8)!==0||length<2||offset+length>size)fail();
   token(offset,[i===0?'{"CodeSaveBlocks":[':i===codeCount?'],"ScriptSaveBlocks":[':',']);
   if(bytes[offset]!==123||bytes[offset+length-1]!==125)fail();
   cursor=offset+length;
   let block;
   try{block=JSON.parse(text(offset,cursor))}catch{fail()}
   const outer=oneField(block),inner=oneField(block[outer]);
   const isCode=i<codeCount;
   if(outer.toLowerCase()!==(isCode?'$0x7a47cb05':'$0x24d043f2')||inner.toLowerCase()!=='$0x'+id)fail();
   if(isCode?!allowed.has(id):id!=='5299e475')continue;
   const data=block[outer][inner];
   if(!data||typeof data!=='object'||Array.isArray(data)||seen.has(id))fail();
   seen.add(id);
   (isCode?CodeSaveBlocks:ScriptSaveBlocks).push({Name:id,Data:data});
 }
 let end=size;
 while(end>cursor&&bytes[end-1]===0)end--;
 if(size-end>15)fail();
 token(end,count>codeCount?[']}']: [']}','],"ScriptSaveBlocks":[]}']);
 if(!CodeSaveBlocks.length&&!ScriptSaveBlocks.length)fail('UNSUPPORTED');
 return ScriptSaveBlocks.length?{CodeSaveBlocks,ScriptSaveBlocks}:{CodeSaveBlocks};
}
