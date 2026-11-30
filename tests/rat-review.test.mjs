import test from 'node:test';
import assert from 'node:assert/strict';
import R from '../combat/rat-review.js';
const fight=(token='a', extra={})=>({id:'rat',source:'roam',ratReviewTicket:token,...extra});
test('one miss survives save and waits for another fight and practice gap',()=>{
 let s={roamWins:3};
 assert.equal(R.miss(s,fight(),8,1000),true);
 assert.equal(R.miss(s,fight(),9,1010),false);
 s=JSON.parse(JSON.stringify(s));
 assert.equal(R.due(s,fight(),999999),null);
 assert.equal(R.due(s,fight('b'),180999),null);
 assert.equal(R.due(s,fight('b'),181000),8);
 assert.equal(R.due({...s,roamWins:4},fight('b'),1020),8);
 assert.equal(R.due({...s,roamWins:4},fight('c'),1030),8);
 assert.equal(R.clear(s,fight('b'),8),true);
 assert.equal(R.due(s,fight('b'),999999),null);
});
test('packs, bosses, unsupported entries, tutorials and Test Kit never schedule',()=>{
 for(const [s,b] of [[{roamWins:0},fight()],[{roamWins:2,testKit:true},fight()],
  [{roamWins:2},fight('',{})],[{roamWins:2},fight('tok',{pack:{}})],[{roamWins:2},fight('tok',{source:'tavern'})]]){
  assert.equal(R.miss(s,b,8,1000),false);
  assert.equal(R.due(s,b,999999),null);
 }
 const storage={getItem:()=>JSON.stringify(['slot','rat','token',true])};
 const query='?villageEncounter=rat&adventure=token';
 assert.equal(R.ticket('slot',query,storage),'token');
 assert.equal(R.ticket('slot',query+'&qa=1',storage),'');
 assert.equal(R.ticket('slot',query+'&ratPack=2',storage),'');
 assert.equal(R.ticket('other',query,storage),'');
});
