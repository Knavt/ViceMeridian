// The LPL stations and the two sets of quest cards use different IDs.
// Rank 0 is the Badger tower, 1–12 are the stations, 13 is Reactor 2.
const clues=new Map([
 ['og6_easter-egg-081',0],['og6_easter-egg-082',1],
 ['og6_easter-egg-083',3],['og6_easter-egg-085',13]
]);
export function portalStep(point){
 if(!point)return;
 const {id,c,step}=point;
 if(c==='portal'&&Number.isInteger(step)&&step>=1&&step<=12)return step;
 if(typeof id!=='string')return;
 if(/^portal_(0[1-9]|1[0-2])$/.test(id))return Number(id.slice(-2));
 if(/^og6_vice-city-portal-0(0[1-9]|1[0-4])$/.test(id))return Number(id.slice(-3))-1;
 return clues.get(id);
}

// Reorder only quest slots. A normal first pin stays put, even if the
// selected stations came from a saved list in reverse order.
export function portalOrder(items,lookup=item=>item){
 const slots=[];
 for(let i=0;i<items.length;i++){
   const step=portalStep(lookup(items[i]));
   if(step!==undefined)slots.push({index:i,step});
 }
 if(slots.length<2)return prerequisiteOrder(items,lookup);
 const result=items.slice();
 const sorted=slots.slice().sort((a,b)=>a.step-b.step);
 for(let i=0;i<slots.length;i++)result[slots[i].index]=items[sorted[i].index];
 return prerequisiteOrder(result,lookup);
}

// Keep unrelated stops in their relative order. Never insert unselected
// stops or discard two routes which happen to start at the same position.
export function prerequisiteOrder(items,lookup=item=>item){
 if(!items.some(i=>lookup(i)?.requires?.length))return items;
 const pos=new Map(items.map((v,i)=>[lookup(v)?.id,i]));
 const placed=new Set(),result=[];
 function visit(i){
   if(placed.has(i))return;
   placed.add(i);
   for(const id of lookup(items[i])?.requires||[])if(pos.has(id))visit(pos.get(id));
   result.push(items[i]);
 }
 items.forEach((_,i)=>visit(i));
 return result;
}

// Send only the fields used by the planner. Names depend on the UI language.
export function routePoint({x,y,id,c,step,requires}){
 return {x,y,id,c,step,...(requires?{requires}:{})};
}
