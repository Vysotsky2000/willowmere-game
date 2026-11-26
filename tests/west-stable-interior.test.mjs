import test from 'node:test';
import assert from 'node:assert/strict';
import { ground, pathTo, places, baseAt } from '../west-forest/movement.mjs';
import { openingAt, returnToYard, roomSpawn, atRoomExit, roomForeground } from '../west-forest/stable-room.mjs';

test('the three painted openings lead back onto their own thresholds', () => {
  for (const [i, x] of [285, 402, 518].entries()) {
    assert.equal(openingAt(x), i);
    const door = returnToYard(i);
    assert.equal(door.x, x);
    assert.ok(ground('stable', door.x, door.y));
    assert.ok(ground('stable', x, 177));
  }
  for (const x of [236, 320, 365, 455, 547]) {
    assert.equal(openingAt(x), -1);
    assert.equal(ground('stable', x, 177), false);
  }
  assert.ok(ground('inside', roomSpawn.x, roomSpawn.y));
  assert.equal(atRoomExit(roomSpawn.x, roomSpawn.y), false);
  assert.equal(atRoomExit(382, 479), true);
  assert.equal(atRoomExit(180, 479), false);
  assert.ok(pathTo('inside', roomSpawn, places.innerStalls));
  assert.ok(pathTo('inside', places.innerStalls, places.roomExit));
});

test('closed stall interiors, side walls and door feet stay solid around the open stable aisle', () => {
  for (const [x,y] of [[178,166], [382,165], [580,165], [35,275], [735,275], [100,478], [665,480]]) {
    assert.equal(ground('inside', x, y), false);
  }
  for (const [x,y] of [[175,215], [385,214], [580,215], [385,330], [210,452], [556,451], [382,480]]) {
    assert.ok(ground('inside', x, y));
  }
  for (const prop of roomForeground) {
    const [x] = prop.base[Math.floor(prop.base.length / 2)];
    assert.equal(ground('inside', x, baseAt(prop, x)), false, prop.asset);
  }
});
