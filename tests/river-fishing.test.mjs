import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import fishing from '../assets/river-fishing.js';
import inventory from '../assets/willowmere-inventory.js';
import salvage from '../healer/moth-salvage.js';
import search from '../village-2d/hidden-search.js';
const file=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
function reel(run){
 while(run.stage==='water'){
  const wave=run.wave,correct=run.bubbles.filter(n=>n%run.table===0);
  for(const n of correct.reverse())fishing.pop(run,wave,n);
 }
 assert.equal(run.stage,'landing');
}
test('The existing walkable Fish entry stays separate from Search and Test Kit',()=>{
 const save={xp:5,gold:8,story:{}};
 assert(fishing.at(fishing.spot,save,()=>true));
 assert(!fishing.at(fishing.spot,save,()=>false));
 assert(!fishing.at({...fishing.spot,x:fishing.spot.x-26},save,()=>true));
 assert(!fishing.at(fishing.spot,{...save,testKit:true},()=>true));
 for(const point of search.sites)assert(Math.hypot(fishing.spot.x-point.x,fishing.spot.y-point.y)>fishing.spot.radius+point.r);
});
test('Every correct bubble is needed, in any order. Slips and stale taps cannot reset or advance a shoal',()=>{
 const sample=fishing.cast(()=>.99),[a,b,c]=sample.bubbles.filter(n=>n%4===0),wrong=sample.bubbles.find(n=>n%4!==0);
 for(const order of [[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]]){
  const run=fishing.cast(()=>.99);
  assert.equal(run.table,4);assert.equal(new Set(run.bubbles).size,6);
  assert.equal(fishing.pop(run,0,order[0]),'pull');const progress=run.progress;
  assert.equal(fishing.pop(run,0,wrong),'slip');assert(run.progress<progress);
  assert(run.popped.has(order[0]));assert.equal(fishing.pop(run,0,wrong),'unavailable');
  assert.equal(fishing.pop(run,0,order[0]),'unavailable');
  assert.equal(fishing.pop(run,0,order[1]),'pull');assert.equal(run.wave,0);
  assert.equal(fishing.pop(run,0,order[2]),'wave');assert.equal(run.table,6);
  assert.equal(fishing.pop(run,0,run.bubbles.find(n=>n%4===0)),'unavailable');
  for(const n of run.bubbles.filter(n=>n%6===0))fishing.pop(run,1,n);
  assert.equal(run.table,7);assert.equal(run.stage,'water');reel(run);
 }
});
test('Recasts give different arithmetic without shrinking the thinking window',()=>{
 const openers=new Set(), harder=new Set();
 let seed=12345;
 const roll=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
 for(let i=0;i<72;i++){
  const run=fishing.cast(roll);
  for(const table of [4,6,7]){
   assert.equal(run.table,table);
   const numbers=run.bubbles.slice(),correct=numbers.filter(n=>n%table===0);
   assert.equal(numbers.length,6);assert.equal(new Set(numbers).size,6);
   assert.equal(correct.length,3);
   for(const n of correct){const factor=n/table;assert(factor>=3&&factor<=9);}
   if(table===4)openers.add(correct.sort((a,b)=>a-b).join('/'));
   else correct.filter(n=>n/table>=8).forEach(n=>harder.add(n));
   for(const n of correct)fishing.pop(run,run.wave,n);
  }
 }
 assert(openers.size>15);
 assert(harder.has(48)&&harder.has(54)&&harder.has(56)&&harder.has(63));
});
test('The first shoal gives thinking time, while an unattended or badly slipping line can escape',()=>{
 const run=fishing.cast(),start=run.progress;
 assert.equal(fishing.advance(run,20),'water');assert(run.progress<start);
 assert.equal(fishing.advance(run,0),'water');assert.equal(fishing.pop(run,0,run.bubbles.find(n=>n%4===0)),'pull');
 assert.equal(fishing.advance(run,55),'escaped');assert.equal(fishing.pop(run,0,run.bubbles.find(n=>n%4===0)),'unavailable');
 assert(!fishing.finishLanding(run));assert(!fishing.roll(run));assert(!fishing.land({},run));
 const slip=fishing.cast();fishing.advance(slip,41);
 assert.equal(fishing.pop(slip,0,slip.bubbles.find(n=>n%4!==0)),'slip');assert.equal(slip.stage,'escaped');
});
test('All twenty faces award the catch and occasional salmon only after landing, once per run',()=>{
 for(let die=1;die<=20;die++){
  const run=fishing.cast(),save={inventory:{},gold:7,xp:3};
  assert(!fishing.roll(run));assert(!fishing.land(save,run));reel(run);assert(!fishing.roll(run));
  assert(fishing.finishLanding(run));assert(!fishing.finishLanding(run));
  assert(fishing.roll(run,()=>(die-.5)/20));assert(!fishing.roll(run));assert.equal(run.die,die);
  assert(!fishing.land({...save,testKit:true},run));
  assert(fishing.land(save,run));assert(!fishing.land(save,run));
  const reloaded=JSON.parse(JSON.stringify(save));
  const expected=[die<=4?'Waterlogged boot':die>=19?'River pearl':'River perch'];
  if(die>=16&&die<=18)expected.push('River salmon');
  assert.deepEqual(inventory.keepsakes(reloaded).map(x=>x.name),expected);
  assert.equal(reloaded.gold,7);assert.equal(reloaded.xp,3);
 }
});
test('A new perch stacks with a legacy perch and Moth still receives one',()=>{
 const save={inventory:{riverPerch:true},story:{healerCatFreed:true}};
 const run=fishing.cast();reel(run);fishing.finishLanding(run);fishing.roll(run,()=>.55);assert(fishing.land(save,run));
 assert.equal(inventory.perchCount(save),2);assert(fishing.giveFish(save));assert.equal(inventory.perchCount(save),1);
 assert(!fishing.giveFish(save));assert.equal(save.inventory.riverPerch,true);
});
test('Cured Moth accepts a saved catch at every ribbon and bell stage without touching that errand',()=>{
 const run=fishing.cast(()=>0);
 reel(run);fishing.finishLanding(run);fishing.roll(run,()=>.55);
 const base={story:{healerCatFreed:true},xp:3,gold:2};
 const stages=[structuredClone(base.story)];
 salvage.accept(base.story);stages.push(structuredClone(base.story));
 salvage.collect(base.story,'journal');salvage.collect(base.story,'medicineChest');stages.push(structuredClone(base.story));
 salvage.turnIn(base);stages.push(structuredClone(base.story));
 // Verify before-cure catch can be kept and gifted from a reloaded saved state.
 const fresh={story:{},xp:3};
 assert(fishing.land(fresh,run));
 for(const story of stages){
   let state={...structuredClone(fresh),story:structuredClone(story)};
   assert(fishing.canGift(state));assert(fishing.giveFish(state));
   state=JSON.parse(JSON.stringify(state));assert(!fishing.giveFish(state));
   assert.deepEqual(state.story,{...story,mothFishGift:true});assert.equal(state.xp,3);

 }
});
