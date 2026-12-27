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
