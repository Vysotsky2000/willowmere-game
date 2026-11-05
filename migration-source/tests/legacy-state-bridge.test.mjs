import test from 'node:test';import assert from 'node:assert/strict';
import {captureLegacyHero,facingFromVector} from '../build/typed/engine/legacy-state-bridge.js';
import {PixiWorldPreview} from '../build/typed/renderer/pixi-world.js';
const source={s:{started:true,worldVersion:6,worldX:1500,worldY:1040},explore:{facing:'nw',moving:true,walked:23}};
test('read-only Build 26 character capture respects pose, view and source state',()=>{
 const before=JSON.stringify(source);const p=captureLegacyHero(source);
 assert.equal(p?.facing,'nw');assert.equal(p?.mirror,true);
 assert.equal(p?.frame.y,Math.floor(793/2));assert.equal(p?.frame.x,Math.floor(3*1983/8));
 assert.equal(p?.depthY,1040);assert.ok(p.spriteTopLeft.y<1040);
 assert.equal(JSON.stringify(source),before,'bridge may never mutate Build26 gameplay');
 assert.equal(captureLegacyHero({s:{started:false,worldVersion:6,worldX:0,worldY:0}}),null);
 assert.equal(captureLegacyHero({s:{started:true,worldVersion:5,worldX:0,worldY:0}}),null);
 assert.equal(captureLegacyHero({s:{started:true,worldVersion:6,worldX:NaN,worldY:0}}),null);
});
test('Pixi adapter swaps cached avatar frames, flips safely and does not reload atlas',async()=>{
 const calls=[];
 class Container{children=[];x=0;y=0;addChild(...c){this.children.push(...c);}removeChildren(){this.children=[];}}
 class Sprite{constructor(texture){this.texture=texture;this.x=0;this.y=0;this.width=0;this.height=0;this.zIndex=0;this.scale={x:1,y:1};}static from(canvas){return new Sprite({canvas})}}
 class Application{stage=new Container();canvas={style:{}};renderer={resize(){}};async init(){}destroy(){}}
 class Texture{constructor(opts){this.source=opts.source;this.frame=opts.frame;}}
 class Rectangle{constructor(x,y,width,height){Object.assign(this,{x,y,width,height})}}
 const pixi={Application,Container,Sprite,Texture,Rectangle,Assets:{async load(url){calls.push(url);return {source:{},width:1983,height:793,url};}}};
 const preview=new PixiWorldPreview(pixi);
 await preview.initialize({appendChild(){}},393,852);
 const sprite={id:'preview-hero',layer:'actor',url:'./assets/walk.webp',worldPosition:{x:0,y:0},size:{x:46,y:80},depthY:0};
 await preview.setSnapshot({sprites:[sprite],lights:[]});
 const p=captureLegacyHero(source);
 assert.ok(preview.setSpriteAtlasFrame('preview-hero',p.frame,p.mirror));
 assert.ok(preview.moveSprite('preview-hero',p.spriteTopLeft,p.depthY));
 const obj=preview['objects'].children[0];
 assert.equal(obj.scale.x<0,true);
 assert.equal(obj.x,p.spriteTopLeft.x+46);
 assert.equal(obj.zIndex,p.depthY);
 assert.equal(calls.length,1);
 assert.equal(preview.setSpriteAtlasFrame('preview-hero',{x:1980,y:0,width:100,height:100}),false);
 assert.ok(preview.setSpriteAtlasFrame('preview-hero',p.frame,false));
 assert.equal(obj.scale.x>0,true);
 assert.equal(calls.length,1);
 preview.destroy();
});

test('facing stays stable at zero-length waypoint and turns only on movement',()=>{
 assert.equal(facingFromVector(0,0,'nw'),'nw');
 assert.equal(facingFromVector(0,0,'ne'),'ne');
 assert.equal(facingFromVector(-3,-4,'se'),'nw');
 assert.equal(facingFromVector(3,-4,'nw'),'ne');
 assert.equal(facingFromVector(-3,4,'se'),'sw');
 assert.equal(facingFromVector(3,4,'nw'),'se');
 assert.equal(facingFromVector(NaN,0,'sw'),'sw');
});
