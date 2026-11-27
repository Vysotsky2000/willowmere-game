import test from 'node:test';
import assert from 'node:assert/strict';
import { gradePixels, nightGrades, stableLight } from '../west-forest/night-palette.mjs';

import travel from '../west-forest/woodland-travel.js';
const torchFalloff = travel.falloff;

test('night grade cools shadow, preserves warm lamp contrast and has identical alpha', () => {
  const src = [70,92,54,255, 146,123,102,155, 255,224,138,255, 74,64,117,0];
  const luma = ([r,g,b]) => (54*r+183*g+19*b)/256;
  for (const grade of Object.values(nightGrades)) {
    const out = gradePixels(new Uint8ClampedArray(src), grade);
    const before = [0,4,8].map(i => luma(src.slice(i,i+3)));
    const after = [0,4,8].map(i => luma(out.slice(i,i+3)));
    assert(after[0] < before[0] && after[1] < before[1] && after[2] < before[2]);
    assert(after[2] / before[2] > after[0] / before[0] + .06);
    assert(out[8] > out[10]);
    for (const i of [3,7,11,15]) assert.equal(out[i], src[i]);
    assert.deepEqual([...out.slice(12)], src.slice(12));
  }
});

test('torch falloff leaves the centre clear and keeps distant silhouettes faint', () => {
  assert.deepEqual(torchFalloff[0], [0,0]);
  assert(torchFalloff.at(-1)[1] >= .84 && torchFalloff.at(-1)[1] < 1);
  for (let i=1;i<torchFalloff.length;i++) assert(torchFalloff[i][1]>torchFalloff[i-1][1]);
});


test('stable light hugs painted lanterns and never changes an alpha silhouette', () => {
  assert.equal(stableLight('stable', 328, 124), 1);
  assert.equal(stableLight('stable', 384, 352), 0);
  assert.equal(stableLight('inside', 395, 68), 1);
  assert.equal(stableLight('inside', 40, 250), 0);
  assert.equal(stableLight('forest', 328, 124), 0);
  const frame = new Uint8ClampedArray([199,159,89,123]);
  const grade = (x,y) => gradePixels(frame.slice(),nightGrades.stable,{scene:'stable',x,y,w:1,h:1,width:1,height:1});
  const lit=grade(328,124),dark=grade(384,352);
  assert(lit[0]>dark[0]*2);
  assert.equal(lit[3],123);
  assert.equal(dark[3],123);
});
