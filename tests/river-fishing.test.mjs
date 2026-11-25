import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import fishing from '../assets/river-fishing.js';
import inventory from '../assets/willowmere-inventory.js';
import salvage from '../healer/moth-salvage.js';
import search from '../village-2d/hidden-search.js';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const part=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
test('Fishing uses one walkable riverbank spot, never overlaps Search and never changes progress or gold',()=>{
 const s={xp:5,gold:8,story:{}};
 assert.equal(fishing.at(fishing.spot,s,()=>true),true);
 assert.equal(fishing.at(fishing.spot,s,()=>false),false);
 assert.equal(fishing.at({...fishing.spot,x:fishing.spot.x-26},s,()=>true),false);
 for(const point of search.sites)assert(Math.hypot(fishing.spot.x-point.x,fishing.spot.y-point.y)>fishing.spot.radius+point.r);
 for(const [rand,sequence] of [[0,['reel','loosen','hold']],[.4,['reel','hold','loosen']],[.95,['loosen','hold','reel']]]){
  const run=fishing.cast(()=>rand);
  assert.equal(fishing.land(s,run),false,'premature fish not granted');
  for(const [i,action] of sequence.entries()){
   const t=fishing.current(run),safe=fishing.actions.filter(a=>fishing.band.includes(t.tension+t.pull+a.change));assert.equal(safe.length,1);assert.equal(safe[0].id,action);
   const missed=fishing.actions.find(a=>a.id!==action);assert.match(fishing.adjust(run,missed.id).status,/tight|slack/);
   assert.deepEqual(fishing.current(run),t,'retry keeps same tension and reel');
   assert.equal(fishing.adjust(run,action).status,i===2?'landed':'advance');
  }
  const candidate=structuredClone(s);
  assert.equal(fishing.land({...candidate,testKit:true},run),false);
  assert.equal(fishing.land(candidate,run),true);
  assert.equal(fishing.land(candidate,run),false);
  assert.deepEqual(inventory.keepsakes(candidate).map(x=>x.name),['River perch']);
  assert.equal(fishing.at(fishing.spot,candidate,()=>true),false);
  const reloaded=JSON.parse(JSON.stringify(candidate));reloaded.story.healerCatFreed=true;
  assert.equal(fishing.giveFish({...reloaded,testKit:true}),false);
  assert.equal(fishing.giveFish(reloaded),true);assert.equal(fishing.giveFish(reloaded),false);
  assert.deepEqual(reloaded,{xp:5,gold:8,story:{healerCatFreed:true,mothFishGift:true},inventory:{}});
  assert.equal(fishing.at(fishing.spot,reloaded,()=>true),true,'repeat fish after one-time Moth gift');
 }
});
test('Real bank controls give three safe math adjustments, a retry, cancellation, and slot guards',()=>{
 const s=file('village-2d/index.html'),hero={...fishing.spot};
 let saved={story:{},inventory:{},gold:8},key='slot-one',blocked=false,html='',writes=0,fishingCheck;
 const sheetShade={hidden:true},fishButton={hidden:true},sheetContent={querySelector:()=>null};
 const scope={window:{WillowmereFishing:{...fishing,cast:()=>fishing.cast(()=>0)}},document:{querySelector(id){assert.equal(id,'#fish-button');return fishButton;}},hero,fishingCheck,
   profiles:{saveKey:()=>key},free:()=>true,lineFree:()=>true,sheetShade,sheetContent,
   searchAvailable:()=>sheetShade.hidden&&!blocked,readProgress:()=>structuredClone(saved),
   closeSheet(){scope.fishingCheck=null;sheetShade.hidden=true;html='';},
   openSheet(t){scope.fishingCheck=null;sheetShade.hidden=false;html=t;},
   saveProgress(t){saved=structuredClone(t);writes++;}};
 vm.runInNewContext(part(s,'    const fishing=','    function currentSearchSite'),scope);
 scope.refreshFishButton();assert.equal(fishButton.hidden,false);
 blocked=true;fishButton.onclick();assert.equal(html,'');blocked=false;
 fishButton.onclick();assert.match(html,/Reel 1 of 3/);assert.match(html,/2 \+ 1/);assert.match(html,/fish-adjust-reel/);
 assert.equal(fishButton.hidden,true);scope.answerFishing('hold');assert.match(html,/Too slack/);assert.equal(writes,0);
 scope.closeSheet();scope.answerFishing('reel');assert.equal(writes,0);
 fishButton.onclick();key='slot-two';scope.answerFishing('reel');assert.equal(writes,0);
 fishButton.onclick();hero.x-=26;scope.answerFishing('reel');assert.equal(writes,0);hero.x+=26;
 fishButton.onclick();scope.answerFishing('reel');assert.match(html,/Reel 2 of 3/);assert.equal(writes,0);
 scope.answerFishing('loosen');assert.match(html,/Reel 3 of 3/);assert.equal(writes,0);
 scope.answerFishing('hold');assert.match(html,/caught a river perch/);assert.match(html,/Mara.*Moth/);
 assert.equal(writes,1);assert.equal(saved.inventory.riverPerch,true);assert.equal(saved.gold,8);
 scope.closeSheet();scope.refreshFishButton();assert.equal(fishButton.hidden,true);scope.answerFishing('reel');assert.equal(writes,1);
 assert(s.includes("action.startsWith('fish-adjust-')){answerFishing(action.slice(12));return;}"));
 assert.equal('fish-adjust-reel'.slice(12),'reel');
 assert.match(file('village-2d/river-fishing.css'),/prefers-reduced-motion/);
});
test('Cured Moth accepts a saved catch at every ribbon and bell stage without touching that errand',()=>{
 const s=file('healer/index.html'),run=fishing.cast(()=>0);
 for(const a of ['reel','loosen','hold'])fishing.adjust(run,a);
 const base={story:{healerCatFreed:true},xp:3,gold:2};
 const stages=[structuredClone(base.story)];
 salvage.accept(base.story);stages.push(structuredClone(base.story));
 salvage.collect(base.story,'journal');salvage.collect(base.story,'medicineChest');stages.push(structuredClone(base.story));
 salvage.turnIn(base);stages.push(structuredClone(base.story));
 // Verify before-cure catch can be kept and gifted from a reloaded saved state.
 const fresh={story:{},xp:3};
 assert(fishing.land(fresh,run));
 for(const story of stages){
   let state={...JSON.parse(JSON.stringify(fresh)),story:structuredClone(story)},dialog,writes=0;
   const ctx={read:()=>structuredClone(state),save:t=>{state=structuredClone(t);writes++;},
     openDialog:(title,text,choices)=>dialog={title,text,choices},mothSalvage:salvage,riverFishing:fishing};
   vm.runInNewContext(part(s,' function curedMoth(', ' function checkMothKeepsake('),ctx);
   ctx.curedMoth();const gift=dialog.choices.find(c=>c.label==='Give him the fish');assert(gift);
   gift.act();assert.match(dialog.text,/whiskers shake/);
   state=JSON.parse(JSON.stringify(state));gift.act();assert.equal(writes,1);
   assert.deepEqual(state.story,{...story,mothFishGift:true});assert.equal(state.xp,3);
   ctx.curedMoth();assert.equal(dialog.choices.some(c=>c.label==='Give him the fish'),false);
 }
});
