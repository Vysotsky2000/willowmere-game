import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {canTraverseSegment,smoothRoute,decodeRaster,worldToCell,findRoute,walkable,roadSafe} from '../build/typed/engine/navigation.js';
import {project} from '../build/typed/engine/geometry.js';
const grid=(rows)=>{
 const h=rows.length,w=rows[0].length;
 return {step:.25,width:w,height:h,walkable:Uint8Array.from(rows.join('').split('').map(x=>x==='0'?0:1)),safeRoad:Uint8Array.from(rows.join('').split('').map(x=>x==='2'?1:0))};
};
test('straight segments cannot clip a wall or diagonally cut a blocked corner',()=>{
 const nav=grid(['11111','11011','11011','11111','11111']);
 assert.equal(canTraverseSegment(nav,{x:0,y:2},{x:4,y:2}),false);
 assert.equal(canTraverseSegment(nav,{x:0,y:0},{x:1,y:1}),true);
 const corner=grid(['101','011','111']);
 assert.equal(canTraverseSegment(corner,{x:0,y:0},{x:1,y:1}),false);
 assert.equal(canTraverseSegment(nav,{x:-1,y:0},{x:2,y:0}),false);
});
test('smoothing removes raster stair steps but preserves roads and endpoints',()=>{
 const nav=grid(['22222','22222','22222','22222','22222']);
 const path=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:2,y:1},{x:2,y:2},{x:3,y:2},{x:3,y:3}];
 const result=smoothRoute(nav,path);
 assert.ok(result.length<path.length);
 assert.deepEqual(result[0],path[0]);assert.deepEqual(result.at(-1),path.at(-1));
 for(let i=1;i<result.length;i++)assert.ok(canTraverseSegment(nav,result[i-1],result[i],true));
 const detour=grid(['22222','21112','21112','22222','22222']);
 assert.equal(canTraverseSegment(detour,{x:0,y:0},{x:4,y:3},true),false,'do not cut across unprotected paving');
});
test('real Build26 bridge and village routes stay continuously walkable after smoothing',()=>{
 const nav=decodeRaster(JSON.parse(fs.readFileSync('public/preview/navigation-build26.json','utf8')));
 const pairs=[[[14,16.5],[14,23]],[[14,13.5],[12,13]],[[14,13.5],[17.4,13.5]],[[13,22],[16,17]]];
 for(const [a,b] of pairs){
  const start=worldToCell(project({u:a[0],v:a[1]}),nav);
  const end=worldToCell(project({u:b[0],v:b[1]}),nav);
  const raw=findRoute(nav,start,end),smooth=smoothRoute(nav,raw);
  assert.ok(raw.length>3,`missing Build26 route ${a} to ${b}`);
  assert.ok(smooth.length<=raw.length);
  assert.deepEqual(smooth[0],raw[0]);assert.deepEqual(smooth.at(-1),raw.at(-1));
  for(let i=1;i<smooth.length;i++){
   assert.ok(canTraverseSegment(nav,smooth[i-1],smooth[i]),`unsafe shortcut ${a} to ${b} segment ${i}`);
  }
  for(const c of smooth)assert.ok(walkable(nav,c));
 }
});
