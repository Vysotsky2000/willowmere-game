import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,Script} from 'node:vm';

const text=file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
const world=createContext({window:{}});
for(const file of ['indoor-geometry.js','indoor-layouts.js'])new Script(text(file),{filename:file}).runInContext(world);
const engine=world.window.WillowmereIndoorGeometry;
const layouts=world.window.WillowmereIndoorLayouts;
const rooms=Object.fromEntries(Object.entries(layouts).map(([id,config])=>[id,engine.create(config)]));

// The long timber front wall and decorative room partitions are visible
// cutouts, not invisible physical fences across the painted floor.
assert.equal(rooms.healer.walkable(414,554),true,'cottage crossbeam must remain passable');
assert.equal(rooms.healer.walkable(679,399),true,'cottage treatment-room beam must not block feet');
assert.equal(rooms.healer.walkable(350,420),true,'sickbed interaction floor remains open');
assert.equal(rooms.tavern.walkable(510,700),true,'tavern central passage remains open');

// A boot ellipse collides only with the ground-level BASE of a furnishing.
// Its complete top is drawn in the foreground when the player passes behind.
assert.equal(rooms.healer.walkable(173,315),true,'can walk behind the visual top of the cot');
assert.equal(rooms.healer.walkable(173,403),false,'cot frame at the floor blocks the boots');
assert.equal(rooms.healer.walkable(460,172),true,'upper medicine shelf is visual occlusion, not a wall');
assert.equal(rooms.healer.walkable(460,273),false,'medicine-shelf foot is solid');
assert.equal(rooms.healer.walkable(850,641),true,'can move behind workbench items');
assert.equal(rooms.healer.walkable(850,718),false,'workbench leg at floor blocks movement');
assert.equal(rooms.healer.walkable(900,1000),true,'clear floor beside broken chair is accessible');
assert.equal(rooms.tavern.walkable(221,710),true,'painted table top is foreground, not a full-height wall');
assert.equal(rooms.tavern.walkable(221,932),false,'tavern table base is solid');
assert.equal(rooms.tavern.walkable(770,750),true,'can walk visually behind the long eastern table');
assert.equal(rooms.tavern.walkable(770,932),false,'eastern table base blocks boots');
assert.equal(rooms.tavern.walkable(405,712),true,'clear floor beside tavern bench is accessible');
assert.equal(rooms.tavern.walkable(820,1345),true,'pantry sack tops cover the hero instead of blocking him');
assert.equal(rooms.tavern.walkable(820,1387),false,'pantry sacks have a physical base');
assert.equal(rooms.tavern.walkable(755,1360),true,'can stand next to the pantry sacks');
assert.equal(rooms.tavern.walkable(510,1480),true,'can walk below the front beam into the doorway');
assert.equal(rooms.tavern.walkable(350,1475),true,'can pass under the lower stone wall without invisible collision');
assert.equal(rooms.tavern.walkable(512,1520),false,'cannot walk beyond the painted room');
// House of Books: the BASE of a bookshelf or table stops the feet; the
// much taller painted portion is a foreground layer, not a solid rectangle.
assert.equal(rooms.library.walkable(290,416),true,'can walk behind the middle of the tall western bookshelf');
assert.equal(rooms.library.walkable(290,561),false,'only the bottom edge of the western bookshelf blocks feet');
assert.equal(rooms.library.walkable(720,716),true,'can walk behind the top of the eastern reading desk');
assert.equal(rooms.library.walkable(720,809),false,'reading-desk feet physically block walking');
assert.equal(rooms.library.walkable(269,705),true,'the western desk top has no invisible walking boundary');
assert.equal(rooms.library.walkable(269,811),false,'the western desk base alone is solid');
assert.equal(rooms.library.walkable(512,1490),true,'can walk down behind the lower library doorway');
assert.equal(rooms.library.walkable(512,1530),false,'cannot leave the world bounds through the image');
assert(rooms.library.cutouts.some(c=>c.id==='west-desk-full-silhouette'&&c.bbox.top<=640&&c.bbox.bottom>=825),'entire painted desk overlays a hero who passes behind it');
assert(rooms.library.cutouts.some(c=>c.id==='east-wall-roots'&&c.depth>=640),'the vines overlay but never block walking');
for(const id of ['front-timber-left','front-timber-right','front-door-arch']){
 const mask=rooms.tavern.cutouts.find(c=>c.id===id);
 assert(mask&&mask.bbox.bottom===1536&&mask.depth>=1500,`${id} must cover the hero beneath the wall`);
}
for(const id of ['bottom-wall-left','bottom-wall-right','bottom-arched-door']){
 const mask=rooms.healer.cutouts.find(c=>c.id===id);
 assert(mask&&mask.bbox.bottom===1402&&mask.depth>=1395,`${id} must overlap the hero below the healer door`);
}
assert.equal(rooms.healer.walkable(560,1348),true,'healer can walk down beneath the foreground stone door');
assert.equal(rooms.healer.walkable(560,1394),false,'cannot leave the lower edge of the image');
for(const [room,visual,foot,maskId] of [
 ['healer',[173,315],[173,403],'bed-blanket'],
 ['healer',[460,172],[460,273],'north-medicine-shelf-full-silhouette'],
 ['tavern',[221,710],[221,932],'nw-table-top'],
 ['tavern',[820,1345],[820,1387],'entry-sacks-full-silhouette'],
 ['library',[290,416],[290,561],'left-central-books']
]){
 const solid=rooms[room],mask=solid.cutouts.find(c=>c.id===maskId);
 assert(solid.walkable(...visual)&&!solid.walkable(...foot),`${room} ${maskId} blocks only its floor edge`);
 assert(mask&&mask.bbox.top<visual[1]&&mask.depth>visual[1],`${room} ${maskId} masks full object above base`);
}

// The foreground render is also unit-testable without a browser: clip paths
// only when the player's head actually overlaps an object he stands behind.
const calls=[];
const ctx={save:()=>calls.push('save'),restore:()=>calls.push('restore'),beginPath:()=>{},rect:()=>{},
 moveTo:()=>{},lineTo:()=>{},closePath:()=>{},clip:()=>{},drawImage:()=>calls.push('draw')};
const map={complete:true,naturalWidth:1024,naturalHeight:1536};
rooms.tavern.foreground(ctx,map,{x:510,y:700},174,110);
assert(calls.length<12,'foreground should not repaint every object each frame');
for(const [room,pos,height] of [
 ['healer',{x:173,y:315},178],
 ['tavern',{x:221,y:710},174],
 ['library',{x:290,y:416},172]
]){
 calls.length=0;
 rooms[room].foreground(ctx,map,pos,height,110);
 assert(calls.includes('draw'),`${room} must actually repaint the full silhouette over the hero on its visual top`);
}
assert(rooms.healer.cutouts.some(c=>c.id==='wooden-plank-infill'&&c.image==='boards'),'timber face is a solid foreground cutout');
assert.equal(rooms.healer.cutouts.find(c=>c.id==='right-upper-beam').depth,
  rooms.healer.cutouts.find(c=>c.id==='wooden-plank-infill').depth,
  'top beam and timber face must occlude the hero as a single wall');

// Reachability on the same 4-neighbour grid used by tap-to-walk. Each goal is
// an open floor position close enough to activate its nearby quest target.
function canReach(room,from,goal,step=14){
 const grid=p=>({x:Math.round(p.x/step),y:Math.round(p.y/step)}),a=grid(from),b=grid(goal);
 const cell=(x,y)=>`${x},${y}`;
 if(!room.walkable(a.x*step,a.y*step)||!room.walkable(b.x*step,b.y*step))return false;
 const seen=new Set([cell(a.x,a.y)]),q=[a];
 for(let i=0;i<q.length&&i<18000;i++){
  const c=q[i];if(c.x===b.x&&c.y===b.y)return true;
  for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
   const x=c.x+dx,y=c.y+dy,k=cell(x,y);
   if(!seen.has(k)&&x>=0&&y>=0&&x<=85&&y<=115&&room.walkable(x*step,y*step)){seen.add(k);q.push({x,y});}
  }
 }
 return false;
}
for(const [room,start,goals] of [
 ['tavern',{x:512,y:1290},[{x:475,y:295},{x:510,y:700},{x:765,y:1320},{x:530,y:800},{x:505,y:530}]],
 ['healer',{x:560,y:1160},[{x:342,y:418},{x:650,y:743},{x:775,y:319},{x:554,y:895},{x:554,y:1200},{x:560,y:1348}]],
 ['library',{x:512,y:1276},[{x:455,y:758},{x:510,y:552},{x:802,y:294},{x:512,y:1488},{x:290,y:416},{x:720,y:716}]]
]){
 for(const goal of goals)assert(canReach(rooms[room],start,goal),`${room}: can walk from spawn to (${goal.x},${goal.y})`);
}
console.log('PASS three hand-traced indoor maps: low-profile base collision, full-object occlusion, and quest routes');
