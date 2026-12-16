import test from 'node:test';
import assert from 'node:assert/strict';
import {clearLine,creekAt,edges,mountedFootprint,navigable,planRoute,points,routeBetween,step,stops,world} from '../east-woods/trail-layout.mjs';
const m=mountedFootprint;
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
test('mounted main and secondary loops fit the full swept pony width in either direction',()=>{
 assert(edges.length>=25);
 for(const e of edges){
   const a=points[e.a],b=points[e.b];
   assert(clearLine(a,b,m),e.a+' → '+e.b);
   assert(clearLine(b,a,m),e.b+' → '+e.a);
   const length=d(a,b),ux=(b.x-a.x)/length,uy=(b.y-a.y)/length;
   for(const shift of [-12,12]){
     const p={x:a.x-uy*shift,y:a.y+ux*shift},q={x:b.x-uy*shift,y:b.y+ux*shift};
     assert(clearLine(p,q,m),e.a+' both shoulders');
   }
 }
});
test('all 33 nodes reach the same return gate and both forest loops connect back',()=>{
 for(const id of Object.keys(points)){const back=routeBetween(id,'gate');assert.equal(back?.[0],id);assert.equal(back?.at(-1),'gate');}
 for(const s of stops){const route=planRoute(points.gate,s.at,m);assert.deepEqual(route?.at(-1),points[s.at]);}
 assert(world.width*world.height>3*1536*1024);
});
test('real water and map edges refuse movement but bridges work; no corner teleport on slow frame',()=>{
 const water={x:1204,y:792};
 assert(creekAt(water));assert(!navigable(water,m));
 assert(!navigable({x:world.width-12,y:400},m));
 let p=points.westBend;
 for(let i=0;i<160;i++){p=step(p,1,-1,.07,500,m);assert(navigable(p,m));}
 assert(d(p,points.westBend)>0);
 const edge=edges.find(e=>e.bridge);
 const a=points[edge.a],b=points[edge.b];
 let q={...a};
 for(let i=0;i<40&&d(q,b)>2;i++){
  const dist=d(q,b),delta=dist/470<.07?dist/470:.07;
  const r=step(q,b.x-q.x,b.y-q.y,delta,470,m);
  assert(clearLine(q,r,m));q=r;
 }
 assert(d(q,b)<2);
});

test('a level thumb slides around a sloping bridle path but cannot cross open water',()=>{
 for(const padding of [m,0]){
  let p={...points.westFork};
  for(let i=0;i<36;i++){
   const next=step(p,1,0,.03,165,padding);
   assert(navigable(next,padding));
   assert(distanceMoved(p,next)<=4.951);
   p=next;
  }
  assert(p.x>points.westFork.x+85);
  assert(p.y<points.westFork.y-30);
  let stop={...points.mossback};
  for(let i=0;i<60;i++)stop=step(stop,1,0,.04,300,padding);
  assert(!creekAt(stop,padding));
  assert(stop.x<1204);
 }
 function distanceMoved(p,q){return Math.hypot(p.x-q.x,p.y-q.y);}
});
