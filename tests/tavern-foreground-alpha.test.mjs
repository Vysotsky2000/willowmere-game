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

test('all four Tavern tables keep the hero’s boots visible at their front footing',async()=>{
 const movement=require('../tavern/tavern-movement.js');
 const art=await loadImage(raster),layers=f.makeLayers(art,createCanvas);
 const atlas=await loadImage(new URL('../assets/hero-walk-leather-v2.webp',import.meta.url).pathname);
 const h=290,sw=atlas.width/4,sh=atlas.height/3,w=h*sw/sh;
 const tables=[
  ['northwest-table',[183,194,205,216,227],978,[943,958],{x:352,y:710}],
  ['northeast-table',[716,727,738,749,760],1040,[980,997],{x:583,y:720}],
  ['southwest-table',[223,234,245,256,267],1344,[1281,1300],{x:389,y:1105}],
  ['round-table',[806,817,828],1275,[1217,1223],{x:860,y:1090}],
 ];
 for(const [id,axes,y,[low,high],side] of tables){
  const piece=layers.find(p=>p.id===id);
  assert(movement.walkable(side.x,side.y),id+' keeps its side approach');
  assert(f.canDraw(piece,side),id+' still goes in front of an actor on its far side');
  for(const x of axes){
   const hero={x,y};assert(movement.walkable(x,y),id+' front approach');
   for(let i=0;i<100;i++)if(!movement.move(hero,0,-3))break;
   assert(hero.y>=low&&hero.y<=high,id+' stops at the painted footing');
   assert.equal(movement.findPath({x,y},{x,y:hero.y-18}),null,id+' prevents taps into the table');
   for(const frame of [0,1,2]){
    const g=createCanvas(180,40).getContext('2d');
    g.drawImage(atlas,frame*sw,2*sh,sw,sh,90-w/2,40-h,w,h);
    const boot=g.getImageData(0,0,180,40).data;
    assert(boot.some((a,i)=>i%4===3&&a>=200));
    g.clearRect(0,0,180,40);
    if(f.canDraw(piece,hero))g.drawImage(piece.canvas,piece.x-Math.round(x)+90,piece.y-Math.round(hero.y)+40);
    const mask=g.getImageData(0,0,180,40).data;
    assert(!boot.some((a,i)=>i%4===3&&a>=200&&mask[i]>=225),id+' cuts the visible boot at x='+x+' on frame '+frame);
   }
  }
 }
});
