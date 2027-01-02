// Reference output consumed by cargo test --release routing::tests.
// Deliberately use the unmodified browser planner and its own road inputs.
const {plan}=require('./road-worker.mjs');
const {routePoint}=require('./portal.mjs');
const {roadLinks}=require('./road-links.mjs');
const {segs}=require('../../data/streets.json');
const points=require('../../data/pois.json').items;
const additional=require('../../data/open-map.json').items;
const cards=additional.filter(p=>p.c==='og6_card').map(routePoint);
const quest=points.filter(p=>p.c==='portal').reverse().map(routePoint);
const player={x:-1000,y:1500};
const pin=(x,y)=>({x,y});
function record(name,start,stops,roads=segs,ordered=false){
  const result=plan(start,stops,roads,ordered);
  const streets=roads===segs?undefined:roads;
  process.stdout.write(JSON.stringify({name,start,stops,streets,ordered,result})+'\n');
}
for(const count of [1,14,15,120,121,596])
  record('cards '+count,player,cards.slice(0,count));
record('pinned',null,[player]);
record('ordered',player,cards.slice(0,12).reverse(),segs,true);
record('long quest route',null,[player,...quest,...cards]);
record('reversed stations',null,quest);
record('quest with extra stops',player,[cards[0],...quest,cards[1]]);
record('tower',player,additional.filter(p=>p.id.startsWith('og6_vice-city-portal-')).reverse().map(routePoint));
record('clues',null,additional.filter(p=>/^og6_easter-egg-08[12345]$/.test(p.id)).reverse().map(routePoint));
const intro={x:200,y:0,id:'intro'},end={x:2,y:0,id:'end',requires:['intro','missing']};
record('dependencies',null,[end,pin(1,0),intro],[]);
record('cycle',player,[end,pin(1,0),{...intro,requires:['end']}],[]);
record('same locations',null,[pin(0,0),pin(0,0),pin(2,4),pin(2,4)],[]);
const ramp=[[0,0,100,0,0,0],[100,0,100,30,1,0],[100,30,0,30,2,0]];
record('street access',pin(0,0),[pin(15,20),pin(15,30)],ramp);
record('disconnected',pin(0,0),[pin(15,30),pin(1000,850)],[ramp[0],ramp[2]]);
record('ambiguous link',pin(-2239,-5604),[pin(-2231,-5596)],
  [[-2250,-5612,-2239,-5604,23,2],[-2231,-5596,-2220,-5588,42,2]]);
record('restored gaps',null,roadLinks.flatMap(([x,y,u,v])=>[pin(x,y),pin(u,v)]),segs,true);
