import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';

const require=createRequire(import.meta.url);
const geometry=require('../indoor-geometry.js').create(require('../indoor-layouts.js').healer);
const walk=point=>geometry.walkable(...point);

function clearSegment(from,to){
 const dx=to[0]-from[0],dy=to[1]-from[1],n=Math.ceil(Math.hypot(dx,dy)/2);
 for(let i=0;i<=n;i++)if(!walk([from[0]+dx*i/Math.max(1,n),from[1]+dy*i/Math.max(1,n)]))return false;
 return true;
}

test('walking cannot enter the three photographed solid surfaces or cross their physical seams',()=>{
 // Recovered approximate boot anchors from the original bitmap and walking
 // sprite in the Android screenshots. Include two units of fitting error.
 for(const [id,[x,y]] of [['hearth',[234.4,817.7]],['timber',[568.5,441]],['east wall',[1020.4,1025.6]]]){
  for(const dx of [-2,0,2])for(const dy of [-2,0,2])
   assert(!walk([x+dx,y+dy]),`${id}: reject (${x+dx}, ${y+dy})`);
 }
 for(const [from,to] of [[[234,527],[234,899]],[[502,441],[620,441]],[[910,1026],[1035,1026]],[[923,856],[1020,1026]],[[370,795],[370,737]]]){
  assert(walk(from),`have a valid approach at ${from}`);
  assert(!clearSegment(from,to),`${from} → ${to} crosses a solid footprint`);
 }
});

test('visible floor beside the walls and ways around the center and hearth stay open',()=>{
 for(const p of [[286,525],[380,530],[466,650],[370,795],[910,1026],[685,740],[895,795],[622,441],[502,441],[560,560],[786,319]])
  assert(walk(p),`keep clear floor walkable at ${p}`);
 const aroundCenter=[[502,441],[502,560],[622,560],[622,441]];
 for(let i=1;i<aroundCenter.length;i++)assert(clearSegment(aroundCenter[i-1],aroundCenter[i]),'lower aisle goes around, not through, the post');
 for(const path of [[[380,530],[466,530],[466,700]],[[380,800],[468,800]],[[650,510],[650,742]],[[650,510],[818,510]],[[650,510],[650,380],[850,380],[850,510]]])
  for(let i=1;i<path.length;i++)assert(clearSegment(path[i-1],path[i]),`actual gap remains open: ${path[i-1]} → ${path[i]}`);
});

test('continuous wall footings stop sustained approaches from either side and perimeter siding',()=>{
 const blocked=[
  [[234,527],[234,735]], [[380,795],[380,735]], [[465,650],[380,650]],
  [[650,605],[745,605]], [[820,350],[820,631]], [[895,795],[895,637]],
  [[507,350],[607,350]], [[607,350],[507,350]],
  [[780,1110],[780,1356]], [[240,1140],[240,1370]], [[560,1160],[560,1384]],
  [[106,930],[86,930]], [[1000,840],[1032,840]], [[645,267],[645,190]], [[505,350],[505,230]]
 ];
 for(const [from,to] of blocked){
  assert(walk(from),`valid starting floor at ${from}`);
  assert(!clearSegment(from,to),`cannot push through wall on ${from} → ${to}`);
 }
 assert(!walk([820,560]),'no standing in east masonry at formerly reachable y560');
 assert(clearSegment([240,1140],[240,1295]),'use the western facade projection before its lower boundary');
 assert(clearSegment([780,1110],[780,1290]),'use the eastern facade projection before its lower boundary');
 assert(walk([350,1318])&&!walk([350,1321]),'west stop follows its lower hand-drawn line, not the former y1176 line');
 assert(walk([780,1325])&&!walk([780,1328]),'east stop follows the lower dip in the hand-drawn line');
 assert(clearSegment([560,1150],[560,1260]),'the recessed entrance can be approached from inside');
 assert(!clearSegment([560,1232],[470,1232]),'entrance is not a path into west facade');
 assert(!clearSegment([560,1232],[658,1232]),'entrance is not a path into east facade');
});

test('built-in rear gaps and all three reviewed planter bodies are closed, not nearby floor',()=>{
 for(const p of [[393,739],[850,641],[850,665],[505,238],[109,1110],[358,288],[915,755],[1016,745],[985,1026]])
  assert(!walk(p),`filled wall/object base blocks boots at ${p}`);
 for(const p of [[150,1140],[358,323],[921,793],[685,740],[650,644],[380,795],[850,510],[990,790],[910,1026]])
  assert(walk(p),`keep the actual aisle outside the footprint at ${p}`);
});

test('the edited hearth line replaces the upper beam stop without opening the firebox',()=>{
 const fittedX=249.4,annotatedRearEdge=717.7,bootRadiusY=10;
 let y=522;
 while(walk([fittedX,y+.05]))y+=.05;
 assert(Math.abs(y+bootRadiusY-annotatedRearEdge)<.3,`wall stop corresponds to the manually drawn line at ${y}`);
 for(const x of [143,184,220,fittedX,280,315,340,380]){
  assert(walk([x,690]),`the approved approach above the new line remains usable at ${x}`);
  assert(!walk([x,740]),`the new line prevents entry into the firebox at ${x}`);
 }
 assert(walk([466,650]),'east aisle stays open');
 assert(!walk([850,641]),'unrelated closed table rear remains closed');
});

test('quest interaction zones stay reachable on the actual 28-unit tap-path grid',()=>{
 const step=28, queue=[[20,41]], seen=new Set(['20,41']);
 for(let i=0;i<queue.length;i++){
  const [x,y]=queue[i];
  for(const p of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
   if(p[0]<0||p[0]>=40||p[1]<0||p[1]>=50||seen.has(String(p)))continue;
   if(!clearSegment([x*step,y*step],[p[0]*step,p[1]*step]))continue;
   seen.add(String(p));queue.push(p);
  }
 }
 const actors=[['bed shade',343,418],['table shade',685,740],['corner shade',918,848],['Alden',786,319],['Moth',553,894],['journal',542,307],['medicine chest',152,421],['doorway',563,1325]];
 for(const targets of [actors,[...actors.slice(3),['cot',340,418]]]){
  const nearest=new Set(queue.map(([x,y])=>{
   let d=92,best;
   for(const [id,tx,ty] of targets){const r=Math.hypot(x*step-tx,y*step-ty);if(r<d){d=r;best=id;}}
   return best;
  }));
  for(const [id] of targets)assert(nearest.has(id),`${id} is the nearest action at an accessible floor tile`);
 }
});
