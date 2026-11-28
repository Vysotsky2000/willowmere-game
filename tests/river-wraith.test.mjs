import test from 'node:test';
import assert from 'node:assert/strict';
import {diveWorld} from './helpers/current-dive-world.mjs';
import dive from '../village-2d/river-dive.js';
import wraith from '../village-2d/river-wraith.js';
test('New dives vary strong times tables and subtraction with borrowing without changing breath rules',()=>{
 const seen=[new Set(),new Set()];
 for(let i=0;i<72;i++){
  let seed=Math.imul(i+1,2654435761)>>>0;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const start=wraith.begin(random);
  const [first,second]=start.questions;
  for(const [round,q] of start.questions.entries()){
   const [a,op,b]=q.prompt.split(' '),left=Number(a),right=Number(b);
   if(round===0){assert.equal(op,'×');assert(Math.min(left,right)>=6);}
   else {assert.equal(op,'−');assert(left%10<right%10);}
   assert.equal(q.answer,round===0?left*right:left-right);
   assert.equal(q.choices.length,3);assert.equal(new Set(q.choices).size,3);
   assert(q.choices.includes(q.answer));seen[round].add(q.prompt);
  }
  const wrong=first.choices.find(n=>n!==first.answer);
  assert.equal(wraith.act(start,-1),start);
  assert.deepEqual(wraith.act(start,'surface'),{...start,end:'retreat'});
  const miss=wraith.act(start,wrong);
  assert.equal(miss.breath,2);assert.equal(wraith.question(miss),first);
  const one=wraith.act(start,first.answer);
  assert.equal(one.round,1);assert.equal(one.breath,3);assert.equal(wraith.act(one,second.answer).end,'won');
  let air=start;for(let k=0;k<3;k++)air=wraith.act(air,wrong);
  assert.equal(air.breath,0);assert.equal(air.end,'air');assert.equal(wraith.act(air,first.answer),air);
 }
 assert.deepEqual(seen.map(pool=>pool.size),[6,6]);
});
test('Actual village flow keeps the wraith out of practice, requires opt-in, and changes no save rewards',()=>{
 const x=diveWorld();
 x.button.onclick();assert.equal(x.active.options.onWraith,null);
 x.toBed();x.surface();assert.equal(x.writes,1);assert.match(x.html,/Dive learned/);
 x.close();const unchanged=structuredClone(x.state);
 x.button.onclick();assert.equal(typeof x.active.options.onWraith,'function');
 x.toBed();x.surface();assert.doesNotMatch(x.html,/river-wraith/);
 x.close();x.button.onclick();x.wraith();
 assert.match(x.html,/Face the river wraith/);assert.match(x.html,/Surface now/);assert.match(x.html,/river-wraith\.svg/);
 x.scope.actWraith('56');assert.match(x.html,/Beyond the reeds/);x.scope.actWraith('surface');assert.match(x.html,/leave the wraith/);
 x.close();x.button.onclick();x.wraith();x.scope.actWraith('fight');
 assert.match(x.html,/[6-9] × [6-9]/);assert.match(x.html,/Breath: 3 \/ 3/);
 const wrong=()=>{const [a,op,b]=x.html.match(/<b>(\d+) ([×−]) (\d+)<\/b>/).slice(1);return [...x.html.matchAll(/data-sheet-action="wraith-(\d+)"/g)].map(m=>+m[1]).find(n=>n!==(op==='×'?+a*+b:+a-+b));};
 for(let i=0;i<3;i++)x.scope.actWraith(String(wrong()));
 assert.match(x.html,/float back/);
 x.close();x.button.onclick();x.wraith();x.scope.actWraith('fight');
 const right=()=>{const [a,op,b]=x.html.match(/<b>(\d+) ([×−]) (\d+)<\/b>/).slice(1);return String(op==='×'?+a*+b:+a-+b);};
 x.scope.actWraith(right());assert.match(x.html,/\d\d − \d\d/);
 x.scope.actWraith(right());assert.match(x.html,/The wraith retreats/);
 assert.deepEqual(x.state,unchanged);assert.equal(x.writes,1);assert.deepEqual(x.hero,dive.spot);
});
