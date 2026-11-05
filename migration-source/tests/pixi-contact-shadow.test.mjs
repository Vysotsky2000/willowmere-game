import test from 'node:test';
import assert from 'node:assert/strict';
import {rasterizeContactShadow,contactShadowPlacement} from '../build/typed/renderer/contact-shadow.js';
import {PixiWorldPreview} from '../build/typed/renderer/pixi-world.js';
import {captureLegacyHero} from '../build/typed/engine/legacy-state-bridge.js';
import {project} from '../build/typed/engine/geometry.js';

test('contact shadow is compact, smoothly feathered and transparent at edges',()=>{
  const {width,height,rgba}=rasterizeContactShadow();
  assert.equal(width,48);assert.equal(height,20);
  const a=(x,y)=>rgba[(y*width+x)*4+3];
  assert.ok(a(24,10)>55 && a(24,10)<85,'boots should cast a restrained shadow');
  assert.ok(a(15,10)>0 && a(15,10)<a(24,10));
  assert.equal(a(0,0),0);assert.equal(a(47,19),0);
  assert.equal(a(0,10),0);assert.equal(a(24,0),0);
  assert.throws(()=>rasterizeContactShadow(300,20));
  const at=contactShadowPlacement(100,200);
  assert.deepEqual(at,{x:76,y:191,width:48,height:20,zIndex:199.75});
  assert.deepEqual(contactShadowPlacement(100,164,200),
    {x:76,y:155,width:48,height:20,zIndex:199.75},
    'elevated feet must cast a shadow on the raised surface while retaining ground depth');
});

test('Pixi actor shadow follows feet across bridge without entering scene sprite count',async()=>{
  const oldDocument=globalThis.document;
  const calls=[];
  globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:()=>{},
  })})};
  class Container{children=[];x=0;y=0;addChild(...children){this.children.push(...children);}removeChildren(){this.children=[];}}
  class Sprite{constructor(texture){this.texture=texture;}x=0;y=0;width=0;height=0;zIndex=0;}
  class Application{stage=new Container();canvas={style:{}};renderer={resize:()=>{}};async init(){}destroy(){calls.push('destroy');}}
  class Texture{constructor(opts){this.source=opts.source;}static from(canvas){return {source:canvas,width:canvas.width,height:canvas.height};}}
  class Rectangle{constructor(x,y,width,height){Object.assign(this,{x,y,width,height});}}
  const pixi={Application,Container,Sprite,Texture,Rectangle,Assets:{load:async()=>({source:{},width:400,height:400})}};
  const world=new PixiWorldPreview(pixi);
  try{
    await world.initialize({appendChild:()=>{}},393,852);
    await world.setSnapshot({sprites:[{id:'preview-hero',url:'./assets/hero.webp',worldPosition:{x:100,y:120},size:{x:46,y:80},depthY:200,layer:'actor'}],lights:[]});
    assert.equal(world.spriteCount,1);
    const shadow=world['actorShadow'];
    assert.ok(shadow);
    assert.equal(shadow.x,99);assert.equal(shadow.y,191);assert.equal(shadow.zIndex,199.75);
    assert.ok(world['objects'].children.includes(shadow));
    assert.equal(world.moveSprite('preview-hero',{x:130,y:170},250),true);
    assert.equal(shadow.x,129);assert.equal(shadow.y,241);assert.equal(shadow.zIndex,249.75);
    assert.equal(world['sprites'].get('preview-hero').zIndex,250);
    // A raised hill lowers the sprite's visual feet without changing its
    // ground-depth sort coordinate. The shadow must stay at the boots.
    assert.equal(world.moveSprite('preview-hero',{x:130,y:134},250),true);
    assert.equal(shadow.x,129);assert.equal(shadow.y,205);
    assert.equal(shadow.zIndex,249.75);
    assert.equal(world['sprites'].get('preview-hero').zIndex,250);
  }finally{world.destroy();globalThis.document=oldDocument;}
  assert.ok(calls.includes('destroy'));
});


test('actual Build26 hill projection places foot shadow on raised terrain, not below it',()=>{
  const feet=project({u:7,v:9.5}); // heightAt() hill crest: 36 world pixels
  const pose=captureLegacyHero({s:{started:true,worldVersion:6,worldX:feet.x,worldY:feet.y}});
  assert.ok(pose);
  const visibleFeetY=pose.spriteTopLeft.y+80;
  assert.ok(Math.abs((pose.depthY-visibleFeetY)-36)<1e-6);
  const shadow=contactShadowPlacement(feet.x,visibleFeetY,pose.depthY);
  assert.equal(shadow.y,visibleFeetY-9);
  assert.equal(shadow.zIndex,pose.depthY-0.25);
  assert.ok(shadow.y<pose.depthY-9,'shadow must rise with the hero on the hill');
});
