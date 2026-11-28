import test from 'node:test';
import {readSceneRaster} from '../tools/assets/read-scene-raster.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
import model from '../sluice-warden/model.js';
const require=createRequire(import.meta.url);
const {loadImage,createCanvas}=require('@napi-rs/canvas');
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const seed=()=>({story:{gardenRootsComplete:true},inventory:{millRootToken:true},xp:11,gold:17,hp:3});
test('Matching deals three fresh pairs in two four-strike phases; wrong is harmless and stale picks cannot score',()=>{
 const s=model.create(()=>.73);
 assert(s.begin());
 let first=s.snapshot(),a=first.equations[0].value,b=first.equations[1].value;
 assert.equal(s.pick('equation',a).kind,'select');
 assert.deepEqual(s.pick('product',b),{kind:'wrong',attempt:[{side:'equation',value:a},{side:'product',value:b}]});
 assert.equal(s.pick('product',a).kind,'select');
 assert.deepEqual(s.pick('equation',b),{kind:'wrong',attempt:[{side:'product',value:a},{side:'equation',value:b}]});
 assert.deepEqual(s.snapshot().equations,first.equations);assert.equal(s.snapshot().matched,0);
 const seen=new Set();
 for(let phase=1;phase<=2;phase++){
  for(let hit=1;hit<=4;hit++){
   const t=s.snapshot(),p=t.equations.map(x=>x.value);assert.equal(new Set(p).size,3);
   assert.deepEqual([...t.products].sort(),p.sort());
   for(const value of p){assert(!seen.has(value),'fresh board cannot give away the new pair');seen.add(value);}
   assert.equal(s.pick('product',p[0]).kind,'select');
   assert.equal(s.pick('equation',p[0]).kind,hit<4?'strike':phase===1?'phase':'victory');
   assert.equal(s.pick('equation',p[0]).kind,'ignore');
  }
  if(phase===1){assert.equal(s.snapshot().ready,false);assert(s.begin());}
 }
 assert(s.snapshot().done);assert.equal(s.snapshot().matched,8);
 assert.equal(s.begin(),false);
});
test('Entry requires both Chapter 7 milestone and rubbing; only a real completed controller records a single keepsake',()=>{
 const good=seed(),before=structuredClone(good),s=model.create(()=>.55);
 for(const bad of [{story:good.story},{inventory:good.inventory},{testKit:true},{}])assert.equal(model.canEnter(bad),false);
 assert.equal(model.canEnter(good),true);
 assert.equal(model.claim(good,s),'ineligible');
 assert.equal(model.claim(good,{snapshot:()=>({matched:8,done:true})}),'ineligible');
 assert.deepEqual(good,before);
 for(let phase=0;phase<2;phase++){
  s.begin();for(let hit=0;hit<4;hit++){
   const n=s.snapshot().equations[0].value;s.pick('equation',n);s.pick('product',n);
  }
 }
 assert.equal(model.claim({...seed(),testKit:true},s),'ineligible');
 assert.equal(model.claim(good,s),'earned');
 assert.deepEqual(good,{...before,story:{...before.story,sluiceWardenDefeated:true},inventory:{...before.inventory,sluiceSeal:true}});
 assert.equal(model.claim(good,s),'already');
});
test('Old Mill keeps its separate Candlegrin and bell actions; translucent Warden artwork is not painted into the stage',async()=>{
 const village=read('village-2d/index.html'),room=read('sluice-warden/index.html'),duel=read('sluice-warden/duel.js');
 assert.match(village,/id:'mill',name:'Mill House'[^\n]+entry:\[978,554\]/);
 for(const action of ['mill-sluice-warden','mill-listen','mill-encounter','mill-collect-bell'])assert.match(village,new RegExp(action));
 assert.match(room,/id="duel-art"/);assert.match(duel,/requestAnimationFrame\(frame\)/);
 assert.match(duel,/actor\(art,xBoss/);assert.match(duel,/ctx.drawImage\(heroArt/);assert.match(duel,/dueling/);
 assert.match(duel,/if\(!game.canEnter\(entered\)\)/);new vm.Script(duel);
 const dir=new URL('../sluice-warden/',import.meta.url);
 const art=await loadImage(readSceneRaster(new URL('warden-raster.json',dir))),back=await loadImage(readSceneRaster(new URL('scene-raster.json',dir)));
 assert.deepEqual([back.width,back.height],[1536,1024]);
 const c=createCanvas(393,852),g=c.getContext('2d');g.drawImage(art,0,0,393,393);
 assert.equal(g.getImageData(0,0,1,1).data[3],0);
 assert(g.getImageData(197,197,1,1).data[3]>240);
});
