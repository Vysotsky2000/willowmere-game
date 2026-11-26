import test from 'node:test';
import assert from 'node:assert/strict';
import orders from '../shop/paid-orders.js';
import mara from '../tavern/counter-ledger.js';

const oldHero = {story:{outfitterQuestComplete:true}, gold:2, silver:3, copper:1, xp:22,
  maraCounter:{orders:2,servings:{stew:1}}, inventory:{wildMint:1}};
const reload = s=>JSON.parse(JSON.stringify(s));

test('Every paid order requires its sample and both calculations in sequence',()=>{
  for (const job of orders.jobs) {
    let hero=reload(oldHero);
    const steps=[...orders.samples[job.kind],...orders.questions(job).map(q=>q.answer)];
    assert.equal(orders.advance({...hero,story:{}},job.id,0,steps[0]),undefined);
    assert.equal(orders.advance(hero,job.id,steps.length-1,steps.at(-1)),undefined);
    for(const [index,input] of steps.entries()){
      assert.equal(orders.advance(hero,job.id,index,'wrong'),undefined);
      const previous=hero;
      hero=reload(orders.advance(hero,job.id,index,input));
      assert.equal(orders.advance(hero,job.id,index,input),undefined);
      assert.equal(orders.progress(hero,job),index+1);
      if(index<steps.length-1)assert.equal(mara.wealth(hero),mara.wealth(previous));
    }
    assert.equal(hero.torrenOrders[job.id],'paid');
    assert.equal(mara.wealth(hero),276+10*job.silver);
    assert.equal(mara.revision(hero),1);
    assert.deepEqual(hero.maraCounter.servings,oldHero.maraCounter.servings);
    assert.deepEqual(hero.story,oldHero.story);
    assert.equal(hero.xp,22);
    assert.equal(orders.advance(hero,job.id,steps.length,undefined),undefined);
    assert.equal(orders.progress(oldHero,job),0);
    const q=mara.quote(hero,'cook','mint');
    assert.equal(mara.wealth(mara.settle(hero,q,q.target).save),mara.wealth(hero)-12);
  }
});
test('Silver from different jobs accumulates in a decimal purse without reconverting',()=>{
  let hero={...oldHero,gold:0,silver:0,copper:0,maraCounter:{decimalPurse:true}};
  const forms=[['watch',28,19],['yard',42,8],['scouts',6,3],['parade',5,15],
    ['gate',36,22],['school',56,9],['riders',9,2],['banner',7,21]];
  for(const [id,first,last] of forms){
    const j=orders.jobs.find(j=>j.id===id),steps=[...orders.samples[j.kind],first,last];
    for(const [i,input] of steps.entries())hero=reload(orders.advance(hero,id,i,input));
  }
  assert.deepEqual([hero.gold,hero.silver,hero.copper],[2,1,0]);
  assert.equal(Object.keys(hero.torrenOrders).length,8);
  assert.equal(mara.revision(hero),8);
});
