import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import trail from '../memory-trail.js';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const combat = read('combat/index.html');
const start = combat.indexOf('var M=window.MQ={}');
const end = combat.indexOf('M.xpTarget=function', start);
assert(start >= 0 && end > start);

function openCombat(story, memoryToken) {
  const localStorage = new Map([['hero', JSON.stringify({story, gold: 41})]]);
  localStorage.getItem = key => localStorage.get(key) ?? null;
  localStorage.setItem = (key, value) => localStorage.set(key, value);
  const navigations = [];
  const window = {WillowmereMemoryTrail: trail, WillowmereProfiles: {saveKey: () => 'hero'}};
  const context = vm.createContext({window, localStorage, location: {replace: path => navigations.push(path)}});
  vm.runInContext(read('combat/memory-thief-battle.js'), context);
  vm.runInContext(combat.slice(start, end), context);
  window.MQ.battle = {memoryToken};
  return {game: window.MQ, localStorage, navigations};
}

test('a stale ordinary battle cannot erase a completed theft or its investigation clues', () => {
  const {game, localStorage, navigations} = openCombat({});
  const finished = JSON.stringify({gold: 44, story: {compassMemoryTaken: true, girlTrail: {torren: true}}});
  localStorage.set('hero', finished);
  assert.equal(game.save(), false);
  assert.equal(localStorage.get('hero'), finished);
  assert.deepEqual(navigations, ['/village-2d/']);
});

test('the thief preserves unrelated progress another tab saved between turns', () => {
  const memoryThief = {token: 'road', revision: 3, phase: 'fight'};
  const {game, localStorage, navigations} = openCombat({memoryThief}, 'road');
  const latest = JSON.stringify({gold: 53, story: {memoryThief, eastNera: {heard: 7}}});
  localStorage.set('hero', latest);
  game.s.story.memoryThief.hp = 1;
  assert.equal(game.save(), false);
  assert.equal(localStorage.get('hero'), latest);
  assert.deepEqual(navigations, ['/village-2d/']);
});

test('a failed slot write can retry the same theft checkpoint', () => {
  const {game, localStorage, navigations} = openCombat({memoryThief: {token: 'road', phase: 'sister', revision: 4}}, 'road');
  const before = localStorage.get('hero');
  game.s.story.memoryThief.phase = 'dissolve';
  assert(trail.cast(game.s, 'road'));
  const write = localStorage.setItem;
  localStorage.setItem = () => { throw Error('Storage full'); };
  assert.equal(game.save(), false);
  assert.equal(localStorage.get('hero'), before);
  localStorage.setItem = write;
  assert.equal(game.save(), true);
  const saved = JSON.parse(localStorage.get('hero'));
  assert.equal(saved.story.compassMemoryTaken, true);
  assert.equal(saved.story.memoryThief.phase, 'dissolve');
  assert.equal(saved.story.girlTrail.roadSpell, 'road');
  assert.deepEqual(navigations, []);
});

test('a replay cannot write to the real hero slot or pay staged rewards', () => {
  const {game, localStorage} = openCombat({compassMemoryTaken:true,girlTrail:{alden:true}});
  const before = localStorage.get('hero');
  game.memoryReplay = true;
  game.s.gold = 1;
  delete game.s.story.compassMemoryTaken;
  assert.equal(game.save(() => { throw Error('replay must not award streaks'); }), true);
  assert.equal(localStorage.get('hero'), before);
});
