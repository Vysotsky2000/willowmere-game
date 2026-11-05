import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {validateSceneSnapshot} from '../build/typed/renderer/scene-data.js';
import {PixiWorldPreview} from '../build/typed/renderer/pixi-world.js';
const scene=JSON.parse(fs.readFileSync('public/preview/scene-build26.json','utf8'));
test('eight frame river below bridge and foreground layer is registered',()=>{
 assert.deepEqual(validateSceneSnapshot(scene),[]);
 const water=scene.sprites.find(s=>s.id==='river-flow');
 assert.equal(scene.sprites.length,100);
 assert.equal(water.layer,'water');assert.equal(water.frames.length,8);
 for(const url of water.frames)assert.ok(fs.statSync('public/'+url.replace(/^\.\//,'')).size>200);
 assert.equal(scene.sprites.filter(s=>s.layer==='bridge').length,1);
 assert.equal(scene.sprites.filter(s=>s.layer==='overlay').length,1);
});
test('animated water frames advance without reloading or replacing old scene',async()=>{
 const calls=[];
 class Container{children=[];x=0;y=0;addChild(...c){this.children.push(...c)}removeChildren(){this.children=[]}}
 class Sprite{constructor(texture){this.texture=texture;}x=0;y=0;width=0;height=0;zIndex=0;static from(canvas){return new Sprite({canvas})}}
 class Application{stage=new Container();canvas={style:{}};renderer={resize(){}};async init(){}destroy(){}}
 class Texture{constructor(opts){this.source=opts.source;}}
 class Rectangle{constructor(x,y,w,h){}}
 const library={Application,Container,Sprite,Texture,Rectangle,Assets:{async load(url){calls.push(url);return {source:{},width:800,height:600,url};}}};
 const game=new PixiWorldPreview(library);
 await game.initialize({appendChild(){}},393,852);
 const s=scene.sprites.find(x=>x.id==='river-flow');
 await game.setSnapshot({sprites:[s],lights:[]});
 assert.equal(calls.length,8);
 const original=game['water'].children[0];
 game.render(0,{x:0,y:0});assert.equal(original.texture.url,s.frames[0]);
 game.render(260,{x:100,y:300});assert.equal(original.texture.url,s.frames[2]);
 assert.equal(game['water'].x,-100);
 assert.equal(game.spriteCount,1);
 assert.equal(game.moveSprite('river-flow',{x:20,y:40},10),true);
 assert.equal(original.x,20);
 game.destroy();
});
