import test from 'node:test';
import assert from 'node:assert/strict';
import '../village-2d/encounter-pacing.js';
import '../assets/willowmere-inventory.js';
import hunt from '../badges/todays-hunt.js';
import streak from '../badges/six-win.js';

test('daily rotation uses actual pack unlock, hound level and equipped shield',()=>{
 const s={level:1,roamWins:0},ids=()=>[0,1,2,3,4,5].map(day=>hunt.offer(s,{day}).id);
 assert.deepEqual([...new Set(ids())],['carry']);
 s.roamWins=1;assert.deepEqual([...new Set(ids())],['carry','sixes']);
 s.shopOwned={'wooden-shield':true};s.level=2;
 assert(!ids().includes('block'));
 s.shopEquip={shield:'wooden-shield'};assert.deepEqual(ids(),['carry','sixes','block','carry','sixes','block']);
 s.testKit=true;assert.equal(hunt.offer(s,{day:2}),null);
});
test('settle a stamp after six enemies, exactly once, with observed math and a matching date',()=>{
 const s={},date=new Date(2026,11,5,12),day=streak.status(s,date).day;
 const receipt=hunt.credit({hunt:{id:'block',day},huntBlock:true});
 for(const b of [{hunt:{id:'block'}},{hunt:{id:'sixes'},huntSix:true},{hunt:{id:'carry'}},{}])
   assert.equal(hunt.credit(b),null);
 streak.record(s,'pack-1',3,date);streak.record(s,'pack-2',3,date);
 assert.equal(streak.record(s,'one',1,date,receipt).hunt.count,1);
 assert.equal(streak.record(s,'one',1,date,receipt).hunt.count,1);
 const result=streak.record(s,'two',1,date,receipt);
 assert.deepEqual([result.completed,result.current,result.victories,result.hunt.stamped],[false,1,6,true]);
 streak.record(s,'three',1,date,receipt);
 assert.deepEqual(s.sixWinStreak.stamps,{[day]:'block'});
 const tomorrow=new Date(2026,11,6,0,1);
 assert.equal(streak.record(s,'late',1,tomorrow,receipt).hunt,null);
 assert.deepEqual(s.sixWinStreak.stamps,{[day]:'block'});
});
