import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createContext,Script} from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url);
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const get=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const ctx=createContext({window:{}});
new Script(get('healer/foreground-mask-edits.js')).runInContext(ctx);
const edits=ctx.window.WillowmereHealerMaskEdits;
const renderer=require('../healer/foreground-alpha.js');
const layout=require('../indoor-layouts.js').healer;
const floor=require('../qa/occlusion-editor/smart-mask.js').makeGuard(1122,1402);
const painter=fileURLToPath(new URL('../healer/healer-house-v1.webp',import.meta.url));

function materializeRuns(edit){
 const arr=new Uint8Array(edit.width*edit.height);
 for(let i=0;i<edit.runs.length;i+=3){
  const [start,count,value]=edit.runs.slice(i,i+3);
  assert(Number.isInteger(start)&&Number.isInteger(count)&&Number.isInteger(value));
  assert(start>=0&&count>0&&start+count<=arr.length&&value>=1&&value<=255);
  arr.fill(value,start,start+count);
 }
 return arr;
}
const alpha=(edit,x,y,arr=materializeRuns(edit))=>arr[(y-edit.y)*edit.width+x-edit.x];

test('reviewed native-pixel master overrides are bounded and floor-safe',()=>{
 assert.deepEqual(Array.from(edits.original),[1122,1402]);
 const ids=Object.keys(edits.masks);
 assert.deepEqual(ids.sort(),['hearth-alcove-cap-beam','hearth-alcove-stone-wall','stone-alcove-wall-face','wall-door-barricade'].sort());
 for(const [name,m] of Object.entries(edits.masks)){
  assert(m.x>=0&&m.y>=0&&m.x+m.width<=1122&&m.y+m.height<=1402,name);
  const a=materializeRuns(m);
  let count=0;
  for(let y=0;y<m.height;y++)for(let x=0;x<m.width;x++){
   if(a[y*m.width+x]){count++;assert.equal(floor[(m.y+y)*1122+m.x+x],0,name+' intersects verified floor');}
  }
  assert(count>10,name+' must be a real painted object mask');
 }
 assert.equal(alpha(edits.masks['stone-alcove-wall-face'],840,550),255);
 assert.equal(alpha(edits.masks['stone-alcove-wall-face'],835,647),undefined);
 assert.equal(alpha(edits.masks['hearth-alcove-stone-wall'],286,605),255);
 assert.equal(alpha(edits.masks['hearth-alcove-cap-beam'],220,543),255);
 assert.equal(edits.masks['wall-door-barricade'].depth,0,'unreachable boarded door is never a foreground occluder');
});

test('overlay is sourced solely from original art and hides the hero only at intended foot depth',async()=>{
 const image=await loadImage(painter);
 globalThis.WillowmereHealerMaskEdits=edits;
 let layers;
 try{layers=renderer.create(image,layout.cutouts,createCanvas);}finally{delete globalThis.WillowmereHealerMaskEdits;}
 assert.equal(layers.length,layout.cutouts.length,'each cutout keeps its own independent depth');
 const byId=new Map(layers.map(p=>[p.id,p]));
 const original=createCanvas(image.width,image.height),g=original.getContext('2d');g.drawImage(image,0,0);
 for(const [name,x,y] of [['stone-alcove-wall-face',840,550],['hearth-alcove-stone-wall',286,605],['hearth-alcove-cap-beam',220,543]]){
  const p=byId.get(name),a=p.canvas.getContext('2d').getImageData(x-p.x,y-p.y,1,1).data;
  assert.equal(a[3],255,name);
  assert.deepEqual(Array.from(a),Array.from(g.getImageData(x,y,1,1).data),name+' preserves original paint RGB');
 }
 const right=byId.get('stone-alcove-wall-face');
 assert(renderer.canDraw(right,{x:835,y:660}),'raised stone hides a hero behind it');
 assert(!renderer.canDraw(right,{x:835,y:755}),'hero standing in front is visible');
 assert(!renderer.canDraw(right,{x:940,y:660}),'hero beside masonry must not be clipped');
 const door=byId.get('wall-door-barricade');
 assert(!renderer.canDraw(door,{x:800,y:190}),'blocked door never replays art over hero');
});