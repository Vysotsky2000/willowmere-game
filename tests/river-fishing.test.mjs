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
function reel(run,delay=0){
 let now=run.started,steps=0;
 while(run.stage==='math'&&steps++<12){
  now+=delay;
  fishing.answer(run,run.q.answer,now);
 }
 assert.equal(run.stage,'aim');
 return steps;
}
test('Fishing uses one walkable riverbank spot, never overlaps Search and never changes progress or gold',()=>{
 const s={xp:5,gold:8,story:{}};
 assert.equal(fishing.at(fishing.spot,s,()=>true),true);
 assert.equal(fishing.at(fishing.spot,s,()=>false),false);
 assert.equal(fishing.at({...fishing.spot,x:fishing.spot.x-26},s,()=>true),false);
 for(const point of search.sites)assert(Math.hypot(fishing.spot.x-point.x,fishing.spot.y-point.y)>fishing.spot.radius+point.r);
 const observed=new Set();
 for(const rand of [0,.14,.27,.4,.53,.65,.8,.95]){
  const run=fishing.cast(()=>rand);observed.add(run.q.text);
  assert.equal(fishing.land(s,run),false,'premature fish not granted');
  assert.equal(fishing.hook(run),false);
  assert.equal(fishing.answer(run,run.q.answer),'unavailable');
  assert.equal(fishing.tick(run),'ripple');assert.equal(fishing.hook(run),false);
  assert.equal(fishing.tick(run),'bite');
  for(let i=0;i<5;i++)assert.equal(fishing.tick(run),'bite','no timed penalty');
  assert.equal(fishing.hook(run),true);
  assert.equal(fishing.answer(run,run.q.choices.find(n=>n!==run.q.answer)),'slip');assert.equal(run.stage,'math');
  assert(reel(run)>=3);assert(fishing.beginRoll(run));assert.equal(fishing.roll(run,()=>.95),'landed');
  const candidate=structuredClone(s);
  assert.equal(fishing.land({...candidate,testKit:true},run),false);
  assert.equal(fishing.land(candidate,run),true);
  assert.equal(fishing.land(candidate,run),false);
  assert.deepEqual(inventory.keepsakes(candidate).map(x=>x.name),['River perch']);
  assert.equal(fishing.at(fishing.spot,candidate,()=>true),true);
  const reloaded=JSON.parse(JSON.stringify(candidate));reloaded.story.healerCatFreed=true;
  assert.equal(fishing.giveFish({...reloaded,testKit:true}),false);
  assert.equal(fishing.giveFish(reloaded),true);assert.equal(fishing.giveFish(reloaded),false);
  assert.deepEqual(reloaded,{xp:5,gold:8,story:{healerCatFreed:true,mothFishGift:true},inventory:{}});
  assert.equal(fishing.at(fishing.spot,reloaded,()=>true),true,'repeat fish after one-time Moth gift');
 }
 assert.equal(observed.size,8);
});
test('Real bank controls cast, animate a permanent bite and timed die, support recast, and protect other slots',()=>{
 const s=file('village-2d/index.html'),hero={...fishing.spot},timers=[];
 let saved={story:{},inventory:{},gold:8},key='slot-one',blocked=false,html='',writes=0,fishingCheck,now=100,random=()=>0;
 const sheetShade={hidden:true},fishButton={hidden:true},sheetContent={querySelector:()=>null};
 const scope={window:{WillowmereFishing:{...fishing,cast:()=>fishing.cast(()=>0),roll:run=>fishing.roll(run,random)}},document:{querySelector(id){assert.equal(id,'#fish-button');return fishButton;}},hero,fishingCheck,performance:{now:()=>now},
   profiles:{saveKey:()=>key},free:()=>true,lineFree:()=>true,sheetShade,sheetContent,setTimeout(cb){timers.push(cb);},
   searchAvailable:()=>sheetShade.hidden&&!blocked,readProgress:()=>structuredClone(saved),
   closeSheet(){scope.fishingCheck=null;sheetShade.hidden=true;html='';},
   openSheet(t){scope.fishingCheck=null;sheetShade.hidden=false;html=t;},
   saveProgress(t){saved=structuredClone(t);writes++;}};
 vm.runInNewContext(part(s,'    const fishing=','    function currentSearchSite'),scope);
 scope.refreshFishButton();assert.equal(fishButton.hidden,false);
 blocked=true;fishButton.onclick();assert.equal(html,'');blocked=false;
 fishButton.onclick();assert.match(html,/Cast line/);assert.equal(fishButton.hidden,true);
 scope.answerFishing('cast');assert.match(html,/Twitch the line/);assert.doesNotMatch(html,/Reel in!/);
 scope.answerFishing('hook');assert.equal(writes,0);
 scope.closeSheet();timers.shift()();assert.equal(html,'');assert.equal(writes,0);
 fishButton.onclick();scope.answerFishing('cast');key='slot-two';timers.shift()();assert.doesNotMatch(html,/Reel in!/);scope.closeSheet();
 fishButton.onclick();scope.answerFishing('cast');timers.shift()();assert.match(html,/Bubbles by the bobber/);timers.shift()();
 assert.match(html,/Reel in!/);assert.equal(timers.length,0);
 scope.answerFishing('hook');assert.match(html,/4 × 6 − 5/);
 scope.answerFishing('answer-14');assert.match(html,/slipped back.*3 × 7 \+ 4/s);assert.equal(writes,0);
 hero.x-=26;scope.answerFishing('answer-25');assert.equal(writes,0);hero.x+=26;
 scope.answerFishing('answer-25');assert.match(html,/Line in: 3 \/ 8/);
 scope.answerFishing('answer-22');scope.answerFishing('answer-15');assert.match(html,/Roll d20/);assert.match(html,/Roll 8 or higher/);assert.equal(writes,0);
 assert.equal(timers.length,0,'the die waits for a tap');scope.answerFishing('roll');assert.match(html,/Rolling the d20/);
 timers.shift()();assert.match(html,/perch got away.*Rolled 1/s);assert.equal(writes,0);
 scope.answerFishing('cast');scope.answerFishing('twitch');assert.match(html,/Twitch again/);
 scope.answerFishing('twitch');assert.match(html,/Reel in!/);timers.shift()();timers.shift()();
 scope.answerFishing('hook');now+=1600;
 random=()=>.95;for(const n of [19,25,22])scope.answerFishing('answer-'+n);assert.match(html,/Roll 4 or higher/);
 scope.answerFishing('roll');scope.answerFishing('roll');
 scope.answerFishing('answer-19');assert.equal(timers.length,1);
 timers.shift()();assert.match(html,/caught a river perch/);assert.match(html,/Rolled 20/);assert.match(html,/Perch in your bag: 1/);assert.match(html,/Cast again/);assert.match(html,/carved-d20-still\.webp/);
 assert.equal(writes,1);assert.equal(saved.inventory.riverPerch,true);assert.equal(saved.gold,8);
 scope.closeSheet();scope.refreshFishButton();assert.equal(fishButton.hidden,false);scope.answerFishing('answer-19');assert.equal(writes,1);
 fishButton.onclick();scope.answerFishing('cast');scope.answerFishing('twitch');scope.answerFishing('twitch');timers.shift()();timers.shift()();
 scope.answerFishing('hook');for(const n of [19,25,22])scope.answerFishing('answer-'+n);scope.answerFishing('roll');timers.shift()();
 assert.match(html,/Perch in your bag: 2/);assert.match(html,/Cast again/);assert.equal(writes,2);
 assert.equal(inventory.perchCount(saved),2);
 scope.answerFishing('cast');assert.match(html,/Twitch the line/);scope.closeSheet();
 assert(s.includes("action.startsWith('fish-')){answerFishing(action.slice(5));return;}"));
 assert.match(file('village-2d/river-fishing.css'),/prefers-reduced-motion/);
});
test('Cured Moth accepts a saved catch at every ribbon and bell stage without touching that errand',()=>{
 const s=file('healer/index.html'),run=fishing.cast(()=>0);
 fishing.tick(run);fishing.tick(run);fishing.hook(run);reel(run);fishing.beginRoll(run);fishing.roll(run,()=>.95);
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

test('Fast, medium, and slow answers set independent thresholds, with no timeout or guaranteed catch',()=>{
 for(const [time,target,steps] of [[2800,4,3],[2801,8,4],[6500,8,4],[6501,11,8],[60000,11,8]]){
  for(let die=1;die<=20;die++){
   const run=fishing.cast(()=>0), save={inventory:{}};
   fishing.tick(run);fishing.tick(run);fishing.hook(run,100);
   assert.equal(fishing.roll(run,()=>.99),'unavailable');
   assert.equal(reel(run,time),steps);assert.equal(run.target,target);
   assert.equal(fishing.roll(run,()=>.99),'unavailable');assert(fishing.beginRoll(run));assert(!fishing.beginRoll(run));
   assert.equal(fishing.land(save,run),false);
   assert.equal(fishing.roll(run,()=>(die-.5)/20),die>=target?'landed':'escaped');assert.equal(run.die,die);
   assert.equal(fishing.roll(run,()=>.99),'unavailable');
   assert.equal(fishing.land(save,run),die>=target);
  }
 }
});

test('A legacy perch stacks after a catch, and Moth eats exactly one',()=>{
 const s={inventory:{riverPerch:true},story:{healerCatFreed:true},gold:12};
 const run=fishing.cast(()=>0);
 fishing.tick(run);fishing.tick(run);fishing.hook(run);reel(run);fishing.beginRoll(run);fishing.roll(run,()=>.99);
 assert(fishing.land(s,run));assert.equal(inventory.perchCount(s),2);
 assert.deepEqual(inventory.keepsakes(s).map(x=>x.name),['River perch ×2']);
 assert(fishing.giveFish(s));assert.equal(inventory.perchCount(s),1);
 assert.equal(s.inventory.riverPerch,true);assert(!('riverPerchCount' in s.inventory));
 assert.equal(fishing.giveFish(s),false);
});

test('Wrong answers let the fish slip slightly and rotate in a new question; the reel recovers without a deadline',()=>{
 const run=fishing.cast(()=>0);fishing.tick(run);fishing.tick(run);fishing.hook(run,0);
 assert.equal(fishing.answer(run,19,1000),'pull');assert.equal(run.progress,3);
 assert.equal(fishing.answer(run,21,2000),'slip');assert.equal(run.progress,2);
 assert.equal(run.q.text,'6 × 5 − 8');
 assert.equal(fishing.answer(run,22,99000),'pull');assert.equal(run.progress,3);
 assert(reel(run)>=2);
});
