import assert from 'node:assert/strict';
import test from 'node:test';
import C from '../assets/clarity-potion.js';

test('bottles are earned once, survive other encounters and spend on one crow token',()=>{
  const a={},b={};
  assert.equal(C.drink(a),false);
  assert.equal(C.earn(a),true);
  assert.equal(C.earn(a),false);
  assert.equal(C.drink(a),true);
  assert.equal(C.drink(a),false);
  assert.equal(C.earn(a),false);
  assert.deepEqual(C.encounter(a,''),{aided:false,spent:false});
  assert.equal(C.status(a).primed,true);
  assert.deepEqual(C.encounter(a,'one'),{aided:true,spent:true});
  const reload=JSON.parse(JSON.stringify(a));
  assert.deepEqual(C.encounter(reload,'one'),{aided:true,spent:false});
  assert.deepEqual(C.encounter(reload,'other'),{aided:false,spent:false});
  assert.deepEqual(C.encounter(b,'one'),{aided:false,spent:false});
  C.settle(reload,'one');
  assert.deepEqual(C.encounter(reload,'one'),{aided:false,spent:false});
  assert.equal(C.earn({testKit:true}),false);
  assert.equal(C.earn(reload),true);
});
test('only the current hero’s genuine crow adventure can use the charge',()=>{
  const store=(...stamp)=>({getItem:()=>JSON.stringify(stamp)});
  const search='?villageEncounter=crow&adventure=forest-fight';
  assert.equal(C.ticket('mine',search,store('mine','crow','forest-fight',true)),'forest-fight');
  assert.equal(C.ticket('mine',search,store('other','crow','forest-fight',true)),'');
  assert.equal(C.ticket('mine',search+'&qa=1',store('mine','crow','forest-fight',true)),'');
  assert.equal(C.ticket('mine',search,store('mine','crow','forest-fight',false)),'');
  assert.equal(C.ticket('mine',search.replace('crow','rat'),store('mine','crow','forest-fight',true)),'');
});
