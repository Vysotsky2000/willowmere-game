import test from 'node:test';
import assert from 'node:assert/strict';
import {diveWorld} from './helpers/current-dive-world.mjs';
import dive from '../village-2d/river-dive.js';
import wraith from '../village-2d/river-wraith.js';
test('Two correct underwater dodges beat the wraith; mistakes and retreat can only end on shore',()=>{
 const start=wraith.begin(); assert.equal(wraith.act(start,42),start);
 for(const q of wraith.questions){
   const [a,b]=q.prompt.split(' × ').map(Number);
   assert.equal(q.answer,a*b);assert.equal(q.choices.length,3);assert(q.choices.includes(q.answer));
 }
 assert.deepEqual(wraith.act(start,'surface'),{...start,end:'retreat'});
 assert.deepEqual(wraith.act(start,9),{...start,breath:2});
 const one=wraith.act(start,12);
 assert.deepEqual(one,{round:1,breath:3,end:null});assert.equal(wraith.act(one,20).end,'won');
 let air=start;for(let i=0;i<3;i++)air=wraith.act(air,9);
 assert.deepEqual(air,{round:0,breath:0,end:'air'});assert.equal(wraith.act(air,12),air);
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
 x.scope.actWraith('12');assert.match(x.html,/Beyond the reeds/);x.scope.actWraith('surface');assert.match(x.html,/leave the wraith/);
 x.close();x.button.onclick();x.wraith();x.scope.actWraith('fight');
 assert.match(x.html,/4 × 3/);assert.match(x.html,/Breath: 3 \/ 3/);
 for(let i=0;i<3;i++)x.scope.actWraith('9');
 assert.match(x.html,/float back/);
 x.close();x.button.onclick();x.wraith();x.scope.actWraith('fight');
 x.scope.actWraith('12');assert.match(x.html,/5 × 4/);
 x.scope.actWraith('20');assert.match(x.html,/The wraith retreats/);
 assert.deepEqual(x.state,unchanged);assert.equal(x.writes,1);assert.deepEqual(x.hero,dive.spot);
});
