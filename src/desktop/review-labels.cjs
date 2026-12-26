// Reviewed display names. The pool is deduplicated, so never edit a shared
// row in place. Preserve the old label as a search term where it was correct.
module.exports=function reviewLabels({ids,pool},items,english){
 const keys=new Map(pool.map((row,i)=>[JSON.stringify(row),i]));
 function set(id,row){
   const key=JSON.stringify(row);
   if(!keys.has(key)){keys.set(key,pool.length);pool.push(row)}
   ids[id]=keys.get(key);
 }
 // Preserve the reviewed card editions and the water-tower trailer on regeneration.
 for(const [id,row] of Object.entries(require('./reviewed-names.json')))if(id in ids)set(id,row);
 for(const id of ['og6_safe-305','safe_-2610_1391']){
   set(id,['Black Eagle warehouse safe · Balsero','Сейф на складе Black Eagle · Бальсеро',
     'Black Eagle 仓库保险箱 · Balsero','Caja fuerte del almacén Black Eagle · Balsero',[],[],'source']);
 }
 for(const p of items){
   if(p.c!=='og6_scoop')continue;
   const row=pool[ids[p.id]],raw=english(p);
   if(/^scoop$/i.test(raw)){
     // The unrelated vehicle modification "Scoop" is an air intake.
     set(p.id,['SCOOP container','Контейнер SCOOP','SCOOP 集装箱','Contenedor SCOOP',[],[],'template']);
     continue;
   }
   let forms=row.slice(0,4);
   if(/^SCOOP (?:Crates?|Box)\b/i.test(raw)){
     const many=/^SCOOP Crates\b/i.test(raw);
     const labels=many?['SCOOP crates','Ящики SCOOP','SCOOP 木箱','Cajas SCOOP']:
       ['SCOOP crate','Ящик SCOOP','SCOOP 木箱','Caja SCOOP'];
     const patterns=[/^SCOOP container/i,/^Контейнер SCOOP/i,/^SCOOP 货箱/i,/^Contenedor SCOOP/i];
     forms=forms.map((s,i)=>s.replace(patterns[i],labels[i]).replace(/ · [sс秒] · /,' · '));
   }
   forms=forms.map(s=>/scoop/i.test(s)?s:'SCOOP · '+s);
   if(forms.every((s,i)=>row[i]===s))continue;
   set(p.id,[...forms,row[4],row[5],row[5].length?'parts':'template']);
 }
};
