// Item names are independent of marker placement, tracking and visibility.
// Keep both sides of a merge searchable. Store references, not copies of POIs.
function forestTitle(p){
 return p.id==='og6_meteorite-156'?'Meteorite fragment|Фрагмент метеорита|陨石碎片|Fragmento de meteorito':'Mushrooms|Грибы|蘑菇|Setas';
}
function catalogEntry(p){
 if(p?.shirley){
   const {names,aliases}=shirleyDetails(p.shirley);
   return [...names,[...aliases,'Шейла','Шейлы']];
 }
 if(p?.forestEstimate)return [...forestTitle(p).split('|'),[]];
 const ref=p&&bundle.titles.ids[p.id];
 const row=Number.isInteger(ref)?bundle.titles.pool[ref]:null;
 const names=p?.lookout?.names||p?.reviewed?.names;
 if(names)return [...names,[...(row?.slice(0,4)||[]),...(row?.[4]||[])]];
 return row;
}
function catalogName(p){
 const name=vmTranslation(p,'title')||(p.safeLabel&&vmTranslation(p.safeLabel,'title'))||catalogEntry(p.safeLabel||p)?.[languageIndex[vmI.lang]];
 return p.obsoleteCode?name?.replaceAll(p.obsoleteCode,p.code||''):name;
}
const actorWords=new Map(bundle.titles.actors.map(([,en,...rest])=>[en,[en,...rest]]));
for(const [a,b] of [['Raúl','Raul'],['Lucía','Lucia'],['Dre’Quan',"Dre'Quan"]]){
 if(actorWords.has(b))actorWords.set(a,actorWords.get(b));
}
for(const row of bundle.titles.missions)actorWords.set(row[0],row);
for(const [name,row] of districtRows)if(name.includes(' ')&&!actorWords.has(name))actorWords.set(name,[name,row.ru,row.zh,row.es]);
const actorPattern=new RegExp(String.raw`(?<![\p{L}\d])(?:`+[...actorWords.keys()]
 .sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&')).join('|')+String.raw`)(?![\p{L}\d])`,'gu');
function namedText(text){
 if(!text||vmI.lang==='en'||!/[A-Z]/.test(text))return text;
 if(vmI.lang==='ru'){
   text=text.replaceAll(' (Capri Cops Kidnap You)','').replace(/(мисси[июя]|задани[еяи]) (Donnie|Moses|Kenton|Kyle|Jose)\b/g,(_,w,n)=>w+' '+({Donnie:'Донни',Moses:'Мозеса',Kenton:'Кентона',Kyle:'Кайла',Jose:'Хосе'})[n]);
 }
 return text.replace(actorPattern,s=>actorWords.get(s)?.[languageIndex[vmI.lang]]||s);
}
function itemText(value){
 if(!value)return '';
 const i=languageIndex[vmI.lang];
 if(value==='Prólogo')return tripText('Prologue','Пролог','序章','Prólogo');
 const ch=/^(?:Cap|Ch)\.\s*(\d+)$/i.exec(value);
 if(ch)return tripText('Chapter '+ch[1],'Глава '+ch[1],'第'+ch[1]+'章','Capítulo '+ch[1]);
 const label=bundle.itemLabels[value]?.[i];
 if(label)return label;
 if(value.includes(' · '))return value.split(' · ').map(itemText).join(' · ');
 return T_POI(value);
}
function catalogKey(s){
 return normPlace(s).replace(/[^\p{L}\d]/gu,'');
}
function indexCatalog(items){
 const index=[];
 for(const p of items){
   const names=new Set(),extra=new Set();
   // Base names need not mention their gang. Include the translated filter
   // labels in both desktop and pause-map searches.
   if(p.c==='guaridas'||p.c==='atms'){
     const section=catById.get(p.c)?.subfilters?.find(s=>s.id===p.sf);
     for(const label of section?.names||[])extra.add(catalogKey(label));
   }
   for(const point of [p,p.alt,p.safeLabel]){
     if(!point)continue;
     const row=catalogEntry(point);
     for(const tag of point.searchAliases||[])extra.add(catalogKey(tag));
     if(point.safeBase)for(const label of catalogEntry({id:point.safeBase})?.slice(0,4)||[])names.add(catalogKey(label));
     const custom=vmTextById.get(point.id)?.title;
     for(const label of [point.n,...(row?.slice(0,4)||[]),...(custom||[])]){
       if(label)names.add(catalogKey(p.obsoleteCode?label.replaceAll(p.obsoleteCode,p.code||''):label));
     }
     if(row)for(const tag of row[4]){
       const term=catalogKey(p.obsoleteCode?tag.replaceAll(p.obsoleteCode,p.code||''):tag);if(term&&!names.has(term))extra.add(term);
     }
   }
   index.push({p,names:[...names],extra:[...extra]});
 }
 return index;
}
let catalogIndex;
function searchTag(p,value=p.code){
 return String(value&&codeFilterPoint(p)?value:vmI.catName(catById.get(p.c)));
}
function catalogSearch(term,alias,accept){
 const key=catalogKey(term);
 if(!key)return [];
 catalogIndex??=indexCatalog(poiItems);
 const buckets=Array.from({length:6},()=>[]);
 for(const row of catalogIndex){
   const {names,extra}=row;
   let score=names.includes(key)?0:names.some(w=>w.startsWith(key))?1:
     names.some(w=>w.includes(key))?2:extra.includes(key)?3:extra.some(w=>w.includes(key))?4:5;
   if(score===5&&(!alias||!names.some(w=>alias.some(a=>w===a||a.length>=4&&w.includes(a)))))continue;
   // Apply filters before the result cap so less common favorites stay searchable.
   if(accept&&!accept(row.p))continue;
   if(buckets[score].length<24)buckets[score].push(row.p);
   if(buckets[0].length>=24)break;
 }
 return buckets.flat().slice(0,24).map(p=>({name:placeTitle(p),tag:searchTag(p),poi:p,x:p.x,y:p.y,dist:700}));
}
let detailIndex=new WeakMap(),detailLang;
function catalogDetails(p,q){
 // A code query must not match other shops listed in a hint.
 if(/^\d{4,7}$/.test(q)&&(lockCard(p)||p.doorCode))return p.doorCode===q||codeOptions(p).includes(q);
 if(detailLang!==vmI.lang){detailLang=vmI.lang;detailIndex=new WeakMap()}
 if(!detailIndex.has(p)){
   const terms=[p.code,p.d,p.h,p.alt?.d,p.alt?.h];
   if(p.d)terms.push(descriptionFor(p));
   if(p.h)terms.push(descriptionFor(p,'h'));
   detailIndex.set(p,[...new Set(terms.filter(Boolean))].join('\n').toLowerCase());
 }
 return detailIndex.get(p).includes(q);
}
function matchWords(raw,accept){
 const words=searchTerms(raw);
 if(!words.length||/^\d+$/.test(raw))return [];
 const names=[],places=[],notes=[];
 for(const row of catalogIndex){
   const {p}=row;
   if(accept&&!accept(p))continue;
   if(row.key===undefined){
     const cat=catById.get(p.c);
     const series=p.cardKey||p.c==='og6_card'?revision.cards?.sets[p.sf]:null;
     row.key=[...row.names,...row.extra].join(' ');
     row.area=[p.r,districtName(p.r||''),...series||[],vmI.catName(cat)].filter(Boolean).map(catalogKey).join(' ');
     row.loc=vmI.lang;
   }
   if(row.loc!==vmI.lang){
     row.loc=vmI.lang;
     row.area=[p.r,districtName(p.r||''),...(p.c==='og6_card'?revision.cards?.sets[p.sf]||[]:[]),vmI.catName(catById.get(p.c))].filter(Boolean).map(catalogKey).join(' ');
     row.hint=undefined;
   }
   let area=false,desc=false,pass=true;
   for(const word of words){
     if(row.key.includes(word))continue;
     if(row.area.includes(word)){area=true;continue}
     if(word.length<3||/^\d{4,}$/.test(word)){pass=false;break}
     if(row.hint===undefined){
       const source=[p.d,p.h,p.d&&descriptionFor(p),p.h&&descriptionFor(p,'h')];
       row.hint=source.filter(Boolean).map(catalogKey).join(' ');
     }
     if(!row.hint.includes(word)&&!catalogKey(userNotes[p.id]||'').includes(word)){pass=false;break}
     desc=true;
   }
   if(!pass)continue;
   const list=desc?notes:area?places:names;
   if(list.length<16)list.push({name:placeTitle(p),tag:searchTag(p),poi:p,x:p.x,y:p.y,dist:700});
   if(names.length===16)break;
 }
 return [...names,...places,...notes].slice(0,16);
}
function labelHtml(text){
 return String(text??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
}
