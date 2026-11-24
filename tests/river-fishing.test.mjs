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
 for(const q of fishing.problems){
   const [x,y]=q.prompt.split(' × ').map(Number);
   assert.equal(q.answer,x*y);assert.equal(new Set(q.choices).size,3);assert(q.choices.includes(q.answer));
 }
 const q=fishing.problems[0];
 assert.equal(fishing.catchFish(s,q,10),false);
 assert.equal(fishing.catchFish(s,{},undefined),false);
 assert.equal(fishing.catchFish({...s,testKit:true},q,q.answer),false);
 assert.equal(fishing.catchFish(s,q,q.answer),true);
 assert.deepEqual(inventory.keepsakes(s).map(x=>x.name),['River perch']);
 assert.equal(fishing.at(fishing.spot,s,()=>true),false);
 assert.equal(fishing.canGift(s),false);
 const reloaded=JSON.parse(JSON.stringify(s));reloaded.story.healerCatFreed=true;
 assert.equal(fishing.giveFish({...reloaded,testKit:true}),false);
 assert.equal(fishing.giveFish(reloaded),true);
 assert.equal(fishing.giveFish(reloaded),false);assert.equal(fishing.catchFish(reloaded,q,q.answer),false);
 assert.deepEqual(reloaded,{xp:5,gold:8,story:{healerCatFreed:true,mothFishGift:true},inventory:{}});
});
test('Real bank controls support letting go, a miss, retry, active-save guards and one catch',()=>{
 const s=file('village-2d/index.html'),hero={...fishing.spot};
 let saved={story:{},inventory:{},gold:8},key='slot-one',blocked=false,html='',writes=0,fishingCheck;
 const sheetShade={hidden:true},fishButton={hidden:true};
 const scope={window:{WillowmereFishing:fishing},document:{querySelector(id){assert.equal(id,'#fish-button');return fishButton;}},hero,fishingCheck,
   Math:{floor:Math.floor,random:()=>0},profiles:{saveKey:()=>key},free:()=>true,lineFree:()=>true,sheetShade,
   searchAvailable:()=>sheetShade.hidden&&!blocked,readProgress:()=>structuredClone(saved),
   closeSheet(){scope.fishingCheck=null;sheetShade.hidden=true;html='';},
   openSheet(t){scope.fishingCheck=null;sheetShade.hidden=false;html=t;},
   saveProgress(t){saved=structuredClone(t);writes++;}};
 vm.runInNewContext(part(s,'    const fishing=','    function currentSearchSite'),scope);
 scope.refreshFishButton();assert.equal(fishButton.hidden,false);
 blocked=true;fishButton.onclick();assert.equal(html,'');blocked=false;
 fishButton.onclick();assert.match(html,/3 × 4/);assert.match(html,/fish-answer-12/);
 assert.equal(fishButton.hidden,true);scope.closeSheet();scope.answerFishing(12);assert.equal(writes,0);
 fishButton.onclick();scope.answerFishing(10);assert.match(html,/got away/);assert.equal(writes,0);
 scope.closeSheet();fishButton.onclick();key='slot-two';scope.answerFishing(12);assert.equal(writes,0);
 fishButton.onclick();hero.x-=26;scope.answerFishing(12);assert.equal(writes,0);hero.x+=26;
 fishButton.onclick();scope.answerFishing(12);assert.match(html,/caught a river perch/);assert.match(html,/Pack.*Moth/);
 assert.equal(writes,1);assert.equal(saved.inventory.riverPerch,true);assert.equal(saved.gold,8);
 scope.closeSheet();scope.refreshFishButton();assert.equal(fishButton.hidden,true);scope.answerFishing(12);assert.equal(writes,1);
 assert.match(s,/startsWith\('fish-answer-'\)\)\{answerFishing\(Number\(action.slice\(12\)\)\)/);
 assert.equal('fish-answer-12'.slice(12),'12');
});
test('Cured Moth accepts a saved catch at every ribbon and bell stage without touching that errand',()=>{
 const s=file('healer/index.html'),q=fishing.problems[2];
 const base={story:{healerCatFreed:true},xp:3,gold:2};
 const stages=[structuredClone(base.story)];
 salvage.accept(base.story);stages.push(structuredClone(base.story));
 salvage.collect(base.story,'journal');salvage.collect(base.story,'medicineChest');stages.push(structuredClone(base.story));
 salvage.turnIn(base);stages.push(structuredClone(base.story));
 // Verify before-cure catch can be kept and gifted from a reloaded saved state.
 const fresh={story:{},xp:3};
 assert(fishing.catchFish(fresh,q,20));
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
