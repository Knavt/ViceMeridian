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
// Only a marker's own structured code field can supply a combination.
// Never infer one from a nearby POI, a category guide, prices or prose.
function lockCard(p){
 return p.c==='cajas_fuertes'||p.c==='og6_safe';
}
function codeOptions(p){
 if(p.code==null)return [];
 return [...new Set(String(p.code).split('/').map(s=>s.trim()).filter(s=>/^\d+(?:-\d+)*#?$/.test(s)))];
}
function miniCode(p){
 if(!p.code)return '';
 const values=codeOptions(p);
 return values.length===1?' · '+values[0]:'';
}
function lockName(p,name){
 if(!lockCard(p)||!p.code||!name)return name;
 const prefix=codeOptions(p).join(' · ')+' · ';
 return name.startsWith(prefix)?name.slice(prefix.length):name;
}
function codePanel(p){
 const values=codeOptions(p);
 if(!values.length)return '';
 const copy=T('Copiar','Copy');
 if(values.length===1)return `<div class="ic-code-banner">
   <span class="ic-code-lbl">${T('Código','Code')}</span>
   <span class="ic-code-val">${values[0]}</span>
   <button type="button" class="ic-code-copy" id="ic-copy-code" data-copy-code="${values[0]}">${copy}</button>
 </div>`;
 const buttons=values.map(code=>`<button type="button" class="ic-code-copy" data-copy-code="${code}" title="${copy}">${code}</button>`).join('');
 return `<details class="vm-codes"><summary>${T('Variantes','Possible codes')} (${values.length})</summary><div>${buttons}</div></details>`;
}
function bindCodes(host){
 for(const b of host.querySelectorAll('[data-copy-code]')){
   const code=b.dataset.copyCode,original=b.textContent;
   let reset;
   b.onclick=async()=>{
     try{
       await navigator.clipboard.writeText(code);
       clearTimeout(reset);
       b.textContent=b.id?T('✓ Copiado','✓ Copied'):'✓ '+code;
       reset=setTimeout(()=>{b.textContent=original},1400);
     }catch{
       // A read-only WebView can still let the player select and copy manually.
       const text=b.id?host.querySelector('.ic-code-val'):b;
       const selection=window.getSelection();
       selection?.selectAllChildren(text);
     }
   };
 }
}
