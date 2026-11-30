import test from 'node:test';
import assert from 'node:assert/strict';
import {readSceneRaster} from '../tools/assets/read-scene-raster.mjs';
import {createRequire} from 'node:module';
import campaign from '../village-campaign.js';
import quest from '../alchemist-workshop/quest.js';
import movement from '../alchemist-workshop/movement.js';
import layout from '../alchemist-workshop/room-layout.js';
const require=createRequire(import.meta.url);
const {createCanvas,loadImage,Path2D}=require('@napi-rs/canvas');
globalThis.Path2D=Path2D;
const foreground=require('../alchemist-workshop/foreground-alpha.js');
const roomBytes=readSceneRaster(new URL('../alchemist-workshop/scene-raster.json',import.meta.url));

test('Ilya opens the Workshop, where measuring extract is independent of rescue and rewards',()=>{
 const save={story:{healerRescued:true,tavernQuestComplete:true,libraryQuestComplete:true,outfitterQuestComplete:true,cottageVisited:true,alchemistErrand:4},
  inventory:{libraryRootMap:true,gardenPetal:true,gardenRoot:true},xp:98,gold:134};
 assert.equal(campaign.describe(save).next,'forestCottage');
 assert.equal(campaign.canEnter(save,'alchemistWorkshop'),false);
 save.story.cottageComplete=true;
 assert.equal(campaign.describe(save).next,'alchemistWorkshop');
 assert.equal(campaign.canEnter(save,'alchemistWorkshop'),true);
 const before=structuredClone(save);
 assert.equal(quest.answer(save,7),'incorrect');assert.equal(quest.answer(save,24),'incorrect');assert.deepEqual(save,before);
 assert.equal(quest.answer(save,12),'solved');
 assert.deepEqual(save,{...before,story:{...before.story,alchemistBenchMeasured:true}});
 assert.equal(campaign.describe(save).next,'alchemistWorkshop');
 assert.equal(quest.answer(save,12),'complete');
 assert(quest.measured({story:{alchemistWorkshopComplete:true}}));
});

test('both catches, all doors and each optional discovery stay on connected painted floor',()=>{
 const {spawn,bench,attic,cellar,glass,exit,catch1,catch2,props}=layout.objects;
 const stations=[spawn,bench,attic,cellar,glass,exit,catch1,catch2,...props];
 for(const from of stations)for(const to of stations){
  assert(movement.walkable(from.x,from.y));
  if(from===to)continue;
  const steps=movement.findPath(from,to);
  assert(steps?.length,`no route between ${JSON.stringify(from)} and ${JSON.stringify(to)}`);
  let last=from;
  for(const step of steps){assert(movement.segmentOpen(last.x,last.y,step.x,step.y));last=step;}
  assert.deepEqual([last.x,last.y],[to.x,to.y]);
 }
 for(const [x,y] of [[518,524],[174,766],[42,1160],[844,287],[943,869],[512,1486]]){
  assert(!movement.walkable(x,y),`entered a fixture at ${x},${y}`);
  assert.equal(movement.findPath(spawn,{x,y}),null);
 }
 const feet={...bench};
 assert(movement.move(feet,0,-200));
 assert(feet.y>586&&feet.y<590,'stops flush to the central bench');
});

test('new workshop foreground preserves the native pixels on the counter and rails and leaves the aisle clear',async()=>{
 const art=await loadImage(roomBytes);
 assert.deepEqual([art.width,art.height],[1024,1536]);
 const src=createCanvas(art.width,art.height).getContext('2d');src.drawImage(art,0,0);
 const layers=foreground.makeLayers(art,createCanvas);
 const mask=createCanvas(art.width,art.height).getContext('2d');foreground.drawMask(mask,layers);
 for(const [x,y] of [[512,690],[512,900],[512,1200],[512,1394],[225,810],[181,1050],[287,1270],[750,1270],[381,1437],[640,1438]]){
  assert.equal(mask.getImageData(x,y,1,1).data[3],0,`painted floor at ${x},${y}`);
 }
 for(const [x,y] of [[130,690],[124,990],[90,1150],[346,1300],[675,1335]]){
  const px=mask.getImageData(x,y,1,1).data;
  assert.equal(px[3],255);assert.deepEqual(px,src.getImageData(x,y,1,1).data);
 }
 const west=layers.find(l=>l.id==='front-west-rail');
 assert(foreground.canDraw(west,{x:347,y:1380},180,105));
 assert(!foreground.canDraw(west,{x:512,y:1380},180,105));
});
