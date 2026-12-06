import test from 'node:test';
import assert from 'node:assert/strict';
import {regionJob,question,award,FIRST_WALK,REPEAT_WALK} from '../country/road-math.mjs';

test('country workouts use the appropriate arithmetic and refresh questions',()=>{
 assert.equal(regionJob('Old Orchard'),'orchard');
 assert.equal(regionJob('Hay Meadow'),'meadow');
 assert.equal(regionJob('Willow Marsh'),'water');
 assert.equal(regionJob('Mosswood'),'wood');
 for(const job of ['orchard','meadow','water','wood']){
  let prev='';
  for(let i=0;i<36;i++){
   const q=question(job,Math.random,prev);
   assert.notEqual(q.tag,prev);prev=q.tag;
   assert.equal(q.answer,job==='orchard'||job==='meadow'?q.a*q.b:q.a-q.b);
   assert.equal(new Set(q.picks).size,3);
   assert.equal(q.picks.filter(n=>n===q.answer).length,1);
   assert(Math.min(q.a,q.b)>=6);
  }
 }
 assert(FIRST_WALK>=100&&REPEAT_WALK>FIRST_WALK*2);
});
test('a verified first roadside job rewards only that biome and preserves the older save',()=>{
 const old={gold:14,xp:7,story:{moth:true},inventory:{lockpicks:true}};
 const first=award(old,'water');assert.equal(first.save.gold,17);assert.equal(first.silver,3);
 assert.equal(award(first.save,'water').silver,0);
 assert.equal(award(first.save,'meadow').save.gold,20);
 assert.equal(award(first.save,'bogus'),null);
 assert.deepEqual(first.save.story,old.story);
 assert.equal(first.save.xp,old.xp);
 assert.equal(old.gold,14);
});
