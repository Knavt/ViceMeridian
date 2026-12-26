// Local preview only. Never open save files, execute input or mutate the profile.
// The caller supplies the active catalog (including aliases and personal edits).
export function previewSaveImport(input,{items,tables,canonical=id=>id,collect,slotId,found=[],excluded=[],places,goals={}}={}){
 const fail=code=>{throw Object.assign(new Error(code),{code})};
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const read=v=>{
   if(typeof v!=='string')return v;
   if(v.length>64*1024*1024)fail('TOO_LARGE');
   try{return JSON.parse(v.replace(/^\uFEFF/,''))}catch{fail('INVALID_JSON')}
 };
 const limit=(a,max=100000)=>{
   if(!Array.isArray(a))fail('UNSUPPORTED');
   if(a.length>max)fail('TOO_LARGE');
   return a;
 };
 const parsed=Array.isArray(input)?input:[input];
 if(!parsed.length||parsed.length>2)fail('UNSUPPORTED');
 const files=parsed.map(read);
 const isPlaces=p=>object(p)&&(object(p.pts)||object(p.scoops)||object(p.boxes)||
   object(p.observedScoops)||object(p.additional)||(p.ok===true&&Array.isArray(p.pins)));
 if(places!=null)files.push(read(places));
 if(files.length>2||files.some(p=>!object(p)))fail('UNSUPPORTED');
 const data=files.find(p=>!isPlaces(p)),ref=files.find(isPlaces);
 if(!data||files.length===2&&!ref)fail('UNSUPPORTED');
 const cleanSlot=v=>{
   if(v==null||v==='')return null;
   if(typeof v!=='string'&&!Number.isSafeInteger(v))fail('INVALID_SLOT');
   const s=String(v);
   if(!s.trim()||s.length>256||/[\u0000-\u001f\u007f]/.test(s))fail('INVALID_SLOT');
   return s;
 };
 const pick=(v,key,name)=>{
   if(!object(v))return;
   for(const k of ['$0x'+key,'0x'+key,key,name])if(k&&Object.hasOwn(v,k))return v[k];
 };
 const column=(v,key,name)=>{
   let col=pick(v,key,name);
   if(object(col))col=col.$data;
   return col===undefined?null:limit(col);
 };
 let code=pick(data,'7a47cb05','CodeSaveBlock')??data;
 if(data.CodeSaveBlocks!==undefined){
   code=Object.create(null);
   for(const block of limit(data.CodeSaveBlocks,2000)){
     const value=block?.Data??block?.data;
     const rawName=block?.Name??block?.name;
     const name=Number.isInteger(rawName)?(rawName>>>0).toString(16).padStart(8,'0'):
       String(rawName).replace(/^\$?0x/i,'').toLowerCase();
     const id=({persistence:'5399d3f4',collectibles_2:'e4fcc5fa',stats:'0635cbd9'})[name]??name;
     if(!['5399d3f4','e4fcc5fa','0635cbd9'].includes(id))continue;
     if(!object(value)||Object.hasOwn(code,id))fail('UNSUPPORTED');
     code[id]=value;
   }
 }
 const persistence=pick(code,'5399d3f4','Persistence');
 const collections=pick(code,'e4fcc5fa','Collectibles_2');
 const statistics=pick(code,'0635cbd9','Stats');
 const records=data.savedContainers??data.extendedProgress?.savedContainers;
 let format,rows=[];
 if(data.schema==='vodka-gta6-tracker-v1'){
   format='tracker';rows=limit(data.progress);
 }else if(Object.hasOwn(data,'schema'))fail('UNSUPPORTED');
 else if(object(persistence)||object(collections)||object(statistics))format='open-save';
 else if(typeof data.done_json==='string')format='vise';
 else if(data.playing===true&&object(data.found)&&Array.isArray(data.events))format='live';
 else if(Array.isArray(records))format='containers';
 else if(data.feature==='checklist'&&Array.isArray(data.lines))format='checklist';
 else if(Array.isArray(data.items)&&(data.appVersion||data.totalTracked!=null||
   data.items.some(p=>p?.source==='save_parser'||p?.source==='collectible_pickup'))){
   format='progress';rows=limit(data.items);
 }else fail('UNSUPPORTED');
 if(ref&&format!=='progress'&&format!=='tracker')fail('UNSUPPORTED');
 const rootSlot=cleanSlot(data.slotId);
 const slots=new Set(rootSlot==null?[]:[rootSlot]);
 const sources=new Set(['save_parser','collectible_pickup','weapon_owned']);
 if(format!=='progress'||rootSlot===null)for(const row of rows){
   if(row?.collected!==true||!sources.has(row.source))continue;
   const key=cleanSlot(row?.slotId);
   if(key!==null)slots.add(key);
 }
 if(slots.size>256)fail('TOO_LARGE');
 slotId=cleanSlot(slotId);
 if(slotId!==null&&!slots.has(slotId))fail('INVALID_SLOT');
 if(slots.size===1)slotId=[...slots][0];
 const counts={scoop:0,loot:0,collectibles:0,stats:0,weapons:0};
 const result={format,slots:[...slots],slotId,ids:[],counts,goals:{},skipped:0,existing:0,excluded:0,needsPlaces:false};
 if(slots.size>1&&!slotId)return result;

 const index=new Map(items.map(p=>[p.id,p]));
 const marked=new Set([...found].map(canonical)),blocked=new Set([...excluded].map(canonical)),seen=new Set();
 function add(raw,kind){
   const id=raw&&canonical(raw);
   if(!id||!index.has(id)){result.skipped++;return}
   if(seen.has(id))return;
   seen.add(id);
   if(blocked.has(id))result.excluded++;
   else if(marked.has(id))result.existing++;
   else {result.ids.push(id);counts[kind]=(counts[kind]||0)+1}
 }
 // Order and caps are shared with vmTargets in journal.js. Absolute counts
 // remain separate from pins. Never turn a global count into a local find.
 const targets=[
   ['story',1],['optionaltasks',100],['gangs',39],['bankjobs',22],['paydayloans',7],
   ['smashngrabs',34],['stickups',50],['narcotics',100000],['jewelry',100000],
   ['markedbills',250000],['vaults',8],['vehiclesfenced',200000],['kenton',5],
   ['cardsets',15],['waink',100],['underwater',33],['magazines',30],['meditation',15],
   ['flamingos',100],['playlists',2],['styles',70],['races',30],['racechallenges',10],
   ['shootingranges',42],['videogames',4],['pool',5],['minigolf',2],['hoops',90],
   ['drones',42],['stunts',300],['challenges',70],['bret',15],['vehicles',200],
   ['weapons',50],['animals',100]
 ];
 function goal(index,value){
   if(!targets[index]||!Number.isSafeInteger(value)||value<=0)return;
   const n=Math.min(targets[index][1],value);
   if(n>Math.max(goals?.[index]??0,result.goals[index]??0))result.goals[index]=n;
 }
 function checklist(lines,values){
   if(object(values)){
     targets.forEach(([name],i)=>{
       if(i!==0&&name!=='hoops')goal(i,values[name]);
     });
     goal(18,values.cat_flamingos);
     goal(15,values.cat_underwater);
   }
   if(!Array.isArray(lines))return;
   for(const row of limit(lines,1000)){
     const i=targets.findIndex(([name])=>name===row?.key);
     if(i<0||row.counterMatchesPercent===false)continue;
     if(i===0){
       if((format==='checklist'?row.percent:row.pct)===100)goal(0,1);
     }else if(format==='checklist'){
       if(row.of===targets[i][1]&&row.source==='counter')goal(i,row.value);
     }else if(row.key!=='hoops')goal(i,row.count);
   }
 }
 // Save arrays use signed or unsigned 32-bit numbers. Tracker exports and
 // VISE use eight hexadecimal digits, including purely numeric strings.
 function key(v){
   if(typeof v==='string'&&/^(?:0x)?[a-f\d]{8}$/i.test(v))return parseInt(v,16);
   if(Number.isInteger(v)&&v>=-2147483648&&v<=4294967295)return v>>>0;
 }
 const hex=n=>n.toString(16).padStart(8,'0');
 const isWeapon=id=>/^og6_(unique-weapon|weapon-spawn)-/.test(id);
 const flags={},done=new Set();
 function flag(k){
   if(k!==undefined&&tables.lookup[k])flags[k]=1;
   else result.skipped++;
 }
 const scoop='30c4edff75b22870',loot='1beed6bac0323ac3';
 const models=new Map([['scoops',scoop],['yellow-loot-boxes',loot]]);
 const modelKey=v=>typeof v==='string'?v.toLowerCase().replace(/^0x/,''):'';
 function container(model,x,y,z){
   if((model!==scoop&&model!==loot)||![x,y,z].every(Number.isFinite)||(!x&&!y)){
     result.skipped++;return;
   }
   // Reuse the same blocked groups, floors and alias rules as observations
   // of previously looted objects. Never use the looser "fresh" radius.
   const id=tables.actions?.match({kind:'loot',model,x,y,z,fresh:false});
   add(id,model===scoop?'scoop':'loot');
 }
 function readPersistence(){
   const cleared=column(persistence,'1abb83d2','ClearData');
   if(!cleared)fail('UNSUPPORTED');
   for(const row of cleared){
     const type=pick(row,'00e97e62','Archetype'),model=modelKey(type?.$data??type);
     if(model!==scoop&&model!==loot)continue;
     const p=pick(row,'0c928991','Position');
     container(model,p?.$x??p?.x,p?.$y??p?.y,p?.$z??p?.z);
   }
 }
 function readCollections(){
   let recognized=false;
   for(const [id,label] of [['bc515b02','UniqueCollectibles'],['a474d047','InfiniteCollectibles']]){
     const table=pick(collections,id,label);
     if(!table)continue;
     const ids=column(table,'2c99b768','keys'),states=column(table,'cab27d5f','stateFlags');
     const amounts=column(table,'69e24cfe','foundCounts');
     if(!ids||(!states&&!amounts)||
        [states,amounts].some(a=>a&&a.length!==ids.length))fail('UNSUPPORTED');
     recognized=true;
     for(let i=0;i<ids.length;i++){
       if(states?.[i]===5||states?.[i]===7||Number.isSafeInteger(amounts?.[i])&&amounts[i]>0)flag(key(ids[i]));
     }
   }
   if(!recognized)fail('UNSUPPORTED');
 }
 function readStats(){
   const bases=column(statistics,'50983a95','UniqueBaseIds');
   const qualifiers=column(statistics,'592f1d24','UniqueItemIds');
   const scopes=column(statistics,'e93457ea','UniqueScopes');
   if(!bases||!qualifiers||!scopes)fail('UNSUPPORTED');
   const at=(a,i)=>Number.isInteger(i)&&i>=0?key(a[i]):undefined;
   // Game stat IDs: (base, qualifier, owner). A different owner, a total
   // earned without the sold-item qualifier or a percentage is not a count.
   const counters=new Map();
   function counter(i,base,q=0,scope=0x5b5eeffe){counters.set([base,q,scope].join('/'),i)}
   counter(1,0x2494118a);
   counter(2,0x66c83505,0x336165a1);
   for(const [i,q] of [[3,0xff8e60ab],[4,0x394a10cc],[5,0x03db1ca3],[6,0x9fd5c77f]])counter(i,0x85209c63,q);
   for(const [i,q] of [[7,0x986f9d9b],[8,0x830d57d1],[9,0xf2100f6e],[11,0x45d2d4c4]])counter(i,0xd5188146,q);
   counter(10,0x06907d0c);
   counter(17,0xe07dddc2);
   counter(21,0xd70bb3fc);
   counter(22,0x523f038c,0x785b43aa);
   counter(23,0x3568f5fe);
   counter(24,0x40af8eca,0,0xe92206e3);
   counter(25,0xe63546fd,0xda956bab);
   counter(26,0xef2d00a2);
   counter(28,0xed95c41d);
   counter(29,0x44c9b543,0x0a1a8fe7);
   counter(30,0xa1a4b648);
   counter(31,0xa49f352b);
   for(const [i,q] of [[32,0x2b12592f],[33,0x8dc8c123],[34,0x75fa4d0c]])counter(i,0x7afe7032,q);
   for(const [hash,name] of [['085ee24c','IntData'],['0d49085d','FloatData'],['77096582','BoolData'],['456ae73c','UInt8Data'],
     ['a17a2c2b','UInt16Data'],['40ee3695','UInt32Data'],['97232209','UInt64Data'],['35e4daa8','Int64Data']]){
     const group=pick(statistics,hash,name);
     if(!group)continue;
     const b=column(group,'92f37a48','baseIds'),q=column(group,'4d20ff5b','itemIds');
     const o=column(group,'46be9d78','scopes'),v=column(group,'450ce2f0','DataValues');
     if(!b&&!q&&!o&&!v)continue;
     if(!b||[q,o,v].some(a=>!a||a.length!==b.length))fail('UNSUPPORTED');
     for(let i=0;i<b.length;i++){
       if(v[i]!==true&&!(Number.isSafeInteger(v[i])&&v[i]>0))continue;
       const base=at(bases,b[i]),item=at(qualifiers,q[i]),scope=at(scopes,o[i]);
       if(base===0xd3526971&&scope===0x5b5eeffe&&item===0xae6e9c22&&v[i]===100)goal(0,1);
       if(name==='FloatData')continue;
       goal(counters.get([base,item,scope].join('/')),v[i]);
       // Same stat, qualifier and story scope as mod/leonida_stats.luau.
       const id=tables.stat[item];
       if(scope===0x5b5eeffe&&(
         base===0x9164bfef&&/^og6_(stunt-jump|knife-flight|under-the-bridge)-/.test(id)||
         base===0x3cc7fbb1&&/^og6_(convenience-store|liquor-store|smash-n-grab|bank|payday-loan)-/.test(id)
       ))done.add(hex(item));
       if(base===0x7b9f9321&&item===0&&/^og6_gang-operation-/.test(tables.stat[scope]))done.add(hex(scope));
     }
   }
 }
 function readDone(values){
   for(const v of limit(values)){
     if(typeof v!=='string'||key(v)===undefined)fail('UNSUPPORTED');
     done.add(hex(key(v)));
   }
 }
 function readLive(){
   if(data.done!=null)readDone(data.done);
   if(data.ramValid===true){
     for(const [hash,count] of limit(Object.entries(data.found))){
       if(!/^\d{1,10}$/.test(hash)||key(+hash)===undefined||!Number.isSafeInteger(count)||count<=0)continue;
       if(tables.lookup[hash])flag(+hash);
     }
     if(collect){
       const events=limit(data.events,2000).filter(e=>Array.isArray(e)&&e.length===4&&
         key(e[0])!==undefined&&Number.isFinite(e[1])&&Number.isFinite(e[2])&&
         Array.isArray(e[3])&&e[3].length<=20&&Number.isSafeInteger(data.found[e[0]])&&data.found[e[0]]>0);
       const available=new Set(index.keys());
       for(const id of Object.keys(tables.known||{}))if(index.has(canonical(id)))available.add(id);
       const eventFlags=Object.fromEntries(events.map(e=>[e[0],data.found[e[0]]]));
       for(const id of collect({playing:true,found:eventFlags,events,done:[]},tables,available))add(id,'collectibles');
     }
   }
   if(!data.baseline)for(const action of limit(data.actions??[],4096)){
     const id=tables.actions?.match(action);
     add(id,action?.kind==='randy'?'stats':action?.model===scoop?'scoop':'loot');
   }
 }
 function readTracker(){
   const coords=new Map(),identities=new Map(),standouts=new Map(),vehicleIds=new Map();
   const normalized=id=>/^[0-9a-f]{1,8}$/.test(id)?id.padStart(8,'0'):id;
   function register(id,cat,x,y,z){
     if(typeof id!=='string'||!models.has(cat)||id.startsWith('yellow_phone_')||id.startsWith('card-'))return;
     id=normalized(id);
     const value={model:models.get(cat),x,y,z};
     coords.set(id,coords.has(id)?null:value);
   }
   if(ref){
     if(ref.pins){
       for(const p of limit(ref.pins)){
         if(typeof p?.id!=='string')continue;
         register(p.id,p.c,p.wx,p.wy,p.wz);
         const k=key(p.gameHash),id=normalized(p.id);
         if(p.c==='standouts'&&k){
           const point=index.get(canonical('og6_'+p.id));
           const raw=point?.id==='og6_'+p.id?point:point?.alt;
           const match=(raw?.c==='og6_special'||raw?.c==='veh_raros')&&raw.id==='og6_'+p.id&&
             /^standout-vehicle-\d+$/.test(p.id)&&Number.isFinite(p.wx)&&Number.isFinite(p.wy)&&
             Math.hypot(raw.x-p.wx,raw.y-p.wy)<=4;
           // Multiple spawn points do not tell us which one was visited.
           standouts.set(k,standouts.has(k)||!match?null:point.id);
           if(vehicleIds.has(p.id)){
             standouts.set(vehicleIds.get(p.id),null);standouts.set(k,null);
           }
           vehicleIds.set(p.id,k);
         }else if(tables.lookup[k]&&!models.has(p.c))identities.set(id,identities.has(id)?null:k);
       }
     }else if(ref.pts){
       for(const cat of models.keys()){
         const bucket=ref.pts[cat];
         if(!bucket)continue;
         const ids=limit(bucket.id),pos=limit(bucket.p);
         if(ids.length*3!==pos.length)fail('UNSUPPORTED');
         ids.forEach((k,i)=>register(k,cat,pos[i*3],pos[i*3+1],pos[i*3+2]));
       }
     }else{
       for(const [type,cat] of [['scoops','scoops'],['observedScoops','scoops'],['boxes','yellow-loot-boxes'],['additional','yellow-loot-boxes']]){
         for(const [k,v] of limit(Object.entries(ref[type]||{}))){
           if(!Array.isArray(v)||v.length<3||v.length>4)continue;
           if(type==='boxes'&&(typeof v[0]!=='string'||!/^yellow_box_[a-f\d]{8}$/.test(v[0])))continue;
           if(type==='additional'&&!/^yellow_box_[a-f\d]{8}$/.test(k))continue;
           if(type==='scoops'&&(typeof v[0]!=='string'||!/^scoop_[a-f\d]{8}$/.test(v[0])))continue;
           register(k,cat,...v.slice(-3));
         }
       }
     }
   }
   const weaponIds=new Set(Object.values(tables.weapons).flat());
   const weapon=v=>{
     const id=key(v);
     if(id!==undefined&&weaponIds.has(hex(id)))done.add(hex(id));
     else result.skipped++;
   };
   const extended=data.extendedProgress;
   const vehicle=v=>{
     const id=standouts.get(key(v));
     if(id)add(id,'vehicles');
     else result.skipped++;
   };
   if(format==='progress'&&slotId===rootSlot){
     if(!extended?.inventoryUnavailable&&Array.isArray(extended?.weapons)){
       for(const v of limit(extended.weapons))weapon(v);
     }
     if(Array.isArray(extended?.standouts))for(const v of limit(extended.standouts))vehicle(v);
     checklist(data.checklist?.checklist?.lines,data.checklist?.counts);
   }
   for(const row of rows){
     if(!object(row)||row.collected!==true||!sources.has(row.source))continue;
     if((cleanSlot(row.slotId)??rootSlot)!==slotId){result.skipped++;continue}
     const id=row.pinId??row.item_hash??row.hash;
     if(typeof id!=='string'||!id||id.length>128){result.skipped++;continue}
     if(row.category==='weapons'&&(row.source==='weapon_owned'||row.source==='save_parser'&&!extended?.inventoryUnavailable)){
       weapon(id);continue;
     }
     if(row.source==='weapon_owned'){result.skipped++;continue}
     if(row.category==='vehicles'&&row.source==='save_parser'){vehicle(id);continue}
     if(row.category!=='collectibles'){
       const h=key(id),stat=tables.stat[h];
       if(row.source==='save_parser'&&(
         row.category==='gang_operations'&&/^og6_gang-operation-/.test(stat)||
         row.category==='robberies'&&/^og6_(convenience-store|liquor-store|smash-n-grab|bank|payday-loan)-/.test(stat)
       ))done.add(hex(h));
       else result.skipped++;
       continue;
     }
     const place=normalized(id),entry=coords.get(place);
     if(coords.has(place)){
       if(!entry||row.subcat&&models.get(row.subcat)!==entry.model||
          row.itemType&&row.source==='save_parser'&&row.itemType!=='saved_container'){
         result.skipped++;continue;
       }
       container(entry.model,entry.x,entry.y,entry.z);
     }else if(identities.has(place)&&row.itemType!=='saved_container'&&!models.has(row.subcat)){
       const idKey=identities.get(place);
       if(idKey!=null&&key(row.item_hash)!==undefined&&key(row.item_hash)!==idKey)result.skipped++;
       else flag(idKey);
     }else if(row.itemType==='saved_container'||models.has(row.subcat)||
       /^(?:scoop-|yellow-loot-box-|yellow_box_|[a-z0-9]{1,7}$)/.test(id)){
       result.needsPlaces ||= !ref;
       result.skipped++;
     }else flag(key(id));
   }
 }
 if(format==='open-save'){
   if(persistence)readPersistence();
   if(collections)readCollections();
   if(statistics)readStats();
 }else if(format==='vise'){
   const values=limit(read(data.done_json));
   if(data.verified_json!=null){
     const pair=limit(read(data.verified_json));
     if(pair.length!==2||!Array.isArray(pair[0])||JSON.stringify(pair[0])!==JSON.stringify(values))fail('UNSUPPORTED');
     const checked=new Set(limit(pair[1]));
     if(values.some(h=>!checked.has(h)))fail('UNSUPPORTED');
     if(typeof data.goals_json==='string'&&/^[1-9]\d*$/.test(data.goals_rev)){
       const snapshot=read(data.goals_json);
       if(object(snapshot))for(const [k,v] of Object.entries(snapshot)){
         if(!/^(?:[0-9]|1[017]|2[1-689]|3[0-4])$/.test(k))continue;
         if(Number.isSafeInteger(v)&&v>0&&v<=targets[k][1])goal(+k,v);
       }
     }
   }
   readDone(values);
 }else if(format==='live')readLive();
 else if(format==='checklist')checklist(data.lines);
 else if(format==='containers'){
   for(const p of limit(records)){
     const model=models.get(p?.subcat);
     if(!model||p.observationOnly||p.collected===false||p.model!=null&&p.model!==parseInt(model.slice(-8),16)&&modelKey(p.model)!==model){
       result.skipped++;continue;
     }
     container(model,p.x,p.y,p.z);
   }
 }else readTracker();
 for(const k of Object.keys(flags))add(tables.lookup[k],'collectibles');
 for(const k of done){
   const id=tables.stat[parseInt(k,16)];
   if(id&&!isWeapon(id))add(id,'stats');
 }
 for(const [id,kits] of Object.entries(tables.weapons))if(kits.length&&kits.every(h=>done.has(h)))add(id,'weapons');
 return result;
}
