import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readSceneRaster} from '../tools/assets/read-scene-raster.mjs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),canvas=require('@napi-rs/canvas');
import campaign from '../village-campaign.js';
import quest from '../garden-roots/quest.js';
import movement from '../garden-roots/movement.js';
import layout from '../garden-roots/room-layout.js';
const asset=readSceneRaster(new URL('../garden-roots/scene-raster.json',import.meta.url));
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('Only the recovered Workshop sketch opens chapter seven; older garden errands are retained',()=>{
 const story={healerRescued:true,tavernQuestComplete:true,libraryQuestComplete:true,outfitterQuestComplete:true,cottageComplete:true,alchemistWorkshopComplete:true,alchemistErrand:4};
 const inventory={gardenPetal:true,gardenRoot:true,libraryRootMap:true};
 const save={story,inventory,xp:21,gold:18};
 assert.equal(campaign.canEnter(save,'gardenRoots'),false);
 save.inventory.gardenSurveySketch=true;
 assert.equal(campaign.describe(save).next,'gardenRoots');
 assert(campaign.canEnter(save,'gardenRoots'));
 const old=structuredClone(save);
 assert.equal(quest.answer(save,7),'incorrect');assert.deepEqual(save,old);
 assert.equal(quest.answer(save,12),'solved');
 assert.deepEqual(save,{...old,story:{...old.story,gardenRootsComplete:true},inventory:{...old.inventory,millRootToken:true}});
 assert.equal(quest.answer(save,12),'complete');assert.equal(campaign.describe(save).next,null);
 assert.match(quest.clue,/Old Mill.+stairs under the waterwheel/);
 assert.equal(campaign.chapters.length,7);
});
test('Raised banks and ledge are solid, while chamber and stair approach stay clear',()=>{
 const {spawn,roots,exit}=layout.objects;
 assert.equal(createHash('sha256').update(asset).digest('hex'),'eb2bb27b52810beadf4a51d7a8385efd3033a5687f71c2d6f088c2ccb8096076');
 assert(movement.findPath(spawn,roots)?.length);assert(movement.findPath(spawn,exit)?.length);
 for(const [x,y] of [[512,540],[155,680],[850,680],[290,1380],[717,1380],[512,1490]])assert.equal(movement.walkable(x,y),false,[x,y].join(','));
 const a={...spawn};assert(movement.move(a,0,-300));assert(a.y>=586&&a.y<=590);assert(movement.walkable(a.x,a.y));
});
test('The authored Garrick door links the sketch gate without replacing outdoor errands',()=>{
 const village=read('village-2d/index.html'),room=read('garden-roots/index.html');
 assert.match(village,/id:'gardener',name:'The Gardener’s Cottage'[^\n]+entry:\[926,721\]/);
 assert.match(village,/gardenRoots'\?'gardener':id/);
 assert.match(village,/garden-enter-roots/);
 assert.match(village,/garden-gather-petal/);assert.match(village,/garden-gather-root/);
 assert.match(room,/campaign\.canEnter\(read\(\),'gardenRoots'\)/);
 assert.match(room,/foreground\.draw\(g,layers,hero,290,257\)/);
});

test('All nine native foreground masks exclude the central corridor, stair treads and water glints',async()=>{
 globalThis.Path2D=canvas.Path2D;
 const fg=require('../garden-roots/foreground-alpha.js');
 const source=await canvas.loadImage(asset),W=1024,H=1536;
 assert.deepEqual([source.width,source.height],[W,H]);
 const layers=fg.makeLayers(source,canvas.createCanvas);assert.equal(layers.length,9);
 const combined=canvas.createCanvas(W,H).getContext('2d'),original=canvas.createCanvas(W,H).getContext('2d');
 fg.drawMask(combined,layers);original.drawImage(source,0,0);
 const pixels=combined.getImageData(0,0,W,H).data;
 for(let y=579;y<H;y++)for(let x=324;x<=684;x++)if(pixels[(y*W+x)*4+3])assert.fail('floor alpha at '+x+','+y);
 for(const [x,y] of [[512,553],[110,660],[913,642],[112,877],[923,836],[254,1355],[742,1425]]){
  const pixel=combined.getImageData(x,y,1,1).data;
  assert.equal(pixel[3],255);assert.deepEqual(pixel,original.getImageData(x,y,1,1).data);
 }
 for(const [x,y] of [[191,759],[200,880],[804,839],[310,1425]])assert.equal(combined.getImageData(x,y,1,1).data[3],0);
});

test('Illustrated root marks share group and mark counts with the existing quest puzzle',()=>{
 const room=read('garden-roots/index.html');
 assert.match(room,/const \{groups,perGroup,choices\}=quest\.puzzle/);
 assert.match(room,/Array.from\(\{length:groups\}/);
 assert.match(room,/i<perGroup/);
 assert.match(room,/aria-label',groups\+' stones. '\+perGroup\+' marks on each stone.'/);
 assert.match(room,/\.root-tablets\[hidden\]\{display:none\}/);
 assert.match(room,/Count each stone, then add the groups\./);
});
