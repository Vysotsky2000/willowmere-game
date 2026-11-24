import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';

const require=createRequire(import.meta.url);
const room=require('../indoor-geometry.js').create(require('../forest-cottage/cottage-geometry.js'));
const walk=point=>room.walkable(...point);

function clearSegment(a,b){
 const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));
 for(let i=0;i<=steps;i++)if(!walk(a.map((x,j)=>x+(b[j]-x)*i/steps)))return false;
 return true;
}

test('Bellkeeper wall and furniture footings reject direct entry, not the tall drawn projections',()=>{
 const blocked=[
  [[164,640],[164,813]],[[274,775],[164,775]],[[150,900],[150,813]],
  [[678,825],[872,825]],[[875,690],[875,843]],[[875,945],[875,825]],
  [[235,1248],[125,1248]],[[170,1320],[170,1249]],[[900,1300],[900,1249]],
  [[150,975],[52,975]],[[910,981],[970,981]],[[555,470],[555,394]],[[300,1340],[300,1450]],[[790,1340],[790,1450]]
 ];
 for(const [a,b] of blocked){assert(walk(a),`approach starts on actual floor at ${a}`);assert(!clearSegment(a,b),`no straight passage through the physical boundary on ${a} → ${b}`);}
 const clear=[
  [[214,655],[214,825]],[[692,730],[874,730]],[[722,790],[722,919]],
  [[210,1300],[300,1300]],[[910,1305],[800,1305]],[[510,1350],[510,1480]],[[300,1370],[300,1408]],[[790,1370],[790,1408]]
 ];
 for(const [a,b] of clear)assert(clearSegment(a,b),`genuine floor or threshold stays open on ${a} → ${b}`);
 assert(!walk([510,1490]),'boots cannot walk beyond the outdoor end of the painted threshold');
});

test('each original quest action can win nearest selection from a swept 26-unit tap route',()=>{
 const targets=[['journal',292,476],['clock',493,442],['mirror',666,433],['bells',852,450],['handbell',176,1242],['chair',783,922],['exit',508,1427],['keeper',717,695]];
 const size=26,queue=[[20,52]],seen=new Set(['20,52']);
 for(let i=0;i<queue.length;i++){
  const [x,y]=queue[i];
  for(const p of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
   if(p[0]<0||p[0]>=40||p[1]<0||p[1]>=60||seen.has(String(p)))continue;
   if(!clearSegment([x*size,y*size],p.map(v=>v*size)))continue;
   seen.add(String(p));queue.push(p);
  }
 }
 assert(clearSegment([510,1350],[520,1352]),'original spawn connects to this searched tap grid');
 for(const active of [targets.slice(0,-1),targets]){
  const winners=new Set(queue.map(([x,y])=>{
   let d=140,choice;
   for(const [id,tx,ty] of active){const delta=Math.hypot(x*size-tx,y*size-ty);if(delta<d){d=delta;choice=id;}}
   return choice;
  }));
  for(const [id] of active)assert(winners.has(id),`${id} retains a reachable tile on which it is the closest available action`);
 }
});
