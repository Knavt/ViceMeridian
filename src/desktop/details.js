const directFlags=new Set(Object.values(tables.lookup));
const activities=new Set(Object.values(tables.stat).filter(id=>!/^og6_(unique-weapon|weapon-spawn)-/.test(id)));
const eventKinds=new Set(['magazine','doubloon','card','package','loot','flamingo','watch','bookswap','waink','mural','streetart','hoop']);
function trackingMode(p){
 const ids=[p.id,p.alt?.id].filter(Boolean);
 if(ids.some(id=>directFlags.has(id)))return 'Collection flag';
 if(ids.some(id=>activities.has(id)))return 'Activity stat';
 if(ids.some(id=>tables.weapons[id]?.length))return 'Inventory check';
 if(ids.some(id=>eventKinds.has(tables.known[id]?.[0])))return 'Pickup event only';
 return 'Manual check';
}
function trackingBadge(p){
 const mode=trackingMode(p);
 const es={'Collection flag':'Automático · colección','Activity stat':'Automático · actividad VISE','Inventory check':'Inventario VISE · posesión','Pickup event only':'Solo al recoger','Manual check':'Manual'};
 const label=mode==='Manual check'&&!isTracked(p)?T('Sin seguimiento','No tracking'):T(es[mode],mode);
 const detail=String(p.code||'').includes(' / ')?' · '+T('Variantes','Possible codes'):'';
 return '<div class="vm-status">'+label+detail+'</div>';
}
function applyCodes(items){
 for(const p of items){
   const data=tables.safes[p.id]||tables.safes[p.alt?.id];
   if(!data)continue;
   const values=[...new Set([...(p.code?[p.code]:[]),...data.codes])];
   p.code=values.join(' / ');
   p.safeSource=data.source;
   if(values.length>1)p.safeSource+=' · '+T('Variantes','Possible codes');
 }
}
function miniCode(p){
 if(!p.code||!/^[-0-9 #/]+$/.test(p.code))return '';
 return ' · '+p.code;
}
