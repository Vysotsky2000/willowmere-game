import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';

const require=createRequire(import.meta.url);
const layout=require('../indoor-layouts.js').library;
const geometry=require('../indoor-geometry.js').create(layout);
const walk=p=>geometry.walkable(...p);
function swept(a,b){
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));
 for(let i=0;i<=n;i++)if(!walk(a.map((v,j)=>v+(b[j]-v)*i/n)))return false;
 return true;
}

test('the library has real passage behind bookcases, but only their narrow bases stop boots',()=>{
 for(const [a,b] of [[[520,416],[290,416]],[[520,423],[760,423]],[[520,1000],[650,1000]],[[520,1040],[270,1040]],[[447,278],[290,278]]])
  assert(swept(a,b),`floor behind a tall shelf stays physically reachable ${a} → ${b}`);
 for(const [a,b] of [[[290,416],[290,580]],[[760,423],[760,580]],[[650,1000],[650,1203]],[[270,1040],[270,1195]]])
  assert(walk(a)&&!swept(a,b),`the shelf base cannot be walked through ${a} → ${b}`);
 for(const base of geometry.solids.filter(p=>/bookcase-base|central-books-base|southwest-books-base|southeast-books-base/.test(p.id)))
  assert(base.bbox.bottom-base.bbox.top<=34,`${base.id}: never block the tall shelf projection`);
});

test('both desks and separate chair bases stop direct approaches without blocking surrounding aisles',()=>{
 const approaches=[
  [[269,620],[269,740]],[[455,746],[260,746]],[[200,905],[200,742]],[[269,925],[269,760]],
  [[760,645],[760,750]],[[557,750],[757,750]],[[705,905],[705,742]],[[780,928],[780,760]],
 ];
 for(const [a,b] of approaches)assert(walk(a)&&!swept(a,b),`no entry onto desk or chair from ${a}`);
 for(const p of [[269,705],[720,716],[254,862],[787,862]])assert(!walk(p),`solid object real footprint at ${p}`);
 for(const [a,b] of [[[480,610],[480,930]],[[413,624],[116,624]],[[636,644],[917,644]],[[410,910],[610,910]]])
  assert(swept(a,b),`keep the physical reading aisle open ${a} → ${b}`);
});

test('upper wall can be approached closely, lower objects are separate, and the closed entrance stops before the door',()=>{
 assert(swept([475,270],[475,222])&&!walk([475,220]),'door-side upper stone footing leaves actual planks usable');
 assert(swept([780,235],[802,214]),'upper approach reaches the wall without a large invisible gap');
 assert(swept([512,1320],[512,1457])&&!walk([512,1459]),'entry cap preserves Leave and prevents crossing the closed door');
 assert(!walk([390,1480])&&!walk([666,1480]),'flanks are stone walls, not an alternate exit');
 for(const [solid,clear] of [[[140,1389],[192,1389]],[[885,1377],[795,1380]],[[952,1440],[899,1435]]])
  assert(!walk(solid)&&walk(clear),`objects block their bases and leave adjacent planks ${solid}/${clear}`);
});

test('all five existing quest actors keep a swept tap route and their original nearest-action radius',()=>{
 const movement=require('../house-books/library-movement.js'),spawn={x:512,y:1276};
 const targets=[['curse',650,1000],['table',455,758],['shelf',510,552],['archive',802,294],['exit',511,1415]];
 for(const [id,x,y] of targets){
  assert(walk([x,y]),`${id}: exact existing anchor is still valid`);
  const nearest=targets.map(([key,tx,ty])=>[key,Math.hypot(x-tx,y-ty)]).sort((a,b)=>a[1]-b[1])[0];
  assert(nearest[0]===id&&nearest[1]<(id==='exit'?94:142),`${id} is reachable under original interaction radius`);
  const route=movement.findPath(spawn,{x,y});assert(route,`${id}: reachable from existing spawn`);
  let p=[spawn.x,spawn.y];
  for(const step of route){const q=[step.x,step.y];assert(swept(p,q),`${id}: no collision tunneling at ${p} → ${q}`);p=q;}
  assert.deepEqual(p,[x,y],`${id}: preserves exact accessible interaction anchor`);
 }
});
