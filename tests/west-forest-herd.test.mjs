import test from 'node:test';
import assert from 'node:assert/strict';
import { progress, advance, objective, herd } from '../west-forest/herd.mjs';
import { advanceShoe, fitBracken } from "../west-forest/farrier-story.mjs";
import {
  places,
  raised,
  ground,
  baseAt,
  roadCrossing,
  distance,
  feetFree,
  pathTo
} from '../west-forest/movement.mjs';

test('rescue, early return and riding lesson merge into an old character exactly once', () => {
  const original = {
    stage: 4,
    inventory: { apple: true },
    skills: { Ride: 2, Swim: 7 },
    story: { healerRescued: true }
  };
  assert.deepEqual(progress(original).home, []);
  assert.equal(advance(original, 'learn'), false);
  assert.equal(advance(original, 'befriend', 'bracken'), false);
  assert.ok(advance(original, 'start'));
  assert.equal(advance(original, 'befriend', 'ember'), false);
  for (const h of herd) {
    assert.ok(advance(original, 'befriend', h.id));
    assert.equal(advance(original, 'befriend', h.id), false);
    assert.ok(advance(original, 'return'));
    assert.equal(advance(original, 'return'), false);
  }
  assert.equal(advance(original, 'learn'), false);
  assert.ok(advanceShoe(original, 'measure', 13));
  assert.equal(advance(original, 'learn'), false);
  assert.ok(advanceShoe(original, 'fit', 13));
  assert.equal(advance(original, 'learn'), false);
  assert.ok(fitBracken(original));
  assert.ok(advance(original, 'learn'));
  assert.equal(advance(original, 'learn'), false);
  assert.equal(original.skills.Ride, 3);
  assert.equal(original.skills.Swim, 7);
  assert.equal(original.story.healerRescued, true);
  assert.equal(original.inventory.apple, true);
  assert.equal(original.stage, 4);
});
test('only known unique horses can follow and home horses stay in their stalls', () => {
  const q = progress({
    story: {
      westHerd: {
        started: true,
        home: ['ripple', 'ripple', 'goat'],
        following: ['ripple', 'bracken', 'bracken'],
        trained: true
      }
    }
  });
  assert.deepEqual(q.home, ['ripple']);
  assert.deepEqual(q.following, ['bracken']);
  assert.equal(q.trained, false);
  assert.deepEqual(objective({...q, following:[]}, 'stable'), ['gate', 'Take the west gate. Look for hoofprints.']);
  assert.deepEqual(objective(q, 'forest'), [null, 'Find the lost horses.']);
  assert.deepEqual(objective(q, 'stable')[0], 'stalls');
});
test('every marked destination and return path stays on painted ground for irregular step sizes', () => {
  for (const a of Object.values(places))
    for (const b of Object.values(places)) {
      if (a.map !== b.map) continue;
      const path = pathTo(a.map, a, b);
      assert.ok(path, a.name + ' to ' + b.name);
      let from = a;
      for (const to of path) {
        const len = distance(from, to),
          steps = Math.max(1, Math.ceil(len / 0.61));
        for (let i = 1; i <= steps; i++) {
          const f = i / steps;
          assert.ok(
            ground(a.map, from.x + (to.x - from.x) * f, from.y + (to.y - from.y) * f),
            a.name + ' to ' + b.name
          );
        }
        from = to;
      }
    }
});
test('the two paddock rails stop feet at their bases and allow approaches from all sides', () => {
  for (const rail of raised.stable.filter((rail) => ['east-rail', 'west-rail'].includes(rail.asset))) {
    const [[left], [right]] = [rail.base[0], rail.base.at(-1)];
    for (const [x, y] of [[(left + right) / 2, baseAt(rail, (left + right) / 2)]]) {
      assert.equal(ground('stable', x, y), false);
      assert.ok(ground('stable', x, y - 5));
      assert.ok(ground('stable', x, y + 5));
      assert.ok(ground('stable', left - 4, baseAt(rail, left)));
      assert.ok(ground('stable', right + 4, baseAt(rail, right)));
    }
  }
});
test('horses block only their narrow hooves and landmarks avoid pond, oak and stable wall', () => {
  const prop = { x: 300, y: 275, rx: 19, ry: 6 };
  assert.equal(feetFree('stable', 300, 275, [prop]), false);
  for (const [x, y] of [
    [280, 275],
    [320, 275],
    [300, 268],
    [300, 282]
  ])
    assert.equal(feetFree('stable', x, y, [prop]), true);
  for (const [id, x, y] of [
    ['forest', 1110, 783],
    ['forest', 824, 440],
    ['stable', 390, 163]
  ])
    assert.equal(ground(id, x, y), false);
});

test('the clear lower yard connects to the road while both southern fences stop feet', () => {
  for (let y = 240; y <= 436; y++) assert.equal(ground('stable', 380, y), true);
  for (const [name, x] of [['lower-west-rail', 185], ['lower-east-rail', 585]]) {
    const rail = raised.stable.find((p) => p.asset === name);
    const y = baseAt(rail, x);
    assert.equal(ground('stable', x, y), false);
    assert.equal(ground('stable', x, y - 6), true);
    assert.equal(ground('stable', x, y + 6), true);
  }
  assert.equal(ground('stable', 380, 150), false);
});
test('only outward travel on the road crosses between yard and forest', () => {
  assert.equal(roadCrossing('stable', 8, 354, -1), 'gate');
  assert.equal(roadCrossing('forest', 1526, 485, 1), 'home');
  // The painted apron opens north of the lane’s centre line.
  for (let y = 420; y <= 530; y++) {
    assert.equal(roadCrossing('forest', 1524, y, 1), feetFree('forest', 1524, y) ? 'home' : null, 'outward at y=' + y);
    assert.equal(roadCrossing('forest', 1524, y, -1), null);
  }
  assert.equal(roadCrossing('stable', 8, 354, 1), null);
  assert.equal(roadCrossing('forest', 1526, 440, 1), null);
  assert.equal(roadCrossing('stable', 41, 354, -1), null);
  assert.equal(roadCrossing('forest', 1492, 482, 1), null);
});
