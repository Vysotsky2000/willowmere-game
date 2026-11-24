import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const f=require('../forest-cottage/foreground-alpha.js');
const svg=fs.readFileSync(new URL('../forest-cottage/cottage-room-v1.svg',import.meta.url),'utf8');
const raw=Buffer.from(svg.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/)[1],'base64');
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const a=(g,x,y)=>g.getImageData(x,y,1,1).data[3];
const layer=(layers,id)=>layers.find(l=>l.id===id);

test('the Bellkeeper masks use isolated original native-size artwork',async()=>{
 const original=await loadImage(raw);
 assert.deepEqual([original.width,original.height],[1024,1536]);
 assert.equal(digest(raw),'0632d8012d894c3373b3242971c81e64b6af9862093f3b7b40b7a6ae6c504842');
 const ls=f.makeLayers(original,createCanvas),src=createCanvas(1024,1536);
 src.getContext('2d').drawImage(original,0,0);
 const reference=src.getContext('2d').getImageData(0,0,1024,1536).data;
 for(const item of ls){
  assert(item.canvas.width<1024||item.canvas.height<1536, item.id+' must not repaint the room');
  const g=item.canvas.getContext('2d'),pix=g.getImageData(0,0,item.canvas.width,item.canvas.height).data;
  let opaque=0,clear=0;
  for(let i=0;i<pix.length;i+=4){
   if(!pix[i+3])clear++;
   if(pix[i+3]!==255)continue;
   const n=i/4,x=n%item.canvas.width+item.x,y=Math.floor(n/item.canvas.width)+item.y,j=4*(y*1024+x);
   assert.ok(pix[i]===reference[j]&&pix[i+1]===reference[j+1]&&pix[i+2]===reference[j+2],item.id+' alters opaque source RGB');
   opaque++;
  }
  assert.ok(opaque>100&&clear>100,item.id+' must include source object and real alpha');
 }
 const debug=createCanvas(1024,1536),g=debug.getContext('2d');
 f.drawMask(g,ls);
 // Conservative clear regions, reviewed directly on the original. These
 // boxes deliberately leave a margin at actual material transition pixels.
 for(const [l,t,r,b] of [
  [297,550,730,861],[240,888,790,1213],[237,1232,374,1394],[638,1282,879,1404],
  [464,1364,547,1492],[215,590,303,870],[237,1066,400,1197]
 ]){
  const d=g.getImageData(l,t,r-l,b-t).data;
  for(let i=3;i<d.length;i+=4)assert.equal(d[i],0,`verified floor or open threshold in foreground at ${l+(i-3)/4%(r-l)},${t+Math.floor((i-3)/4/(r-l))}`);
 }
 for(const [x,y] of [[881,680],[885,681],[902,681],[800,810],[808,839],[803,860],[191,668],[96,1180],[193,1260],[502,1410]])assert.equal(a(g,x,y),0,`air at ${x},${y}`);
 for(const [x,y] of [[130,756],[178,759],[877,610],[873,703],[856,778],[856,874],[142,1071],[173,1233],[900,1175],[509,1305]])assert.equal(a(g,x,y),255,`object at ${x},${y}`);
 assert.equal(f.canDraw(layer(ls,'fireplace'),{x:210,y:740}),true);
 assert.equal(f.canDraw(layer(ls,'fireplace'),{x:210,y:905}),false);
 assert.equal(f.canDraw(layer(ls,'rocking-chair-back'),{x:824,y:747}),true);
 assert.equal(f.canDraw(layer(ls,'rocking-chair-body'),{x:828,y:904}),false);
});
