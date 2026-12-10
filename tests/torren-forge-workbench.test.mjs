import {test} from 'node:test';
import assert from 'node:assert/strict';
import forge from '../shop/forge-workbench.js';
import ledger from '../tavern/counter-ledger.js';
test('every workbench ticket is solvable by using its tool, and duplicate ingots and rivets are not extra material',()=>{
 for(const job of forge.jobs)for(let v=0;v<job.types.length;v++){
  const t=forge.ticket(job.id,v);
  let proof;
  if(job.id==='hinge')proof=t.values.filter(n=>n%t.base===0);
  if(job.id==='shoe')for(let a=0;a<8;a++)for(let b=0;b<8;b++)if(a*4+b*7===t.target)proof=[...Array(a).fill(4),...Array(b).fill(7)];
  if(job.id==='hook')for(let m=1;m<16;m++) {
   const weights=t.values.filter((_,i)=>m&(1<<i));
   if(weights.reduce((a,b)=>a+b,0)===t.target)proof=weights;
  }
  assert(forge.solved(job.id,v,proof),[job.id,v,proof]);
  assert(!forge.solved(job.id,v,[]));
  assert(!forge.solved(job.id,v,[proof[0],proof[0],proof[0],proof[0]]));
 }
});
test('settling a forge job once preserves progression and cannot double-pay or charge anything',()=>{
 const s={story:{outfitterQuestComplete:true,other:true},hp:4,gold:5,silver:2,copper:3,shopOwned:{shortbow:true},torrenOrders:{watch:'paid'}};
 const a=forge.settle(s,'hinge',0,[20,24,28,32],ledger);
 assert.equal(ledger.wealth(a.save),ledger.wealth(s)+20);
 assert.equal(a.paid,2);
 assert.equal(a.xp,6);
 assert.equal(a.save.xp,6);
 assert.deepEqual(a.save.story,s.story);
 assert.deepEqual(a.save.shopOwned,s.shopOwned);
 assert.deepEqual(a.save.torrenOrders,s.torrenOrders);
 assert.equal(a.save.hp,s.hp);
 assert.deepEqual(forge.settle(a.save,'hinge',0,[20,24,28,32],ledger),{paid:0,xp:0,save:a.save});
 assert.equal(forge.settle(s,'hinge',0,[20,24,28],ledger),null);
 assert.equal(forge.settle({...s,testKit:true},'hinge',0,[20,24,28,32],ledger),null);
 assert.equal(forge.settle({...s,story:{}},'hinge',0,[20,24,28,32],ledger),null);
});
test('a bellows pull releases one pulse at the reached notch, and short tugs do not heat',()=>{
 assert.deepEqual([-10,0,33,34,71,72,86,400].map(forge.bellowsPulse),[0,0,0,4,4,7,7,7]);
});

test('late forge bonus credits the paid silver once and adds spendable hero XP',()=>{
 const s={story:{outfitterQuestComplete:true},silver:9,xp:98,torrenForgeOrders:{shoe:true}};
 const a=forge.settle(s,'shoe',0,[7,4,4,4,4],ledger);
 assert.equal(a.paid,1);
 assert.equal(ledger.wealth(a.save),ledger.wealth(s)+10);
 assert.equal(a.save.xp,104);
 assert.equal(a.save.torrenForgeFinishes.shoe,true);
 assert.deepEqual(forge.settle(a.save,'shoe',0,[7,4,4,4,4],ledger),{paid:0,xp:0,save:a.save});
 assert.equal(s.torrenForgeFinishes,undefined);
 assert.equal(s.xp,98);
});
