import test from 'node:test';
import assert from 'node:assert/strict';
import {balance, canEnter, drift, drop, journal, lastKnot, loose, prints, record, shellLoad, undo} from '../village-2d/reedglass/tides.js';
import dive from '../village-2d/river-dive.js';

test('the shore requires the existing learned-Dive flag, including on legacy heroes', () => {
  const fresh = {story:{}, skills:{Swim:8}};
  for (const save of [null, {}, fresh, {story:{riverDiveLearned:'yes'}}]) assert.equal(canEnter(save), false);
  let run = dive.move(dive.begin(), 'deeper');
  run = dive.move(dive.move(run, 'deeper'), 'surface');
  assert(dive.finish(fresh,run));
  assert(canEnter(fresh));
  assert(!canEnter({...fresh,testKit:true}));
  assert.deepEqual(journal(fresh), {lineTied:false, prints:[]});
});

test('every landing follows the displayed repeating current and is reachable on the same rope', () => {
  for (let visit = 0; visit <= 3; visit++) {
    for (let leg = 0; leg < 3; leg++) {
      const {knots,landing} = drift(visit,leg);
      const changes = knots.slice(1).map((n,i)=>n-knots[i]);
      const period = leg === 2 ? 2 : 1;
      changes.forEach((n,i)=>assert.equal(n,changes[i%period]));
      assert.equal(landing,knots.at(-1)+changes[changes.length%period]);
      assert([...knots,landing].every(n=>Number.isInteger(n)&&n>=0&&n<=lastKnot));
      assert(!knots.includes(landing));
    }
  }
});

test('both lifts require the greatest equal loads, retain the remainder and conserve every shell through undo', () => {
  for (let visit = 0; visit <= 3; visit++) for (let lift = 0; lift < 2; lift++) {
    const load = shellLoad(visit,lift), start = structuredClone(load);
    assert.equal(balance(load),'light');
    assert(!drop(load,5,1));
    assert(!drop(load,0,7));
    assert(drop(load,0,3));
    assert.equal(balance(load),'tilted');
    assert(undo(load));
    assert.deepEqual(load,start);
    const each = Math.floor(load.total/load.baskets.length);
    for (let i=0; i<load.baskets.length; i++) {
      for (let n=0; n<each; n++) assert(drop(load,i,1));
    }
    assert.equal(balance(load),'lifted');
    assert.equal(loose(load),load.total%load.baskets.length);
    const remainder = loose(load);
    assert.equal(drop(load,0,3),remainder >= 3);
    assert.equal(loose(load),remainder >= 3 ? remainder-3 : remainder);
    while(undo(load)) {}
    assert.deepEqual(load,start);
  }
});

test('a passage and each distinct shell print merge once into the latest save', () => {
  const hero = {villagePosition:{x:1296,y:582,face:'left'}, skills:{Swim:4}, gold:17,
    inventory:{riverClam:true,riverPerch:3}, otherVersion:{keep:1},
    story:{riverDiveLearned:true, thirdStepRecovery:'found', reedglassCave:{future:2}}};
  const before = structuredClone(hero);
  assert(!record(hero, 'Ripple'));
  assert(record(hero,'line'));
  assert(!record(hero,'line'));
  for (const name of prints) {
    assert(record(hero,name));
    const winning = structuredClone(hero);
    assert(!record(hero,name));
    assert.deepEqual(hero,winning);
  }
  assert(!record(hero,'gold'));
  const reloaded = JSON.parse(JSON.stringify(hero));
  assert.deepEqual(journal(reloaded),{lineTied:true,prints});
  assert.equal(hero.story.reedglassCave.future,2);
  const {reedglassCave,...story} = hero.story;
  assert.deepEqual({...hero,story:{...story,reedglassCave:{future:2}}},before);
  assert(!record({testKit:true,story:{riverDiveLearned:true}},'line'));
});
