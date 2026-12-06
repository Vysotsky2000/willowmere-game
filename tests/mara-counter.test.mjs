import test from 'node:test';
import assert from 'node:assert/strict';
import L from '../tavern/counter-ledger.js';
import bag from '../assets/willowmere-inventory.js';
import supper from '../assets/river-supper.js';

const hero=()=>({hp:2,maxHp:6,gold:2,silver:3,inventory:{riverPerch:true,riverPerchCount:4,wildMint:1},
  story:{healerRescued:true},recipes:{legacy:true}});
const reload=s=>JSON.parse(JSON.stringify(s));
const valid=(s,kind,id)=>{const q=L.quote(s,kind,id);assert(q);return L.settle(s,q,q.target).save;};

test('Legacy four-silver gold is preserved through sales, change, external gold rewards and reloads',()=>{
  const old=hero(),s=valid(old,'sell','riverPerch');
  assert.equal(L.wealth(old),275);assert.deepEqual([s.gold,s.silver,s.copper],[3,0,5]);
  assert.equal(bag.perchCount(s),3);assert.equal(bag.perchCount(old),4);
  assert.deepEqual(s.recipes,old.recipes);assert.equal(L.wealth(reload(s)),305);
  const first=L.quote(s,'cook','perch');assert.equal(first.change,false);
  const meal=L.settle(s,first,7*10).save;meal.gold+=1;
  const next=L.quote(reload(meal),'cook','perch');assert.equal(next.change,true);
  for(const tender of [30,3*10,2*10+10]){
    const done=L.settle(meal,next,tender);
    assert.equal(L.wealth(done.save),L.wealth(meal)-70);
    assert.equal(L.serving(done.save,'perch'),2);
    assert.equal(L.settle(done.save,next,tender).status,'stale');
  }
  assert.equal(L.quote({...s,testKit:true},'cook','perch'),null);
});

test('Wrong confirms cost at most one HP, stale quotes and unavailable resources cost nothing',()=>{
  for(const hp of [1,2,6]){
    const s={...hero(),hp},q=L.quote(s,'sell','riverPerch'),r=L.settle(s,q,0);
    assert.equal(r.status,'refused');assert.equal(r.save.hp,Math.max(1,hp-1));
    assert.deepEqual(r.save.inventory,s.inventory);assert.equal(r.save.gold,s.gold);
    assert.equal(r.save.silver,s.silver);assert.equal(r.save.copper,s.copper);
    assert.equal(L.settle(reload(r.save),q,0).status,'stale');
    assert.equal(L.settle({...s,inventory:{}},q,0).status,'stale');
  }
});

test('Every recipe consumes its own stock once, keeps its serving and heals a bounded amount',()=>{
  for(const [id,r] of Object.entries(L.recipes)){
    const s=hero();
    for(const ingredient of r.needs)bag.changeIngredient(s,ingredient,1);
    const cooked=reload(valid(s,'cook',id));
    assert(cooked.maraCounter.recipes[id]);assert.deepEqual(cooked.recipes,s.recipes);
    for(const key of r.needs)assert.equal(bag.ingredientCount(cooked,key),bag.ingredientCount(s,key)-1);
    if(id==='soup'){assert(supper.canDeliver(cooked,'alden'));assert(!L.quote(cooked,'cook',id));continue;}
    if(r.hearty)continue;
    assert.equal(L.serving(cooked,id),1);
    for(const maxHp of [4,6,20])for(const hp of [1,maxHp-1,maxHp]){
      const z={...cooked,hp,maxHp},q=L.quote(z,'eat',id);
      if(hp===maxHp){assert.equal(q,null);continue;}
      const result=L.settle(z,q,0);
      assert.equal(result.gain,Math.min(maxHp-hp,maxHp-2,r.hp));
      assert(result.save.hp<=maxHp);if(hp===1)assert(result.save.hp<maxHp);
      assert.equal(L.settle(result.save,q,0).status,'stale');assert(!L.serving(result.save,id));
    }
  }
});


test('hearty bowls can be bought without ingredients and may be eaten at full HP, without stacking',()=>{
  const type=['heartyMeat','heartyFish'];
  let s={...hero(),hp:6,maxHp:6,inventory:{}};
  for(const id of type)s=reload(valid(s,'cook',id));
  for(const id of type)assert.equal(L.serving(s,id),1);
  const ate=L.settle(s,L.quote(s,'eat','heartyMeat'),0);
  assert(ate.hearty);
  assert.equal(ate.save.hp,6);
  assert.equal(ate.save.maxHp,6);
  assert.deepEqual(ate.save.heartyMeal,{left:3});
  assert.equal(L.serving(ate.save,'heartyMeat'),0);
  assert.equal(L.serving(ate.save,'heartyFish'),1);
  assert.equal(L.quote(ate.save,'eat','heartyFish'),null);
});
