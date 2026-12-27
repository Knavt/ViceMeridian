// The source catalogue and its aliases stay intact. Resolve the old catch-all
// only after merging, when the ID of each surviving location is known.
const other='og6_other';
const subjects=new Map([
 ['car-meet',['og6_event']],
 ['car-dealership',['og6_transport']],
 ['strangers',['misiones']],
 ['side-mission',['misiones']],
 ['vice-city-portal',['secretos']], // the start and finish, not the 12 substations
 ['waink-noflusher',['og6_waink','no_flusher']],
 ['animal-spawn',['pesca_caza','animals']],
 ['armor-spawn',['og6_pickup']],
 ['clothing-sportswear',['ropa','ropa']],
 ['clothing-souvenir',['og6_clothing']]
]);
const targets=[...new Set(['portal',...[...subjects.values()].map(([cat])=>cat)])];

export function groupLayers(ids,categories){
 if(!ids.includes(other))return ids;
 const active=new Set(categories.map(c=>c.id));
 return [...new Set(ids.flatMap(id=>id===other?[...targets,other].filter(c=>active.has(c)):[id]))];
}

export function isProgressPoint(p,categoryById){
 return p.trackable??!!(categoryById.get(p.c)?.trackable||categoryById.get(p.extraCat)?.trackable);
}

export function groupMarkers(categories,items){
 const source=new Map(categories.map(c=>[c.id,c]));
 if(!source.has(other))return {categories,items};
 const groups=new Map(categories.map(c=>[c.id,{...c,count:0}]));
 function section(cat,id,names){
   const c=groups.get(cat);
   if(c)c.subfilters=[...(c.subfilters||[]),{id,names,count:0}];
 }
 section('og6_waink','no_flusher',['No Flushers','No Flushers','No Flushers','No Flushers']);
 section('pesca_caza','animals',['Animal sightings','Где встретить животных','动物出没地点','Avistamientos de animales']);
 if(groups.has('og6_pickup'))groups.get('og6_pickup').names=['Weapons & armor','Оружие и броня','武器与防弹衣','Armas y blindaje'];
 if(groups.has('pesca_caza'))groups.get('pesca_caza').names=['Fishing, hunting & wildlife','Рыбалка, охота и животные','钓鱼、狩猎与野生动物','Pesca, caza y fauna'];
 for(const c of groups.values())if(c.subfilters)c.subfilters=c.subfilters.map(s=>({...s,count:0}));
 function place(p){
   if(p.c!==other&&p.extraCat!==other)return p;
   const q={...p};
   if(p.c===other){
     const [cat,sf]=subjects.get(p.id.slice(4).replace(/-\d+$/,''))||[];
     if(source.has(cat)){
       q.c=cat;
       if(sf)q.sf=sf;
     }
   }
   if(q.extraCat===other||q.extraCat===q.c)delete q.extraCat;
   // Moving e.g. a sportswear shop to a reference layer must not remove a
   // previously trackable goal from a saved profile.
   if(isProgressPoint(q,source)!==isProgressPoint(p,source))q.trackable=isProgressPoint(p,source);
   return q;
 }
 const points=items.map(p=>{
   const q=place(p),c=groups.get(q.c);
   c.count++;
   if(q.extraCat)groups.get(q.extraCat).count++;
   for(const s of c.subfilters||[])if(s.id===q.sf||s.id===q.alsoSf)s.count++;
   return q;
 });
 if(!groups.get(other).count)groups.delete(other);
 return {categories:[...groups.values()],items:points};
}
