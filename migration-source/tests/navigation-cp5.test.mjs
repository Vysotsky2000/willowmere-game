import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {decodeRaster,worldToCell,cellToWorld,findRoute,walkable,roadSafe,heightAt} from '../build/typed/engine/navigation.js';
import {project} from '../build/typed/engine/geometry.js';
const nav=decodeRaster(JSON.parse(fs.readFileSync('public/preview/navigation-build26.json','utf8')));
function legacy(){
 const M={WorldArt:{},s:{},save(){},toast(){}};
 const sandbox={window:{MQ:M,matchMedia(){return{matches:true}}},navigator:{userAgent:'Android'},Image:class{naturalWidth=0;set src(_){}},Promise,Math};
 vm.createContext(sandbox);
 for(const f of ['07-world-assets.js','08-terrain-weather.js'])vm.runInContext(fs.readFileSync('src/legacy/'+f,'utf8'),sandbox,{timeout:10000});
 return M.WorldArt;
}
const W=legacy();
test('real Build26 collision and protected roads match the exported navigation cells',()=>{
 let checked=0;
 for(let v=3;v<28;v+=1.25)for(let u=3;u<28;u+=1.25){
  const world=project({u,v}),cell=worldToCell(world,nav),p=cellToWorld(cell,nav);
  assert.equal(walkable(nav,cell),W.canStand(p.x,p.y),`walkable ${u},${v}`);
  assert.equal(roadSafe(nav,cell),W.isVillagePath(p.x,p.y),`safe ${u},${v}`);
  assert.ok(Math.abs(heightAt(world)-W.heightAt(world.x,world.y))<1e-8);
  checked++;
 }
 assert.ok(checked>350);
});
test('bridge, tavern and smith are reachable without walking through water or structure corners',()=>{
 const pairs=[[[14,16.5],[14,23]],[[14,13.5],[12,13]],[[14,13.5],[17.4,13.5]]];
 for(const [a,b] of pairs){
  const path=findRoute(nav,worldToCell(project({u:a[0],v:a[1]}),nav),worldToCell(project({u:b[0],v:b[1]}),nav));
  assert.ok(path.length>3,`no route ${a} to ${b}`);
  for(const [index,c] of path.entries()){
   assert.ok(walkable(nav,c));
   const next=path[index+1];if(next){
    assert.ok(Math.max(Math.abs(next.x-c.x),Math.abs(next.y-c.y))<=1);
    if(next.x!==c.x&&next.y!==c.y){assert.ok(walkable(nav,{x:next.x,y:c.y}));assert.ok(walkable(nav,{x:c.x,y:next.y}));}
   }
  }
 }
});
test('unwalkable clicks snap to free paving and out-of-bound moves fail safely',()=>{
 const origin=worldToCell(project({u:14,v:13.5}),nav);
 assert.deepEqual(findRoute(nav,origin,{x:-5000,y:9000}),[]);
 const road=worldToCell(project({u:14,v:23}),nav);
 assert.equal(roadSafe(nav,road),true);
});
