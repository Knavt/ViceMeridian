// Desktop filters are applied after groupMarkers. The journal groups are checked
// against beta-story.js by test-filter-groups.mjs, without loading the journal
// into the phone client. Bind by stable IDs, never by a translated title.
const gangSections=[
 ['king','Kingfishers|Зимородки|翠鸟帮|Kingfishers',[
   'cmp_cmp_kingfishersfishingshacks','cmp_cmp_kingfishers_seedy_motel','cmp_cmp_kingfishers_breedingcamp'],[1,2,3]],
 ['kolt','Kolt & Associates|Кольты и партнеры|寇特联帮|Kolt & Associates',[
   'og6_gang-operation-007','og6_gang-operation-005','cmp_cmp_koltbowlingalley',
   'cmp_cmp_koltabandonedhotel','cmp_cmp_koltstashhousebase'],[4,6,8]],
 ['m7','M7|М7|M7|M7',['cmp_cmp_m7junkyard','cmp_cmp_m7weedgrow'],[9,10]],
 ['polilla','La Polilla Negra|Черные мотыльки|黑蛾帮|La Polilla Negra',[
   'og6_gang-operation-011','cmp_cmp_lapolillanegra_safehouse'],[42]],
 ['final','Final Chapter|Последний чаптер|终章帮|Final Chapter',[
   'og6_gang-operation-013','cmp_cmp_finalchaptermethfacility',
   'cmp_cmp_finalchaptercarwash','cmp_cmp_finalchapterclubhouse'],[12,14,34]],
 ['s4s','San4San|Кровь за кровь|血寨|San4San',[
   'v_0x35846d38_-1001_1489','cmp_cmp_san4san_import_garage','cmp_cmp_san4sandrughouse',
   'cmp_cmp_san4santowerblock','cmp_cmp_san4sanrecordingstudio'],[15,16,17,18,19]],
 // All three enterprises have faction 0x0F9C45D3. The Ultimate Edition store
 // is a map location, not an extra journal operation.
 ['ptt','PTT Youngin$|Зеленые курки|扣扳机青年帮$|PTT Youngin$',[
   'cmp_cmp_pttyabandonedcommunitycenter','cmp_cmp_ptty_houselockup','cmp_cmp_ptty_illegal_goods_store'],[20,21,39]],
 ['guardia','The Guardia Brothers|«Братья Гуардиа»|瓜迪亚兄弟|Guardia Brothers',[
   'cmp_cmp_guardiabrothersstagingpoint','cmp_cmp_guardiadistributioncenter','cmp_cmp_boatyardbase'],[22,23,24]],
 ['criminal','Criminals|Преступники|罪犯|Delincuentes',[
   'og6_gang-operation-031','cmp_cmp_criminalnarbr','cmp_cmp_criminalcartheftring','og6_gang-operation-029',
   'og6_gang-operation-025','og6_gang-operation-030','cmp_cmp_criminalindustrialweedgrow',
   'cmp_cmp_criminalweaponsexport','cmp_cmp_criminalgrlab','cmp_cmp_criminalecstasygarage',
   'cmp_cmp_criminalvehiclechopshop','cmp_cmp_criminaldrugkingpin','cmp_cmp_criminalmushroomgrow'],[26,27,28,32,33,36,37,38,41]],
 ['other','Other locations|Прочие места|其他地点|Otros lugares',[]]
];
// Personal edits may keep an original operation ID outside its merged site.
const gangByPin=new Map();
for(const [key,,pins,aliases=[]] of gangSections){
 for(const id of pins)gangByPin.set(id,'gang_'+key);
 for(const n of aliases)gangByPin.set('og6_gang-operation-'+String(n).padStart(3,'0'),'gang_'+key);
}

function section(id,label){
 return {id,names:label.split('|'),count:0};
}

export function addFilterGroups(categories,items){
 const byId=new Map(categories.map(c=>[c.id,c]));
 const gangs=byId.get('guaridas'),atm=byId.get('atms'),tow=byId.get('og6_towatm');
 if(gangs){
   const sections=new Map(gangSections.map(([key,label])=>{
     const id='gang_'+key;
     return [id,section(id,label)];
   }));
   for(const p of items)if(p.c==='guaridas'){
     p.sf=gangByPin.get(p.id)||gangByPin.get(p.alt?.id)||'gang_other';
     sections.get(p.sf).count++;
   }
   gangs.subfilters=[...sections.values()].filter(s=>s.count);
 }
 if(!atm||!tow)return;
 const standard=section('atm_standard','Standard ATMs|Обычные|普通取款机|Cajeros normales');
 const towable=section('atm_towable','Towable ATMs|Буксируемые|可拖走的取款机|Cajeros remolcables');
 // An ATM group and a towing action may share coordinates. Keep their IDs
 // and completion states independent. A dual-category pin counts only once.
 for(const p of items){
   if(p.c!=='atms'&&p.c!=='og6_towatm')continue;
   const sf=p.c==='og6_towatm'||p.extraCat==='og6_towatm'?towable:standard;
   p.trackable??=!!(byId.get(p.c)?.trackable||byId.get(p.extraCat)?.trackable);
   p.c='atms';
   if(p.extraCat==='atms'||p.extraCat==='og6_towatm')delete p.extraCat;
   p.sf=sf.id;
   sf.count++;
 }
 atm.count=standard.count+towable.count;
 atm.subfilters=[standard,towable];
 categories.splice(categories.indexOf(tow),1);
}
