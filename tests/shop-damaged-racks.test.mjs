import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const room=require('../shop/room-layout.js'), fore=require('../shop/foreground-alpha.js');
const root=p=>new URL('../'+p,import.meta.url);

test('two broken shop shelf bases stop feet without closing open aisles or existing interactions',()=>{
 assert.deepEqual([room.W,room.H],[1024,1024]);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(root('shop/village-outfitter-v1.webp'))).digest('hex'),'31c6f029f647e53009471e7ac6ec95f37577c2555e18ee23ec0edc604a8dcf30');
 assert.equal(room.racks.length,2);
 for(const rack of room.racks){
  const x=rack.x+rack.w/2;
  assert.equal(room.walkable(x,rack.feet-5),false);
  assert.equal(room.walkable(x,rack.y+30),true);
  const start={x,y:rack.feet+60},target={x,y:rack.feet-55},path=room.findPath(start,target);
  assert.ok(path.length>1,'tap crosses around, not through, each shelf');
  let last=start;
  for(const next of path){assert(room.segmentOpen(last.x,last.y,next.x,next.y));last=next;}
  assert.deepEqual(last,target);
 }
 assert(room.segmentOpen(512,475,512,945),'main spine stays direct');
 for(const point of room.points){
  assert.equal(room.nearest(point).id,point.id);
  assert.deepEqual(room.findPath(room.spawn,point).at(-1),point);
 }
});

test('each empty shelf is true alpha and draws exactly once on the correct side of the walking hero',async()=>{
 const racks=await Promise.all(room.racks.map(async rack=>{
  const source=fs.readFileSync(root('shop/'+rack.file));assert.deepEqual(source,fs.readFileSync(root('dist/shop/'+rack.file)));
  const raster=source.toString('utf8').match(/href="data:image\/webp;base64,([A-Za-z0-9+/=]+)"/);
  assert.ok(raster,'browser SVG envelope contains exact WebP bytes');
  const embedded=Buffer.from(raster[1],'base64');
  const expected=rack.id.endsWith('wide')?'5ef1589f3e28c8b5e82d17fccc5e4ee3150bd02a377833cfbdfdfe7d49d6be20':'8f9ff7653a0713c0e101c62a9a04b72f09a83f2e30e0ec910b8cc9a187208938';
  assert.equal(crypto.createHash('sha256').update(embedded).digest('hex'),expected);
  return {...rack,image:await loadImage(embedded)};
 }));
 for(const rack of racks){
  const g=createCanvas(1024,1024).getContext('2d');
  const x=Math.round(rack.x+rack.w/2),hole=Math.round(rack.y+rack.h*(rack.id.endsWith('wide')?.42:.27)),wood=Math.round(rack.y+rack.h*.76);
  fore.drawRack(g,rack);
  assert.equal(g.getImageData(x,hole,1,1).data[3],0,'real air between broken shelves');
  assert.ok(g.getImageData(x,wood,1,1).data[3]>200,'the lower surviving board is solid paint');
  assert.equal(g.getImageData(x,rack.feet+4,1,1).data[3],0,'asset has no floor at the feet');
  const render=y=>{
   g.clearRect(0,0,1024,1024);const hero={x,y};
   fore.drawRacks(g,[rack],hero,false);
   g.fillStyle='#ff00ff';g.fillRect(x-5,rack.y,10,rack.h);
   fore.drawRacks(g,[rack],hero,true);
   return [[...g.getImageData(x,hole,1,1).data],[...g.getImageData(x,wood,1,1).data]];
  };
  const magenta=[255,0,255,255], behind=render(rack.feet-1),front=render(rack.feet+1);
  assert.deepEqual(behind[0],magenta,'hero visible through broken opening');
  assert.notDeepEqual(behind[1],magenta,'board overlays hero behind');
  assert.deepEqual(front[1],magenta,'hero overlays board when in front');
  for(const y of [rack.feet-1,rack.feet,rack.feet+1]){
   let n=0;const context={drawImage(){n++;}};
   fore.drawRacks(context,[rack],{x,y},false);fore.drawRacks(context,[rack],{x,y},true);
   assert.equal(n,1);
  }
 }
 for(const dir of ['shop','dist/shop']){
  const html=fs.readFileSync(root(dir+'/index.html'),'utf8');
  assert.match(html,/What happened to the shelves\?/);
  assert.match(html,/Creatures smashed the shelves and took most of the stock\./);
  const paintHero=dir==='shop'?'  drawHero();':'WillowmereAppearance.draw';
  const behind=html.indexOf('drawRacks(g,racks,hero,false)');
  const actor=html.indexOf(paintHero,behind);
  assert.ok(behind>=0&&actor>behind);
  assert.ok(html.indexOf('drawRacks(g,racks,hero,true)')>actor);
 }
});
