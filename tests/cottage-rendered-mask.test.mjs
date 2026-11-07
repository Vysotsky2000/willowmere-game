import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const layout=require('../forest-cottage/cottage-geometry.js');
const geometry=require('../indoor-geometry.js').create(layout);

const svg=fs.readFileSync(new URL('../forest-cottage/cottage-room-v1.svg',import.meta.url),'utf8');
const roomData=svg.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/)?.[1];
assert(roomData,'the original painted cottage must be present');
const roomPromise=loadImage(Buffer.from(roomData,'base64'));
const atlasPromise=loadImage(new URL('../assets/hero-walk-cloth-v2.webp',import.meta.url).pathname);
const marker=[236,5,245,255];

async function foregroundSample(hero,points){
 const room=await roomPromise;
 const canvas=createCanvas(1024,1536),ctx=canvas.getContext('2d');
 ctx.drawImage(room,0,0,1024,1536);
 ctx.fillStyle=`rgba(${marker[0]},${marker[1]},${marker[2]},1)`;
 ctx.fillRect(hero.x-127.5,hero.y-290,255,293);
 geometry.foreground(ctx,room,hero,290,255);
 return points.map(([x,y])=>[...ctx.getImageData(x,y,1,1).data]);
}

test('actual fireplace foreground never repaints planks along the former vertical clipping line',async()=>{
 const [floor1,floor2,iron]=await foregroundSample({x:214,y:755},
  [[190,620],[190,740],[140,620]]);
 assert.deepEqual(floor1,marker,'open floor beside the mantle must not erase hero pixels');
 assert.deepEqual(floor2,marker,'lower empty planks must not be repainted over the hero');
 assert.notDeepEqual(iron,marker,'original fireplace grille must still cover hero behind it');
});

test('actual chair painting leaves spindle and arm gaps transparent and respects front/back depth',async()=>{
 const [floor,spindle]=await foregroundSample({x:830,y:705},[[810,640],[903,655]]);
 assert.deepEqual(floor,marker,'empty gap to the left of chair backrest must stay clear');
 assert.notDeepEqual(spindle,marker,'a genuine wooden spindle covers the hero behind it');
 const [beside,arm]=await foregroundSample({x:735,y:835},[[766,738],[800,708]]);
 assert.deepEqual(beside,marker,'walking beside the chair must not trigger a floor patch');
 assert.notDeepEqual(arm,marker,'wooden arm still has its own foreground layer');
 const [chairFront]=await foregroundSample({x:950,y:915},[[925,790]]);
 assert.deepEqual(chairFront,marker,'when hero feet are in front, chair artwork must stay behind him');
});

test('four real walking frames retain every pixel outside the fireplace silhouette',async()=>{
 const [room,atlas]=await Promise.all([roomPromise,atlasPromise]);
 const sw=atlas.width/4,sh=atlas.height/3,w=290*sw/sh;
 for(let frame=0;frame<4;frame++){
  const canvas=createCanvas(1024,1536),ctx=canvas.getContext('2d');
  ctx.drawImage(room,0,0,1024,1536);
  ctx.drawImage(atlas,frame*sw,sh,sw,sh,214-w/2,755-290,w,290);
  const before=ctx.getImageData(183,580,22,172).data.slice();
  geometry.foreground(ctx,room,{x:214,y:755},290,255);
  const after=ctx.getImageData(183,580,22,172).data;
  assert.deepEqual(after,before,`walking pose ${frame} must not get a painted-floor cut across its cloak`);
 }
});
