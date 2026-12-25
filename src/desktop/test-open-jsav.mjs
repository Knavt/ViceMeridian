import assert from 'node:assert/strict';
import {readOpenJsav} from './open-jsav.mjs';
import {previewSaveImport} from './save-import.mjs';
import {makeActionIndex} from './sync.mjs';

// Synthetic fixture, no real player files. Addresses are UTF-8 byte offsets,
// not JS string lengths. Include non-ASCII text and an irrelevant script.
function fixture(code,script=[],emptyScriptList=false){
 const wrap=(key,list)=>list.map(([id,obj])=>({['$0x'+key]:{['$0x'+id]:obj}}));
 const codeRows=wrap('7a47cb05',code),scriptRows=wrap('24d043f2',script);
 const document={CodeSaveBlocks:codeRows};
 if(script.length||emptyScriptList)document.ScriptSaveBlocks=scriptRows;
 const text=Buffer.from(JSON.stringify(document).replaceAll('":[','":[\r\n  ').replaceAll('},{"$0x','},\r\n {"$0x'));
 const start=16*Math.ceil((16+20*(code.length+script.length))/16);
 const out=Buffer.alloc(16*Math.ceil((start+text.length)/16));
 out.write('JSAV');
 out.writeUInt32LE(3,4);
 out.writeUInt32LE(code.length,8);
 out.writeUInt32LE(script.length,12);
 text.copy(out,start);
 let cursor=start;
 for(const [i,row] of [...codeRows,...scriptRows].entries()){
   // Locate the complete block in the hand-made plain-text document.
   const fragment=Buffer.from(JSON.stringify(row).replaceAll('":[','":[\r\n  ').replaceAll('},{"$0x','},\r\n {"$0x'));
   const pos=out.indexOf(fragment,cursor);
   assert(pos>=cursor);
   const id=[...code,...script][i][0];
   for(const [j,value] of [parseInt(id,16),1,0,pos,fragment.length].entries())out.writeUInt32LE(value,16+20*i+4*j);
   cursor=pos+fragment.length;
 }
 return out;
}
const list=[
 ['00000001',{label:'Документ 🗺️'}],
 ['e4fcc5fa',{'$0xbc515b02':{'$0x2c99b768':{$data:[0x69818e68]},'$0xcab27d5f':{$data:[5]}}}],
 ['5399d3f4',{'$0x1abb83d2':[{'$0x00e97e62':{$data:'0x30c4edff75b22870'},'$0x0c928991':{$x:12,$y:34,$z:56}}]}],
 ['0635cbd9',{UniqueBaseIds:[],UniqueItemIds:[],UniqueScopes:[]}]
];
const bytes=fixture(list,[['5399d3f4',{ignored:true}]]);
const expected={CodeSaveBlocks:list.slice(1).map(([Name,Data])=>({Name,Data}))};
const pristine=Buffer.from(bytes);
assert.deepEqual(readOpenJsav(bytes),expected);
assert.deepEqual(readOpenJsav(bytes.buffer),expected);
const wrapped=Buffer.concat([Buffer.alloc(7),bytes,Buffer.alloc(5)]);
assert.deepEqual(readOpenJsav(wrapped.subarray(7,-5)),expected);
assert.deepEqual(readOpenJsav(fixture(list)),expected);
assert.deepEqual(readOpenJsav(fixture(list,[],true)),expected);
const items=[{id:'card'},{id:'scoop',c:'og6_scoop',x:12,y:34,z:56}];
const tables={actions:makeActionIndex(items),stat:{},lookup:{[0x69818e68]:'card'},weapons:{}};
const preview=previewSaveImport(readOpenJsav(bytes),{items,tables});
assert.deepEqual(new Set(preview.ids),new Set(['scoop','card']));
assert.deepEqual(pristine,bytes);
const reject=(input,code='INVALID_JSAV')=>assert.throws(()=>readOpenJsav(input),e=>e.code===code);
reject(Buffer.from('{}'),'UNSUPPORTED');
reject(wrapped,'UNSUPPORTED');
reject(bytes.subarray(0,11));
reject(bytes.subarray(0,-1));
reject(bytes.subarray(0,-16));
reject(Buffer.concat([bytes,Buffer.alloc(16)]));
reject(fixture([list[0]]),'UNSUPPORTED');
reject(fixture([list[1],list[1]]));
for(const [offset,n,code] of [[4,7,'UNSUPPORTED'],[8,0xffffffff,'TOO_LARGE'],[12,0xffffffff,'TOO_LARGE'],
 [8,0],[16,0],[20,2],[24,1],[28,0],[32,0xffffffff],[48,bytes.readUInt32LE(28)],[52,1]]){
 const copy=Buffer.from(bytes);copy.writeUInt32LE(n,offset);reject(copy,code);
}
for(const at of [16+5*20,bytes.indexOf('Документ'),bytes.indexOf('CodeSaveBlocks'),
 bytes.indexOf('ScriptSaveBlocks'),bytes.indexOf('5399d3f4'),bytes.indexOf('24d043f2'),bytes.length-1]){
 assert(at>=0);
 const copy=Buffer.from(bytes);copy[at]=255;reject(copy);
}
console.log('PASS open JSAV v3, indexed UTF-8 blocks, bounds, malformed documents and import preview');
