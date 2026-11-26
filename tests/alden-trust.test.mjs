import test from 'node:test';
import assert from 'node:assert/strict';
import trust from '../healer/alden-trust.js';

const noRoll = () => assert.fail('this action must not roll a die');

test('asking a question or missing the blanket count spends nothing', () => {
  const hero = {hp: 2, xp: 8, inventory: {lockpickTools: true}};
  const original = structuredClone(hero);
  assert.equal(trust.status(hero), 'ready');
  for (const count of [0, 2, 3, undefined, null, true, [1]]) {
    assert.deepEqual(trust.answer(hero, count, noRoll), {status: 'wrong'});
  }
  assert.deepEqual(hero, original);
});

test('one tap includes Charisma, Diplomacy and the correct count against DC 12', () => {
  const hero = {
    level: 4, xp: '8', stats: {CHA: 14}, skills: {Diplomacy: 1},
    story: {healerRescued: true, libraryPageRead: true}
  };
  let rolls = 0;
  const result = trust.answer(hero, '1', () => { rolls++; return .30; });
  assert.equal(rolls, 1);
  assert.equal(trust.DC, 12);
  assert.deepEqual(result, {status: 'success', roll: 7, bonus: 5, total: 12});
  assert.deepEqual(hero.story, {
    healerRescued: true, libraryPageRead: true, aldenTrustAttemptLevel: 4, aldenTrusted: true
  });
  assert.equal(hero.xp, 11);
  const resumed = JSON.parse(JSON.stringify(hero));
  assert.deepEqual(trust.answer(resumed, 1, noRoll), {status: 'trusted'});
  assert.equal(resumed.xp, 11);
});

test('a failed roll costs only the current level attempt and another hero can still try', () => {
  const hero = {level: 2, xp: 17, stats: {CHA: 8}, inventory: {gardenSurveySketch: true}};
  assert.deepEqual(trust.answer(hero, 1, () => 0), {status: 'failed', roll: 1, bonus: 1, total: 2});
  assert.equal(hero.xp, 17);
  assert.deepEqual(hero.story, {aldenTrustAttemptLevel: 2});
  assert.deepEqual(hero.inventory, {gardenSurveySketch: true});

  const resumed = JSON.parse(JSON.stringify(hero));
  assert.deepEqual(trust.answer(resumed, 1, noRoll), {status: 'later'});
  const secondHero = {level: 2};
  assert.equal(trust.status(secondHero), 'ready');
  resumed.level++;
  assert.deepEqual(trust.answer(resumed, 1, () => .99), {status: 'success', roll: 20, bonus: 1, total: 21});
  assert.equal(resumed.story.aldenTrustAttemptLevel, 3);
  assert.equal(resumed.xp, 20);
});

test('legacy trust and attempts survive missing levels and string fields', () => {
  const locked = {story: {aldenTrustAttemptLevel: '1'}};
  const known = {level: 9, xp: 14, story: {aldenTrusted: true}};
  assert.equal(trust.status(locked), 'later');
  assert.equal(trust.status(known), 'trusted');
  assert.deepEqual(trust.answer(known, 1, noRoll), {status: 'trusted'});
  assert.equal(known.xp, 14);
});
