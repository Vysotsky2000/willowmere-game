import test from 'node:test';
import assert from 'node:assert/strict';
import alchemy from '../assets/alchemy.js';

const reload = save => JSON.parse(JSON.stringify(save));

test('venom lasts five turns across reloads and repeated bites never extend it', () => {
  let hero = {hp: 6};
  assert.equal(alchemy.poisonTurns(hero), 0);
  assert.equal(alchemy.poison(hero), true);
  for (const remaining of [5, 4, 3, 2, 1]) {
    hero = reload(hero);
    assert.equal(alchemy.poisonTurns(hero), remaining);
    assert.equal(alchemy.poison(hero), false);
    assert.equal(alchemy.tickPoison(hero), true);
    assert.equal(hero.hp, remaining);
  }
  assert.equal(alchemy.poisonTurns(hero), 0);
  assert.equal(alchemy.tickPoison(hero), false);
  assert.equal(hero.hp, 1);
});

test('a hero with one quarter-heart can outlast poison without a recipe', () => {
  const hero = {hp: 1};
  assert(alchemy.poison(hero));
  for (let turn = 0; turn < alchemy.VENOM_TURNS; turn++) assert(alchemy.tickPoison(hero));
  assert.equal(hero.hp, 1);
  assert.equal(alchemy.poisonTurns(hero), 0);
  hero.hp = 0;
  assert.equal(alchemy.poison(hero), false);
  assert.equal(hero.hp, 0);
});

test('drinking spends one bottle, preserves bite damage and cannot consume an extra dose', () => {
  const hero = {hp: 4, maxHp: 12, alchemy: {bottles: {antidote: 2}}};
  assert.equal(alchemy.drink(hero, 'antidote'), false);
  assert(alchemy.poison(hero));
  const resumed = reload(hero);
  assert(alchemy.drink(resumed, 'antidote'));
  assert.equal(resumed.hp, 4);
  assert.equal(alchemy.drink(resumed, 'antidote'), false);
  assert.equal(alchemy.count(resumed, 'antidote'), 1);
  assert.equal(alchemy.tickPoison(reload(resumed)), false);
});
