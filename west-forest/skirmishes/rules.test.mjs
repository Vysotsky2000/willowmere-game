import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newQuestion,checkQuestion} from './rules.mjs';
test('eight distinct area rounds, meaningful factors and unique seals',()=>{
 const all=new Set();
 for(let i=0;i<8;i++){
  const q=newQuestion('rootlurker',()=>i/8);
  assert.equal(q.choices.length,new Set(q.choices).size);
  assert.equal(q.choices.filter(x=>checkQuestion(q,x)).length,1);
  assert.equal(q.across*q.deep,q.answer);
  assert(q.deep>=6&&q.across>=6);
  all.add([q.across,q.deep].join('x'));
 }
 assert.equal(all.size,8);
});
test('all light jars require regrouping and can be built',()=>{
 for(let i=0;i<8;i++){
  const q=newQuestion('lantern-thief',()=>i/8);
  assert(q.total%10<q.stolen%10);
  assert(q.answer>=10&&q.answer<100);
  assert(checkQuestion(q,10*Math.floor(q.answer/10)+q.answer%10));
  assert(!checkQuestion(q,NaN));assert(!checkQuestion(q,q.answer+1));
 }
 assert.throws(()=>newQuestion('bogus'));
});

test('a second strike never repeats the first answer even with identical RNG',()=>{
 for(const kind of ['rootlurker','lantern-thief'])for(let i=0;i<8;i++){
  const rng=()=>i/8,q=newQuestion(kind,rng),next=newQuestion(kind,rng,q);
  assert.notEqual(next.answer,q.answer);
 }
});
