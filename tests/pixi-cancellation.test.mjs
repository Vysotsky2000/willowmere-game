import test from 'node:test';
import assert from 'node:assert/strict';
import {PixiWorldPreview} from '../dist/build/typed/renderer/pixi-world.js';
class Container{children=[];x=0;y=0;sortableChildren=false;addChild(...items){this.children.push(...items)}removeChildren(){this.children=[]}}
class Sprite{constructor(texture){this.texture=texture;this.scale={x:1,y:1}}}
class Application{stage=new Container();canvas={style:{}};renderer={resize(){}};async init(){}destroy(){}}
class Rectangle{constructor(x,y,width,height){Object.assign(this,{x,y,width,height})}}
class Texture{constructor(opts){Object.assign(this,opts)}static from(canvas){return {source:canvas,width:canvas.width,height:canvas.height}}}
const scene=(url)=>({sprites:[{id:'hero',url,worldPosition:{x:100,y:80},size:{x:30,y:60},depthY:140,layer:'actor'}],lights:[]});
const texture={source:{},width:300,height:300};
function createWorld(load){return new PixiWorldPreview({Application,Container,Sprite,Rectangle,Texture,Assets:{load}})}
test('pre-aborted scene never attempts to decode artwork',async()=>{
 let calls=0;const world=createWorld(async()=>{calls++;return texture});
 await world.initialize({appendChild(){}},393,852);
 const c=new AbortController();c.abort();
 await assert.rejects(world.setSnapshot(scene('./assets/one.webp'),{signal:c.signal}),{name:'AbortError'});
 assert.equal(calls,0);assert.equal(world.spriteCount,0);
 world.destroy();
});
test('abort during texture decoding leaves the currently displayed village intact',async()=>{
 let release;
 const world=createWorld(url=>url.endsWith('one.webp')?Promise.resolve(texture):new Promise(resolve=>{release=()=>resolve(texture)}));
 await world.initialize({appendChild(){}},393,852);
 await world.setSnapshot(scene('./assets/one.webp'));
 const original=world['sprites'].get('hero');
 const c=new AbortController();const progress=[];
 const pending=world.setSnapshot(scene('./assets/two.webp'),{signal:c.signal,onProgress:(count,total)=>progress.push([count,total])});
 await Promise.resolve();c.abort();release();
 await assert.rejects(pending,{name:'AbortError'});
 assert.equal(world.spriteCount,1);assert.equal(world['sprites'].get('hero'),original);
 assert.deepEqual(progress,[[0,1]]);
 world.destroy();
});
test('texture-loading progress counts unique decoded images, with bounded concurrency',async()=>{
 const urls=[];let active=0,max=0;
 const world=createWorld(async(url)=>{urls.push(url);max=Math.max(max,++active);await Promise.resolve();active--;return texture});
 await world.initialize({appendChild(){}},393,852);
 const data={sprites:Array.from({length:8},(_,i)=>({...scene('./assets/'+i+'.webp').sprites[0],id:String(i)})),lights:[]};
 const counts=[];await world.setSnapshot(data,{onProgress:(a,b)=>counts.push([a,b])});
 assert.equal(world.spriteCount,8);assert.equal(counts.at(-1)?.[0],8);assert.equal(counts[0]?.[0],0);
 assert.ok(max<=4,`too many concurrent textures: ${max}`);
 world.destroy();
});
