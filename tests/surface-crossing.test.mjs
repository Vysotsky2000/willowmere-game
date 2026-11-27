import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{create}=require('../village-2d/surface-crossing.js');
const answer=x=>{const [a,b,c=0]=x.view().prompt.match(/\d+/g).map(Number);return a*b-c;};
const miss=x=>x.submit(x.view().choices.find(n=>n!==answer(x)));
const start=()=>{const x=create({random:()=>.42});assert.equal(x.tick(900000),null);assert.equal(miss(x),'practice-miss');assert.equal(x.view().phase,'practice');assert.equal(x.submit(6),'practice');return x;};

test('one untimed practice then four strong strokes land; two-step gets more time',()=>{
  const x=start();
  for(let i=0;i<4;i++){
    if(i===3){assert.match(x.view().prompt,/−/);assert.equal(x.view().remaining,15500);}
    const v=x.view();assert.equal(v.choices.length,3);assert.equal(new Set(v.choices).size,3);
    assert(v.choices.includes(answer(x)));assert.equal(x.submit(answer(x)),'strong');
  }
  assert.equal(x.view().phase,'landed');assert.equal(x.view().progress,1);
  assert.equal(x.cancel(),false);assert.equal(x.submit(0),null);
});
test('five entirely slow correct strokes suffice; background adds zero time',()=>{
  const x=start();
  for(let i=0;i<5;i++){
    const v=x.view();x.tick(120000,false);assert.equal(x.view().remaining,v.remaining);
    x.tick(8100);assert.equal(x.submit(answer(x)),'steady');
  }
  assert.equal(x.view().phase,'landed');assert.equal(x.view().attempts,5);
});
test('timeouts or wrong taps dip and return; retry and cancel preserve isolation',()=>{
  const x=start();
  assert.equal(x.submit(answer(x)),'strong');const old=x.view().progress;
  assert.equal(x.tick(12000),'dip');assert(x.view().progress<old);
  assert.equal(miss(x),'dip');assert.equal(miss(x),'dip');assert.equal(x.view().phase,'returned');
  assert.equal(x.retry(),true);assert.equal(x.view().run,1);assert.equal(x.view().progress,0);
  assert.equal(x.view().attempts,0);assert(x.cancel());assert.equal(x.tick(100000),null);
  assert.equal(x.view().phase,'cancelled');assert(x.view().choices.length===0);
});
test('untimed choice applies before launch; no shipping-side effects or global clock',()=>{
  const x=create();assert(x.changeTiming(true));x.submit(6);
  assert.equal(x.view().remaining,Infinity);assert.equal(x.tick(750000),null);
  assert.equal(x.changeTiming(false),false);assert.equal(x.submit(answer(x)),'strong');
});
