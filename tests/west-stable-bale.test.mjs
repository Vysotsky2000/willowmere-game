import test from 'node:test';
import assert from 'node:assert/strict';
import { baleForVisit, finishBale, cooldown, baleFoot, balePlace } from '../west-forest/stable-bale.mjs';
import { pathTo, places, feetFree } from '../west-forest/movement.mjs';
import { roomSpawn } from '../west-forest/stable-room.mjs';

const enter = (previous, now, random) => baleForVisit(previous, { entering: true, now, random });
const neverRoll = () => assert.fail('Unexpected bale roll');

test('an unfinished bale survives repeated visits, browser restarts and legacy position records', () => {
  const first = enter(null, 1000000, () => .1);
  first.wins = 3;
  for (const now of [1000123, first.nextAt, first.nextAt + cooldown]) {
    const restored = JSON.parse(JSON.stringify(first));
    assert.equal(enter(restored, now, neverRoll), restored);
    for (const savedId of [undefined, first.fight.id - 1, first.fight.id]) {
      assert.equal(baleForVisit(restored, { savedId, now, random: neverRoll }), restored);
    }
    assert.deepEqual(restored, first);
  }
});

test('loading a room only restores a fallen bale from that visit and never rolls a new one', () => {
  const first = enter(null, 0, () => .1);
  const won = finishBale(first, first.fight.id, 'won');
  const retreated = finishBale(first, first.fight.id, 'retreated');
  const options = { savedId: first.fight.id, now: cooldown, random: neverRoll };
  assert.equal(baleForVisit(won, options), won);
  assert.equal(baleForVisit(won, { ...options, savedId: undefined }), null);
  assert.equal(baleForVisit(retreated, options), null);
  assert.equal(baleForVisit(null, options), null);
});

test('settled fights keep the entry odds, cooldown and distinct dimensions', () => {
  const now = 1000000;
  assert.equal(enter(null, now, () => .34), null);
  const first = enter(null, now, () => .1);
  const won = finishBale(first, first.fight.id, 'won');
  assert.equal(enter(won, now+cooldown-1, neverRoll), null);
  assert.equal(enter(won, now+cooldown, () => .34), null);
  const later = enter(won, now+cooldown, () => .1);
  assert.notDeepEqual(later.fight.dims, first.fight.dims);
  assert.equal(later.fight.id, first.fight.id+1);
  assert.equal(later.wins, 1);
});

test('all problems have three different edges and choices, one volume, one two-edge mistake', () => {
  const seen = new Set(), correctSlots = new Set();
  for (let i=0; i<8; i++) for (let j=0; j<3; j++) for (let k=0; k<3; k++) {
    const rolls = [0,(i+.5)/8,(j+.5)/3,(k+.5)/3,.7];
    const {dims, answers} = enter(null, 0, () => rolls.shift()).fight;
    const [l,w,h] = dims, volume = l*w*h;
    seen.add(dims.join()); correctSlots.add(answers.indexOf(volume));
    assert.equal(new Set(dims).size,3);
    assert.equal(new Set(answers).size,3);
    assert.ok(Math.min(...dims)>=3 && volume>=100);
    assert.ok(answers.includes(volume));
    assert.equal(answers.filter(n=>[l*w,l*h,w*h].includes(n)).length,1);
  }
  assert.equal(seen.size,8);
  assert.deepEqual([...correctSlots].sort(), [0,1,2]);
});

test('retreat and win each settle one specific fight exactly once', () => {
  const first = enter(null,0,()=>0);
  for (const status of ['won','retreated']) {
    const next = finishBale(first, first.fight.id, status);
    assert.equal(next.wins, Number(status==='won'));
    assert.equal(next.nextAt, first.nextAt);
    assert.equal(finishBale(next, first.fight.id, 'won'), null);
    assert.equal(finishBale(next, first.fight.id, 'retreated'), null);
  }
  assert.equal(finishBale(first, first.fight.id+1, 'won'), null);
  assert.equal(finishBale(first, first.fight.id, 'anything'), null);
});

test('a standing bale has a physical base and leaves the stalls and doorway connected', () => {
  const bases=[baleFoot];
  assert.equal(feetFree('inside',baleFoot.x,baleFoot.y,bases),false);
  for (const [from,to] of [[roomSpawn,balePlace],[balePlace,places.innerStalls],[places.innerStalls,places.roomExit]]) {
    assert.ok(pathTo('inside',from,to,bases));
  }
});
