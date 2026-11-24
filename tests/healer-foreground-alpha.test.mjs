import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const require=createRequire(import.meta.url);
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const {create,draw,OUTLINES}=require('../healer/foreground-alpha.js');
const layout=require('../indoor-layouts.js').healer;
const geometry=require('../indoor-geometry.js').create(layout);
const read=(p)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const imagePath=fileURLToPath(new URL('../healer/healer-house-v1.webp',import.meta.url));

let source,layers;
async function ensureLayers(){
 if(!source){source=await loadImage(imagePath);layers=create(source,layout.cutouts,createCanvas);}
 return layers;
}
function pixel(g,x,y){return Array.from(g.getImageData(x,y,1,1).data);}
function at(layer,x,y){return pixel(layer.canvas.getContext('2d'),x-layer.x,y-layer.y);}

test('all 28 genuine foreground objects, including both stone walls, are alpha-extracted',async()=>{
 const parts=await ensureLayers();
 assert.equal(layout.cutouts.length,28);
 assert.equal(parts.length,28);
 assert(OUTLINES['stone-alcove-wall-face']?.length>0);
 assert(parts.some(p=>p.id==='stone-alcove-wall-face'));
 assert.deepEqual(new Set(parts.map(p=>p.id)),new Set(layout.cutouts.map(p=>p.id)));
 for(const p of parts){
  const g=p.canvas.getContext('2d'),{width,height}=p.canvas;
  assert(width>0&&height>0,`${p.id}: nonempty canvas`);
  let clear=0,painted=0;
  const a=g.getImageData(0,0,width,height).data;
  for(let i=3;i<a.length;i+=4){if(a[i]===0)clear++;if(a[i]===255)painted++;}
  assert(painted>0,`${p.id}: must contain original painted pixels`);
  assert(clear>0,`${p.id}: must have genuine transparent pixels`);
  assert.equal(pixel(g,0,0)[3],0,`${p.id}: top-left crop corner must be transparent`);
  if(!p.id.startsWith('bottom-wall-'))
   assert.equal(pixel(g,width-1,height-1)[3],0,`${p.id}: opposite crop corner must be transparent`);
 }
});

test('shelf and broken-chair holes are transparent, while neighboring wood is opaque',async()=>{
 const parts=await ensureLayers();
 const byId=new Map(parts.map(p=>[p.id,p]));
 const tests=[
  ['broken-chair-right-full-silhouette',[820,1000],[822,974]],
  ['broken-chair-left-full-silhouette',[372,1077],[376,1100]],
  ['workbench-face',[912,712],[850,714]],
  ['medicine-shelf-front',[982,640],[974,543]],
  ['north-medicine-shelf-full-silhouette',[430,210],[470,171]],
  ['hearth-front',[320,710],[180,810]],
  ['hearth-alcove-stone-wall',[405,690],[370,685]],
  ['hearth-alcove-cap-beam',[405,548],[220,543]],
  ['stone-alcove-wall-face',[925,590],[840,550]]
 ];
 for(const [id,hole,opaque] of tests){
  assert.equal(at(byId.get(id),...hole)[3],0,`${id}: painted background must not fill the gap`);
  assert.equal(at(byId.get(id),...opaque)[3],255,`${id}: solid furniture must remain fully opaque`);
 }
});

test('right alcove stone conceals a hero standing behind, but not on the floor in front or beside it',async()=>{
 const parts=await ensureLayers(),wall=parts.find(p=>p.id==='stone-alcove-wall-face');
 assert(wall);
 const lantern=parts.find(p=>p.id==='right-wall-lantern'),herbs=parts.find(p=>p.id==='hanging-dried-herbs');
 assert.equal(at(wall,816,486)[3],0,'the lantern must be a hole, not duplicated as masonry');
 assert.equal(at(lantern,816,486)[3],255,'the separately extracted lantern retains its light');
 assert.equal(at(wall,875,500)[3],0,'the herbs must not be redrawn as part of the stone wall');
 assert(at(herbs,875,500)[3]>0,'the herbs have a separate alpha layer');
 assert.equal(lantern.depth,wall.depth,'mounted lantern must cover a hero behind this solid wall');
 assert.equal(herbs.depth,wall.depth,'wall-mounted plants must cover a hero behind this solid wall');
 assert.equal(geometry.walkable(835,660),false,'the adjoining wall and table enclose this space');
 assert.equal(geometry.walkable(895,795),true,'front floor remains walkable');
 assert.equal(at(wall,835,560)[3],255,'actual stonework is opaque');
 assert.equal(at(wall,835,647)[3],0,'wooden floor below the stone face is never replayed');
 const c=createCanvas(source.width,source.height),g=c.getContext('2d');
 g.fillStyle='#ff00ff';g.fillRect(815,410,40,400);
 draw(g,[wall],{x:835,y:660});
 assert.deepEqual(pixel(g,835,560),at(wall,835,560),'stone wall covers hero behind it');
 const front=createCanvas(source.width,source.height),fg=front.getContext('2d');
 fg.fillStyle='#ff00ff';fg.fillRect(815,410,40,400);
 draw(fg,[wall],{x:835,y:755});
 assert.deepEqual(pixel(fg,835,560),[255,0,255,255],'hero in front stays in front');
 const beside=[];draw({drawImage(){beside.push('covered');}},[wall],{x:940,y:660});
 assert.equal(beside.length,0,'wall may not sever hero cloak when boots stand beside its end');
});

test('the reported hero foot position is hidden by true painted masonry, not blocked by invisible collision',async()=>{
 const parts=await ensureLayers();
 assert.equal(geometry.walkable(286,621),true,'the newly removed line no longer blocks the approach beneath the upper beam');
 const wall=parts.find(p=>p.id==='hearth-alcove-stone-wall');
 const cap=parts.find(p=>p.id==='hearth-alcove-cap-beam');
 assert(wall&&cap);
 assert.equal(at(wall,286,605)[3],255,'actual stone should cover the misplaced lower body');
 assert.equal(at(cap,286,543)[3],255,'real timber must cover a hero behind the wall');
 const behind=createCanvas(source.width,source.height),g=behind.getContext('2d');
 g.fillStyle='#ff00ff';g.fillRect(260,340,52,300);
 draw(g,[wall,cap],{x:286,y:621},290,257);
 assert.deepEqual(pixel(g,286,605),at(wall,286,605),'stone hides hero standing behind it');
 const draws=[];
 draw({drawImage(canvas){draws.push(canvas)}},[wall,cap],{x:442,y:665},290,257);
 assert.equal(draws.length,0,'no cloak, sword, or arm may be clipped when boots are beside the wall');
 const front=createCanvas(source.width,source.height),gf=front.getContext('2d');
 gf.fillStyle='#ff00ff';gf.fillRect(260,340,52,460);
 draw(gf,[wall,cap],{x:286,y:800},290,257);
 assert.deepEqual(pixel(gf,286,605),[255,0,255,255],'wall may not cover hero standing in front');
});

test('foreground keeps the exact original paint colors at fully opaque pixels',async()=>{
 const parts=await ensureLayers();
 const original=createCanvas(source.width,source.height),g=original.getContext('2d');
 g.drawImage(source,0,0);
 const samples=[['stone-alcove-wall-face',835,560],['hearth-front',180,810],['bed-blanket',171,297],['workbench-face',850,714],['broken-chair-right-full-silhouette',822,974],['bottom-wall-left',300,1330],['bottom-wall-right',800,1300]];
 for(const [id,x,y] of samples){
  const layer=parts.find(p=>p.id===id),rgba=at(layer,x,y);
  assert.equal(rgba[3],255,`${id}: selected point must be opaque`);
  assert.deepEqual(rgba,pixel(g,x,y),`${id}: source color must remain unaltered`);
 }
});

test('feet-depth sorting preserves genuine foreground pixels and gaps at a shifted camera',async()=>{
 const parts=await ensureLayers();
 const table=parts.filter(p=>p.id==='workbench-face');
 assert.equal(geometry.walkable(850,665),false,'behind workbench is closed by its adjoining wall');
 assert.equal(geometry.walkable(895,795),true,'in front of workbench can be reached');
 assert.equal(geometry.walkable(850,718),false,'inside workbench is blocked');
 const room=createCanvas(source.width,source.height),original=room.getContext('2d');
 original.drawImage(source,0,0);
 for(const [offsetX,offsetY] of [[0,0],[71,109]]){
  const c=createCanvas(1122,1402),g=c.getContext('2d');
  g.translate(-offsetX,-offsetY);
  g.drawImage(source,0,0);
  // Magenta represents every part of an arbitrary animated hero pose.
  g.fillStyle='#ff00ff';g.fillRect(830,520,100,200);
  draw(g,table,{x:880,y:720},290,257);
  assert.deepEqual(pixel(g,850-offsetX,714-offsetY),pixel(original,850,714),
   'opaque workbench pixels cover a hero behind it without a camera offset');
  assert.deepEqual(pixel(g,912-offsetX,712-offsetY),[255,0,255,255],
   'hero remains visible through a genuine under-table opening');
  const front=createCanvas(1122,1402),gf=front.getContext('2d');
  gf.translate(-offsetX,-offsetY);
  gf.drawImage(source,0,0);gf.fillStyle='#ff00ff';gf.fillRect(830,520,100,200);
  draw(gf,table,{x:880,y:747},290,257);
  assert.deepEqual(pixel(gf,850-offsetX,714-offsetY),[255,0,255,255],
   'in-front hero is never covered by the table');
 }
});

test('treatment bench leaves a walker beside it whole and keeps the actual west foot and tabletop ground solid',async()=>{
 const parts=await ensureLayers(),table=parts.filter(p=>p.id==='workbench-face');
 assert(geometry.walkable(708,650),'western aisle is open beside the painted upper projection');
 assert(!geometry.walkable(708,714),'the protruding west foot itself stops boots');
 assert(geometry.walkable(685,714),'the side aisle still approaches the leg');
 assert(!geometry.walkable(850,665),'the sealed rear stays enclosed');
 assert(!geometry.walkable(890,758),'feet cannot enter the table from its front');
 assert(geometry.walkable(922,787),'floor at the front by the planter stays open');
 assert(geometry.walkable(990,790)&&!geometry.walkable(1016,745),'clear east approach and solid jug remain distinct');
 const c=createCanvas(1122,1402),g=c.getContext('2d');
 for(const hero of [{x:685,y:714},{x:990,y:710}]){
  g.fillStyle='#ff00ff';g.fillRect(698,575,307,160);
  draw(g,table,hero,290,257);
  assert.deepEqual(pixel(g,742,622),[255,0,255,255],'the projected table cannot cut a side-facing body');
  assert.deepEqual(pixel(g,965,620),[255,0,255,255],'do not paint over a hero positioned off the far side');
 }
 for(const y of [650,655,680,699]){
  g.fillStyle='#ff00ff';g.fillRect(698,575,307,160);
  draw(g,table,{x:709.6,y},290,257);
  assert.notDeepEqual(pixel(g,742,622),[255,0,255,255],'upper table still masks continuously with the adjoining timber');
 }
});

test('rendering integration never invokes the shared background-repaint cutout path',()=>{
 const html=read('healer/index.html');
 assert.match(html,/<script src="\.\/foreground-alpha\.js"><\/script>/);
 assert.match(html,/WillowmereHealerForeground\.create\(map,indoorLayout\.cutouts\)/);
 assert.match(html,/WillowmereHealerForeground\.draw\(g,foreground,hero,290,257\)/);
 assert.doesNotMatch(html,/geometry\.foreground\(/);
});
