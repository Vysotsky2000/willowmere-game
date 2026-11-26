import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const packs = require('../combat/rat-pack.js');
const html = readFileSync(new URL('../combat/index.html', import.meta.url), 'utf8');
const script = Array.from(html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g), m => m[1]).find(s => s.includes('M.FOES={'));

function harness({bow = false, hp = 4, size = 3, id = 'rat', source = 'roam', testKit = false} = {}) {
  let now = 1000;
  const elements = new Map(), listeners = new Map(), waits = [];
  const incorrect = {dataset: {combatAnswer: '13'}, disabled: false};
  const document = {hidden: false, addEventListener(name, fn) { listeners.set(name, fn); }};
  const counts = {victories: 0, defeats: 0};
  const M = {
    s: {weapon: 0, armor: 0, hp, maxHp: hp, feats: [], xp: 0, testKit},
    WEAPONS: [{damage: 1}], ARMOR: [{guard: 0}], accessoryGuard: () => 0,
    close() {}, hearts() {}, hud() {}, save() {}, esc: s => s, frac: n => n,
    equippedWeaponName: () => bow ? 'Field shortbow' : 'Wooden sword',
    answerButtons: () => '', dice: () => 2,
    gainXP(amount) { this.s.xp += amount; },
    wait() { return new Promise(resolve => waits.push(resolve)); },
    $(id) {
      if (!elements.has(id)) elements.set(id, {
        dataset: {}, style: {}, classList: {add() {}, remove() {}}, insertAdjacentHTML() {},
        querySelector() { return {}; }, querySelectorAll() { return [incorrect]; }
      });
      return elements.get(id);
    }
  };
  const window = {MQ: M, WillowmereRatPack: packs, WillowmereInventory: {
    wornId: () => bow ? 'shortbow' : 'legacy-weapon-0',
    itemById: require('../assets/willowmere-inventory.js').itemById, evasionBonus: () => 0
  }};
  vm.runInNewContext(script, {window, document, performance: {now: () => now}, clearTimeout() {}, setTimeout() {}});
  M.victory = () => { M.battleDone = true; counts.victories++; };
  M.defeat = () => { M.battleDone = true; counts.defeats++; };
  M.startBattle(id, source, size);
  return {
    M, counts, incorrect,
    async settle() { while (waits.length) { waits.shift()(); await new Promise(setImmediate); } },
    advance(ms) { now += ms; },
    show(visible) { document.hidden = !visible; listeners.get('visibilitychange')(); }
  };
}

test('Only an explicitly selected ordinary roaming pair or trio starts a pack', () => {
  for (const options of [{size: 1}, {size: 4}, {size: '3'}, {id: 'cellar-rats'}, {id: 'rat-duke'}, {source: 'healer-ambush'}, {source: 'cat'}, {testKit: true}]) {
    assert.equal(harness(options).M.battle.pack, undefined);
  }
  for (const size of [2, 3]) {
    const {M} = harness({size});
    assert.equal(M.battle.pack.members.length, size);
    assert.equal(M.battle.hp, M.battle.enemy.hp);
    assert.equal(M.FOES.rat.hp, 4);
  }
});

test('A sword earns range on a far target; practice mistakes are free and cannot farm XP', async () => {
  const h = harness(), {M} = h, p = M.battle.pack;
  M.aimRat('lurker');
  assert.match(packs.hint(p), /Sword too short/);
  const far = packs.target(p), initialHP = far.hp, answer = M.battle.answer;
  h.advance(60000);
  M.answerCombat(13);
  assert.equal(M.battle.answer, answer);
  assert.equal(M.s.hp, 4);
  assert.equal(M.s.xp, 0);
  assert.equal(h.incorrect.disabled, true);
  M.answerCombat(answer);
  M.aimRat('runner');       // An in-flight action keeps its target.
  M.answerCombat(answer);  // Double tap on the same number.
  assert.equal(M.s.xp, 1);
  assert.equal(far.hp, initialHP);
  assert.equal(far.lane, 'near');
  assert.equal(p.targetId, 'lurker');
  await h.settle();
  assert.equal(p.practice, false);
  M.answerCombat(M.battle.answer);
  await h.settle();
  assert.equal(far.hp, initialHP - 1);
  assert.equal(M.s.hp, 4);
});

test('A bow reaches the far lane without moving the target or granting equipment', async () => {
  const h = harness({bow: true}), {M} = h, p = M.battle.pack;
  M.aimRat('lurker');
  const far = packs.target(p);
  assert.match(packs.hint(p), /shoot Lurker/);
  M.answerCombat(M.battle.answer);
  await h.settle();
  assert.equal(far.lane, 'far');
  assert.equal(far.hp, far.maxHp - 1);
  assert.equal(p.members.find(r => r.id === 'runner').lane, 'near');
  assert.equal(M.s.weapon, 0);
});

test('Rush time uses visible question time and both practice and untimed preserve the interrupt', async () => {
  for (const path of ['quick', 'background', 'late', 'untimed']) {
    const h = harness({size: 2}), {M} = h, p = M.battle.pack;
    h.advance(60000);
    M.answerCombat(M.battle.answer);
    await h.settle();
    assert.equal(p.members[0].hp, 1); // First rush, regardless of reading time.
    assert.equal(p.chargeId, 'runner');
    M.aimRat('runner');
    if (path === 'background') {
      h.advance(5000); h.show(false); h.advance(60000);
      const xp = M.s.xp;
      M.answerCombat(M.battle.answer);
      assert.equal(M.s.xp, xp);
      h.show(true); h.advance(1000);
    }
    if (path === 'late' || path === 'untimed') h.advance(packs.WINDOW_MS + 1);
    if (path === 'untimed') M.setRatUntimed(true);
    const hint = packs.hint(p, 1000 + 60000 + (path === 'background' ? 66000 : path === 'quick' ? 0 : packs.WINDOW_MS + 1));
    assert.match(hint, path === 'late' ? /strike/ : /stop/);
    M.answerCombat(M.battle.answer);
    await h.settle();
    assert.equal(p.members[1].hp, path === 'late' ? 2 : 1, path);
    assert.equal(M.s.hp, 4);
  }
});

test('Incorrect live answers counter once; a slow sword can win a trio with the original HP intact', async () => {
  const loss = harness({hp: 1}), m = loss.M;
  m.answerCombat(m.battle.answer);
  await loss.settle();
  m.answerCombat(-1);
  m.answerCombat(-1);
  await loss.settle();
  assert.equal(m.s.hp, 0);
  assert.equal(loss.counts.defeats, 1);
  assert.equal(loss.counts.victories, 0);
  assert.equal(m.s.xp, 1);

  const win = harness(), {M} = win;
  let turns = 0;
  while (!M.battleDone && turns < 12) {
    win.advance(60000);
    M.answerCombat(M.battle.answer);
    M.answerCombat(M.battle.answer);
    await win.settle();
    turns++;
  }
  M.answerCombat(M.battle.answer);
  await win.settle();
  assert.equal(win.counts.victories, 1);
  assert.equal(win.counts.defeats, 0);
  assert.equal(M.s.xp, turns);
  assert.equal(M.s.hp, 4);
  assert.equal(M.battle.hp, 0);
  assert.ok(M.battle.pack.members.every(r => r.hp === 0));
});
