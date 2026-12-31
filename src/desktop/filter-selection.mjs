// A single choice keeps the original profile format. Multiple choices are
// immutable, sorted lists so previews, presets and route keys can share values.
export function hasChoice(value,id){
 return Array.isArray(value)?value.includes(id):(value||'all')===id;
}
// Keep saved filters flat. A branch is a shortcut to its existing leaf IDs.
export function branchState(category,branch,active){
 const rows=category.subfilters.filter(s=>s.branch===branch);
 const n=rows.filter(s=>hasChoice(active,s.id)).length;
 return !n?'false':n===rows.length?'true':'mixed';
}
export function toggleBranch(enabled,choices,category,branch){
 const active=enabled.has(category.id)&&choices.get(category.id);
 const remove=branchState(category,branch,active)==='true';
 const next=category.subfilters.filter(s=>s.branch===branch?!remove:hasChoice(active,s.id)).map(s=>s.id).sort();
 if(!next.length){enabled.delete(category.id);choices.delete(category.id);return}
 enabled.add(category.id);
 choices.set(category.id,next.length===1?next[0]:next);
}
export function normalChoice(category,raw){
 if(!category)return null;
 if(raw==='all'||category.id==='og6_card'&&raw==='allLocations')return raw;
 const ids=Array.isArray(raw)?raw:[raw],options=category.subfilters;
 if(!ids.length||!options||ids.length>options.length||new Set(ids).size!==ids.length)return null;
 if(!ids.every(id=>typeof id==='string'&&options.some(s=>s.id===id)))return null;
 return ids.length===1?ids[0]:ids.slice().sort();
}
export function toggleChoice(enabled,choices,cat,id){
 const prev=enabled.has(cat)?choices.get(cat):null;
 enabled.add(cat);
 if(id==='all'){choices.delete(cat);return}
 if(id==='allLocations'||!prev||prev==='allLocations'||prev==='all'){
   choices.set(cat,id);return;
 }
 const ids=Array.isArray(prev)?prev:[prev];
 const next=ids.includes(id)?ids.filter(k=>k!==id):[...ids,id].sort();
 if(next.length)choices.set(cat,next.length===1?next[0]:next);
 else{choices.delete(cat);enabled.delete(cat)}
}
// Old profiles may have enabled the robbery layer alone or alongside ATMs.
export function migrateAtms(view){
 if(!Array.isArray(view?.cats)||!view.cats.includes('og6_towatm'))return;
 const both=view.cats.includes('atms');
 view.cats=[...new Set(view.cats.map(c=>c==='og6_towatm'?'atms':c))];
 if(view.sub===undefined)view.sub=[];
 if(Array.isArray(view.sub)&&!both&&!view.sub.some(pair=>pair?.[0]==='atms')){
   view.sub.push(['atms','atm_towable']);
 }
}
export function restoreChoices(pairs,categories){
 const choices=new Map();
 if(Array.isArray(pairs))for(const pair of pairs){
   if(!Array.isArray(pair)||pair.length!==2)continue;
   const [cat,raw]=pair,choice=normalChoice(categories.get(cat),raw);
   if(choice&&choice!=='all')choices.set(cat,choice);
 }
 return choices;
}
