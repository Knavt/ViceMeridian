// Public data only. Coordinates are map positions, never measured game heights.
export const base='vm-2.0.0-1',limit=524288;
export const empty={base,version:0,moves:[],add:[]};
function requireOk(ok){if(!ok)throw Error('Invalid marker pack')}
function shape(row,fields){
 requireOk(row&&Object.getPrototypeOf(row)===Object.prototype&&Object.keys(row).sort().join(',')===fields);
}
export function validatePack(pack,index){
 shape(pack,'add,base,moves,version');
 requireOk(pack.base===base&&Number.isSafeInteger(pack.version)&&pack.version>=0);
 requireOk(Array.isArray(pack.moves)&&Array.isArray(pack.add)&&pack.moves.length<=2500&&pack.add.length<=500);
 requireOk(Boolean(pack.version)===Boolean(pack.moves.length+pack.add.length));
 const seen=new Set();
 function point(p){
   requireOk(typeof p.id==='string'&&/^[a-zA-Z0-9_-]{1,105}$/.test(p.id)&&!seen.has(p.id));
   requireOk([p.x,p.y,p.z].every(Number.isFinite)&&p.x>=-11000&&p.x<=4900&&p.y>=-8500&&p.y<=9600&&p.z>=-60&&p.z<=450);
   seen.add(p.id);
 }
 for(const p of pack.moves){
   shape(p,'id,x,y,z');point(p);
   const prev=index.get(p.id);
   requireOk(prev&&Math.hypot(p.x-prev.x,p.y-prev.y)<=100);
 }
 for(const p of pack.add){
   shape(p,'c,id,n,x,y,z');point(p);
   requireOk(!index.has(p.id)&&/^og6_[a-z0-9-]+-\d+$/.test(p.id));
   requireOk(['og6_special','og6_easteregg','og6_event','og6_building','og6_scoop','og6_card','og6_pickup','og6_safe'].includes(p.c));
   requireOk(typeof p.n==='string'&&p.n.trim()&&p.n.length<=120&&/^[\p{L}\p{M}\p{N} ()'’.,:!+_#\/-]+$/u.test(p.n));
 }
 requireOk(new TextEncoder().encode(JSON.stringify(pack)).length<=limit);
 return pack;
}
export function loadPacks(text,embedded,index){
 let fallback;
 try{fallback={active:validatePack(embedded,index),previous:empty}}
 catch{return {active:empty,previous:empty,recovered:true}}
 if(!text)return fallback;
 try{
   const {active,previous}=JSON.parse(text);
   validatePack(active,index);validatePack(previous,index);
   if(active.version>previous.version)previewPack(active,previous,index);
   else previewPack(previous,active,index);
   return {active,previous};
 }catch{return {...fallback,recovered:true}}
}
export function previewPack(pack,active,index){
 validatePack(pack,index);
 requireOk(pack.version>active.version);
 const incoming=new Map(pack.add.map(p=>[p.id,p]));
 // Existing added rows keep their IDs and meaning across releases.
 for(const p of active.add){
   const q=incoming.get(p.id);
   requireOk(q&&q.c===p.c&&q.n===p.n&&Math.hypot(q.x-p.x,q.y-p.y)<=100);
 }
 const before=new Map([...active.moves,...active.add].map(p=>[p.id,p]));
 const current=new Set(pack.moves.map(p=>p.id));
 const changes=[];
 for(const p of [...pack.moves,...pack.add]){
   const old=before.get(p.id)||index.get(p.id);
   if(!old||p.x!==old.x||p.y!==old.y||p.z!==old.z)changes.push({p,old});
 }
 for(const p of active.moves)if(!current.has(p.id))changes.push({p:index.get(p.id),old:p});
 return changes;
}
export function installPack(db,pack,personal){
 const items=new Map(db.items.map(p=>[p.id,p])),cats=new Map(db.categories.map(c=>[c.id,c]));
 let skipped=0;
 for(const p of pack.moves){
   const target=items.get(p.id);
   if(!target||personal.has(p.id)){skipped++;continue}
   Object.assign(target,{x:p.x,y:p.y,z:p.z,mapZ:p.z});
 }
 for(const p of pack.add){
   db.items.push({...p,r:''});
   cats.get(p.c).count++;
 }
 db.total=db.items.length;
 return skipped;
}
