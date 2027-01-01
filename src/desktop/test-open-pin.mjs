// Exercise the actual generated desktop and LAN handlers on an isolated model.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

for(const name of ['index','lan-mobile']){
 const html=readFileSync(new URL('./ui/'+name+'.html',import.meta.url),'utf8');
 const start=html.indexOf('function rebuildMarkerDOM()');
 const stop=html.indexOf('const infoCard =',start);
 assert(start>=0&&stop>start);
 const initial={x:1,y:2,name:'Original'},other={x:3,y:4,name:'Another'};
 const layer={nodes:[],appendChild(el){this.nodes.push(el)},set innerHTML(_){this.nodes=[]}};
 let button,removed,saves=0,clears=0;
 const ctx={customMarkers:[initial,other],waypoint:null,markersLayer:layer,pickMode:false,
   document:{createElement:()=>({firstElementChild:{}}),getElementById:id=>id===removed?button:null},
   showInfoCard(_,markup){removed=markup.includes('rm-mk')?'rm-mk':'rm-wp';button={}},
   hideInfoCard(){},T:s=>s,setTimeout:fn=>fn(),saveMarkers(){saves++},clearGameWaypoint(){clears++}};
 runInNewContext(html.slice(start,stop),ctx);
 const open=i=>layer.nodes[i].onclick({stopPropagation(){}});
 ctx.rebuildMarkerDOM();
 open(0);
 // The phone refreshed the pin list while the first card remained open.
 ctx.customMarkers=[other];
 ctx.rebuildMarkerDOM();
 button.onclick();
 assert.deepEqual(ctx.customMarkers,[other],name+': stale card deleted another pin');
 assert.equal(saves,0);
 open(0);
 ctx.customMarkers.unshift(initial);
 ctx.rebuildMarkerDOM();
 button.onclick();
 assert.deepEqual(ctx.customMarkers,[initial]);
 assert.equal(saves,1);
 ctx.waypoint={x:10,y:11};
 ctx.rebuildMarkerDOM();
 open(1);
 ctx.waypoint={x:12,y:13};
 ctx.rebuildMarkerDOM();
 button.onclick();
 assert.equal(clears,0,name+': stale card cleared a new GPS destination');
 open(1);
 button.onclick();
 assert.equal(clears,1);
}
console.log('PASS personal pin and waypoint deletion after desktop and LAN updates');
