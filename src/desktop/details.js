const directFlags=new Set(Object.values(tables.lookup));
const activities=new Set(Object.values(tables.stat).filter(id=>!/^og6_(unique-weapon|weapon-spawn)-/.test(id)));
const eventKinds=new Set(['magazine','doubloon','card','package','loot','flamingo','watch','bookswap','waink','mural','streetart','hoop']);
function trackingMode(p){
 const ids=[p.id,p.alt?.id].filter(Boolean);
 if(ids.some(id=>directFlags.has(id)))return 'Collection flag';
 if(ids.some(id=>activities.has(id)))return 'Activity stat';
 if(ids.some(id=>tables.weapons[id]?.length))return 'Inventory check';
 if(tables.actions?.containers.has(p.id))return tables.actions.blocked.has(p.id)?'Manual check':'Looted object';
 if(ids.some(id=>tables.actions?.isContainer(id)))return 'Manual check';
 if(tables.actions?.deliveries.has(p.id))return 'Vehicle delivery';
 if(ids.some(id=>eventKinds.has(tables.known[id]?.[0])))return 'Pickup event only';
 return 'Manual check';
}
function applyCodes(items,categories=[]){
 let count=0;
 for(const p of items){
   // The old mainland lab marker was labelled with the offshore BURG code.
   // Keep the old IDs for progress, including when an edited code pin wins.
   if((p.safeBase==='safe_-3953_-4097'||p.id==='safe_-3953_-4097'||p.id==='code_burg_pelican_80085')&&p.code==='80085'){
     p.obsoleteCode=p.code;
     p.code='0072';
   }
   // All three entries on the dock note are crossed out. Do not advertise
   // them as valid combinations or conflate the dock with the wreck.
   if((p.id==='safe_-8354_-327'||p.id==='code_belpoint_dock_1578')&&p.code==='1578 / 8120 / 7654'){
     p.obsoleteCode='1578 · 8120 · 7654 · ';
     delete p.code;
     p.sf='grandes';
     delete p.alsoSf;
   }
   const data=tables.safes[p.id]||tables.safes[p.alt?.id];
   if(data){
     // A door can lead to a safe with its own keypad. Never present the
     // entrance code as an alternative combination for the safe.
     if(data.replaces&&p.code===data.replaces){
       p.obsoleteCode=p.code;
       delete p.code;
     }
     if(data.door&&/^\d{4,7}$/.test(data.door))p.doorCode=data.door;
     const values=[...new Set([...codeOptions(p),...(data.codes||[])])];
     if(values.length)p.code=values.join(' / ');
     else if(p.doorCode)p.code=p.doorCode;
     p.safeSource=data.source;
     p.reportedCode=!!data.reported;
     if(data.hint)p.codeHint=data.hint;
     if(data.district)p.r=data.district;
   }
   // Keep a car, objective or landmark in its own category. Its existing
   // marker can represent a verified keypad without duplicating progress.
   if(lockCard(p)&&codeOptions(p).length){
     if(p.sf==='grandes')p.alsoSf='grandes';
     p.sf='claves';
   }
   if(codeFilterPoint(p))count++;
 }
 const chip=categories.find(c=>c.id==='cajas_fuertes')?.subfilters?.find(s=>s.id==='claves');
 if(chip)chip.count=count;
}
// Only a marker's own structured code field can supply a combination.
// Never infer one from a nearby POI, a category guide, prices or prose.
function lockCard(p){
 return p.c==='cajas_fuertes'||p.c==='og6_safe';
}
function codeFilterPoint(p){
 return !!p.doorCode||(lockCard(p)&&p.sf==='claves'&&!!p.code);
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
 const hint=p.codeHint?'<div class="vm-code-hint">'+labelHtml(vt(p.codeHint))+'</div>':'';
 if(!values.length)return hint;
 const lock='<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg>';
 const row=(label,value)=>`<div class="ic-code-banner">
   <span class="ic-code-lbl">${lock}${label}</span>
   <span class="ic-code-val">${value}</span>
 </div>`;
 const door=/^\d{4,7}$/.test(p.doorCode)?row(vt('Door|Дверь|门|Puerta'),p.doorCode):'';
 if(door&&p.doorCode===p.code)return door+hint;
 if(values.length===1)return door+row(door?vt('Safe|Сейф|保险箱|Caja fuerte'):
   p.reportedCode?T('Posible código','Possible code'):T('Código','Code'),values[0])+hint;
 const codes=values.map(code=>`<span class="ic-code-val">${code}</span>`).join('');
 return door+`<details class="vm-codes"><summary><span class="ic-code-lbl">${lock}${T('Variantes','Possible codes')} (${values.length})</span></summary><div>${codes}</div></details>`+hint;
}

// Only the lock card uses this layout. The shared header is cleared by
// textContent and the body is rebuilt every time another marker opens.
function compactLockCard(p,dist){
 if(!lockCard(p))return;
 const heading=icTitle.textContent;
 const category=icBody.querySelector('.ic-cat-row');
 const badge=category.querySelector('.ic-badge');
 const district=category.querySelector('.ic-district').textContent.trim();
 icTitle.textContent='';
 const header=vx(icTitle,'span','','vm-lock-heading');
 const icon=vx(header,'span','','vm-lock-icon');
 icon.style.backgroundColor=badge.style.backgroundColor;
 icon.title=badge.textContent.trim();
 const img=badge.querySelector('img');
 if(img)icon.append(img);
 vx(header,'span',heading,'vm-lock-name');
 const area=vx(header,'span','','vm-lock-area');
 area.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></svg>';
 vx(area,'span',district==='Декор'?'Район Декор':district);
 if(player.hasPos){
   const km=dist>=1000,units=km?vt('km|км|公里|km'):vt('m|м|米|m');
   const n=km?(dist/1000).toLocaleString(vmI.lang,{maximumFractionDigits:2}):Math.round(dist);
   vx(area,'span',n+' '+units,'vm-lock-distance');
 }
 category.remove();
 const actions=icBody.querySelector('.ic-actions');
 const zoom=document.getElementById('ic-zoom-3d');
 zoom.title=zoom.ariaLabel=zoom.textContent;
 zoom.textContent='3D';
 actions.append(document.getElementById('vm-add-trip'));

 const gps=document.getElementById('vm-gps-tools').parentElement;
 const user=icBody.querySelector('.ic-user-box');
 const metadata=icBody.querySelector('.ic-meta');
 metadata.lastElementChild.remove();
 const extra=vx(icBody,'details','','vm-lock-extra');
 const summary=vx(extra,'summary',vt('Details|Подробнее|详情|Detalles'));
 if(p.img||photoMetaSet.has(p.id)||userNotes[p.id]){
   vx(summary,'span',p.img||photoMetaSet.has(p.id)?vt('Photo|Фото|图片|Foto'):vt('Note|Заметка|笔记|Nota'));
 }
 extra.append(gps,user,metadata);
 if(disk.editPosition)extra.open=true;
 infoCard.scrollTop=0;
}
function lockFavorite(b,p){
 const actions=icBody.querySelector('.ic-actions');
 actions.querySelector('.vm-lock-star')?.remove();
 b.className='ic-btn vm-lock-star';
 b.title=b.ariaLabel=vt(vmNames.fav);
 b.setAttribute('aria-pressed',String(vmFav.has(p.id)));
 b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 3 2.85 5.8 6.4.94-4.63 4.5 1.1 6.36L12 17.6l-5.72 3 1.1-6.36-4.63-4.5 6.4-.94Z"/></svg>';
 actions.append(b);
}
