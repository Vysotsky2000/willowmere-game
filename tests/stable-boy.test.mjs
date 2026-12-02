import test from 'node:test';
import assert from 'node:assert/strict';
import {rowanStage,advanceRowan,guardRounds,rowanXP} from '../west-forest/stable-boy.mjs';

test('Rowan stays hidden in old saves, cannot be skipped, and rewards trust once',()=>{
 const s={xp:7,gold:14,hp:3,story:{westHerd:{home:['bracken']}}};
 assert.equal(rowanStage(s),'hidden');
 assert.equal(advanceRowan(s,'hidden','trusted'),false);
 assert.equal(advanceRowan(s,'hidden','found'),true);
 assert.equal(rowanStage(s),'found');
 assert.equal(s.xp,7);
 assert.equal(advanceRowan(s,'found','trusted'),true);
 assert.equal(advanceRowan(s,'found','trusted'),false);
 assert.equal(advanceRowan(s,'trusted','hidden'),false);
 assert.deepEqual(s,{xp:7+rowanXP,gold:14,hp:3,story:{westHerd:{home:['bracken']},stableBoy:'trusted'}});
});
test('Every guard round uses borrowing, with one correct choice and readable different values',()=>{
 for(const {a,b,options} of guardRounds){
  assert.ok(a>b&&a%10<b%10);
  assert.equal(options.filter(n=>n===a-b).length,1);
  assert.equal(new Set(options).size,options.length);
 }
});
