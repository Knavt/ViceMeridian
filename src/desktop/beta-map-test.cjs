const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'beta-map.js'),'utf8');
const {sort,groups}=new Function(source.slice(0,source.indexOf('const vmPauseMap='))+
 ';return {sort:vmPauseSort,groups:vmPauseGroups}')();
const rows=Array.from({length:600},(_,id)=>({
 p:{id,x:id%30*30-400,y:Math.floor(id/30)*40-400},
 names:[id===104?'метеорит':'карточка'+id],extra:['scoop','район']
}));
const opts=[{gps:true,x:0,y:0},true,new Set([2,4,267])];
assert.equal(sort(rows,'',...opts,p=>p.id<5).length,3);
assert.equal(sort(rows,'scoop',...opts,()=>false).length,597);
assert.equal(sort(rows,'метеорит',...opts,()=>false)[0].p.id,104);
assert.equal(sort(rows,'карточка1',...opts,()=>false)[0].p.id,1);
// Test the panel handlers before and after the debounce timer. Only rendering and GPS are stubbed.
const vm=require('node:vm');
function pick(a,b){const i=source.indexOf(a),j=source.indexOf(b,i);assert(i>=0&&j>i,a);return source.slice(i,j)}
const handlers=[
 pick('function vmPauseSort(','function vmPauseGroups('),
 pick('field.oninput=','const tabs='),
 pick('function clearSelection','function clearSearch'),
 pick('function refresh(keep=false)','function categories('),
 pick('function pageItems()','function points()'),
 pick('function choose(p,','function showDetails()'),
 pick('function navigate()','function click(hit)'),
 pick('function move(step)','function controller()')].join('\n')
function test(delay,allowed){
 const a={id:'a',x:10,y:0},b={id:'b',x:20,y:0},rows=[{p:a,names:['a'],extra:[]},{p:b,names:['b'],extra:[]}],sends=[],found=[]
 const node={replaceChildren(){},setAttribute(){},querySelector(){},querySelectorAll(){return []},style:{}}
 const c=vm.createContext({console,shown:true,panel:true,preview:false,hideFound:false,group:null,filters:false,timer:null,
 field:{value:'b'},items:rows,pageSize:30,page:0,selection:null,pinVersion:0,query:'',modeBtn:{},lastVersion:0,paintKey:'',
 vmAllows:()=>allowed,data:()=>rows,catalogKey:s=>s,near:{gps:true,x:0,y:0},hide:{},foundSet:new Set(),vmCardDone:()=>false,filterAllows:()=>false,
 list:node,footer:node,tabFilters:node,tabPoints:node,groupLabel:{},meta:{},details:node,actions:node,poiTooltip:node,
 vt:s=>s,markRenderDirty(){},points(){},showDetails(){},clearTimeout(){},setTimeout:fn=>fn,
 vmBulkDialog:null,vmDlg:{},gpsKey:()=> 'F7',foundKey:()=> 'F8',setGameWaypoint:x=>sends.push(x),placeTitle:p=>p.id,vmToggleFound:p=>found.push(p.id)})
 vm.runInContext(handlers,c)
 const press=key=>c.key({key,target:c.field,preventDefault(){},stopImmediatePropagation(){}})
 c.field.oninput()
 if(delay)c.timer()
 press('ArrowDown')
 assert.equal(c.timer,null)
 press('F7')
 press('F8')
 assert.deepEqual(sends,allowed?[20]:[]);assert.deepEqual(found,allowed?['b']:[])
}
for(const allowed of [false,true])for(const delay of [false,true])test(delay,allowed)

const m=[.0015,0,0,0,0,0,0,0,0,-.002,0,0,0,0,0,1];
for(const dist of [400,920,5200,10900]){
 const picked=rows[7].p,hits=groups(rows,m,1024,768,dist,picked);
 const all=hits.flatMap(h=>h.group||[h.poi]);
 assert.deepEqual(all.map(p=>p.id).sort((a,b)=>a-b),rows.map(r=>r.p.id));
 assert.equal(hits.at(-1).poi,picked);
 if(dist<900){assert.equal(hits.length,rows.length);continue}
 for(const [i,a] of hits.slice(0,-1).entries())for(const b of hits.slice(i+1,-1)){
   assert(Math.hypot(a.sx-b.sx,a.sy-b.sy)>=39);
 }
}
console.log('PASS pause map, global lookup, hidden finds, groups, selection and zoom.');
