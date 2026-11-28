import test from 'node:test';
import assert from 'node:assert/strict';
import { firstRide, advanceRide, perHorse, spare, choices, reward } from '../west-forest/first-ride.mjs';

test('first feed ride requires the lesson and pays once, without changing the herd', () => {
  const save = { story: { westHerd: { started: true, trained: false, home: ['bracken','ripple','ember'] } }, xp: 14, gold: 9 };
  assert.equal(firstRide(), 'locked');
  assert.equal(firstRide(save), 'locked');
  assert.equal(advanceRide(save, 'pack-ride', 20), false);
  save.story.westHerd.trained = true;
  assert.equal(firstRide({ ...save, testKit: true }), 'locked');
  assert.equal(firstRide(save), 'ready');
  assert.equal(advanceRide(save, 'deliver-ride'), false);
  for (const n of choices.filter(n => n !== 3 * perHorse + spare)) assert.equal(advanceRide(save, 'pack-ride', n), false);
  assert.equal(firstRide(save), 'ready');
  assert.equal(advanceRide(save, 'pack-ride', 3 * perHorse + spare), true);
  const resumed = JSON.parse(JSON.stringify(save));
  assert.equal(firstRide(resumed), 'packed');
  assert.equal(advanceRide(resumed, 'pack-ride', 20), false);
  assert.equal(advanceRide(resumed, 'deliver-ride'), true);
  assert.equal(firstRide(resumed), 'delivered');
  assert.equal(advanceRide(resumed, 'deliver-ride'), false);
  assert.equal(resumed.xp, 14 + reward.xp);
  assert.equal(resumed.gold, 9 + reward.gold);
  assert.deepEqual(resumed.story.westHerd, save.story.westHerd);
});

test('feed choices include the total, forgetting the spare, and adding spare for each horse', () => {
  assert.deepEqual(new Set(choices), new Set([3 * perHorse + spare, 3 * perHorse, 3 * (perHorse + spare)]));
  assert.ok(perHorse >= 7 && spare > 0);
});
