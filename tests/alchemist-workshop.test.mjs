import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readSceneRaster} from '../tools/assets/read-scene-raster.mjs';
import {createHash} from 'node:crypto';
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

test('Workshop is sixth, uses Ilya’s completion, and does not consume the optional outdoor errand',()=>{
 const save={story:{healerRescued:true,tavernQuestComplete:true,libraryQuestComplete:true,outfitterQuestComplete:true,cottageVisited:true,alchemistErrand:4},
  inventory:{libraryRootMap:true,gardenPetal:true,gardenRoot:true},xp:98,gold:134};
 assert.equal(campaign.describe(save).next,'forestCottage');
 assert.equal(campaign.canEnter(save,'alchemistWorkshop'),false);
 save.story.cottageComplete=true;assert.equal(campaign.describe(save).next,'alchemistWorkshop');assert.equal(campaign.canEnter(save,'alchemistWorkshop'),true);
 const before=structuredClone(save);
 assert.equal(quest.answer(save,7),'incorrect');assert.equal(quest.answer(save,24),'incorrect');assert.deepEqual(save,before);
 assert.equal(quest.answer(save,12),'solved');
 assert.deepEqual(save,{...before,story:{...before.story,alchemistWorkshopComplete:true},inventory:{...before.inventory,gardenSurveySketch:true}});
 assert.equal(campaign.describe(save).next,'gardenRoots');assert.equal(campaign.canEnter(save,'alchemistWorkshop'),true);
 assert.equal(quest.answer(save,12),'complete');assert.match(quest.clue,/beneath the wall/);
});

test('Phone walking approaches the real workbench and south door without climbing either',()=>{
 const a={...layout.objects.spawn};
 assert.equal(movement.walkable(a.x,a.y),true);
 const before={...a};assert(movement.move(a,0,-300));
 assert(a.y>=417&&a.y<=424);assert(movement.walkable(a.x,a.y));
 assert.equal(movement.walkable(512,333),false);assert.equal(movement.findPath(before,{x:512,y:333}),null);
 assert(movement.findPath(before,layout.objects.bench)?.length);
 assert(movement.findPath(before,layout.objects.exit)?.length);
 assert(movement.move(a,0,1600));assert(a.y<1425);assert(movement.walkable(a.x,a.y));
});

test('Original workshop alpha leaves open stone transparent and preserves source RGB at the bench',async()=>{
 assert.equal(roomBytes.length,2078428);
 assert.equal(createHash('sha256').update(roomBytes).digest('hex'),'7ac7c3734fa2aaf410c0f5897aeed695183f567494bb31941ea37ea7366d0f9f');
 const art=await loadImage(roomBytes);assert.deepEqual([art.width,art.height],[1024,1536]);
 const src=createCanvas(art.width,art.height).getContext('2d');src.drawImage(art,0,0);
 const layers=foreground.makeLayers(art,createCanvas);assert.equal(layers.length,8);
 const mask=createCanvas(art.width,art.height).getContext('2d');foreground.drawMask(mask,layers);
 for(const [x,y] of [[512,564],[520,600],[210,520],[742,420],[510,399],[510,1100]])assert.equal(mask.getImageData(x,y,1,1).data[3],0,[x,y].join(','));
 for(const [x,y] of [[512,297],[631,322],[530,1490]]){
  const p=mask.getImageData(x,y,1,1).data; assert.equal(p[3],255);assert.deepEqual(p,src.getImageData(x,y,1,1).data);
 }
});
