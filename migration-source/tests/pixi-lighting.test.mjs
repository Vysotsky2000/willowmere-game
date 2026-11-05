import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {rayOccluded,lightAt,rasterizeLight,lightFingerprint} from '../build/typed/renderer/lighting.js';
import {validateSceneSnapshot} from '../build/typed/renderer/scene-data.js';

const wall=[{x:30,y:-40},{x:40,y:-40},{x:40,y:40},{x:30,y:40}];
const light={id:'test-lamp',position:{x:0,y:0},radius:100,intensity:.6,color:0xffc67f,occluders:[wall]};

test('wall occludes only the ground beyond it, not the light-facing side',()=>{
  assert.equal(rayOccluded(light.position,{x:70,y:0},[wall]),true);
  assert.equal(rayOccluded(light.position,{x:18,y:0},[wall]),false);
  assert.equal(rayOccluded(light.position,{x:-50,y:0},[wall]),false);
  assert.ok(lightAt(light,{x:18,y:0})>.3,'near face should remain warmly lit');
  assert.equal(lightAt(light,{x:70,y:0}),0,'wall should not transmit light');
  assert.ok(lightAt(light,{x:-50,y:0})>0,'open ground should remain lit');
  assert.equal(lightAt(light,{x:110,y:0}),0,'no hard-edged opaque light disc');
});

test('occluded raster light is alpha-only outside falloff, preserving terrain',()=>{
  const begin=performance.now(),out=rasterizeLight(light,96);
  assert.equal(out.rgba.length,96*96*4);
  const alpha=(x,y)=>out.rgba[(y*96+x)*4+3];
  assert.equal(alpha(0,0),0);
  assert.ok(alpha(50,48)>70);
  assert.equal(alpha(80,48),0,'mask must block light behind wall');
  assert.ok(alpha(33,48)>10,'bright ground before wall must remain visible');
  assert.ok(performance.now()-begin<2500,'light bake must be bounded');
  assert.equal(lightFingerprint(light),lightFingerprint(structuredClone(light)));
});

test('validation rejects invalid atlas dimensions and malformed light footprints',()=>{
  const base={sprites:[{id:'a',url:'./assets/a.webp',worldPosition:{x:0,y:0},size:{x:10,y:12},depthY:2,layer:'scenery',frame:{x:0,y:0,width:0,height:2}}],lights:[]};
  assert.ok(validateSceneSnapshot(base).length);
  assert.ok(validateSceneSnapshot({sprites:[],lights:[{...light,occluders:[[{x:Infinity,y:0},{x:1,y:1},{x:2,y:0}]]}]}).length);
  assert.deepEqual(validateSceneSnapshot({sprites:[],lights:[light]}),[]);
});


test('alchemist window cone illuminates road but not the opposite wall',()=>{
  const teal={id:'teal-window',position:{x:100,y:100},radius:82,intensity:.16,
    color:0x63b3ae,direction:{x:1,y:.32},coneHalfAngle:58,occluders:[]};
  const road=lightAt(teal,{x:130,y:110});
  const behind=lightAt(teal,{x:70,y:90});
  const edge=lightAt(teal,{x:100,y:135});
  assert.ok(road>.06,'road in front of the window should catch teal light');
  assert.equal(behind,0,'light must not pass behind the window');
  assert.ok(edge<road,'cone should feather at its edge');
  assert.notEqual(lightFingerprint(teal),lightFingerprint({...teal,direction:{x:-1,y:0}}));
  assert.ok(validateSceneSnapshot({sprites:[],lights:[{...teal,coneHalfAngle:190}]}).length);
  assert.ok(validateSceneSnapshot({sprites:[],lights:[{...teal,direction:{x:0,y:0}}]}).length);
});
