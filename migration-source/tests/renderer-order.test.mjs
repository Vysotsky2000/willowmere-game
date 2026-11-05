import test from 'node:test';
import assert from 'node:assert/strict';
import {PixiWorldPreview} from '../build/typed/renderer/pixi-world.js';

class Container {children=[];x=0;y=0;sortableChildren=false;
  addChild(...children){this.children.push(...children)}
  removeChildren(){this.children=[]}
}
class Sprite {constructor(texture){this.texture=texture;this.x=0;this.y=0;this.width=0;this.height=0;this.zIndex=0;this.scale={x:1,y:1}}}
class Application{stage=new Container();canvas={style:{}};renderer={resize(){}};async init(){}destroy(){}}
class Rectangle {constructor(x,y,width,height){Object.assign(this,{x,y,width,height})}}
class Texture {constructor(options){this.source=options.source;this.frame=options.frame}static from(canvas){return {source:canvas,width:canvas.width,height:canvas.height}}}
const pixi={Application,Container,Sprite,Rectangle,Texture,Assets:{async load(){return {source:{},width:800,height:600}}}};
const sprite=(id,layer,depthY)=>({id,layer,depthY,url:'./assets/test.webp',worldPosition:{x:0,y:0},size:{x:50,y:50}});

test('bridge parapet and actor share depth-sorted layer, deck stays underneath',async()=>{
 const renderer=new PixiWorldPreview(pixi);
 await renderer.initialize({appendChild(){}},393,852);
 await renderer.setSnapshot({sprites:[sprite('deck','bridge',800),sprite('front','overlay',1159),sprite('actor','actor',1000)],lights:[]});
 assert.equal(renderer['objects'].sortableChildren,true);
 assert.deepEqual(renderer['objects'].children.map(x=>x.zIndex).sort((a,b)=>a-b),[1000,1159]);
 assert.equal(renderer['foreground'].children.length,0,'Fixed foreground overlay would mask near-bank actors');
 assert.equal(renderer['bridge'].children.length,1);
 assert.equal(renderer.moveSprite('actor',{x:10,y:10},1300),true);
 const actor=renderer['objects'].children.find(x=>x.zIndex===1300);
 assert.ok(actor,'moving in front of the parapet must change actor world depth');
 renderer.destroy();
});

test('light masks use documented PixiJS v8 Texture.from(canvas) and remain behind architecture',async()=>{
 const renderer=new PixiWorldPreview(pixi);
 await renderer.initialize({appendChild(){}},393,852);
 // This is a texture API contract test, not a GPU runtime test.
 const savedDocument=globalThis.document;
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})};
 try{
  await renderer.setSnapshot({sprites:[sprite('front','overlay',1159),sprite('hero','actor',1030)],lights:[{id:'lamp',position:{x:90,y:90},radius:60,intensity:.25,color:0xffcc88,occluders:[]}]});
  assert.equal(renderer['lightLayer'].children.length,1);
  assert.equal(renderer['objects'].children.length,2);
  assert.equal(renderer['lightLayer'].children[0].blendMode,'add');
 }finally{globalThis.document=savedDocument;renderer.destroy()}
});
