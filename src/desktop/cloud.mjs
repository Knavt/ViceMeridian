// Only the portable part of a playthrough crosses the device boundary.
// A stable ID, never an array index, identifies a linked web profile.
export const pinId=id=>typeof id==='string'&&/^pin-[a-f0-9-]{36}$/.test(id);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const unique=a=>[...new Set(a)];
const validKeys=(o,allowed)=>Object.entries(o||{}).filter(([k])=>allowed(k));
function pick(base,local,remote,choice){
 if(same(local,remote)||same(remote,base))return local;
 if(same(local,base))return remote;
 if(choice==='local')return local;
 if(choice==='remote')return remote;
 throw Error('collision');
}
function combine(base,local,remote,choice){
 const rows=[];
 for(const k of new Set([...Object.keys(remote),...Object.keys(local)])){
   const get=o=>Object.hasOwn(o,k)?o[k]:undefined;
   const v=pick(get(base),get(local),get(remote),choice);
   if(v!==undefined)rows.push([k,v]);
 }
 return Object.fromEntries(rows);
}
function mergeSet(base,local,remote){
 const was=new Set(base),a=new Set(local),b=new Set(remote);
 return unique([...remote,...local]).filter(id=>!was.has(id)||(a.has(id)&&b.has(id)));
}
function pinMap(pins){
 const map=Object.create(null);
 for(const {id,x,y,name} of pins){
   if(!pinId(id)||map[id]||typeof name!=='string'||![x,y].every(v=>Number.isFinite(v)&&Math.abs(v)<=32768))throw Error('invalid');
   map[id]={id,x,y,name,c:'pin'};
 }
 return map;
}
// Match ViceNav's migrateMarkers. MySQL may return keys in a different
// order, so collect primary notes before processing retired marker IDs.
export function markerNotes(notes,known,canonical){
 const result=new Map(),aliases=[];
 for(const [id,text] of Object.entries(notes||{})){
   const target=canonical(id);
   if((known&&!known.has(target))||typeof text!=='string')continue;
   if(target===id)result.set(id,text);
   else if(text)aliases.push([id,target,text]);
 }
 for(const [id,target,text] of aliases){
   const current=result.get(target);
   if(current===text)continue;
   if(!current)result.set(target,text);
   else if(current.length+text.length+2<=1800)result.set(target,current+'\n\n'+text);
   else result.set(id,text); // ViceNav shows a second editor for the overflow.
 }
 return Object.fromEntries(result);
}
export function projection(profile,known,canonical){
 const keep=id=>typeof id==='string'&&known.has(id);
 const list=key=>unique(profile[key].map(canonical).filter(keep));
 const notes=markerNotes(profile.notes,known,canonical);
 const goals=Object.fromEntries(validKeys(profile.goals,k=>/^([0-9]|[12][0-9]|3[0-4])$/.test(k))
    .filter(([,v])=>Number.isSafeInteger(v)&&v>=0));
 return {found:list('found'),favorites:list('favorites'),route:list('route'),pins:Object.values(pinMap(profile.pins)),notes,goals};
}
export function mergeProfile(base,local,remote,choice){
 const found=mergeSet(base?.found||[],local.found,remote.found);
 const favorites=mergeSet(base?.favorites||[],local.favorites,remote.favorites);
 const pins=Object.values(combine(pinMap(base?.pins||[]),pinMap(local.pins),pinMap(remote.pins),choice));
 const route=base?pick(base.route,local.route,remote.route,choice):unique([...remote.route,...local.route]);
 const goals=base?combine(base.goals,local.goals,remote.goals,choice):{...remote.goals};
 if(!base)for(const [k,v] of Object.entries(local.goals))goals[k]=Math.max(v,goals[k]||0);
 const notes=combine(base?.notes||{},local.notes,remote.notes,choice);
 if(route.length>120||pins.length>500||found.length>16000||favorites.length>16000)throw Error('size');
 return {found,favorites,route,pins,notes,goals};
}
export function updateWeb(profile,next,known,canonical){
 // Web supports visits and notes on personal pins, and may have a newer map.
 const includes=id=>known.has(canonical(id));
 const pins=new Set(next.pins.map(p=>p.id));
 const keep=id=>!includes(id)&&(!pinId(id)||pins.has(id));
 const result={...profile,...next};
 for(const key of ['found','favorites','route']){
   const previous=profile[key];
   const ids=previous.filter(includes).map(canonical);
   if(same(ids,next[key]))result[key]=previous.filter(id=>includes(id)||keep(id)).map(canonical);
   else result[key]=unique([...next[key],...previous.filter(keep)]);
 }
 if(result.route.length>120||result.found.length>16000||result.favorites.length>16000)throw Error('size');
 result.notes={...Object.fromEntries(validKeys(profile.notes,keep)),...next.notes};
 result.goals={...profile.goals,...next.goals};
 for(const key of Object.keys(result.goals))if(Number(key)<35&&!Object.hasOwn(next.goals,key))delete result.goals[key];
 return result;
}
export function linkedIndex(state,link,user){
 if(!user||user.id!==link?.owner||!link.syncId)throw Error('account');
 const matches=state?.profiles?.map((p,i)=>p.syncId===link.syncId?i:-1).filter(i=>i>=0)||[];
 if(matches.length!==1)throw Error('unlinked');
 return matches[0];
}
