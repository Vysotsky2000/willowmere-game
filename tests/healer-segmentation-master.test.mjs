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
const geometry=require('../indoor-geometry.js').create(layout);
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
 assert.deepEqual(ids.sort(),['hearth-alcove-cap-beam','hearth-alcove-stone-wall','stone-alcove-wall-face'].sort());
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
 assert.equal(alpha(edits.masks['hearth-alcove-stone-wall'],311,680),255,'ivy-covered masonry joins the right hearth jamb');
 assert.equal(alpha(edits.masks['hearth-alcove-stone-wall'],310,715),255,'no slit in the stone join');
 assert.equal(alpha(edits.masks['stone-alcove-wall-face'],838,420),255,'real timber below the overhead beam completes the join');
 assert.equal(alpha(edits.masks['stone-alcove-wall-face'],788,582),0,'keep uncertain ground below the wall transparent');
});

test('overlay is sourced solely from original art and hides the hero only at intended foot depth',async()=>{
 const image=await loadImage(painter);
 globalThis.WillowmereHealerMaskEdits=edits;
 let layers;
 try{layers=renderer.create(image,layout.cutouts,createCanvas);}finally{delete globalThis.WillowmereHealerMaskEdits;}
 assert.equal(layers.length,layout.cutouts.length,'each cutout keeps its own independent depth');
 const byId=new Map(layers.map(p=>[p.id,p]));
 const original=createCanvas(image.width,image.height),g=original.getContext('2d');g.drawImage(image,0,0);
 for(const [name,x,y] of [['stone-alcove-wall-face',840,550],['stone-alcove-wall-face',838,420],['hearth-alcove-stone-wall',286,605],['hearth-alcove-stone-wall',310,715],['hearth-alcove-cap-beam',220,543],['right-upper-beam',1100,394]]){
  const p=byId.get(name),a=p.canvas.getContext('2d').getImageData(x-p.x,y-p.y,1,1).data;
  assert.equal(a[3],255,name);
  assert.deepEqual(Array.from(a),Array.from(g.getImageData(x,y,1,1).data),name+' preserves original paint RGB');
 }
 const right=byId.get('stone-alcove-wall-face');
 assert(renderer.canDraw(right,{x:835,y:660}),'raised stone hides a hero behind it');
 assert(!renderer.canDraw(right,{x:835,y:755}),'hero standing in front is visible');
 assert(!renderer.canDraw(right,{x:940,y:660}),'hero beside masonry must not be clipped');
 assert(!byId.has('wall-door-barricade'),'painted back door is present only in the original base');
 assert(!layout.solids.some(p=>p.id.includes('door')),'no door-specific collision shape');
 assert(!geometry.walkable(800,203),'remote back wall still excludes boots');
 assert(geometry.walkable(786,319),'Alden quest approach remains walkable');
});

test('walking across the inner stone seams keeps masonry opaque until the outer supports',async()=>{
 const image=await loadImage(painter);
 globalThis.WillowmereHealerMaskEdits=edits;
 let layers;
 try{layers=renderer.create(image,layout.cutouts,createCanvas);}finally{delete globalThis.WillowmereHealerMaskEdits;}
 const byId=new Map(layers.map(p=>[p.id,p]));
 const cases=[
  [['hearth-alcove-stone-wall','hearth-alcove-cap-beam'],[[389,739],[393,739]],[463,665]],
  [['stone-alcove-wall-face'],[[748,650],[739,650]],[690,650]],
  [['stone-alcove-wall-face'],[[913,530],[919,530]],[940,530]],
 ];
 for(const [ids,behind,beside] of cases){
  assert(geometry.walkable(...beside),`keep visible floor reachable at ${beside}`);
  for(const id of ids){
   const layer=byId.get(id);
   for(const [x,y] of behind)assert(renderer.canDraw(layer,{x,y}),`${id} must stay in front at ${x},${y}`);
   assert(!renderer.canDraw(layer,{x:beside[0],y:beside[1]}),`${id} must not sever an aisle-side cloak or sword`);
  }
 }
 const support=byId.get('right-support');
 assert(!geometry.walkable(405,739),'the former wrong-side pose is now physically inside the upright');
 for(const x of [739,748])assert(renderer.canDraw(support,{x,y:650}),'the right upright and its wall must both hide the torso behind them');
 assert(!renderer.canDraw(support,{x:690,y:650}),'do not extend post depth into the aisle');
 assert(renderer.canDraw(support,{x:690,y:615}),'keep the post at its normal depth for aisle-side boots');
 assert(!renderer.canDraw(support,{x:690,y:755}),'floor in front of the post stays visually in front');
});
