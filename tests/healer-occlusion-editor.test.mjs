import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const require=createRequire(import.meta.url);
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
const codec=require('../qa/occlusion-editor/mask-codec.js');
const renderer=require('../healer/foreground-alpha.js');
const layout=require('../indoor-layouts.js').healer;
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const original=fileURLToPath(new URL('../healer/healer-house-v1.webp',import.meta.url));
globalThis.Path2D=Path2D;

test('alpha export retains transparent holes, edge translucency and native-pixel coordinates',()=>{
 const c=createCanvas(4,2),g=c.getContext('2d'),d=g.createImageData(4,2);
 for(const [p,a] of [[1,255],[2,255],[3,96],[5,13],[7,255]])d.data[p*4+3]=a;
 assert.deepEqual(codec.encode(d),[1,2,255,3,1,96,5,1,13,7,1,255]);
 const restored=renderer.decodeMask({width:4,height:2,runs:codec.encode(d)},createCanvas);
 const output=restored.getContext('2d').getImageData(0,0,4,2).data;
 for(let p=0;p<8;p++)assert.equal(output[p*4+3],d.data[p*4+3]);
 assert.deepEqual(codec.position({clientX:243,clientY:280},{left:15,top:20,width:400,height:400},
  {width:1122,height:1402,scale:2,panX:0,panY:0}),{x:575,y:731});
});

test('reviewed exported mask replaces only alpha, with original painting RGB and independent foot depth',async()=>{
 const image=await loadImage(original);
 const x=830,y=555,w=12,h=12,p=5+5*w;
 globalThis.WillowmereHealerMaskEdits={version:1,original:[1122,1402],masks:{
  'stone-alcove-wall-face':{x,y,width:w,height:h,depth:671,runs:[p,1,255]}
 }};
 try{
  const cutouts=renderer.create(image,layout.cutouts,createCanvas);
  assert.equal(cutouts.length,28);
  const wall=cutouts.find(part=>part.id==='stone-alcove-wall-face');
  assert.deepEqual({x:wall.x,y:wall.y,depth:wall.depth},{x,y,depth:671});
  const crop=wall.canvas.getContext('2d');
  assert.equal(crop.getImageData(5,5,1,1).data[3],255);
  assert.equal(crop.getImageData(4,5,1,1).data[3],0);
  const source=createCanvas(image.width,image.height),sg=source.getContext('2d');sg.drawImage(image,0,0);
  assert.deepEqual(Array.from(crop.getImageData(5,5,1,1).data),Array.from(sg.getImageData(835,560,1,1).data));
  assert(renderer.canDraw(wall,{x:835,y:660}),'hero behind receives actual painted alpha');
  assert(!renderer.canDraw(wall,{x:835,y:750}),'hero in front never receives stone pixels');
 }finally{delete globalThis.WillowmereHealerMaskEdits;}
});

test('editor exposes real source-size alpha tools, mobile touch, hero depth preview and downloadable patches',()=>{
 const html=file('qa/occlusion-editor/index.html'),js=file('qa/occlusion-editor/editor.js');
 assert.match(html,/viewport-fit=cover/);
 for(const id of ['layer','brush','depth','frame','checker','pink','all','before','undo','redo','reset','export'])
  assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(html,/touch-action:none/);
 assert.match(js,/pointerdown/);assert.match(js,/pointermove/);assert.match(js,/pinchData/);
 assert.match(js,/getImageData\(0,0,e\.w,e\.h\)/);
 assert.match(js,/codec\.encode\(rgba\)/);
 assert.match(js,/engine\.canDraw\(piece,hero,290,257\)/);
 assert.match(js,/window\.WillowmereHealerMaskEdits=/);
 assert.doesNotMatch(js,/localStorage|fetch\(.+method:\s*['"]POST|\.writeFile/);
 assert.match(file('healer/index.html'),/script src="\.\/foreground-mask-edits\.js"/);
});
