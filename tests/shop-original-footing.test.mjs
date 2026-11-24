import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const room=require('../shop/room-layout.js');
const renderer=require('../shop/foreground-alpha.js');
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const bytes=readFileSync(new URL('../shop/village-outfitter-v1.webp',import.meta.url));
const expected='31c6f029f647e53009471e7ac6ec95f37577c2555e18ee23ec0edc604a8dcf30';
const art=await loadImage(bytes);
const layers=renderer.makeLayers(art,createCanvas);
const by=Object.fromEntries(layers.map(p=>[p.id,p]));
const pixel=(g,x,y)=>[...g.getImageData(x,y,1,1).data];
const alpha=(p,x,y)=>pixel(p.canvas.getContext('2d'),x-p.x,y-p.y)[3];

test('Worn Shield uses byte-identical live painting, with strict no-walking tabletop and fixture bases',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),expected);
 assert.deepEqual([art.width,art.height],[1024,1024]);
 for(let y=240;y<=386;y+=9)for(let x=430;x<=704;x+=11)assert(!room.walkable(x,y),`counter body cannot be crossed at ${x},${y}`);
 for(const p of [[250,379],[95,389],[810,389],[45,600],[989,600],[270,1003],[512,1010]])assert(!room.walkable(...p),p.join(',')+' actual contact');
 for(const p of [[390,421],[758,430],[82,510],[948,600],[270,960],[780,963],[512,988]])assert(room.walkable(...p),p.join(',')+' genuine unobstructed floor');
});

test('physical southern close approach from both sides, no step onto the counter, and accessible interactions',()=>{
 for(const [x,y,dx,dy,axis,min,max] of [
  [566,501,0,-150,'y',399,406],[260,919,0,120,'y',982,990],
  [788,918,0,150,'y',983,991],[512,923,0,119,'y',991,995],
  [126,649,-150,0,'x',59,67],[923,652,150,0,'x',959,969]
 ]){
  const h={x,y};assert(room.walkable(x,y));room.move(h,dx,dy);assert(room.walkable(h.x,h.y));
  assert(h[axis]>=min&&h[axis]<=max,`closest physically safe contact ${x},${y} → ${h.x},${h.y}`);
 }
 for(const point of room.points){
  const target={x:point.x,y:point.y},path=room.findPath(room.spawn,target);
  assert(path?.length,`${point.id} has a real accessible approach`);
  assert.deepEqual(path.at(-1),target);
  assert.equal(room.nearest(target).id,point.id);
  let current=room.spawn;
  for(const next of path){assert(room.segmentOpen(current.x,current.y,next.x,next.y));current=next;}
 }
 assert.equal(room.findPath(room.spawn,{x:560,y:303}),null,'tap cannot request the counter surface');
});

test('true side/front wall cutouts cover original timber RGB and leave all confirmed floor clear',()=>{
 const plain=createCanvas(1024,1024),pg=plain.getContext('2d');pg.drawImage(art,0,0);
 const combined=createCanvas(1024,1024),cg=combined.getContext('2d');
 for(const layer of layers)cg.drawImage(layer.canvas,layer.x,layer.y);
 const rgba=cg.getImageData(0,0,1024,1024).data;
 let reviewed=0;
 for(const [l,t,r,b] of [[56,421,835,917],[56,511,967,917],[67,920,393,967],[628,920,963,967],[448,970,570,995]]){
  for(let y=t;y<b;y++)for(let x=l;x<r;x++){reviewed++;assert.equal(rgba[(y*1024+x)*4+3],0,`verified floor or clear doorway ${x},${y} cannot overlay`);}
 }
 assert(reviewed>350000);
 for(const [id,x,y] of [['west-timber-wall',18,625],['east-timber-wall',1010,530],['south-west-facade',250,990],['south-east-facade',785,987],['south-entrance-timber',510,943]]){
  assert.equal(alpha(by[id],x,y),255,id+' real selected visible wood');
  assert.deepEqual(pixel(by[id].canvas.getContext('2d'),x-by[id].x,y-by[id].y),pixel(pg,x,y),'only original RGB overdraws');
 }
 assert.equal(alpha(by['south-entrance-timber'],510,980),0,'central door gap remains truly transparent');
 assert.equal(alpha(by['south-west-facade'],250,969),0,'no ground above southern wood');
 assert.equal(alpha(by['west-timber-wall'],48,625),0,'west edge does not steal visible hallway');
 assert.equal(alpha(by['east-timber-wall'],972,530),0,'east edge does not steal visible aisle');
 const ink=(feet)=>{
  const c=createCanvas(1024,1024),g=c.getContext('2d');g.fillStyle='#ff00ff';g.fillRect(220,958,80,50);
  renderer.draw(g,[by['south-west-facade']],{x:260,y:feet});
  return [pixel(g,260,990),pixel(g,260,968)];
 };
 assert.deepEqual(ink(985)[0],pixel(pg,260,990));
 assert.deepEqual(ink(985)[1],[255,0,255,255]);
 assert.deepEqual(ink(1010)[0],[255,0,255,255],'in front of base the foot layer does not cut');
});
