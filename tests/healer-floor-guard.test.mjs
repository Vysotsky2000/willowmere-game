import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const require=createRequire(import.meta.url);
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const smart=require('../qa/occlusion-editor/smart-mask.js');
const renderer=require('../healer/foreground-alpha.js');
const layout=require('../indoor-layouts.js').healer;
const roomPath=fileURLToPath(new URL('../healer/healer-house-v1.webp',import.meta.url));

test('verified painted-floor zones never intersect any of the 28 live foreground alpha layers',async()=>{
 const guard=smart.makeGuard(1122,1402),image=await loadImage(roomPath);
 assert(guard.reduce((sum,v)=>sum+v,0)>200000,'large conservative stretches of exposed planks and rugs must be protected');
 const layers=renderer.create(image,layout.cutouts,createCanvas);
 assert.equal(layers.length,28);
 for(const p of layers){const {width:w,height:h}=p.canvas,rgba=p.canvas.getContext('2d').getImageData(0,0,w,h);
  let overlap=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(guard[(p.y+y)*1122+p.x+x]&&rgba.data[(y*w+x)*4+3])overlap++;
  assert.equal(overlap,0,`${p.id} is incorrectly opaque over confirmed floor`);
 }
 assert.equal(guard[720*1122+560],1,'central footpath is protected');
 assert.equal(guard[555*1122+830],0,'raised right stone wall must not be mislabeled floor');
 assert.equal(guard[548*1122+220],0,'fireplace wall and mantel must remain editable');
});

test('floor protection removes paint from any new alpha shape but retains actual masonry and fixture holes',()=>{
 const W=80,H=80,guard=new Uint8Array(W*H),c=createCanvas(W,H),q=c.getContext('2d');
 for(let y=42;y<76;y++)for(let x=3;x<75;x++)guard[y*W+x]=1;
 const outer=[[[5,5],[65,5],[65,70],[5,70]]];
 const holes=['M 20 20 L 30 20 L 30 32 L 20 32 Z'];
 const removed=smart.paintOutline(q,outer,{x:0,y:0,width:W,height:H},holes,guard,W);
 assert(removed>1000,'the generated polygon attempted to cover the protected floor');
 const alpha=(x,y)=>q.getImageData(x,y,1,1).data[3];
 assert.equal(alpha(12,14),255,'real wall remains fully opaque');
 assert.equal(alpha(25,25),0,'separate lantern/fixture hole remains transparent');
 assert.equal(alpha(20,62),0,'known floor stays transparent even after auto outlining');
});

test('auto-trace uses actual existing wall silhouettes, edge snapping and small reviewable corrections',()=>{
 const right=smart.fromPaths(renderer.OUTLINES['stone-alcove-wall-face']);
 const hearth=smart.fromPaths(renderer.OUTLINES['hearth-alcove-stone-wall']);
 assert.equal(right.length,1);
 assert.equal(hearth.length,2,'both raised-masonry returns are kept');
 assert(right[0].length>=12);
 assert.equal(smart.fromPaths(renderer.OUTLINES['right-wall-lantern']),null,'curved lantern must not be silently replaced by a rough polygon');
 const W=14,H=14,rgba=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=(y*W+x)*4;rgba[p]=rgba[p+1]=rgba[p+2]=x>=7?235:25;rgba[p+3]=255;}
 const snap=smart.snapEdge(rgba,W,H,5,6,new Uint8Array(W*H),4);
 assert(snap.x>=4&&snap.x<=8&&snap.y>=2&&snap.y<=10);
 const blocked=new Uint8Array(W*H);blocked[6*W+7]=1;
 const guarded=smart.snapEdge(rgba,W,H,7,6,blocked,0);
 assert.equal(guarded,null,'known floor cannot be selected as an opaque auto-trace point');
});

test('tapped floor proposal is radius-bounded and requires explicit approval; protection exports losslessly',()=>{
 const W=12,H=10,data=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const p=(y*W+x)*4,v=x<6?80:200;data[p]=data[p+1]=data[p+2]=v;data[p+3]=255;
 }
 const picked=smart.suggestFloor(data,W,H,2,4,20,20);
 assert(picked.length>30);
 assert(picked.every(idx=>idx%W<6),'no similarly shaded stone from across a sharp boundary should enter the floor suggestion');
 const custom=new Uint8Array(W*H);for(const idx of picked)custom[idx]=1;
 const restored=smart.decodeBinary(new Uint8Array(W*H),smart.encodeBinary(custom));
 assert.deepEqual(restored,custom);
 assert.throws(()=>smart.decodeBinary(new Uint8Array(10),[9,5]),/Invalid protected-floor run/);
});

test('mobile editor includes polygon taps, magnifier, explicit floor review, 1-pixel nudges and export guard',()=>{
 const html=readFileSync(new URL('../qa/occlusion-editor/index.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../qa/occlusion-editor/editor.js',import.meta.url),'utf8');
 for(const id of ['auto-outline','apply-outline','snap-points','nudge-up','nudge-down','nudge-left','nudge-right','pixel-add','pixel-erase','show-floor','confirm-floor','cancel-floor'])
  assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(js,/drawLoupe/);assert.match(js,/insertAtEdge/);
 assert.match(js,/smart\.paintOutline/);assert.match(js,/smart\.protectAlpha/);
 assert.match(js,/smart\.suggestFloor/);assert.match(js,/smart\.encodeBinary\(userFloor\)/);
 assert.match(js,/const blocked=smart\.paintOutline/);
 assert.match(html,/script src="\.\/smart-mask\.js"/);
});
