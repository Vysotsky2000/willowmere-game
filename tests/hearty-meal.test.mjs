import test from 'node:test';
import assert from 'node:assert/strict';
import meal from '../assets/hearty-meal.js';
test('the soup offers exactly three nonstacking checks, and nothing changes HP, stats or poison',()=>{
  let h={hp:4,maxHp:8,poisonTurns:4,stats:{CON:12}};
  assert.equal(meal.remaining(h),0);
  assert(meal.arm(h));
  assert.equal(meal.arm(h),false);
  for(const left of [2,1,0]){
    assert.equal(meal.use(h),2);
    h=JSON.parse(JSON.stringify(h));
    assert.equal(meal.remaining(h),left);
    assert.deepEqual([h.hp,h.maxHp,h.poisonTurns,h.stats.CON],[4,8,4,12]);
  }
  assert.equal(meal.use(h),0);
  assert.equal(meal.arm({...h,testKit:true}),false);
  assert.equal(meal.remaining({heartyMeal:{left:100}}),3);
});
