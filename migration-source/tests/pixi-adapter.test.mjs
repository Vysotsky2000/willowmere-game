import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {fromBuild26Objects} from '../build/typed/renderer/legacy-scene-adapter.js';
import {validateSceneSnapshot} from '../build/typed/renderer/scene-data.js';
import {PixiWorldPreview} from '../build/typed/renderer/pixi-world.js';

function legacyWorld(){
  const M={WorldArt:{},s:{worldVersion:0,steps:0},save(){},toast(){}};
  class FakeImage {width=0;naturalWidth=0;set src(x){this._src=x;}}
  const context={window:{MQ:M,matchMedia(){return {matches:true}}},navigator:{userAgent:'Android'},Image:FakeImage,Promise,Math};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('src/legacy/07-world-assets.js','utf8'),context,{timeout:10000});
  return M.WorldArt;
}
test('Build 26 registry converts into validated Pixi sprites without editing game code',()=>{
  const W=legacyWorld();
  const scene=fromBuild26Objects(W.objects,{buildings:{width:1254,height:1254},properties:{width:1254,height:1254}},()=>0);
  assert.deepEqual(validateSceneSnapshot(scene),[]);
  assert.ok(scene.sprites.length>=65,'Missing visual objects');
  assert.equal(scene.sprites.filter(x=>x.url.includes('streetlamp')).length,6);
  assert.equal(scene.sprites.filter(x=>x.url.includes('properties')).length,4);
  assert.equal(scene.sprites.filter(x=>x.url.includes('asset-51837aaf7f58833f')).length,1,'Cliff missing its own texture');
  assert.equal(scene.sprites.find(x=>x.url.includes('asset-51837aaf7f58833f')).frame,undefined,'Cliff must not crop buildings atlas');
  for(const id of ['tavern','smith','alchemist','stable']){
    const obj=scene.sprites.find(x=>x.id===id);assert.ok(obj);assert.ok(obj.frame);
    assert.equal(obj.size.x,obj.size.y);
    assert.ok(obj.footprint?.length>=4);
  }
  assert.ok(scene.sprites.every(x=>x.worldPosition.x>-600&&x.worldPosition.x<3600));
});

test('Pixi preview loads/crops textures atomically, camera moves layers, destroy releases app',async()=>{
  const calls=[];
  class Container{children=[];x=0;y=0;addChild(...ch){this.children.push(...ch);}removeChildren(){this.children=[];}}
  class Sprite{constructor(texture){this.texture=texture;}x=0;y=0;width=0;height=0;zIndex=0;}
  class Application{stage=new Container();canvas={style:{}};renderer={resize:(...args)=>calls.push(['resize',...args])};async init(){calls.push(['init']);}destroy(){calls.push(['destroy']);}}
  class Texture{constructor(opt){this.source=opt.source;}}
  class Rectangle{constructor(x,y,width,height){Object.assign(this,{x,y,width,height});}}
  const backend={Application,Container,Sprite,Texture,Rectangle,Assets:{async load(url){calls.push(['load',url]);return {source:{},width:1254,height:1254};}}};
  const renderer=new PixiWorldPreview(backend);
  const host={appendChild(){calls.push(['append']);}};
  await renderer.initialize(host,393,852);
  const sprite={id:'tavern',url:'./assets/properties-neutral.webp',worldPosition:{x:100,y:50},size:{x:320,y:320},depthY:300,layer:'scenery',frame:{x:0,y:0,width:627,height:627}};
  await renderer.setSnapshot({sprites:[sprite],lights:[]});
  assert.equal(renderer.spriteCount,1);
  await assert.rejects(renderer.setSnapshot({sprites:[{...sprite,frame:{x:1200,y:0,width:627,height:627}}],lights:[]}),/Atlas frame out of range/);
  assert.equal(renderer.spriteCount,1,'Failed texture upload should not destroy previous scene');
  renderer.render(0,{x:120,y:80});renderer.resize(390,840);
  assert.equal(renderer['objects'].x,-120);
  assert.equal(renderer['bridge'].x,-120);
  assert.equal(renderer['foreground'].x,-120);
  assert.ok(calls.some(x=>x[0]==='load'));
  renderer.destroy();assert.ok(calls.some(x=>x[0]==='destroy'));
});
