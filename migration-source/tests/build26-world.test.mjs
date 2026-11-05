import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {isProtectedRoadAt, isRoadCorridorGrid, VILLAGE_ROAD_SEGMENTS} from '../build/typed/engine/path-safety.js';

function loadWorld() {
  const M={WorldArt:{},s:{worldVersion:0,steps:0},save(){},selectClass(){},visit(){},toast(){}};
  class FakeImage {naturalWidth=0; width=0; height=0; set src(v){this._src=v;}get src(){return this._src;}}
  const context={window:{MQ:M,matchMedia(){return {matches:true}}},navigator:{userAgent:'Android'},Image:FakeImage,Promise,Math};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('src/legacy/07-world-assets.js','utf8'),context,{filename:'07-world-assets.js',timeout:10000});
  return {M,W:M.WorldArt};
}

test('Build 26 physical village architecture is present and blocks feet',()=>{
  const {W}=loadWorld();
  assert.equal(W.lowMemoryGraphics,true,'mobile memory-safe code path required');
  assert.ok(W.objects.length>=70,'scenery unexpectedly missing from build');
  assert.ok(W.buildingFootprints.length>=10,'building foundation masks missing');
  assert.equal(W.streetLamps.length,6,'street lamp count must remain stable');
  for(const o of W.buildingFootprints){
    // Polygon centroids are inside solid architecture.
    const u=o.footPoly.reduce((s,p)=>s+p.u,0)/o.footPoly.length;
    const v=o.footPoly.reduce((s,p)=>s+p.v,0)/o.footPoly.length;
    const p=W.project(u,v);
    assert.equal(W.canStand(p.x,p.y),false,`walk-through building: ${o.id||o.kind}`);
  }
  for(const o of W.pois.filter(o=>['tavern','smith','alchemist','stable'].includes(o.id))){
    assert.equal(W.canStand(o.entryX,o.entryY),true,`inaccessible entrance: ${o.id}`);
  }
});

test('TypeScript protected roads match Build 26 runtime safety across sampled map',()=>{
  const {W}=loadWorld();
  assert.equal(VILLAGE_ROAD_SEGMENTS.length,8);
  for(let u=5;u<=27;u+=.5)for(let v=5;v<=28;v+=.5){
    const p=W.project(u,v);
    assert.equal(isRoadCorridorGrid(u,v),W.isRoadCorridor(p.x,p.y),`road geometry diverged at ${u},${v}`);
    assert.equal(isProtectedRoadAt(p,(x,y)=>W.canStand(x,y)),W.isVillagePath(p.x,p.y),`collision-aware safe lane diverged ${u},${v}`);
  }
  const bridge=W.project(14,21);
  assert.equal(W.canStand(bridge.x,bridge.y),true);
  assert.equal(W.isVillagePath(bridge.x,bridge.y),true);
  const wilderness=W.project(25,25);
  assert.equal(W.isVillagePath(wilderness.x,wilderness.y),false);
});
