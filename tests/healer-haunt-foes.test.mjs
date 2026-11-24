import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import haunt from '../healer/haunt-foes.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const room=read('healer/index.html'),fight=read('combat/index.html'),campaign=read('village-campaign.js');

test('Cottage wandering slots replace the rat without changing encounter odds or road/tavern foes',()=>{
 assert.equal(haunt.pick(0).id,'cottage-wisp');
 assert.equal(haunt.pick(.239).id,'cottage-wisp');
 assert.equal(haunt.pick(.24).id,'cursed-hairball');
 assert.equal(haunt.pick(.479).id,'cursed-hairball');
 assert.equal(haunt.pick(.48),null);
 assert.equal(haunt.pick(1),null);
 assert.equal(haunt.known('rat'),undefined);
 let state={story:{}},roll=.1,encounters=[],toasts=[];
 const ctx={Math:Object.assign(Object.create(Math),{random:()=>roll}),window:{WillowmereHauntFoes:haunt},
   hero:{x:0,y:0},walkable:()=>true,read:()=>state,fighting:false,dialogShade:{hidden:true},
   encounter:foe=>encounters.push(foe.foe),toast:text=>toasts.push(text)};
 vm.runInNewContext(room.slice(room.indexOf(' let walkedSinceHaunt'),room.indexOf(' // A* on the small interior')),ctx);
 ctx.hit(569,0);assert.deepEqual(encounters,[]);
 ctx.hit(2,0);assert.deepEqual(encounters,['cottage-wisp']);
 roll=.35;ctx.hit(571,0);assert.deepEqual(encounters,['cottage-wisp','cursed-hairball']);
 assert.match(toasts[1],/rolls uphill/);
 state.story.healerRescued=true;ctx.hit(600,0);assert.equal(encounters.length,2);
 assert.doesNotMatch(room,/rat-wander/);
 assert.match(campaign,/HEALER_AMBUSH_FOE='rat'/);
 assert.match(fight,/'cellar-rats':\{name:"Cellar Rats"/);
 assert.match(fight,/rat:\{name:"Forest rat"/);
});
test('Both indoor foes have a battle definition, art path, cottage guard, and no quest completion flag',async()=>{
 for(const foe of haunt.foes){
  assert.match(fight,new RegExp("'"+foe.id+"':\\{name:\""+foe.name+"\""));
  assert.equal((fight.match(new RegExp("'"+foe.id+"'","g"))||[]).length>=5,true);
  assert.doesNotMatch(fight,new RegExp("healerFoe==='"+foe.id+"'"));
 }
 assert.match(fight,/sessionStorage.getItem\('willowmere-healer-monster'\)===villageEncounter/);
 assert.match(fight,/hauntKit.loadArt\(hauntImage,roam\)/);
 for(const foe of haunt.foes){
  const asset=read(foe.art.replace(/^\//,''));
  assert.match(asset,/data:image\/png;base64,/);
  const im={};assert.equal(await haunt.loadArt(im,foe.id,async request=>{
    assert.equal(request,foe.art);return {ok:true,text:async()=>asset};
  }),true);
  assert.match(im.src,/^data:image\/png;base64,iVBORw0KGgo/);
 }
 assert.match(fight,/known\(healerFoe\)\?\.victory/);
});
