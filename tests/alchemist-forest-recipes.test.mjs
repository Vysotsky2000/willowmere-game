import test from 'node:test';
import assert from 'node:assert/strict';
import A from '../assets/alchemy.js';
import I from '../assets/willowmere-inventory.js';
const fresh=()=>({hp:8,maxHp:12,gold:3,story:{alchemistSearch:{rescued:true}},inventory:{}});

test('each requested forest ingredient teaches only its matching persistent recipe',()=>{
  let h=fresh();
  assert.equal(A.batch(h,'bitterroot'),null);
  assert.equal(A.askForest(h,'bitterroot'),true);
  assert.equal(A.teachForest(h,'bitterroot'),false);
  assert.equal(I.changeIngredient(h,'burdockRoot',1),true);
  assert.equal(A.batch(h,'bitterroot'),null);
  assert.equal(A.teachForest(h,'bitterroot'),true);
  assert.equal(A.teachForest(h,'bitterroot'),false);
  assert.equal(I.ingredientCount(h,'burdockRoot'),1);
  assert.equal(A.batch(h,'barkskin'),null);

  assert.equal(I.changeIngredient(h,'pineResin',1),true);
  assert.equal(A.teachForest(h,'barkskin'),false);
  assert.equal(A.askForest(h,'barkskin'),true);
  assert.equal(A.teachForest(h,'barkskin'),true);
  h=JSON.parse(JSON.stringify(h));
  for (const id of ['bitterroot','barkskin']){
    const b=A.batch(h,id);
    assert.ok(b);
    assert.equal(A.brew(h,b,b.answer+1),false);
    assert.equal(A.brew(h,b,b.answer),true);
    assert.equal(A.brew(h,b,b.answer),false);
    assert.equal(A.count(h,id),1);
  }
  assert.equal(A.batch(h,'mending').guided,true,'forest recipes never spoil the free first lesson');
  assert.equal(I.ingredientCount(h,'pineResin'),0);
  assert.equal(A.batch(h,'antidote'),null);
});

test('one charge per potion; no stacking, no consumption on a harmless hit, no poison cure',()=>{
  const h=fresh();h.alchemy={bottles:{bitterroot:2,barkskin:2}};
  assert(A.drink(h,'barkskin'));
  assert.equal(A.drink(h,'barkskin'),false);
  assert.equal(A.guardPhysical(h,0),0);
  assert.equal(A.guardPhysical(h,5),3);
  assert.equal(A.guardPhysical(h,5),5);
  assert(A.drink(h,'bitterroot'));
  assert.equal(A.drink(h,'bitterroot'),false);
  assert.equal(A.guardVenom(h),true);
  assert.equal(A.guardVenom(h),false);
  assert(A.poison(h));
  assert.equal(A.drink(h,'bitterroot'),false);
  assert.equal(A.poisonTurns(h),A.VENOM_TURNS);
  assert.equal(A.count(h,'bitterroot'),1);
});
