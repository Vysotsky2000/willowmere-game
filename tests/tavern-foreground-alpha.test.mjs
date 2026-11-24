import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const f=require('../tavern/foreground-alpha.js');
const raster=fs.readFileSync(new URL('../tavern/tavern-interior-v1.webp',import.meta.url));
const get=(ctx,x,y)=>ctx.getImageData(x,y,1,1).data[3];

test('Tavern silhouettes preserve native object colors and leave walked floor and negative spaces clear',async()=>{
 assert.equal(crypto.createHash('sha256').update(raster).digest('hex'),'2609d75c3e72fbd1980d52ff85b360591fa2407827bfd30358851e8a853cb132');
 const art=await loadImage(raster),ls=f.makeLayers(art,createCanvas);
 assert.deepEqual([art.width,art.height],[1024,1536]);
 assert.equal(ls.length,32);
 const c=createCanvas(1024,1536),src=c.getContext('2d');src.drawImage(art,0,0);
 const reference=src.getImageData(0,0,1024,1536).data;
 for(const part of ls){
  const {canvas,x,y,id}=part, g=canvas.getContext('2d');
  assert.ok(canvas.width<1024||canvas.height<1536,id+' is not the room bitmap');
  const pix=g.getImageData(0,0,canvas.width,canvas.height).data;
  let opaque=0,clear=0;
  for(let i=0;i<pix.length;i+=4){
   if(!pix[i+3])clear++;
   if(pix[i+3]!==255)continue;
   const n=i/4,j=4*((Math.floor(n/canvas.width)+y)*1024+n%canvas.width+x);
   assert.ok(pix[i]===reference[j]&&pix[i+1]===reference[j+1]&&pix[i+2]===reference[j+2],id+' must preserve source RGB');
   opaque++;
  }
  assert.ok(opaque>100&&clear>100,id+' has both real paint and transparent surroundings');
 }
 const mask=createCanvas(1024,1536),g=mask.getContext('2d');
 f.drawMask(g,ls);
 // Wide independently reviewed true-floor spans: center traffic, the open
 // north aisle, and floor before/between table groups; no silhouette edge.
 for(const [l,t,r,b] of [[342,631,591,1019],[281,484,946,592],[245,390,551,483],[379,1021,650,1289],[374,1300,402,1351]]){
  const d=g.getImageData(l,t,r-l,b-t).data;
  for(let i=3;i<d.length;i+=4)assert.equal(d[i],0,`floor at ${l+(i-3)/4%(r-l)},${t+Math.floor((i-3)/4/(r-l))}`);
 }
 for(const [x,y] of [[668,461],[780,468],[895,464],[118,910],[309,907],[207,939],[743,986],[630,945],[874,940],[741,1255],[687,1184],[879,1223]])assert.equal(get(g,x,y),0,`open gap at ${x},${y}`);
 for(const [x,y] of [[130,279],[135,456],[211,459],[93,570],[240,161],[305,172],[604,280],[674,317],[930,245],[665,392],[780,398],[895,396],[204,785],[108,790],[760,820],[622,825],[245,1140],[789,1101],[928,1270],[512,1400]])assert.equal(get(g,x,y),255,`painted object at ${x},${y}`);
 const piece=id=>ls.find(l=>l.id===id);
 assert.equal(f.canDraw(piece('hearth-masonry'),{x:257,y:455}),true);
 assert.equal(f.canDraw(piece('hearth-masonry'),{x:257,y:575}),false);
 assert.equal(f.canDraw(piece('northeast-table'),{x:645,y:930}),true);
 assert.equal(f.canDraw(piece('northeast-table'),{x:645,y:1020}),false);
});
