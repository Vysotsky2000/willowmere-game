import test from 'node:test';
import assert from 'node:assert/strict';
import {torchMotion,torchContour,castShadow,battleMotion} from '../east-woods/woodland-effects.mjs';
import {duel,tickDuel,answer} from '../east-woods/woodland-duel.mjs';
import combat from '../combat/legacy-encounters.js';

test('torch flickers gently, has an irregular contour, casts no backwards or remote shadows, and respects reduced motion',()=>{
 const base={x:100,y:100},a=torchMotion(base,148,.1),b=torchMotion(base,148,1.3);
 assert.notDeepEqual(a,b);assert(Math.abs(a.x-base.x)<4);assert(a.radius>138&&a.radius<158);
 assert.deepEqual(torchMotion(base,148,1,true),torchMotion(base,148,99,true));
 assert.notEqual(torchContour(0,a.phase),torchContour(2,a.phase));
 const light={x:100,y:100,radius:150},sh=castShadow(light,{x:180,y:100,h:50});
 assert(sh.far.x>sh.near.x&&sh.farHalf>sh.half);
 assert.equal(castShadow(light,{x:105,y:100,h:50}),null);
 assert.equal(castShadow(light,{x:300,y:100,h:50}),null);
});
for(const kind of ['mossback','fenlight','thornboar','gloamowl','briarhart'])test(kind+' telegraphs, reacts, and animates without affecting arithmetic',()=>{
 const b=duel(kind,combat.defenseQuestion,true,()=>.33),q=b.exercise,before=b.remaining;
 const a=battleMotion(b);for(let i=0;i<12;i++)tickDuel(b,.08);
 const moved=battleMotion(b);assert(moved.gap<a.gap);assert.equal(b.exercise,q);assert.equal(b.remaining,before);
 assert.equal(b.hits,0);assert.equal(b.misses,0);
 assert.deepEqual(battleMotion({...b,motion:0},true),battleMotion({...b,motion:2},true));
 if(kind==='gloamowl')assert.notEqual(moved.wing,0);
 assert(answer(b,b.exercise.answer,b.beat));
 tickDuel(b,.09);tickDuel(b,.09);assert(battleMotion(b).gap<a.gap);
 for(let i=0;i<20&&b.flash;i++)tickDuel(b,.08);
 assert(b.attacking);assert(answer(b,b.exercise.answer,b.beat));
 for(let i=0;i<3;i++)tickDuel(b,.08);
 const hit=battleMotion(b);assert(hit.hit&&hit.fx>0&&hit.heroAdvance>0);assert.equal(b.hits,1);
});
